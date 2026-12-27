#!/usr/bin/env bash
# TERMINAL Panel — official VPS installer (Linux with systemd, or Docker).
#
# Official one-command install (after reviewing this script):
#   curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh | sudo bash
#
# Safer review-first install:
#   curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
#   less install.sh
#   sudo bash install.sh
#
# The installer downloads the panel source, installs a pinned Node.js runtime (systemd mode)
# or builds the Docker image (Docker mode), creates a root-only environment file with a random
# master key, enables the local Xray node with automatic VLESS + REALITY setup, and starts the
# service. It never modifies firewall rules, never deletes data, and never creates a default
# admin account. The first-run setup code is printed only in the panel's own service logs.
set -Eeuo pipefail

REPO_SLUG="terminal-rty/terminal-panel"
DEFAULT_SOURCE_URL="https://github.com/${REPO_SLUG}/archive/refs/heads/main.tar.gz"
NODE_VERSION="22.13.1"
SERVICE_NAME="terminal-panel"
SERVICE_USER="terminal-panel"
DOCKER_CONTAINER="terminal-panel"
DOCKER_IMAGE="terminal-panel:local"
DOCKER_VOLUME="terminal-panel-data"

MODE="auto"
SETUP_MODE="token"
PUBLIC_HOST=""
PANEL_PORT="4100"
BIND_ADDRESS="0.0.0.0"
XRAY_PORT="24443"
XRAY_PUBLIC_PORT=""
PUBLIC_URL=""
SOURCE_DIR=""
SOURCE_URL="${TERMINAL_INSTALL_SOURCE_URL:-$DEFAULT_SOURCE_URL}"
CONFIG_OPTION_SET=0

