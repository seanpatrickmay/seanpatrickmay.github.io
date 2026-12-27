#!/bin/bash
# Install (or update) the launchd job that refreshes the listening feed (music plays + podcasts) from this Mac.
# Idempotent: safe to re-run after editing refresh.sh.
#
# Everything lives outside ~/Desktop on purpose — macOS privacy protection stops
# launchd agents from reading Desktop/Documents without Full Disk Access.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$HOME/.local/share/listening-refresh"
REPO="$ROOT/repo"
LABEL="com.seanmay.listening-refresh"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/listening-refresh.log"
REMOTE="$(git -C "$HERE" remote get-url origin)"

mkdir -p "$ROOT" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"

if [ ! -d "$REPO/.git" ]; then
  git clone --quiet "$REMOTE" "$REPO"
fi
git -C "$REPO" config user.email "sean.may101@gmail.com"

# launchd's PATH has no node (it comes from mise here): record the real binary.
NODE_BIN="$(mise which node 2>/dev/null || command -v node)"
if [ ! -f "$ROOT/env" ]; then
  echo "Missing $ROOT/env (ABS_TOKEN=..., optional JELLYFIN_API_KEY=...): create it, then re-run." >&2
  exit 1
fi
grep -v '^NODE=' "$ROOT/env" > "$ROOT/env.tmp"
echo "NODE=$NODE_BIN" >> "$ROOT/env.tmp"
mv "$ROOT/env.tmp" "$ROOT/env"
chmod 600 "$ROOT/env"

install -m 755 "$HERE/history-sync.sh" "$ROOT/history-sync.sh"
install -m 755 "$HERE/refresh.sh" "$ROOT/refresh.sh"

# The mini runs this job from a system LaunchDaemon. It calls the scripts just
# copied, so there is nothing to load; an agent would run everything twice.
if [ -f "/Library/LaunchDaemons/$LABEL.plist" ]; then
  echo "Updated the scripts in $ROOT; the LaunchDaemon $LABEL runs them."
  exit 0
fi

# The mini has no GUI session for this user, so its agents live in the user
# domain, and launchd there only takes agents limited to the Background
# session (without it, bootstrap fails with "5: Input/output error").
# A laptop with someone logged in uses gui and needs neither key.
DOMAIN="gui/$(id -u)"
SESSION_KEYS=""
if ! launchctl print "$DOMAIN" >/dev/null 2>&1; then
  DOMAIN="user/$(id -u)"
  SESSION_KEYS="<key>LimitLoadToSessionType</key><string>Background</string><key>ProcessType</key><string>Background</string>"
fi

# Every 12 hours. StartInterval, not StartCalendarInterval: on the mini
# (always on, no GUI login) launchd never fires calendar triggers. These jobs
# ran once, by hand, then not again for four days, while interval jobs
# beside them kept running.
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$LABEL</string>

    <key>ProgramArguments</key>
    <array>
        <string>/bin/bash</string>
        <string>$ROOT/refresh.sh</string>
    </array>

    <key>StartInterval</key>
    <integer>43200</integer>

    <key>RunAtLoad</key>
    <false/>

    $SESSION_KEYS

    <key>StandardOutPath</key>
    <string>$LOG</string>

    <key>StandardErrorPath</key>
    <string>$LOG</string>

    <key>WorkingDirectory</key>
    <string>$ROOT</string>

    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    </dict>
</dict>
</plist>
EOF

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
launchctl bootstrap "$DOMAIN" "$PLIST"
echo "Installed $LABEL in $DOMAIN. Run now with: launchctl kickstart $DOMAIN/$LABEL"
