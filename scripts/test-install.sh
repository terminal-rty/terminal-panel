#!/usr/bin/env bash
# Local installer checks: syntax, argument validation, test-root systemd installation,
# config/idempotency/permissions, installed app startup, and source archive extraction.
# Uses only temporary test roots, a test-only public IP and the local source tree.
set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INSTALLER="$ROOT/install.sh"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/terminal-install-test-XXXXXX")"
APP_PID=""
FAKE_DOCKER_PID=""
TEST_NODE_BIN="${TEST_NODE_BIN:-$(command -v node || true)}"

cleanup() {
  if [ -n "$APP_PID" ]; then
    kill -TERM "$APP_PID" 2>/dev/null || true
    wait "$APP_PID" 2>/dev/null || true
  fi
  if [ -f "$FAKE_DOCKER_PID" ]; then
    kill -TERM "$(cat "$FAKE_DOCKER_PID" 2>/dev/null)" 2>/dev/null || true
  fi
  rm -rf -- "$WORK"
}
trap cleanup EXIT

fail() {
  echo "INSTALL TEST FAILED: $*" >&2
  exit 1
}

pass() {
  echo "OK: $*"
}

expect_fail() {
  if bash "$INSTALLER" "$@" >"$WORK/negative.out" 2>&1; then
    fail "expected failure for: $*"
  fi
}

[ "$(id -u)" -eq 0 ] || fail "run as root (for example: sudo bash scripts/test-install.sh)"
[ -x "$TEST_NODE_BIN" ] || fail "Node.js binary not found (set TEST_NODE_BIN)"

echo "== syntax and CLI validation =="
bash -n "$INSTALLER"
bash "$INSTALLER" --help >"$WORK/help.txt"
grep -q -- '--public-host' "$WORK/help.txt" || fail "help is missing --public-host"
grep -q -- '--mode' "$WORK/help.txt" || fail "help is missing --mode"
grep -q -- '--setup-mode' "$WORK/help.txt" || fail "help is missing --setup-mode"
expect_fail --mode bogus
expect_fail --setup-mode bogus
expect_fail --setup-mode
expect_fail --panel-port 80
expect_fail --panel-port 10085
expect_fail --xray-port 10085
expect_fail --panel-port 24443 --xray-port 24443
expect_fail --bind 999.1.1.1
expect_fail --public-host 'bad host'
expect_fail --public-host 999.999.999.999
expect_fail --public-url 'https://example.com/path'
expect_fail --source-url 'http://example.com/source.tar.gz'
expect_fail --unknown-option
expect_fail --mode
pass "syntax, help and invalid-argument checks"

run_install() {
  local test_root="$1" out="$2" err="$3"
  shift 3
  TERMINAL_INSTALL_TEST_ROOT="$test_root" TERMINAL_INSTALL_TEST_NODE_BIN="$TEST_NODE_BIN" \
    bash "$INSTALLER" --mode systemd "$@" >"$out" 2>"$err"
}

check_install_root() {
  local test_root="$1" out="$2" err="$3"
  local host="$4" panel_port="$5" xray_port="$6" public_xray_port="$7"
  local expected_setup_mode="${8:-token}"
  local env_file="$test_root/etc/terminal-panel/terminal-panel.env"
  local unit_file="$test_root/etc/systemd/system/terminal-panel.service"
  local app_dir="$test_root/opt/terminal-panel/app"
  local data_dir="$test_root/var/lib/terminal-panel"
  local key bytes
  [ -f "$env_file" ] || fail "environment file missing"
  [ "$(stat -c '%a' "$env_file")" = "600" ] || fail "environment file mode is not 600"
  [ "$(stat -c '%U:%G' "$env_file")" = "root:root" ] || fail "environment file owner is not root:root"
  [ "$(stat -c '%a' "$data_dir")" = "700" ] || fail "data directory mode is not 700"
  [ -f "$app_dir/panel/server.js" ] || fail "app server missing"
  [ -f "$app_dir/panel/node_modules/ssh2/package.json" ] || fail "production dependency missing"
  [ -f "$app_dir/terminal-logo.webp" ] || fail "logo missing"
  [ -f "$unit_file" ] || fail "systemd unit missing"
  grep -q "^EnvironmentFile=$env_file\$" "$unit_file" || fail "unit lacks EnvironmentFile"
  grep -q "^User=terminal-panel\$" "$unit_file" || fail "unit lacks service user"
  grep -q "^ReadWritePaths=$data_dir\$" "$unit_file" || fail "unit lacks ReadWritePaths"
  grep -qx 'NODE_ENV=production' "$env_file" || fail "NODE_ENV missing"
  grep -qx "TERMINAL_SETUP_MODE=$expected_setup_mode" "$env_file" || fail "setup mode is not $expected_setup_mode"
  grep -qx 'TERMINAL_LOCAL_XRAY=1' "$env_file" || fail "local Xray is not enabled"
  grep -qx 'TERMINAL_LOCAL_XRAY_AUTO=1' "$env_file" || fail "local Xray auto is not enabled"
  grep -qx "TERMINAL_LOCAL_XRAY_PORT=$xray_port" "$env_file" || fail "Xray port missing"
  grep -qx "TERMINAL_LOCAL_PUBLIC_HOST=$host" "$env_file" || fail "public host missing"
  grep -qx "TERMINAL_LOCAL_PUBLIC_PORT=$public_xray_port" "$env_file" || fail "public Xray port missing"
  grep -qx "PORT=$panel_port" "$env_file" || fail "panel port missing"
  key="$(awk '/^TERMINAL_MASTER_KEY=/ { sub(/^TERMINAL_MASTER_KEY=/, ""); print; exit }' "$env_file")"
  [ "${#key}" -eq 44 ] || fail "master key length is not 44"
  bytes="$(printf '%s' "$key" | base64 -d 2>/dev/null | wc -c | tr -d ' ')"
  [ "$bytes" = "32" ] || fail "master key is not 32 bytes"
  if grep -qF "$key" "$out" "$err" "$unit_file"; then
    fail "master key appeared outside the environment file"
  fi
}

