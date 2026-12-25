#!/usr/bin/env bash
# terminal-action: apply-xray-config-local
# Local/PaaS variant: validates and writes config; ProcessManager restarts the process.
set -euo pipefail

PORTS='@@PORTS@@'
BIN='@@BIN@@'
CONFIG='@@CONFIG_PATH@@'
CONFIG_DIR="$(dirname "$CONFIG")"

if [ ! -x "$BIN" ]; then
  echo "TERMINAL_ERROR=xray_not_installed" >&2
  exit 30
fi

mkdir -p "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR" 2>/dev/null || true
# Xray infers the config format from the file extension, so keep a .json suffix.
TMP_DIR="$(mktemp -d "$CONFIG_DIR/.config.XXXXXX")"
TMP_CONFIG="$TMP_DIR/config.json"
trap 'rm -rf "$TMP_DIR"' EXIT

cat > "$TMP_CONFIG" <<'TERMINAL_CONFIG_EOF'
@@CONFIG@@
TERMINAL_CONFIG_EOF
chmod 0600 "$TMP_CONFIG"

if ! "$BIN" run -test -config "$TMP_CONFIG" >/dev/null 2>&1; then
  echo "TERMINAL_ERROR=config_invalid" >&2
  exit 31
fi

mv -f "$TMP_CONFIG" "$CONFIG"
chmod 0600 "$CONFIG"
echo "TERMINAL_APPLY_OK"