TEST_MODE=0
ROOT_PREFIX=""
if [ -n "${TERMINAL_INSTALL_TEST_ROOT:-}" ]; then
  TEST_MODE=1
  ROOT_PREFIX="${TERMINAL_INSTALL_TEST_ROOT%/}"
  if [ -z "$ROOT_PREFIX" ] || [[ "$ROOT_PREFIX" != /* ]] || [[ "$ROOT_PREFIX" == *..* ]]; then
    echo "TERMINAL_INSTALL_TEST_ROOT must be an absolute path without '..'." >&2
    exit 2
  fi
fi

APP_ROOT="${ROOT_PREFIX}/opt/terminal-panel"
APP_DIR="${APP_ROOT}/app"
NODE_DIR="${APP_ROOT}/runtime/node"
CONFIG_DIR="${ROOT_PREFIX}/etc/terminal-panel"
ENV_FILE="${CONFIG_DIR}/terminal-panel.env"
UNIT_DIR="${ROOT_PREFIX}/etc/systemd/system"
UNIT_FILE="${UNIT_DIR}/${SERVICE_NAME}.service"
DATA_DIR="${ROOT_PREFIX}/var/lib/terminal-panel"

STAGE=""
ENV_TMP=""
NODE_BIN=""

log() { printf '[terminal-panel] %s\n' "$*"; }
warn() { printf '[terminal-panel] WARNING: %s\n' "$*" >&2; }
fail() { printf '[terminal-panel] ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'USAGE'
TERMINAL Panel VPS installer

Usage (normal install):
  curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh \
    | sudo bash -s -- [options]

Review first instead:
  curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
  less install.sh
  sudo bash install.sh [options]

Options:
  --public-host HOST     Public IP or hostname used in VLESS links (auto-detected if omitted)
  --panel-port PORT      Panel HTTP port (default: 4100; must be 1024-65535)
  --xray-port PORT       Local Xray VLESS+REALITY TCP port (default: 24443; 1024-65535)
  --xray-public-port P   Public port if different from --xray-port (default: same)
  --bind ADDRESS         Panel bind address (default: 0.0.0.0; use 127.0.0.1 behind HTTPS proxy)
  --public-url URL       Public HTTPS base URL for links, e.g. https://panel.example.com
  --setup-mode MODE      First-run setup: token or open (default: token)
  --mode MODE            auto, systemd, or docker (default: auto; prefers systemd on a VPS)
  --source-dir DIR       Install from a local repository checkout instead of GitHub
  --source-url URL       Override the source archive URL (advanced/mirror use)
  -h, --help             Show this help

Environment:
  TERMINAL_INSTALL_SOURCE_URL  Override source archive URL

The installer is idempotent: re-running updates the application while preserving the existing
configuration file and data. It does not open or change firewall rules. Open the displayed
panel and Xray TCP ports in the VPS firewall and provider security group yourself.
USAGE
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --mode) [ "$#" -ge 2 ] || fail "--mode needs a value"; MODE="$2"; shift 2 ;;
    --public-host) [ "$#" -ge 2 ] || fail "--public-host needs a value"; PUBLIC_HOST="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --panel-port) [ "$#" -ge 2 ] || fail "--panel-port needs a value"; PANEL_PORT="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --xray-port) [ "$#" -ge 2 ] || fail "--xray-port needs a value"; XRAY_PORT="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --xray-public-port) [ "$#" -ge 2 ] || fail "--xray-public-port needs a value"; XRAY_PUBLIC_PORT="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --bind) [ "$#" -ge 2 ] || fail "--bind needs a value"; BIND_ADDRESS="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --public-url) [ "$#" -ge 2 ] || fail "--public-url needs a value"; PUBLIC_URL="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --setup-mode) [ "$#" -ge 2 ] || fail "--setup-mode needs a value"; SETUP_MODE="$2"; CONFIG_OPTION_SET=1; shift 2 ;;
    --source-dir) [ "$#" -ge 2 ] || fail "--source-dir needs a value"; SOURCE_DIR="$2"; shift 2 ;;
    --source-url) [ "$#" -ge 2 ] || fail "--source-url needs a value"; SOURCE_URL="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) fail "Unknown option: $1 (use --help)" ;;
  esac
done

XRAY_PUBLIC_PORT="${XRAY_PUBLIC_PORT:-$XRAY_PORT}"

valid_port() {
  local port="$1"
  [[ "$port" =~ ^[0-9]+$ ]] || return 1
  [ "${#port}" -le 5 ] || return 1
  [ "$port" -ge 1024 ] && [ "$port" -le 65535 ]
}

valid_ipv4() {
  local ip="$1" octet
  [[ "$ip" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || return 1
  local IFS=.
  for octet in $ip; do
    [ "$octet" -ge 0 ] && [ "$octet" -le 255 ] || return 1
  done
}

valid_host() {
  local host="$1"
  [ -n "$host" ] && [ "${#host}" -le 253 ] || return 1
  if valid_ipv4 "$host"; then return 0; fi
  [[ "$host" =~ ^[0-9.]+$ ]] && return 1
  [[ "$host" =~ ^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$ ]] || return 1
  [[ "$host" != *..* ]]
}

valid_public_url() {
  local url="$1" rest host port
  [[ "$url" =~ ^https?://[^[:space:]/?#@]+$ ]] || return 1
  rest="${url#http://}"
  rest="${rest#https://}"
  if [[ "$rest" == *:* ]]; then
    host="${rest%:*}"
    port="${rest##*:}"
    [[ "$port" =~ ^[0-9]+$ ]] || return 1
    { [ "$port" -eq 80 ] || [ "$port" -eq 443 ] || valid_port "$port"; } || return 1
    valid_host "$host" || return 1
  else
    valid_host "$rest" || return 1
  fi
}

case "$MODE" in
  auto|systemd|docker) ;;
  *) fail "--mode must be auto, systemd, or docker" ;;
esac
case "$SETUP_MODE" in
  token|open) ;;
  *) fail "--setup-mode must be token or open" ;;
esac
valid_port "$PANEL_PORT" || fail "--panel-port must be between 1024 and 65535"
valid_port "$XRAY_PORT" || fail "--xray-port must be between 1024 and 65535"
valid_port "$XRAY_PUBLIC_PORT" || fail "--xray-public-port must be between 1024 and 65535"
[ "$PANEL_PORT" != "$XRAY_PORT" ] || fail "--panel-port and --xray-port must be different"
[ "$PANEL_PORT" != "10085" ] && [ "$XRAY_PORT" != "10085" ] || fail "Port 10085 is reserved for the local Xray stats API"
valid_ipv4 "$BIND_ADDRESS" || fail "--bind must be an IPv4 address (for example 0.0.0.0 or 127.0.0.1)"
if [ -n "$PUBLIC_HOST" ]; then
  valid_host "$PUBLIC_HOST" || fail "--public-host must be a valid IP address or hostname"
fi
if [ -n "$PUBLIC_URL" ]; then
  PUBLIC_URL="${PUBLIC_URL%/}"
  valid_public_url "$PUBLIC_URL" || fail "--public-url must look like https://panel.example.com (no path, query, or trailing slash)"
fi
if [ -n "$SOURCE_DIR" ]; then
  [ -d "$SOURCE_DIR" ] || fail "--source-dir does not exist: $SOURCE_DIR"
  [ -f "$SOURCE_DIR/panel/server.js" ] || fail "--source-dir does not look like a TERMINAL Panel checkout"
fi
if [ "$TEST_MODE" = 0 ]; then
  [[ "$SOURCE_URL" == https://* ]] || fail "--source-url must be an https:// URL"
else
  [[ "$SOURCE_URL" == https://* || "$SOURCE_URL" == file://* ]] || fail "test --source-url must be https:// or file://"
fi

if [ "$(id -u)" -ne 0 ]; then
  fail "Run as root (for example: sudo bash install.sh)"
fi

resolve_mode() {
  if [ "$MODE" = "auto" ] && [ -f "$ENV_FILE" ]; then
    local existing_mode
    existing_mode="$(env_meta_get TERMINAL_INSTALL_MODE || true)"
    if [ "$existing_mode" = "systemd" ] || [ "$existing_mode" = "docker" ]; then
      MODE="$existing_mode"
    fi
  fi
  if [ "$MODE" = "auto" ]; then
    if [ "$TEST_MODE" = 0 ] && [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
      MODE="systemd"
    elif command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
      MODE="docker"
    elif [ "$TEST_MODE" = 1 ]; then
      MODE="systemd"
    else
      fail "Neither systemd nor a running Docker daemon was found. Use a Linux VPS with systemd or install Docker first."
    fi
  fi
  if [ "$TEST_MODE" = 0 ]; then
    if [ "$MODE" = "systemd" ]; then
      [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1 \
        || fail "systemd is required for --mode systemd"
    else
      command -v docker >/dev/null 2>&1 \
        || fail "Docker is not installed. Install Docker Engine first or use --mode systemd."
      docker info >/dev/null 2>&1 \
        || fail "Docker daemon is not reachable. Start Docker first or use --mode systemd."
    fi
  fi
  log "Installation mode: $MODE"
}

install_packages() {
  [ "$#" -gt 0 ] || return 0
  [ "$TEST_MODE" = 1 ] && return 0
  log "Installing required packages: $*"
  if command -v apt-get >/dev/null 2>&1; then
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends "$@"
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y -q "$@"
  elif command -v yum >/dev/null 2>&1; then
    yum install -y -q "$@"
  else
    fail "Missing packages ($*) and no supported package manager (apt-get/dnf/yum) was found"
  fi
}

ensure_prereqs() {
  if [ "$TEST_MODE" = 1 ]; then return 0; fi
  local pkgs="" cmd
  add_pkg() {
    case " $pkgs " in
      *" $1 "*) ;;
      *) pkgs="${pkgs}${pkgs:+ }$1" ;;
    esac
  }
  for cmd in curl tar gzip base64 sha256sum head tr install mktemp awk sed grep cp mv rm mkdir chmod chown wc dirname id sleep uname; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
      case "$cmd" in
        base64|sha256sum|head|tr|install|mktemp|cp|mv|rm|mkdir|chmod|chown|wc|dirname|id|sleep|uname) add_pkg coreutils ;;
        awk) add_pkg gawk ;;
        *) add_pkg "$cmd" ;;
      esac
    fi
  done
  if [ "$MODE" = "systemd" ]; then
    command -v unzip >/dev/null 2>&1 || add_pkg unzip
    if ! command -v useradd >/dev/null 2>&1 || ! command -v groupadd >/dev/null 2>&1; then
      if command -v apt-get >/dev/null 2>&1; then add_pkg passwd; else add_pkg shadow-utils; fi
    fi
  fi
  [ -d /etc/ssl/certs ] || add_pkg ca-certificates
  if [ -n "$pkgs" ]; then
    # shellcheck disable=SC2086
    install_packages $pkgs
  fi
  for cmd in curl tar gzip base64 sha256sum head tr install mktemp awk sed grep cp mv rm mkdir chmod chown wc dirname id sleep uname; do
    command -v "$cmd" >/dev/null 2>&1 || fail "Required command is missing: $cmd"
  done
  if [ "$MODE" = "systemd" ]; then
    [ "$(command -v unzip || true)" ] || fail "Required command is missing: unzip"
    [ "$(command -v useradd || true)" ] || fail "Required command is missing: useradd"
    [ "$(command -v groupadd || true)" ] || fail "Required command is missing: groupadd"
  fi
}

cleanup() {
  if [ -n "${STAGE:-}" ] && [ -d "$STAGE" ]; then rm -rf -- "$STAGE"; fi
  if [ -n "${ENV_TMP:-}" ] && [ -f "$ENV_TMP" ]; then rm -f -- "$ENV_TMP"; fi
}
trap cleanup EXIT

env_get() {
  awk -v key="$1" 'BEGIN { p = key "=" } index($0, p) == 1 { print substr($0, length(p) + 1); exit }' "$ENV_FILE"
}

env_meta_get() {
  awk -v key="$1" 'BEGIN { p = "# " key "=" } index($0, p) == 1 { print substr($0, length(p) + 1); exit }' "$ENV_FILE"
}

resolve_mode
ensure_prereqs

if [ -f "$ENV_FILE" ]; then
  existing_mode="$(env_meta_get TERMINAL_INSTALL_MODE || true)"
  if [ -n "$existing_mode" ] && [ "$existing_mode" != "$MODE" ]; then
    fail "Existing installation at $ENV_FILE uses mode '$existing_mode', not '$MODE'. Back up data and remove $CONFIG_DIR before switching modes."
  fi
fi

detect_public_host() {
  local url host
  for url in https://api.ipify.org https://ifconfig.me/ip https://icanhazip.com; do
    host="$(curl -4 -fsS --max-time 6 --connect-timeout 4 "$url" 2>/dev/null | tr -d '[:space:]' || true)"
    if valid_host "$host"; then printf '%s' "$host"; return 0; fi
  done
  return 1
}

prepare_source() {
  mkdir -p "$APP_ROOT"
  chmod 755 "$APP_ROOT"
  STAGE="$(mktemp -d "${APP_ROOT}/.stage.XXXXXX")"
  mkdir -p "$STAGE/app"
  if [ -n "$SOURCE_DIR" ]; then
    cp -a "$SOURCE_DIR/panel" "$STAGE/app/panel"
    local f
    for f in terminal-logo.webp Dockerfile docker-entrypoint.sh compose.yaml VERSION LICENSE; do
      if [ -f "$SOURCE_DIR/$f" ]; then cp -a "$SOURCE_DIR/$f" "$STAGE/app/$f"; fi
    done
  else
    local archive="$STAGE/source.tar.gz"
    log "Downloading TERMINAL Panel source..."
    curl -fsSL --retry 3 --connect-timeout 15 --max-time 300 -o "$archive" "$SOURCE_URL" \
      || fail "Could not download source archive from $SOURCE_URL"
    if ! tar --wildcards --no-anchored --strip-components=1 -xzf "$archive" -C "$STAGE/app" \
      '*/panel/*' '*/terminal-logo.webp' '*/Dockerfile' '*/docker-entrypoint.sh' \
      '*/compose.yaml' '*/VERSION' '*/LICENSE' >/dev/null 2>&1; then
      fail "Could not extract TERMINAL Panel source archive"
    fi
    rm -f -- "$archive"
  fi
  rm -rf -- "$STAGE/app/panel/node_modules" "$STAGE/app/panel/data" \
    "$STAGE/app/panel/test" "$STAGE/app/panel/screenshots" "$STAGE/app/panel/preview"
  rm -f -- "$STAGE/app/panel/.env" "$STAGE/app/panel/.env".*
  [ -f "$STAGE/app/panel/server.js" ] || fail "Source is missing panel/server.js"
  [ -f "$STAGE/app/panel/package.json" ] || fail "Source is missing panel/package.json"
  [ -f "$STAGE/app/panel/package-lock.json" ] || fail "Source is missing panel/package-lock.json"
  [ -f "$STAGE/app/terminal-logo.webp" ] || fail "Source is missing terminal-logo.webp"
  if [ "$MODE" = "docker" ]; then
    [ -f "$STAGE/app/Dockerfile" ] || fail "Source is missing Dockerfile"
    [ -f "$STAGE/app/docker-entrypoint.sh" ] || fail "Source is missing docker-entrypoint.sh"
  fi
  log "Source prepared"
}

node_version_ok() {
  local bin="$1" version major minor
  [ -x "$bin" ] || return 1
  version="$("$bin" --version 2>/dev/null | sed 's/^v//' || true)"
  [[ "$version" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+) ]] || return 1
  major="${BASH_REMATCH[1]}"
  minor="${BASH_REMATCH[2]}"
  [ "$major" -gt 22 ] || { [ "$major" -eq 22 ] && [ "$minor" -ge 13 ]; }
}

