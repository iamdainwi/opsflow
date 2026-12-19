#!/usr/bin/env bash
# Package tracked sources plus new, non-ignored source files in the release tree.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./server/package.json').version")
[[ "$version" = "$(node -p "require('./client/package.json').version")" ]]
mkdir -p releases
archive="releases/opsflow-$version.tar.gz"
export COPYFILE_DISABLE=1
git ls-files --cached --others --exclude-standard -z -- .github .env.example .gitignore .gitattributes README.md LICENSE CHANGELOG.md docs website client server opsflow scripts Caddyfile compose.yaml compose.production.yaml |
  tar --null --exclude='*.tsbuildinfo' --exclude='.env' --exclude='.env.local' --exclude='.env.production' -czf "$archive" -T -
openssl dgst -sha256 "$archive" > "$archive.sha256"
cat "$archive.sha256"
