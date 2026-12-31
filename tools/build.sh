#!/bin/sh
# Build the release program: tools/build.sh [linux|macos|all]. Output goes to dist/.
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
mkdir -p dist
what=${1:-all}
if [ "$what" != macos ]; then blood build plasma.main --lto thin -o dist/plasma-linux-x64; fi
if [ "$what" != linux ]; then
  if [ "$(uname -s)" = Darwin ]; then blood build plasma.main -o dist/plasma-darwin-arm64
  else BLOOD_CC="$PWD/tools/macos/cc.sh" blood build plasma.main --target aarch64-apple-darwin -o dist/plasma-darwin-arm64; fi
fi
ls -l dist