install_node_runtime() {
  if node_version_ok "$NODE_DIR/bin/node"; then
    NODE_BIN="$NODE_DIR/bin/node"
    log "Reusing Node.js runtime at $NODE_DIR"
    return 0
  fi
  local arch asset
  arch="$(uname -m)"
  case "$arch" in
    x86_64|amd64) asset="x64" ;;
    aarch64|arm64) asset="arm64" ;;
    armv7l) asset="armv7l" ;;
    *) fail "Unsupported CPU architecture for Node.js runtime: $arch" ;;
  esac
  local tarball="node-v${NODE_VERSION}-linux-${asset}.tar.gz"
  local base="https://nodejs.org/dist/v${NODE_VERSION}"
  log "Installing Node.js v${NODE_VERSION} (${asset}) runtime..."
  curl -fsSL --retry 3 --connect-timeout 15 --max-time 300 -o "$STAGE/$tarball" "$base/$tarball" \
    || fail "Could not download Node.js runtime"
  curl -fsSL --retry 3 --connect-timeout 15 --max-time 60 -o "$STAGE/SHASUMS256.txt" "$base/SHASUMS256.txt" \
    || fail "Could not download Node.js checksum file"
  local expected actual
  expected="$(awk -v f="$tarball" '$2 == f { print tolower($1); exit }' "$STAGE/SHASUMS256.txt")"
  [[ "$expected" =~ ^[0-9a-f]{64}$ ]] || fail "Node.js checksum entry is missing"
  actual="$(sha256sum "$STAGE/$tarball" | awk '{ print tolower($1) }')"
  [ "$expected" = "$actual" ] || fail "Node.js checksum verification failed"
  mkdir -p "$STAGE/node" "$APP_ROOT/runtime"
  tar -xzf "$STAGE/$tarball" -C "$STAGE/node" --strip-components=1 \
    || fail "Could not extract Node.js runtime"
  [ -x "$STAGE/node/bin/node" ] || fail "Extracted Node.js runtime is incomplete"
  rm -f -- "$STAGE/$tarball" "$STAGE/SHASUMS256.txt"
  chown -R root:root "$STAGE/node"
  chmod -R u=rwX,go=rX "$STAGE/node"
  if [ -d "$NODE_DIR" ]; then
    local old="${NODE_DIR}.old.$$"
    rm -rf -- "$old"
    mv "$NODE_DIR" "$old"
    if mv "$STAGE/node" "$NODE_DIR"; then rm -rf -- "$old"; else mv "$old" "$NODE_DIR"; fail "Could not install Node.js runtime"; fi
  else
    mv "$STAGE/node" "$NODE_DIR"
  fi
  chmod 755 "$APP_ROOT" "$APP_ROOT/runtime"
  NODE_BIN="$NODE_DIR/bin/node"
  log "Node.js runtime ready"
}

