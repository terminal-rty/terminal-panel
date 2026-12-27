#!/usr/bin/env bash
# Verify the standalone TERMINAL Panel package from the source archive in a temp folder.
# Checks: dependency install from lockfile, syntax, tests, isolated startup, static assets,
# first-run setup, graceful shutdown, data directory permissions and restart persistence.
# Uses only temporary test data and a random local port. Touches no external service.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCHIVE="${1:-$ROOT/exports/terminal-panel-source.zip}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/terminal-standalone-XXXXXX")"
PORT="${STANDALONE_PORT:-4199}"
trap 'rm -rf "$WORK"' EXIT

if [ ! -f "$ARCHIVE" ]; then
  echo "Archive not found: $ARCHIVE (run scripts/build-source-archives.sh first)" >&2
  exit 1
fi

unzip -q "$ARCHIVE" -d "$WORK/app"
cd "$WORK/app/panel"

echo "== dependency install from package-lock.json =="
npm ci --ignore-scripts

if [ -f /tmp/syslibs.path ]; then export LD_LIBRARY_PATH="$(cat /tmp/syslibs.path)"; fi
if [ -f /tmp/fonts.conf ]; then export FONTCONFIG_FILE=/tmp/fonts.conf; fi

echo "== syntax check =="
node --check server.js
for f in lib/*.js public/*.js scripts/*.mjs; do node --check "$f"; done
bash -n ../install.sh
bash ../install.sh --help | grep -q -- '--public-host'
for f in versions.tf variables.tf network.tf compute.tf outputs.tf cloud-init.yaml; do
  [ -f "../$f" ] || { echo "Oracle Cloud stack file missing from archive: $f" >&2; exit 1; }
done
sed -n '/^      #!\/usr\/bin\/env bash/,/^runcmd:/p' ../cloud-init.yaml | sed '$d' | sed 's/^      //' > "$WORK/bootstrap.sh"
bash -n "$WORK/bootstrap.sh"
bash ../install.sh --help | grep -q -- '--setup-mode'

echo "== test suite against the isolated package =="
npm test
if [ "$(id -u)" -eq 0 ]; then
  bash ../scripts/test-install.sh
else
  echo "== skipping installer test-root checks (requires root) =="
fi

echo "== isolated startup smoke test =="
export TERMINAL_DATA_DIR="$WORK/data" TERMINAL_SETUP_TOKEN="standalone-verify-setup-code"
export PORT TERMINAL_HOST="127.0.0.1" NODE_ENV="production"
PID=""
start_server() {
  node server.js > "$WORK/server.log" 2>&1 &
  PID=$!
  for _ in $(seq 1 40); do
    local code
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/login.html" || true)"
    if [ "$code" = "200" ]; then return 0; fi
    sleep 0.25
  done
  echo "Server did not become ready:" >&2
  cat "$WORK/server.log" >&2
  return 1
}
stop_server() {
  kill -TERM "$PID"
  wait "$PID"
  PID=""
}
cleanup() {
  if [ -n "$PID" ]; then kill -TERM "$PID" 2> /dev/null || true; fi
  rm -rf "$WORK"
}
trap cleanup EXIT

start_server
for asset in /login.html /assets/terminal-logo.webp /fonts/vazirmatn-400-arabic.woff2 /fonts.css /panel.css /panel.js; do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT$asset")"
  [ "$code" = "200" ] || { echo "Asset $asset returned $code" >&2; exit 1; }
done

code="$(curl -s -o "$WORK/setup.json" -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/auth/setup" \
  -H 'Content-Type: application/json' -H 'X-Requested-With: terminal' \
  -d '{"setupCode":"standalone-verify-setup-code","username":"owner","password":"standalone-verify-pass-2026"}')"
if [ "$code" != "201" ]; then
  echo "Setup failed: HTTP $code" >&2
  cat "$WORK/setup.json" >&2
  exit 1
fi

stop_server
echo "Graceful shutdown on SIGTERM: exit 0"

[ "$(stat -c '%a' "$WORK/data")" = "700" ] || { echo "Data dir mode is not 700" >&2; exit 1; }
[ "$(stat -c '%a' "$WORK/data/master.key")" = "600" ] || { echo "master.key mode is not 600" >&2; exit 1; }
[ -s "$WORK/data/terminal.db" ] || { echo "Database file missing" >&2; exit 1; }

start_server
status="$(curl -fsS "http://127.0.0.1:$PORT/api/setup/status")"
echo "$status" | grep -q '"needsSetup":false' || { echo "Owner account did not persist after restart: $status" >&2; exit 1; }
stop_server

echo "STANDALONE VERIFY PASSED"
