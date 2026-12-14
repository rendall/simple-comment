#!/usr/bin/env bash
set -euo pipefail

DIST_DIR="${1:-dist}"
PORT="${2:-5051}"
HOST="127.0.0.1"
BASE_URL="http://${HOST}:${PORT}"

server_log="/tmp/phase05-embed-smoke-server.log"
index_html="/tmp/phase05-embed-index.html"
icebreakers_html="/tmp/phase05-embed-icebreakers.html"
simple_comment_js="/tmp/phase05-simple-comment.js"
icebreakers_js="/tmp/phase05-simple-comment-icebreakers.js"
index_entry_js="/tmp/phase05-index-entry.js"
icebreakers_entry_js="/tmp/phase05-icebreakers-entry.js"

rm -f \
  "$server_log" \
  "$index_html" \
  "$icebreakers_html" \
  "$simple_comment_js" \
  "$icebreakers_js" \
  "$index_entry_js" \
  "$icebreakers_entry_js"

npx http-server "$DIST_DIR" -a "$HOST" -p "$PORT" >"$server_log" 2>&1 &
server_pid=$!

cleanup() {
  kill "$server_pid" >/dev/null 2>&1 || true
  wait "$server_pid" >/dev/null 2>&1 || true
}
trap cleanup EXIT

for _ in $(seq 1 30); do
  if curl -fsS "${BASE_URL}/index.html" >"$index_html" 2>/dev/null; then
    break
  fi
  sleep 1
done

curl -fsS "${BASE_URL}/icebreakers/index.html" >"$icebreakers_html"
curl -fsS "${BASE_URL}/js/simple-comment.js" >"$simple_comment_js"
curl -fsS "${BASE_URL}/js/simple-comment-icebreakers.js" >"$icebreakers_js"
curl -fsS "${BASE_URL}/js/index.js" >"$index_entry_js"
curl -fsS "${BASE_URL}/js/icebreakers.js" >"$icebreakers_entry_js"

widget_host="$(dirname "$0")/../cypress/fixtures/widget-host.html"
grep -q 'id="simple-comment"' "$widget_host"
grep -q 'src="/js/simple-comment.js"' "$widget_host"
grep -q 'src="/js/index.js"' "$index_html"
grep -q 'src="/js/icebreakers.js"' "$icebreakers_html"

# Baseline runtime wiring checks
grep -q 'window\.loadSimpleComment' "$simple_comment_js"
# Cypress checks actual topic requests, including when Vite splits shared JS.
grep -q 'window\.getQuestion' "$icebreakers_js"

echo "Frontend embed smoke check passed (${BASE_URL})"