install_node_dependencies() {
  local node_dir npm_bin
  node_dir="$(dirname "$NODE_BIN")"
  npm_bin="$node_dir/npm"
  [ -x "$npm_bin" ] || fail "npm was not found next to Node.js"
  log "Installing pinned production dependencies..."
  mkdir -p "$STAGE/npm-cache"
  (
    cd "$STAGE/app/panel"
    PATH="$node_dir:$PATH" NPM_CONFIG_CACHE="$STAGE/npm-cache" NPM_CONFIG_UPDATE_NOTIFIER=false \
      "$npm_bin" ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error
  ) || fail "Dependency installation failed"
  [ -d "$STAGE/app/panel/node_modules/ssh2" ] || fail "Production dependencies are incomplete"
}

install_app_dir() {
  chown -R root:root "$STAGE/app"
  chmod -R u=rwX,go=rX "$STAGE/app"
  if [ -d "$APP_DIR" ]; then
    local old="${APP_DIR}.old.$$"
    rm -rf -- "$old"
    mv "$APP_DIR" "$old"
    if mv "$STAGE/app" "$APP_DIR"; then
      rm -rf -- "$old"
    else
      mv "$old" "$APP_DIR"
      fail "Could not install application files"
    fi
  else
    mv "$STAGE/app" "$APP_DIR"
  fi
  chmod 755 "$APP_DIR"
  log "Application files installed at $APP_DIR"
}

