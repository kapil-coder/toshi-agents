#!/bin/bash
# Toshi Bot browser tool launcher v1.3 (18-12-2026)  v1.3: passes the profile to browser-tabs.js (reopens WhatsApp after a restart)  (TOSHI_START_ONLY=1: just start the hidden browser)
# v1.2: a BUSY Chrome (heavy page, e.g. WhatsApp Web) is no longer killed after a 1 s check: 3 s checks, and if it still
#       listens on its port we wait up to 20 s. Before connecting, old / duplicate tabs are tidied (browser-tabs.js),
#       because the browser tool attaches to every tab and timed out after 30 s. Log: <output dir>/launcher.log
# Each agent has its own "computer": a hidden (headless) Chrome with its own profile,
# started once and kept running, so nothing pops up on Kapil's screen.
# The app shows it live in the bot window (🔴 Live). Set TOSHI_SHOW_BROWSER=1 to see the window instead.
P="${TOSHI_BROWSER_PROFILE:-$HOME/.toshi-agents/chrome-profile}"
O="${TOSHI_BROWSER_OUTPUT:-$HOME/.toshi-agents/browser-output}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
mkdir -p "$P" "$O"
PORT=$(( 9300 + $(printf '%s' "$P" | cksum | cut -d' ' -f1) % 500 ))
LOG="$O/launcher.log"
note() { echo "$(date '+%d-%m-%Y %H:%M:%S') [$PORT] $*" >> "$LOG" 2>/dev/null; }
up() { curl -s -m 3 "http://127.0.0.1:$PORT/json/version" >/dev/null 2>&1; }
listening() { lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; }
if ! up && listening; then # Chrome is there but busy: give it time instead of killing it (and the WhatsApp login page)
  note "Chrome busy, waiting"
  for i in $(seq 1 20); do up && break; sleep 1; done
  up || note "Chrome did not answer for 20 s: restarting it"
fi
if ! up; then
  # close an old visible window still using this profile (from before v0.9), so the hidden one can start
  pkill -f -- "--user-data-dir=$P" 2>/dev/null; sleep 1
  VER=$("$CHROME" --version 2>/dev/null | grep -oE '[0-9]+(\.[0-9]+)+' | head -1)
  UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${VER:-130.0.0.0} Safari/537.36"
  MODE="--headless=new"; [ "$TOSHI_SHOW_BROWSER" = "1" ] && MODE=""
  nohup "$CHROME" $MODE --remote-debugging-port="$PORT" --remote-debugging-address=127.0.0.1 \
    --user-data-dir="$P" --window-size=1400,900 --no-first-run --no-default-browser-check \
    --user-agent="$UA" about:blank >/dev/null 2>&1 &
  for i in $(seq 1 60); do up && break; sleep 0.25; done
fi
printf '%s' "$PORT" > "$P/.toshi-port" 2>/dev/null
[ "$TOSHI_START_ONLY" = "1" ] && exit 0
MODE_T=shared; case "$P" in */chrome-profiles/*) MODE_T=own ;; esac
NODE="${TOSHI_NODE:-node}"; command -v "$NODE" >/dev/null 2>&1 || NODE=/opt/homebrew/bin/node
[ -f "$(dirname "$0")/browser-tabs.js" ] && "$NODE" "$(dirname "$0")/browser-tabs.js" "$PORT" "$MODE_T" "$P" 2>>"$LOG" </dev/null >/dev/null
up && note "connect (tool start)" || note "WARNING: Chrome not answering at tool start"
exec npx -y @playwright/mcp@0.0.83 --cdp-endpoint "http://127.0.0.1:$PORT" --output-dir "$O"
