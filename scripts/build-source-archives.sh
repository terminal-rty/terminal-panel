#!/usr/bin/env bash
# Build reviewed, source-only source archives for the two separate products:
#   exports/terminal-panel-source.zip  (TERMINAL Panel 0.1.0, standalone layout)
#   exports/vps-hunter-source.zip      (Free VPS Hunter 1.4.0)
# Each archive has a MANIFEST.sha256 inside and a matching .manifest.txt next to it.
# Archives go to exports/ (ignored by git) and are never committed.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${OUT_DIR:-$ROOT/exports}"
mkdir -p "$OUT"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/terminal-archive-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

SECRET_RE='tvly-[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----'

make_archive() {
  local name="$1" product="$2" version="$3" list="$4" required="$5"
  local stage="$WORK/stage-${name%.zip}"
  local outzip="$WORK/$name"
  local manifest="$OUT/${name%.zip}.manifest.txt"
  mkdir -p "$stage"

  while IFS= read -r f; do
    [ -z "$f" ] && continue
    if [ ! -f "$ROOT/$f" ]; then
      echo "ERROR: missing source file: $f" >&2
      exit 1
    fi
    mkdir -p "$stage/$(dirname "$f")"
    cp -p "$ROOT/$f" "$stage/$f"
  done < "$list"

  # Hard safety check: no credentials, databases, keys, logs, archives or dependencies.
  local bad
  bad="$(find "$stage" \( -name '.env' -o -name '.env.*' -o -name '*.db' -o -name '*.sqlite' \
    -o -name '*.key' -o -name '*.pem' -o -name '*.log' -o -name 'master.key' -o -name '*.zip' \
    -o -name 'project.zip' -o -name 'node_modules' \) ! -name '.env.example')"
  if [ -n "$bad" ]; then
    echo "ERROR: forbidden file in $name staging:" >&2
    echo "$bad" >&2
    exit 1
  fi
  if grep -rIlE "$SECRET_RE" "$stage" | grep -vE '/(test|tests|helpers)/|panel/public/panel\.js$' | grep -q .; then
    echo "ERROR: possible secret in $name staging:" >&2
    grep -rIlE "$SECRET_RE" "$stage" | grep -vE '/(test|tests|helpers)/|panel/public/panel\.js$' >&2 || true
    exit 1
  fi

  # Manifest of every included file (checksum + path relative to archive root).
  (
    cd "$stage"
    find . -type f ! -name 'MANIFEST.sha256' -print0 \
      | LC_ALL=C sort -z \
      | xargs -0 sha256sum \
      | sed 's#  \./#  #' > MANIFEST.sha256
  )
  local count
  count="$(wc -l < "$stage/MANIFEST.sha256" | tr -d ' ')"

  ( cd "$stage" && zip -q -r -X "$outzip" . )
  rm -f "$OUT/$name"
  mv "$outzip" "$OUT/$name"

  {
    echo "# Source archive manifest (SHA-256)"
    echo "archive: $name"
    echo "product: $product"
    echo "version: $version"
    echo "generated_utc: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "file_count: $count"
    echo "archive_sha256: $(sha256sum "$OUT/$name" | awk '{print $1}')"
    echo "# sha256  path (relative to archive root; MANIFEST.sha256 is also inside the archive)"
    cat "$stage/MANIFEST.sha256"
  } > "$manifest"

  # Verify integrity and contents of the finished archive.
  unzip -tq "$OUT/$name" > /dev/null
  local verify="$WORK/verify-${name%.zip}"
  mkdir -p "$verify"
  unzip -q "$OUT/$name" -d "$verify"
  ( cd "$verify" && sha256sum -c MANIFEST.sha256 --quiet )

  local entries
  entries="$(unzip -Z1 "$OUT/$name" | sed 's#^\./##')"
  if echo "$entries" | grep -E '(^|/)\.env($|\.)|\.(db|sqlite|key|pem|log|zip)$|(^|/)master\.key$|(^|/)node_modules/|(^|/)project\.zip$' \
    | grep -vE '\.env\.example$' | grep -q .; then
    echo "ERROR: forbidden entry in $name" >&2
    exit 1
  fi
  local req
  for req in $required; do
    if ! echo "$entries" | grep -qx "$req"; then
      echo "ERROR: required file missing from $name: $req" >&2
      exit 1
    fi
  done

  echo "OK $name ($product $version): $count files, $(du -h "$OUT/$name" | cut -f1), sha256 $(sha256sum "$OUT/$name" | awk '{print $1}')"
}

# TERMINAL Panel: standalone layout (panel/ plus root Dockerfile, compose, logo and docs).
LIST_PANEL="$WORK/panel.files"
{
  git -C "$ROOT" ls-files -z -- panel | tr '\0' '\n' | grep -vE '^panel/(preview|screenshots|data|node_modules)/'
  printf '%s\n' Dockerfile docker-entrypoint.sh compose.yaml .dockerignore .gitignore VERSION install.sh \
    scripts/test-install.sh \
    versions.tf variables.tf network.tf compute.tf outputs.tf cloud-init.yaml \
    README.md README.fa.md CHANGELOG.md CONTRIBUTING.md CODE_OF_CONDUCT.md SECURITY.md \
    SUPPORT.md KNOWN-ISSUES.md RELEASE-CHECKLIST.md LICENSE terminal-logo.webp
  git -C "$ROOT" ls-files -- docs .github
} | LC_ALL=C sort -u > "$LIST_PANEL"

# Free VPS Hunter: root site files, API, Worker/Netlify code, scripts, build media and docs.
LIST_VPS="$WORK/vps.files"
{
  printf '%s\n' index.html styles.css app.js starters.js server.js package.json package-lock.json \
    .env.example netlify.toml _redirects deploy.json terminal-logo.webp free-vps-hunter-tutorial.mp4 \
    docs/VPS-HUNTER.md docs/VERSIONING.md CHANGELOG.md LICENSE
  git -C "$ROOT" ls-files -- api lib netlify scripts sites/worker.js \
    | grep -vE '^scripts/(sync-private-backup|build-source-archives|verify-standalone)\.sh$'
} | LC_ALL=C sort -u > "$LIST_VPS"

make_archive "terminal-panel-source.zip" "TERMINAL Panel" "0.1.0" "$LIST_PANEL" \
  "LICENSE panel/server.js panel/package.json panel/package-lock.json panel/.env.example panel/lib/app.js panel/lib/config.js panel/public/index.html panel/public/panel.js panel/public/panel.css panel/public/fonts.css panel/public/fonts/vazirmatn-400-arabic.woff2 panel/public/fonts/space-grotesk-600-latin.woff2 panel/test/ui.test.js Dockerfile docker-entrypoint.sh compose.yaml VERSION install.sh scripts/test-install.sh versions.tf variables.tf network.tf compute.tf outputs.tf cloud-init.yaml terminal-logo.webp README.md CHANGELOG.md docs/INSTALLATION.md"

make_archive "vps-hunter-source.zip" "Free VPS Hunter" "1.4.0" "$LIST_VPS" \
  "LICENSE index.html styles.css app.js starters.js server.js package.json package-lock.json .env.example netlify.toml _redirects terminal-logo.webp api/search.js lib/search-service.js sites/worker.js scripts/build-sites.js scripts/test-sites-worker.mjs docs/VPS-HUNTER.md CHANGELOG.md"

( cd "$OUT" && sha256sum terminal-panel-source.zip vps-hunter-source.zip \
    terminal-panel-source.manifest.txt vps-hunter-source.manifest.txt > SHA256SUMS.txt )
echo "Wrote $OUT/SHA256SUMS.txt"