generate_master_key() {
  local key bytes
  key="$(head -c 32 /dev/urandom | base64 | tr -d '\n')"
  [ "${#key}" -eq 44 ] || fail "Could not generate master key"
  bytes="$(printf '%s' "$key" | base64 -d 2>/dev/null | wc -c | tr -d ' ')"
  [ "$bytes" = "32" ] || fail "Generated master key has an invalid length"
  printf '%s' "$key"
}

write_env_file() {
  mkdir -p "$CONFIG_DIR"
  chmod 755 "$CONFIG_DIR"
  local key
  key="$(generate_master_key)"
  ENV_TMP="$(mktemp "${CONFIG_DIR}/.terminal-panel.env.XXXXXX")"
  (
    umask 077
    {
      printf '# TERMINAL Panel environment — generated by install.sh. Keep private (root-only).\n'
      printf '# TERMINAL_INSTALL_MODE=%s\n' "$MODE"
      printf '# TERMINAL_INSTALL_PANEL_PORT=%s\n' "$PANEL_PORT"
      printf '# TERMINAL_INSTALL_PANEL_BIND=%s\n' "$BIND_ADDRESS"
      printf '# TERMINAL_INSTALL_XRAY_PUBLIC_PORT=%s\n' "$XRAY_PUBLIC_PORT"
      printf 'NODE_ENV=production\n'
      if [ "$MODE" = "docker" ]; then
        printf 'PORT=4100\n'
        printf 'TERMINAL_HOST=0.0.0.0\n'
        printf 'TERMINAL_DATA_DIR=/data\n'
      else
        printf 'PORT=%s\n' "$PANEL_PORT"
        printf 'TERMINAL_HOST=%s\n' "$BIND_ADDRESS"
        printf 'TERMINAL_DATA_DIR=%s\n' "$DATA_DIR"
      fi
      printf 'TERMINAL_MASTER_KEY=%s\n' "$key"
      printf 'TERMINAL_SETUP_MODE=%s\n' "$SETUP_MODE"
      printf 'TERMINAL_LOCAL_XRAY=1\n'
      printf 'TERMINAL_LOCAL_XRAY_PORT=%s\n' "$XRAY_PORT"
      printf 'TERMINAL_LOCAL_XRAY_AUTO=1\n'
      printf 'TERMINAL_LOCAL_PUBLIC_HOST=%s\n' "$PUBLIC_HOST"
      printf 'TERMINAL_LOCAL_PUBLIC_PORT=%s\n' "$XRAY_PUBLIC_PORT"
      if [ -n "$PUBLIC_URL" ]; then
        printf 'TERMINAL_PUBLIC_URL=%s\n' "$PUBLIC_URL"
      fi
    } > "$ENV_TMP"
  )
  chown root:root "$ENV_TMP"
  chmod 600 "$ENV_TMP"
  mv -f -- "$ENV_TMP" "$ENV_FILE"
  ENV_TMP=""
  log "Configuration written to $ENV_FILE (root-only)"
}

