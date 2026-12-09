#!/bin/bash
# Install (or update) the launchd job that refreshes Garmin stats from this Mac.
# Idempotent: safe to re-run after editing refresh.sh.
#
# Needs cached Garmin tokens in ~/.garminconnect (see refresh.sh to reseed).
#
# Everything lives outside ~/Desktop on purpose — macOS privacy protection stops
# launchd agents from reading Desktop/Documents without Full Disk Access.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$HOME/.local/share/garmin-refresh"
REPO="$ROOT/repo"
LABEL="com.seanmay.garmin-refresh"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/garmin-refresh.log"
REMOTE="$(git -C "$HERE" remote get-url origin)"

mkdir -p "$ROOT" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"

if [ ! -d "$REPO/.git" ]; then
  git clone --quiet "$REMOTE" "$REPO"
fi
git -C "$REPO" config user.email "sean.may101@gmail.com"
git -C "$REPO" config user.name >/dev/null || git -C "$REPO" config user.name "seanpatrickmay"

# The pinned garth/pydantic are verified on 3.12 (on 3.15 garth fails to
# import), so prefer a 3.12 (`brew install python@3.12` on the mini, python.org's
# on the laptop); PYTHON=... picks a specific one.
if [ ! -x "$ROOT/venv/bin/python3" ]; then
  PYTHON="${PYTHON:-$(command -v python3.12 || ls /Library/Frameworks/Python.framework/Versions/3.12/bin/python3 2>/dev/null || command -v python3)}"
  "$PYTHON" -m venv "$ROOT/venv"
fi
"$ROOT/venv/bin/python3" -m pip install --quiet --disable-pip-version-check -r "$REPO/scripts/requirements-stats.txt"

install -m 755 "$HERE/refresh.sh" "$ROOT/refresh.sh"

# 09:23 and 21:23. A run missed while the Mac sleeps fires on wake; on the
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
            <key>Hour</key><integer>9</integer>
            <key>Minute</key><integer>23</integer>
        </dict>
        <dict>
            <key>Hour</key><integer>21</integer>
            <key>Minute</key><integer>23</integer>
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
