#!/bin/bash
# Refresh public/listening.json from this Mac, run by launchd (com.seanmay.listening-refresh).
#
# The music plays (listening history) and podcasts (Audiobookshelf) live on this Mac's
# media server, which is not reachable from GitHub's runners, so the feed is
# built here and pushed, like the Garmin feed (scripts/garmin-local/).
#
# Works in its own clone so it never touches the checkout you're editing in.
# Installed (copied) by install.sh; re-run that after changing this file.
# Credentials: ~/.local/share/listening-refresh/env (ABS_TOKEN, optional JELLYFIN_API_KEY; see update_listening.mjs).
set -euo pipefail

ROOT="$HOME/.local/share/listening-refresh"
REPO="$ROOT/repo"

notify() {
  osascript -e "display notification \"$1\" with title \"Listening refresh\"" >/dev/null 2>&1 || true
}
trap 'rc=$?; [ "$rc" -eq 0 ] || notify "Failed (exit $rc) - see ~/Library/Logs/listening-refresh.log"' EXIT

echo "=== $(date '+%Y-%m-%d %H:%M:%S %Z')"

# A source that fails does not hold back what the others refreshed, but the run then ends with its exit code
# instead of 0, so the job shows as failed.
source_rc=0

# Runs before the credentials below are loaded. The feed reads the history it updates, and refuses one that has
# not been synced for days.
"$ROOT/history-sync.sh" || { source_rc=$?; echo "History sync failed (exit $source_rc)." >&2; }

set -a
# shellcheck disable=SC1091
. "$ROOT/env"
set +a
cd "$REPO"

# Nothing local is worth keeping here: a previous run either pushed or failed.
git fetch --quiet origin main
git reset --quiet --hard origin/main

# Exit 3: the file is good to publish, but the podcasts are the last ones. Anything else: publish nothing.
"$NODE" scripts/update_listening.mjs || { rc=$?; [ "$rc" -eq 3 ] || exit "$rc"; source_rc=$rc; }

if [[ -z "$(git status --porcelain public/listening.json public/listening)" ]]; then
  echo "No changes to commit."
  exit "$source_rc"
fi

git add -A public/listening.json public/listening
git commit --quiet -m "chore(listening): daily refresh"

# The other feeds push from CI around the same time; rebase over them.
for attempt in 1 2 3; do
  if git push --quiet origin HEAD:main; then
    echo "Pushed $(git rev-parse --short HEAD)."
    exit "$source_rc"
  fi
  echo "Push rejected (attempt $attempt/3), rebasing..."
  git pull --quiet --rebase origin main
done
exit 1