echo "== fresh systemd-mode test-root install from source tree =="
ROOT1="$WORK/root1"
run_install "$ROOT1" "$WORK/install1.out" "$WORK/install1.err" \
  --source-dir "$ROOT" --public-host 203.0.113.10
check_install_root "$ROOT1" "$WORK/install1.out" "$WORK/install1.err" 203.0.113.10 4100 24443 24443
grep -q 'TERMINAL Panel installed successfully (mode: systemd)' "$WORK/install1.out" \
  || fail "success summary missing"
grep -q 'WARNING: The panel URL is served over HTTP' "$WORK/install1.err" \
  || fail "HTTP warning missing"
pass "systemd-mode files, permissions, unit, key and summary"

echo "== open setup mode test-root install =="
ROOT_OPEN="$WORK/root-open"
run_install "$ROOT_OPEN" "$WORK/open.out" "$WORK/open.err" \
  --source-dir "$ROOT" --public-host 203.0.113.13 --setup-mode open
check_install_root "$ROOT_OPEN" "$WORK/open.out" "$WORK/open.err" 203.0.113.13 4100 24443 24443 open
grep -q 'First-run owner setup (open mode):' "$WORK/open.out" \
  || fail "open-mode summary missing"
grep -q 'Open setup mode lets the first visitor claim the panel' "$WORK/open.err" \
  || fail "open-mode warning missing"
if grep -q 'First-run setup code' "$WORK/open.out"; then
  fail "open-mode summary should not mention a setup code"
fi
pass "open setup mode env, summary and warning"

ENV1="$ROOT1/etc/terminal-panel/terminal-panel.env"
cp -- "$ENV1" "$WORK/env.first"
run_install "$ROOT1" "$WORK/install2.out" "$WORK/install2.err" --source-dir "$ROOT"
cmp -s "$ENV1" "$WORK/env.first" || fail "re-run changed the existing environment file"
grep -q 'Existing configuration kept' "$WORK/install2.out" || fail "re-run did not report kept config"
TERMINAL_INSTALL_TEST_ROOT="$ROOT1" TERMINAL_INSTALL_TEST_NODE_BIN="$TEST_NODE_BIN" \
  bash "$INSTALLER" --source-dir "$ROOT" >"$WORK/auto.out" 2>"$WORK/auto.err"
grep -q 'Installation mode: systemd' "$WORK/auto.out" || fail "auto re-run did not keep existing systemd mode"
grep -q 'Existing configuration kept' "$WORK/auto.out" || fail "auto re-run did not keep config"
TERMINAL_INSTALL_TEST_ROOT="$ROOT1" TERMINAL_INSTALL_TEST_NODE_BIN="$TEST_NODE_BIN" \
  bash "$INSTALLER" --mode systemd --source-dir "$ROOT" --panel-port 15000 \
  >"$WORK/ignored.out" 2>"$WORK/ignored.err"