load_existing_config() {
  local v
  if [ "$MODE" = "systemd" ]; then
    v="$(env_get PORT || true)"
    [ -n "$v" ] && PANEL_PORT="$v"
    v="$(env_get TERMINAL_HOST || true)"
    [ -n "$v" ] && BIND_ADDRESS="$v"
  else
    # Docker keeps a fixed in-container port; the host mapping is stored as metadata.
    v="$(env_meta_get TERMINAL_INSTALL_PANEL_PORT || true)"
    [ -n "$v" ] && PANEL_PORT="$v"
    v="$(env_meta_get TERMINAL_INSTALL_PANEL_BIND || true)"
    [ -n "$v" ] && BIND_ADDRESS="$v"
  fi
  v="$(env_get TERMINAL_LOCAL_PUBLIC_PORT || true)"
  if [ -z "$v" ]; then v="$(env_meta_get TERMINAL_INSTALL_XRAY_PUBLIC_PORT || true)"; fi
  [ -n "$v" ] && XRAY_PUBLIC_PORT="$v"
  v="$(env_get TERMINAL_LOCAL_XRAY_PORT || true)"
  [ -n "$v" ] && XRAY_PORT="$v"
  v="$(env_get TERMINAL_LOCAL_PUBLIC_HOST || true)"
  [ -n "$v" ] && PUBLIC_HOST="$v"
  v="$(env_get TERMINAL_PUBLIC_URL || true)"
  PUBLIC_URL="$v"
  v="$(env_get TERMINAL_SETUP_MODE || true)"
  [ -n "$v" ] && SETUP_MODE="$v"
  valid_port "$PANEL_PORT" || fail "Existing configuration has an invalid panel port"
  valid_port "$XRAY_PORT" || fail "Existing configuration has an invalid Xray port"
  valid_port "$XRAY_PUBLIC_PORT" || fail "Existing configuration has an invalid public Xray port"
  valid_ipv4 "$BIND_ADDRESS" || fail "Existing configuration has an invalid bind address"
  valid_host "$PUBLIC_HOST" || fail "Existing configuration is missing a valid TERMINAL_LOCAL_PUBLIC_HOST"
  if [ -n "$PUBLIC_URL" ]; then
    PUBLIC_URL="${PUBLIC_URL%/}"
    valid_public_url "$PUBLIC_URL" || fail "Existing configuration has an invalid TERMINAL_PUBLIC_URL"
  fi
  case "$SETUP_MODE" in
    token|open) ;;
    *) fail "Existing configuration has an invalid TERMINAL_SETUP_MODE" ;;
  esac
  [ "$PANEL_PORT" != "$XRAY_PORT" ] || fail "Existing configuration uses the same panel and Xray port"
  [ "$PANEL_PORT" != "$XRAY_PUBLIC_PORT" ] || fail "Existing configuration uses the same panel and public Xray port"
  chown root:root "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  log "Existing configuration kept at $ENV_FILE"
}

ensure_config() {
  if [ "$CONFIG_EXISTS" = 0 ]; then
    write_env_file
  fi
}

