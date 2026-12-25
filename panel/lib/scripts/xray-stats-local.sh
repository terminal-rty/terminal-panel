#!/usr/bin/env bash
# terminal-action: query-xray-stats-local
# Local/PaaS variant: queries the local Xray stats API.
set -euo pipefail

BIN='@@BIN@@'
PATTERN='@@PATTERN@@'

if [ ! -x "$BIN" ]; then
  echo "TERMINAL_ERROR=xray_not_installed" >&2
  exit 30
fi

echo "TERMINAL_STATS_BEGIN"
"$BIN" api statsquery --server="127.0.0.1:@@PORT@@" -pattern "$PATTERN" -reset 2>/dev/null || true
echo "TERMINAL_STATS_END"