cmp -s "$ENV1" "$WORK/env.first" || fail "re-run with a port option changed the existing environment file"
grep -q 'options were ignored' "$WORK/ignored.err" || fail "ignored-option warning missing"
cp -p -- "$ENV1" "$WORK/env.keep"
sed -i -e 's/^PORT=4100$/PORT=14111/' -e 's/^TERMINAL_LOCAL_PUBLIC_PORT=24443$/TERMINAL_LOCAL_PUBLIC_PORT=25443/' "$ENV1"
run_install "$ROOT1" "$WORK/install3.out" "$WORK/install3.err" --source-dir "$ROOT"
grep -q 'http://203.0.113.10:14111/login.html' "$WORK/install3.out" \
  || fail "re-run did not read edited systemd port from the env file"
grep -q 'Xray TCP port:      25443' "$WORK/install3.out" \
  || fail "re-run did not read edited public Xray port from the env file"
mv -f -- "$WORK/env.keep" "$ENV1"
if TERMINAL_INSTALL_TEST_ROOT="$ROOT1" TERMINAL_INSTALL_TEST_NODE_BIN="$TEST_NODE_BIN" \
  bash "$INSTALLER" --mode docker --source-dir "$ROOT" >"$WORK/mode.out" 2>&1; then
  fail "mode switch without removing config should fail"
fi
grep -q "uses mode 'systemd'" "$WORK/mode.out" || fail "mode mismatch message missing"
pass "re-run preserves config and mode switching is blocked"

echo "== installed app startup (Xray disabled in this smoke test) =="
APP_PORT="$("$TEST_NODE_BIN" -e "const net=require('net');const s=net.createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close();});")"
(
  set -a
  # shellcheck disable=SC1090
  . "$ENV1"
  set +a
  export PORT="$APP_PORT" TERMINAL_HOST=127.0.0.1
  export TERMINAL_LOCAL_XRAY=0 TERMINAL_LOCAL_XRAY_AUTO=0
  unset TERMINAL_PUBLIC_URL TERMINAL_LOCAL_PUBLIC_HOST TERMINAL_LOCAL_PUBLIC_PORT
  exec "$TEST_NODE_BIN" "$ROOT1/opt/terminal-panel/app/panel/server.js"
) >"$WORK/app.log" 2>&1 &
APP_PID=$!
healthy=0
for _ in {1..40}; do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$APP_PORT/login.html" 2>/dev/null || true)"
  if [ "$code" = "200" ]; then healthy=1; break; fi
  sleep 0.25
done
[ "$healthy" = 1 ] || fail "installed app did not become healthy"
curl -fsS "http://127.0.0.1:$APP_PORT/api/setup/status" >"$WORK/setup-status.json" \
  || fail "setup status request failed"
"$TEST_NODE_BIN" -e '
  const fs = require("node:fs");
  const s = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  if (s.needsSetup !== true || s.setupMode !== "token" || s.setupRequiresCode !== true) process.exit(1);
' "$WORK/setup-status.json" || fail "unexpected setup status"
grep -q 'First-run setup code:' "$WORK/app.log" || fail "app did not print the one-time setup code"
kill -TERM "$APP_PID"
wait "$APP_PID"
APP_PID=""
pass "installed app serves login/setup status and stops cleanly"

echo "== installed app open-mode setup status =="
ENV_OPEN="$ROOT_OPEN/etc/terminal-panel/terminal-panel.env"
(
  set -a
  # shellcheck disable=SC1090
  . "$ENV_OPEN"
  set +a
  export PORT="$APP_PORT" TERMINAL_HOST=127.0.0.1
  export TERMINAL_LOCAL_XRAY=0 TERMINAL_LOCAL_XRAY_AUTO=0
  unset TERMINAL_PUBLIC_URL TERMINAL_LOCAL_PUBLIC_HOST TERMINAL_LOCAL_PUBLIC_PORT
  exec "$TEST_NODE_BIN" "$ROOT_OPEN/opt/terminal-panel/app/panel/server.js"
) >"$WORK/app-open.log" 2>&1 &
APP_PID=$!
healthy=0
for _ in {1..40}; do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$APP_PORT/login.html" 2>/dev/null || true)"
  if [ "$code" = "200" ]; then healthy=1; break; fi
  sleep 0.25
done
[ "$healthy" = 1 ] || fail "open-mode installed app did not become healthy"
curl -fsS "http://127.0.0.1:$APP_PORT/api/setup/status" >"$WORK/setup-status-open.json" \
  || fail "open-mode setup status request failed"
"$TEST_NODE_BIN" -e '
  const fs = require("node:fs");
  const s = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  if (s.needsSetup !== true || s.setupMode !== "open" || s.setupRequiresCode !== false) process.exit(1);
