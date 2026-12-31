#!/bin/sh
# Build the release program: tools/build.sh [linux|macos|all]. Output goes to dist/.
# `--opt 2` is as fast as 3 on bench/js and smaller; `s` is smaller still but 9 to 11% slower on React.
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
mkdir -p dist
what=${1:-all}
if [ "$what" != macos ]; then blood build plasma.main --opt 2 --lto thin -o dist/plasma-linux-x64; fi
if [ "$what" != linux ]; then
  if [ "$(uname -s)" = Darwin ]; then blood build plasma.main --opt 2 -o dist/plasma-darwin-arm64
  else BLOOD_CC="$PWD/tools/macos/cc.sh" blood build plasma.main --opt 2 --target aarch64-apple-darwin -o dist/plasma-darwin-arm64; fi
fi
ls -l dist