setup_systemd_user_and_data() {
  if [ "$TEST_MODE" = 0 ]; then
    if command -v getent >/dev/null 2>&1; then
      if ! getent group "$SERVICE_USER" >/dev/null 2>&1; then
        groupadd --system "$SERVICE_USER"
      fi
    elif ! grep -q "^${SERVICE_USER}:" /etc/group 2>/dev/null; then
      groupadd --system "$SERVICE_USER"
    fi
    if ! id -u "$SERVICE_USER" >/dev/null 2>&1; then
      useradd --system --gid "$SERVICE_USER" --home-dir /var/lib/terminal-panel \
        --shell "$(command -v nologin || echo /bin/false)" "$SERVICE_USER"
    fi
  fi
  mkdir -p "$DATA_DIR"
  chmod 700 "$DATA_DIR"
  if [ "$TEST_MODE" = 0 ]; then
    chown "$SERVICE_USER:$SERVICE_USER" "$DATA_DIR"
  fi
}

write_systemd_unit() {
  mkdir -p "$UNIT_DIR"
  local tmp="${UNIT_FILE}.tmp.$$"
  cat > "$tmp" <<EOF
[Unit]
Description=TERMINAL Panel
Documentation=https://github.com/${REPO_SLUG}
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${SERVICE_USER}
Group=${SERVICE_USER}
WorkingDirectory=${APP_DIR}/panel
EnvironmentFile=${ENV_FILE}
ExecStart=${NODE_BIN} ${APP_DIR}/panel/server.js
Restart=on-failure
RestartSec=3
TimeoutStopSec=20
KillMode=control-group
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=${DATA_DIR}
UMask=0077

[Install]
WantedBy=multi-user.target
EOF
  chown root:root "$tmp"
  chmod 644 "$tmp"
  mv -f -- "$tmp" "$UNIT_FILE"
}

health_host() {
  case "$BIND_ADDRESS" in
    0.0.0.0|127.0.0.1) printf '%s' "127.0.0.1" ;;
    *) printf '%s' "$BIND_ADDRESS" ;;
  esac
}

wait_for_health() {
  local host url code
  host="$(health_host)"
  url="http://${host}:${PANEL_PORT}/login.html"
  log "Waiting for panel health check..."
  for _ in {1..30}; do
    code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 2 "$url" 2>/dev/null || true)"
    if [ "$code" = "200" ]; then
      return 0
    fi
    sleep 1
  done
  return 1
}

