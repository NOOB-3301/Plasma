#!/bin/sh
# Packs dist/plasma-macos-arm64.zip and dist/plasma-linux-x64.tar.gz from the programs in dist/ (tools/build.sh first).
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/^pub const VERSION: str = "\(.*\)"$/\1/p' pkg/cli/table.blood)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# A package without its built files is no use to anyone, so build it here when its tools are there.
e2e=npm/plasma-e2e
if [ -f $e2e/package.json ] && [ ! -f $e2e/dist/index.js ]; then (cd $e2e && npm install --no-audit --no-fund >/dev/null && npm run build >/dev/null); fi

stage() { # program, platform, what was tested
  rm -rf "$tmp/plasma"; mkdir -p "$tmp/plasma/skill"
  cp "$1" "$tmp/plasma/plasma"; cp tools/release/install.sh "$tmp/plasma/"; chmod 755 "$tmp/plasma/plasma" "$tmp/plasma/install.sh"
  cp -R skill/plasma "$tmp/plasma/skill/"
  if [ -f $e2e/dist/index.js ]; then
    mkdir -p "$tmp/plasma/$e2e"; cp -R $e2e/dist $e2e/package.json "$tmp/plasma/$e2e/"
    if [ -f $e2e/README.md ]; then cp $e2e/README.md "$tmp/plasma/$e2e/"; fi
  else echo "note: no built $e2e, left out"; fi
  sed -e "s/@VERSION@/$version/" -e "s/@PLATFORM@/$2/" -e "s/@TESTED@/$3/" tools/release/README.md > "$tmp/plasma/README.md"
}
if [ -f dist/plasma-linux-x64 ]; then
  stage dist/plasma-linux-x64 "Linux x86-64" "Tested on Ubuntu 24.04.5 LTS. Needs glibc 2.38 or later."
  tar -C "$tmp" --owner=0 --group=0 -czf dist/plasma-linux-x64.tar.gz plasma
fi
if [ -f dist/plasma-darwin-arm64 ]; then
  stage dist/plasma-darwin-arm64 "Apple silicon, macOS 15 or later" "**This Mac program was built on Linux and has not been run on a Mac yet.** \`install.sh\` ends with a self-test: if a step fails, that line is the thing to report."
  rm -f dist/plasma-macos-arm64.zip
  # `zip` keeps the permission to run; Python's zipfile does too, for machines without it.
  if command -v zip >/dev/null; then (cd "$tmp" && zip -qrX plasma.zip plasma)
  else (cd "$tmp" && python3 -m zipfile -c plasma.zip plasma); fi
  mv "$tmp/plasma.zip" dist/plasma-macos-arm64.zip
fi
ls -l dist/*.zip dist/*.tar.gz
