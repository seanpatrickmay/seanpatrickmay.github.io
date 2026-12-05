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
git -C "$REPO" config user.name >/dev/null || git -C "$REPO" config user.name "seanpatrickmay"

# launchd's PATH has no node when it comes from mise: record the real binary.
NODE_BIN="$(mise which node 2>/dev/null || command -v node)"
if [ ! -f "$ROOT/env" ]; then
  echo "Missing $ROOT/env (JELLYFIN_API_KEY=..., ABS_TOKEN=..., and JELLYFIN_URL/ABS_URL" >&2
  echo "when a server is not on localhost): create it, then re-run." >&2
  exit 1
fi
grep -v '^NODE=' "$ROOT/env" > "$ROOT/env.tmp"
echo "NODE=$NODE_BIN" >> "$ROOT/env.tmp"
mv "$ROOT/env.tmp" "$ROOT/env"
chmod 600 "$ROOT/env"

install -m 755 "$HERE/refresh.sh" "$ROOT/refresh.sh"

# 08:47 and 20:47. A run missed while the Mac sleeps fires on wake; on the
# always-on mini twice a day just halves how stale a missed run can leave it.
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

    <!-- A background agent in the user domain: runs with or without anyone
         logged in at the screen (the always-on Mac mini). -->
    <key>LimitLoadToSessionType</key>
    <string>Background</string>

    <key>ProcessType</key>
    <string>Background</string>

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

# Older installs loaded it into the GUI domain; clear both before loading.
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootout "user/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "user/$(id -u)" "$PLIST"
echo "Installed $LABEL. Run now with: launchctl kickstart user/$(id -u)/$LABEL"