' "$WORK/setup-status-open.json" || fail "unexpected open-mode setup status"
if grep -q 'First-run setup code:' "$WORK/app-open.log"; then
  fail "open-mode app printed a setup code"
fi
grep -q 'Open http://127.0.0.1:' "$WORK/app-open.log" || fail "open-mode app did not print open login hint"
kill -TERM "$APP_PID"
wait "$APP_PID"
APP_PID=""
FAKE_DOCKER_PID="$WORK/fake-docker.pid"
pass "installed app starts in open setup mode without printing a setup code"

echo "== Docker-mode flow with a fake Docker CLI (no real container) =="
mkdir -p "$WORK/bin"
cat >"$WORK/bin/docker" <<'FAKE_DOCKER'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$FAKE_DOCKER_LOG"
cmd="${1:-}"
[ "$#" -gt 0 ] && shift
case "$cmd" in
  build|info)
    exit 0
    ;;
  container)
    [ -f "$FAKE_DOCKER_STATE" ] && exit 0
    exit 1
    ;;
  rm)
    if [ -f "$FAKE_DOCKER_PID" ]; then
      kill -TERM "$(cat "$FAKE_DOCKER_PID" 2>/dev/null)" 2>/dev/null || true
      rm -f -- "$FAKE_DOCKER_PID"
    fi
    rm -f -- "$FAKE_DOCKER_STATE"
    exit 0
    ;;
  run)
    bind=""
    host_port=""
    while [ "$#" -gt 0 ]; do
      if [ "$1" = "-p" ]; then
        spec="$2"
        shift 2
        case "$spec" in
          *:4100) IFS=: read -r bind host_port _ <<<"$spec" ;;
        esac
      else
        shift
      fi
    done
    if [ -f "$FAKE_DOCKER_PID" ]; then
      kill -TERM "$(cat "$FAKE_DOCKER_PID" 2>/dev/null)" 2>/dev/null || true
    fi
    "$FAKE_DOCKER_NODE" -e '
      const http = require("node:http");
      const port = Number(process.argv[1]);
      const bind = process.argv[2];
      const host = bind === "127.0.0.1" ? "127.0.0.1" : "0.0.0.0";
      http.createServer((req, res) => { res.writeHead(200); res.end("ok"); }).listen(port, host);
    ' "$host_port" "$bind" >/dev/null 2>&1 &
    echo "$!" >"$FAKE_DOCKER_PID"
    : >"$FAKE_DOCKER_STATE"
    exit 0
    ;;
  *)
    exit 0
    ;;
esac
FAKE_DOCKER
chmod +x "$WORK/bin/docker"
FAKE_DOCKER_LOG="$WORK/docker.log"
FAKE_DOCKER_STATE="$WORK/docker.state"
export FAKE_DOCKER_LOG FAKE_DOCKER_STATE FAKE_DOCKER_PID FAKE_DOCKER_NODE="$TEST_NODE_BIN"
ROOT3="$WORK/root3"
ENV3="$ROOT3/etc/terminal-panel/terminal-panel.env"
PATH="$WORK/bin:$PATH" TERMINAL_INSTALL_TEST_ROOT="$ROOT3" \
  bash "$INSTALLER" --mode docker --source-dir "$ROOT" --public-host 203.0.113.12 \
  --panel-port 14200 --xray-port 25555 --xray-public-port 26555 --bind 127.0.0.1 \
  >"$WORK/docker1.out" 2>"$WORK/docker1.err"
grep -q '^TERMINAL Panel installed successfully (mode: docker)\.' "$WORK/docker1.out" \
  || fail "Docker summary missing"
grep -qx 'PORT=4100' "$ENV3" || fail "Docker in-container port is not 4100"
grep -qx 'TERMINAL_HOST=0.0.0.0' "$ENV3" || fail "Docker in-container bind is not 0.0.0.0"
grep -qx 'TERMINAL_DATA_DIR=/data' "$ENV3" || fail "Docker data dir is not /data"
grep -qx '# TERMINAL_INSTALL_MODE=docker' "$ENV3" || fail "Docker mode metadata missing"
grep -qx '# TERMINAL_INSTALL_PANEL_PORT=14200' "$ENV3" || fail "Docker host port metadata missing"
grep -qx 'TERMINAL_LOCAL_XRAY_PORT=25555' "$ENV3" || fail "Docker internal Xray port missing"
grep -qx 'TERMINAL_LOCAL_PUBLIC_PORT=26555' "$ENV3" || fail "Docker public Xray port missing"
grep -q -- '-p 127.0.0.1:14200:4100' "$WORK/docker.log" || fail "Docker panel port mapping wrong"
grep -q -- '-p 26555:25555/tcp' "$WORK/docker.log" || fail "Docker Xray port mapping wrong"
grep -q -- '-v terminal-panel-data:/data' "$WORK/docker.log" || fail "Docker volume mapping missing"
grep -q -- "--env-file $ENV3" "$WORK/docker.log" || fail "Docker env-file flag missing"
grep -q 'http://127.0.0.1:14200/login.html (localhost only)' "$WORK/docker1.out" \
  || fail "Docker summary URL wrong"
