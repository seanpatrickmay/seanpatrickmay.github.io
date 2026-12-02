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
  echo "Missing $ROOT/env (JELLYFIN_API_KEY=..., ABS_TOKEN=...): create it, then re-run." >&2
  exit 1
fi
grep -v '^NODE=' "$ROOT/env" > "$ROOT/env.tmp"
echo "NODE=$NODE_BIN" >> "$ROOT/env.tmp"
mv "$ROOT/env.tmp" "$ROOT/env"
chmod 600 "$ROOT/env"

install -m 755 "$HERE/refresh.sh" "$ROOT/refresh.sh"

# 08:47 and 20:47. A run missed while the Mac sleeps fires on wake, so twice a
# day keeps a stretch of closed-lid days from leaving the page stale.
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

    <key>StartCalendarInterval</key>
    <array>
        <dict>
            <key>Hour</key><integer>8</integer>
            <key>Minute</key><integer>47</integer>
        </dict>
        <dict>
            <key>Hour</key><integer>20</integer>
            <key>Minute</key><integer>47</integer>
        </dict>
    </array>

    <key>RunAtLoad</key>
    <false/>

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

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed $LABEL. Run now with: launchctl kickstart gui/$(id -u)/$LABEL"