print_summary() {
  local panel_url log_cmd data_desc firewall_note setup_help
  if [ -n "$PUBLIC_URL" ]; then
    panel_url="${PUBLIC_URL}/login.html"
  elif [ "$BIND_ADDRESS" = "127.0.0.1" ]; then
    panel_url="http://127.0.0.1:${PANEL_PORT}/login.html (localhost only)"
  else
    panel_url="http://${PUBLIC_HOST}:${PANEL_PORT}/login.html"
  fi
  if [ "$MODE" = "systemd" ]; then
    log_cmd="journalctl -u ${SERVICE_NAME} -n 100 --no-pager | grep -F \"First-run setup code\""
    data_desc="host directory ${DATA_DIR} (mode 700, service user ${SERVICE_USER})"
  else
    log_cmd="docker logs ${DOCKER_CONTAINER} 2>&1 | grep -F \"First-run setup code\""
    data_desc="Docker volume ${DOCKER_VOLUME} mounted at /data"
  fi
  if [ "$BIND_ADDRESS" = "127.0.0.1" ]; then
    firewall_note="Panel is bound to 127.0.0.1; use an HTTPS reverse proxy or SSH tunnel. Open TCP ${XRAY_PUBLIC_PORT} for VPN clients."
  else
    firewall_note="Open TCP ${PANEL_PORT} (panel) and TCP ${XRAY_PUBLIC_PORT} (VLESS+REALITY) in your VPS firewall/security group. The installer does not change firewall rules."
  fi
  if [ -z "$PUBLIC_URL" ] || [[ "$PUBLIC_URL" != https://* ]]; then
    warn "The panel URL is served over HTTP. For internet use, put it behind HTTPS (Caddy/Nginx) and set TERMINAL_PUBLIC_URL or --public-url."
  fi
  if [ "$SETUP_MODE" = "open" ]; then
    setup_help="First-run owner setup (open mode):
  1. Open the panel URL above immediately, before anyone else does.
  2. Choose your own admin username and a strong password; no setup code is required while no owner exists.
  3. Open setup closes permanently once the first owner is created.
  4. After login, wait for the Local Node and Xray inbound to finish; then open Users and copy
     the default VLESS link or QR code.
  5. If open setup is already closed, an owner exists; sign in with that account."
    warn "Open setup mode lets the first visitor claim the panel. Only use it on a fresh deployment and create the owner immediately."
  else
    setup_help="First-run owner setup:
  1. Open the panel URL above.
  2. Read the one-time setup code from the logs:
       ${log_cmd}
  3. Choose your own admin username and a strong password. No default admin account exists.
  4. After login, wait for the Local Node and Xray inbound to finish; then open Users and copy
     the default VLESS link or QR code.
  5. If the setup code is not shown, an owner already exists; sign in with your account."
  fi
  cat <<EOF

TERMINAL Panel installed successfully (mode: ${MODE}).

Panel:              ${panel_url}
Xray TCP port:      ${XRAY_PUBLIC_PORT} (VLESS + REALITY; Local Node and AUTO setup are automatic)
Configuration:      ${ENV_FILE} (root-only, mode 600)
Data:               ${data_desc}

${setup_help}

Firewall:
  ${firewall_note}

Updates:
  Re-run this installer. Application files are updated and ${ENV_FILE} plus all panel data are preserved.
EOF
  if [ "$MODE" = "systemd" ]; then
    printf '  To change settings, edit %s and run: systemctl restart %s\n' "$ENV_FILE" "$SERVICE_NAME"
  else
    printf '  To change settings, edit %s and re-run this installer to recreate the container (data is preserved).\n' "$ENV_FILE"
  fi
}

load_existing_or_prepare_config() {
  CONFIG_EXISTS=0
  if [ -f "$ENV_FILE" ]; then
    CONFIG_EXISTS=1
    load_existing_config
  else
    if [ -z "$PUBLIC_HOST" ]; then
      PUBLIC_HOST="$(detect_public_host || true)"
    fi
    [ -n "$PUBLIC_HOST" ] || fail "Could not detect the server public IP. Re-run with --public-host <YOUR_PUBLIC_IP_OR_DOMAIN>."
    valid_host "$PUBLIC_HOST" || fail "Invalid public host: $PUBLIC_HOST"
    [ "$PANEL_PORT" != "$XRAY_PUBLIC_PORT" ] || fail "--panel-port and --xray-public-port must be different"
  fi
}

main() {
  load_existing_or_prepare_config
  if [ "$CONFIG_EXISTS" = 1 ] && [ "$CONFIG_OPTION_SET" = 1 ]; then
    warn "Existing configuration is kept; port/bind/public-host/public-url/setup-mode options were ignored. Edit $ENV_FILE to change them."
  fi
  prepare_source
  if [ "$MODE" = "systemd" ]; then
    if [ "$TEST_MODE" = 1 ] && [ -n "${TERMINAL_INSTALL_TEST_NODE_BIN:-}" ]; then
      NODE_BIN="$TERMINAL_INSTALL_TEST_NODE_BIN"
      node_version_ok "$NODE_BIN" || fail "Test Node.js binary is missing or older than 22.13"
    else
      install_node_runtime
    fi
    install_node_dependencies
    setup_systemd_user_and_data
    install_app_dir
    ensure_config
    write_systemd_unit
    if [ "$TEST_MODE" = 0 ]; then
      systemctl daemon-reload
      systemctl enable "${SERVICE_NAME}.service" >/dev/null
      systemctl restart "${SERVICE_NAME}.service"
      if ! wait_for_health; then
        warn "Panel did not become healthy within 30 seconds."
        printf 'Inspect logs (they may contain the one-time setup code):\n  journalctl -u %s -n 100 --no-pager\n  systemctl status %s --no-pager\n' \
          "$SERVICE_NAME" "$SERVICE_NAME" >&2
        exit 1
      fi
    fi
  else
    log "Building Docker image (${DOCKER_IMAGE})..."
    docker build -t "$DOCKER_IMAGE" --file "$STAGE/app/Dockerfile" "$STAGE/app"
    install_app_dir
    ensure_config
    if docker container inspect "$DOCKER_CONTAINER" >/dev/null 2>&1; then
      docker rm -f "$DOCKER_CONTAINER" >/dev/null || fail "Could not replace existing Docker container"
    fi
    docker run -d --name "$DOCKER_CONTAINER" --restart unless-stopped --init --stop-timeout 20 \
      -p "${BIND_ADDRESS}:${PANEL_PORT}:4100" \
      -p "${XRAY_PUBLIC_PORT}:${XRAY_PORT}/tcp" \
      -v "${DOCKER_VOLUME}:/data" \
      --env-file "$ENV_FILE" \
      "$DOCKER_IMAGE" >/dev/null || fail "Could not start Docker container"
    if ! wait_for_health; then
      warn "Panel container did not become healthy within 30 seconds."
      printf 'Inspect logs (they may contain the one-time setup code):\n  docker logs --tail 100 %s\n' \
        "$DOCKER_CONTAINER" >&2
      exit 1
    fi
  fi
  print_summary
}

main "$@" </dev/null
