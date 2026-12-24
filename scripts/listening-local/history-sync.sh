#!/bin/bash
# Bring the private listening history (~/.hq/listening/history.sqlite) up to date. Called by refresh.sh, to share
# its timer; installed (copied) by install.sh. Safe to run at any time: the import skips plays it already has.
set -uo pipefail

# The musicCurator checkout once the sync script has landed there, until then the worktree it was written in.
REPOS=(
  "$HOME/CurrentProjects/musicCurator"
  "$HOME/CurrentProjects/musicCurator-hq-listening-history-make-sync-li-d004"
)
TIME_LIMIT=600 # seconds; it normally takes a few. A hung docker must not hold up the feed refresh.

log() { echo "[history-sync] $(date '+%Y-%m-%d %H:%M:%S %Z') $*"; }

for repo in "${REPOS[@]}"; do
  script="$repo/scripts/sync_listening.sh"
  [[ -f "$script" ]] || continue
  log "start: $script"
  # macOS has no timeout(1); the alarm survives exec and ends the script with SIGALRM (exit 142).
  /usr/bin/perl -e 'alarm shift; exec @ARGV or die "exec: $!"' "$TIME_LIMIT" /bin/bash "$script"
  rc=$?
  log "exit $rc"
  exit "$rc"
done

log "start: no scripts/sync_listening.sh in: ${REPOS[*]}" >&2
log "exit 1" >&2
exit 1
