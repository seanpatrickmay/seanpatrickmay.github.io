#!/bin/bash
# Refresh public/listening.json from this Mac, run by launchd (com.seanmay.listening-refresh).
#
# The music plays (Jellyfin) and podcasts (Audiobookshelf) live on this Mac's
# media server, which is not reachable from GitHub's runners, so the feed is
# built here and pushed, like the Garmin feed (scripts/garmin-local/).
#
# Works in its own clone so it never touches the checkout you're editing in.
# Installed (copied) by install.sh; re-run that after changing this file.
# Credentials: ~/.local/share/listening-refresh/env (JELLYFIN_API_KEY, ABS_TOKEN; see update_listening.mjs).
set -euo pipefail

ROOT="$HOME/.local/share/listening-refresh"
REPO="$ROOT/repo"

# Desktop notification on failure where there is a desktop; on a headless
# machine osascript just fails quietly.
notify() {
  osascript -e "display notification \"$1\" with title \"Listening refresh\"" >/dev/null 2>&1 || true
}

# After every run, pass or fail, check what is actually on main: a feed more
# than 36h old gets a line in the HQ inbox (only where ~/.hq exists, i.e. the
# Mac mini). Covers every feed, the CI ones included.
HQ_INBOX="${HQ_INBOX:-$HOME/.hq/inbox-website-stale.txt}"
report_staleness() {
  [ -d "$(dirname "$HQ_INBOX")" ] && [ -n "${NODE:-}" ] || return 0
  git -C "$REPO" reset --quiet --hard origin/main 2>/dev/null || true
  "$NODE" "$REPO/scripts/check_freshness.mjs" --warn --max-age-hours 36 --inbox "$HQ_INBOX" || true
}
trap 'rc=$?; [ "$rc" -eq 0 ] || notify "Failed (exit $rc) - see ~/Library/Logs/listening-refresh.log"; report_staleness' EXIT

echo "=== $(date '+%Y-%m-%d %H:%M:%S %Z')"
set -a
# shellcheck disable=SC1091
. "$ROOT/env"
set +a
cd "$REPO"

# Nothing local is worth keeping here: a previous run either pushed or failed.
git fetch --quiet origin main
git reset --quiet --hard origin/main

"$NODE" scripts/update_listening.mjs

if [[ -z "$(git status --porcelain public/listening.json public/listening)" ]]; then
  echo "No changes to commit."
  exit 0
fi

git add -A public/listening.json public/listening
git commit --quiet -m "chore(listening): daily refresh"

# The other feeds push from CI around the same time; rebase over them.
for attempt in 1 2 3; do
  if git push --quiet origin HEAD:main; then
    echo "Pushed $(git rev-parse --short HEAD)."
    exit 0
  fi
  echo "Push rejected (attempt $attempt/3), rebasing..."
  git pull --quiet --rebase origin main
done
exit 1
