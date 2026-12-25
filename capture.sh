#!/usr/bin/env bash
set -euo pipefail

: "${CAPTURE_URL:?CAPTURE_URL is required}"
: "${CAPTURE_DIR:?CAPTURE_DIR is required}"

PROJECT_DIR="/home/runner/work/PlayGround/PlayGround"
cd "$PROJECT_DIR"

BROWSER_PID=""
cleanup() {
  if [[ -n "$BROWSER_PID" ]] && kill -0 "$BROWSER_PID" 2>/dev/null; then
    kill "$BROWSER_PID" 2>/dev/null || true
    wait "$BROWSER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT HUP INT TERM

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
CHROME="$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)"
if [[ -z "$CHROME" ]]; then
  echo "Chromium is unavailable" >&2
  exit 75
fi

render_view() {
  local name="$1" width="$2" height="$3" file="$4"
  local profile="$CAPTURE_DIR/.chrome-$name"
  local log="$CAPTURE_DIR/$name-browser.log"
  /usr/bin/time -p rm -rf "$profile"
  "$CHROME" --headless=new --hide-scrollbars --disable-gpu --no-sandbox --disable-dev-shm-usage \
    --user-data-dir="$profile" --window-size="${width},${height}" --virtual-time-budget=5000 \
    --screenshot="$file" "$CAPTURE_URL" >"$log" 2>&1 &
  BROWSER_PID=$!
  if ! wait "$BROWSER_PID"; then
    BROWSER_PID=""
    if grep -Eqi 'ERR_(NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|CONNECTION_(REFUSED|RESET)|TIMED_OUT)|failed to connect|navigation' "$log" 2>/dev/null; then
      echo "Temporary navigation/browser infrastructure failure for $name" >&2
      exit 75
    fi
    echo "Browser rendering defect for $name" >&2
    exit 1
  fi
  BROWSER_PID=""
}

render_view desktop 1440 900 "$CAPTURE_DIR/final-desktop.png"
render_view mobile 390 844 "$CAPTURE_DIR/final-mobile.png"

for file in "$CAPTURE_DIR/final-desktop.png" "$CAPTURE_DIR/final-mobile.png"; do
  if [[ ! -s "$file" ]]; then
    echo "Rendering defect: missing or empty screenshot $file" >&2
    exit 1
  fi
done

cleanup
trap - EXIT HUP INT TERM
/usr/bin/time -p file "$CAPTURE_DIR/final-desktop.png" "$CAPTURE_DIR/final-mobile.png"
echo "Captured $CAPTURE_DIR/final-desktop.png and $CAPTURE_DIR/final-mobile.png"