cp -p -- "$ENV3" "$WORK/docker-env.first"
PATH="$WORK/bin:$PATH" TERMINAL_INSTALL_TEST_ROOT="$ROOT3" \
  bash "$INSTALLER" --source-dir "$ROOT" \
  >"$WORK/docker2.out" 2>"$WORK/docker2.err"
cmp -s "$ENV3" "$WORK/docker-env.first" || fail "Docker re-run changed the env file"
grep -q 'Installation mode: docker' "$WORK/docker2.out" || fail "auto re-run did not keep existing Docker mode"
grep -q 'Existing configuration kept' "$WORK/docker2.out" || fail "Docker re-run did not keep config"
grep -qx -- 'rm -f terminal-panel' "$WORK/docker.log" || fail "Docker re-run did not replace container"
if PATH="$WORK/bin:$PATH" TERMINAL_INSTALL_TEST_ROOT="$ROOT3" \
  bash "$INSTALLER" --mode systemd --source-dir "$ROOT" >"$WORK/docker-mode.out" 2>&1; then
  fail "Docker to systemd mode switch should fail"
fi
grep -q "uses mode 'docker'" "$WORK/docker-mode.out" || fail "Docker mode mismatch message missing"
pass "Docker mode config, mappings, health check, replacement and preservation (fake docker)"

echo "== source archive layout test =="
mkdir -p "$WORK/src/terminal-panel-main"
cp -a "$ROOT/panel" "$WORK/src/terminal-panel-main/panel"
rm -rf -- "$WORK/src/terminal-panel-main/panel/node_modules" \
  "$WORK/src/terminal-panel-main/panel/data" "$WORK/src/terminal-panel-main/panel/test" \
  "$WORK/src/terminal-panel-main/panel/screenshots" "$WORK/src/terminal-panel-main/panel/preview"
for f in terminal-logo.webp Dockerfile docker-entrypoint.sh compose.yaml VERSION LICENSE; do
  cp -a "$ROOT/$f" "$WORK/src/terminal-panel-main/$f"
done
printf 'unrelated root file\n' >"$WORK/src/terminal-panel-main/junk-only.txt"
mkdir -p "$WORK/src/terminal-panel-main/junk-dir"
printf 'unrelated nested file\n' >"$WORK/src/terminal-panel-main/junk-dir/blob.bin"
tar -czf "$WORK/source.tar.gz" -C "$WORK/src" terminal-panel-main
ROOT2="$WORK/root2"
run_install "$ROOT2" "$WORK/install3.out" "$WORK/install3.err" \
  --source-url "file://$WORK/source.tar.gz" --public-host 203.0.113.11 \
  --panel-port 14100 --xray-port 24444 --xray-public-port 25444
check_install_root "$ROOT2" "$WORK/install3.out" "$WORK/install3.err" 203.0.113.11 14100 24444 25444
ENV2="$ROOT2/etc/terminal-panel/terminal-panel.env"
grep -qx 'TERMINAL_LOCAL_PUBLIC_HOST=203.0.113.11' "$ENV2" || fail "archive public host incorrect"
grep -qx 'PORT=14100' "$ENV2" || fail "custom panel port missing"
grep -qx 'TERMINAL_LOCAL_XRAY_PORT=24444' "$ENV2" || fail "custom Xray port missing"
grep -qx 'TERMINAL_LOCAL_PUBLIC_PORT=25444' "$ENV2" || fail "custom public Xray port missing"
[ -f "$ROOT2/opt/terminal-panel/app/panel/lib/app.js" ] || fail "nested panel files missing"
[ -f "$ROOT2/opt/terminal-panel/app/Dockerfile" ] || fail "Dockerfile missing from archive install"
[ ! -e "$ROOT2/opt/terminal-panel/app/junk-only.txt" ] || fail "unrelated root file was extracted"
[ ! -e "$ROOT2/opt/terminal-panel/app/junk-dir" ] || fail "unrelated nested directory was extracted"
pass "archive extraction selects only panel/support files and applies custom ports"

echo "INSTALL TEST PASSED"
