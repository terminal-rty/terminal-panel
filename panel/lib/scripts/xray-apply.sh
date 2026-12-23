#!/usr/bin/env bash
# terminal-action: apply-xray-config
# Template. The panel fills @@PORTS@@ and @@CONFIG@@ with validated values only.
set -euo pipefail

PORTS='@@PORTS@@'
BIN="/usr/local/bin/xray"
CONFIG_DIR="/usr/local/etc/xray"
CONFIG="$CONFIG_DIR/config.json"

if [ ! -x "$BIN" ]; then
  echo "TERMINAL_ERROR=xray_not_installed" >&2
  exit 30
fi

mkdir -p "$CONFIG_DIR"
TMP_CONFIG="$(mktemp "$CONFIG_DIR/.config.XXXXXX")"
trap 'rm -f "$TMP_CONFIG"' EXIT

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

# Open inbound ports only when ufw is active. Other firewalls stay manual.
for inbound_port in $PORTS; do
  if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
    ufw allow "${inbound_port}/tcp" >/dev/null 2>&1 || true
  fi
done

systemctl daemon-reload
systemctl enable xray >/dev/null 2>&1 || true
systemctl restart xray
sleep 1
if ! systemctl is-active --quiet xray; then
  echo "TERMINAL_ERROR=service_not_active" >&2
  exit 32
fi
echo "TERMINAL_APPLY_OK"
