#!/usr/bin/env bash
# terminal-action: install-xray
# terminal-version: @@VERSION@@
# Template. The panel fills @@VERSION@@ and @@ARCH@@ with validated values only.
set -euo pipefail

VERSION='@@VERSION@@'
VERSION_NUMBER="${VERSION#v}"
ARCH='@@ARCH@@'
BASE="https://github.com/XTLS/Xray-core/releases/download/${VERSION}"
BIN="/usr/local/bin/xray"
UNIT="/etc/systemd/system/xray.service"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Tools needed for download, checksum check and extraction.
if ! command -v curl >/dev/null 2>&1 || ! command -v unzip >/dev/null 2>&1 || ! command -v sha256sum >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1; then
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ca-certificates curl unzip
  else
    echo "TERMINAL_ERROR=missing_dependency" >&2
    exit 20
  fi
fi

# Keep an existing install of the same pinned version.
if [ -x "$BIN" ] && "$BIN" version 2>/dev/null | head -n 1 | grep -q " ${VERSION_NUMBER} "; then
  echo "TERMINAL_INSTALL_OK=${VERSION}"
  echo "TERMINAL_INSTALL_SKIPPED=1"
  exit 0
fi

ZIP="Xray-linux-${ARCH}.zip"
curl -fsSL --retry 3 --connect-timeout 15 -o "$TMP/$ZIP" "$BASE/$ZIP"
curl -fsSL --retry 3 --connect-timeout 15 -o "$TMP/$ZIP.dgst" "$BASE/$ZIP.dgst"

# Official .dgst format: "SHA2-256= <hex>"
EXPECTED="$(sed -n 's/^SHA2-256=[[:space:]]*//p' "$TMP/$ZIP.dgst" | awk '{print $1}' | head -n 1 | tr 'A-F' 'a-f')"
if ! printf '%s' "$EXPECTED" | grep -Eq '^[0-9a-f]{64}$'; then
  echo "TERMINAL_ERROR=checksum_missing" >&2
  exit 21
fi
ACTUAL="$(sha256sum "$TMP/$ZIP" | awk '{print $1}')"
if [ "$ACTUAL" != "$EXPECTED" ]; then
  echo "TERMINAL_ERROR=checksum_mismatch" >&2
  exit 22
fi

mkdir -p "$TMP/xray"
unzip -q -o "$TMP/$ZIP" -d "$TMP/xray"
install -m 0755 "$TMP/xray/xray" "$BIN"
mkdir -p /usr/local/etc/xray /usr/local/share/xray
if [ -f "$TMP/xray/geoip.dat" ]; then install -m 0644 "$TMP/xray/geoip.dat" /usr/local/share/xray/geoip.dat; fi
if [ -f "$TMP/xray/geosite.dat" ]; then install -m 0644 "$TMP/xray/geosite.dat" /usr/local/share/xray/geosite.dat; fi

cat > "$UNIT" <<'TERMINAL_UNIT_EOF'
[Unit]
Description=Xray Service
Documentation=https://github.com/XTLS/Xray-core
After=network.target nss-lookup.target

[Service]
User=root
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_BIND_SERVICE
NoNewPrivileges=true
ExecStart=/usr/local/bin/xray run -config /usr/local/etc/xray/config.json
Restart=on-failure
RestartPreventExitStatus=23
LimitNPROC=10000
LimitNOFILE=1000000

[Install]
WantedBy=multi-user.target
TERMINAL_UNIT_EOF

systemctl daemon-reload
systemctl enable xray >/dev/null 2>&1 || true
echo "TERMINAL_INSTALL_OK=${VERSION}"
