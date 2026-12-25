#!/usr/bin/env bash
# terminal-action: install-xray-local
# terminal-version: @@VERSION@@
# Local/PaaS variant: no systemd, installs into a writable persistent path.
set -euo pipefail

VERSION='@@VERSION@@'
VERSION_NUMBER="${VERSION#v}"
ARCH='@@ARCH@@'
BIN='@@BIN@@'
BASE="https://github.com/XTLS/Xray-core/releases/download/${VERSION}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

version_matches() {
  [ -x "$1" ] && "$1" version 2>/dev/null | head -n 1 | grep -q " ${VERSION_NUMBER} "
}

if version_matches "$BIN"; then
  echo "TERMINAL_INSTALL_OK=${VERSION}"
  echo "TERMINAL_INSTALL_SKIPPED=1"
  exit 0
fi

# Reuse a matching xray already on PATH (custom images and tests).
if command -v xray >/dev/null 2>&1 && version_matches "$(command -v xray)"; then
  FOUND="$(command -v xray)"
  mkdir -p "$(dirname "$BIN")"
  if [ "$FOUND" != "$BIN" ]; then
    install -m 0755 "$FOUND" "$BIN"
  fi
  echo "TERMINAL_INSTALL_OK=${VERSION}"
  echo "TERMINAL_INSTALL_SKIPPED=1"
  exit 0
fi

# Tools needed for download, checksum check and extraction.
if ! command -v curl >/dev/null 2>&1 || ! command -v unzip >/dev/null 2>&1 || ! command -v sha256sum >/dev/null 2>&1; then
  if [ "$(id -u)" = "0" ] && command -v apt-get >/dev/null 2>&1; then
    DEBIAN_FRONTEND=noninteractive apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ca-certificates curl unzip
  else
    echo "TERMINAL_ERROR=missing_dependency" >&2
    exit 20
  fi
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
mkdir -p "$(dirname "$BIN")"
install -m 0755 "$TMP/xray/xray" "$BIN"
SHARE_DIR="$(dirname "$(dirname "$BIN")")/share"
mkdir -p "$SHARE_DIR"
if [ -f "$TMP/xray/geoip.dat" ]; then install -m 0644 "$TMP/xray/geoip.dat" "$SHARE_DIR/geoip.dat"; fi
if [ -f "$TMP/xray/geosite.dat" ]; then install -m 0644 "$TMP/xray/geosite.dat" "$SHARE_DIR/geosite.dat"; fi

echo "TERMINAL_INSTALL_OK=${VERSION}"
