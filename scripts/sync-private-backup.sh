#!/usr/bin/env bash
# Sync reviewed, source-only files to the PRIVATE backup repository.
#
# Default mode is a dry run: it builds a staging tree in a temp folder and scans it.
# Nothing is committed or pushed unless PUSH=1 is set and git credentials are available.
# Never put a token in this script or in a file; use git credentials or a credential helper.
#
# Usage:
#   bash scripts/sync-private-backup.sh            # stage + review + secret scan
#   PUSH=1 bash scripts/sync-private-backup.sh     # also commit and push to the backup repo
#
# Optional env:
#   BACKUP_REPO_DIR  local clone of the private repo (default: /tmp/terminal-workspace-backup)
#   BACKUP_REMOTE    private repo URL (default: GitHub terminal-workspace-backup)
set -euo pipefail

REMOTE="${BACKUP_REMOTE:-https://github.com/terminal-rty/terminal-workspace-backup.git}"
REPO_DIR="${BACKUP_REPO_DIR:-/tmp/terminal-workspace-backup}"
PUSH="${PUSH:-0}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGE="$(mktemp -d "${TMPDIR:-/tmp}/terminal-backup-stage-XXXXXX")"
trap 'rm -rf "$STAGE"' EXIT

cd "$ROOT"

# Source-only allowlist: every tracked file minus local runtime/build/large media files.
# .project/, docs/, tests, fonts and the logo ARE included. Secrets are never tracked.
# .github/workflows/ is left out because the push token has no `workflow` scope;
# that file is added to the backup repository separately through the GitHub app.
LIST_FILE="$STAGE/.files"
git ls-files -z \
  | grep -zvE '^(\.github/|\.wrangler/|downloads/|sites-dist/|screenshots/|panel/preview/|panel/screenshots/)' \
  | grep -zvE '\.(zip|mp4|srt)$' \
  | grep -zvE '^sites/site-id\.txt$' \
  > "$LIST_FILE" || true

count=0
while IFS= read -r -d '' f; do
  mkdir -p "$STAGE/files/$(dirname "$f")"
  cp "$ROOT/$f" "$STAGE/files/$f"
  count=$((count + 1))
done < "$LIST_FILE"

# Hard safety checks before anything can be committed.
BAD_FILES="$(find "$STAGE/files" \( -name '.env' -o -name '.env.*' -o -name '*.db' -o -name '*.key' -o -name '*.pem' \
     -o -name '*.sqlite' -o -name '*.log' -o -name '*.zip' -o -name 'master.key' \) ! -name '.env.example')"
if [ -n "$BAD_FILES" ]; then
  echo "Refusing: sensitive or non-source file found in staging:" >&2
  echo "$BAD_FILES" >&2
  exit 1
fi
if grep -rIlE 'tvly-[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' "$STAGE/files" \
  | grep -vE '(^|/)(test|tests|helpers)/|panel/public/panel\.js$' | grep -q .; then
  echo "Refusing: possible secret found in staging (review matches before pushing)." >&2
  grep -rIlE 'tvly-[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' "$STAGE/files" | grep -vE '(^|/)(test|tests|helpers)/|panel/public/panel\.js$' >&2 || true
  exit 1
fi

echo "Staged $count source files in $STAGE/files"
if [ "$PUSH" != "1" ]; then
  echo "Dry run only. Review the staged files. Re-run with PUSH=1 to commit and push."
  exit 0
fi

if [ ! -d "$REPO_DIR/.git" ]; then
  git clone "$REMOTE" "$REPO_DIR"
fi
cd "$REPO_DIR"
git fetch origin main
git checkout main
git reset --hard origin/main

# Replace the tree with the reviewed snapshot (keeps .git).
find "$REPO_DIR" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
cp -a "$STAGE/files/." "$REPO_DIR/"
git add -A
if git diff --cached --quiet; then
  echo "Backup repository is already up to date."
  exit 0
fi
git commit -m "chore: update reviewed source-only workspace snapshot"
git push origin main
echo "Pushed snapshot to $REMOTE (commit $(git rev-parse --short HEAD))."
