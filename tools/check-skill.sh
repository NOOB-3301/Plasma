#!/bin/sh
# Runs every example command of skill/plasma/SKILL.md against the test apps, and checks its table and its length.
#   tools/check-skill.sh [--write]     --write renews the table of commands from `plasma help --markdown`
# Uses $PLASMA, else the program in dist/. An example that ends in `# exit 1` must end with that code, others with 0.
set -eu
cd "$(dirname "$0")/.."
case $(uname -s) in Darwin) here=darwin-arm64 ;; *) here=linux-x64 ;; esac
PLASMA=${PLASMA:-$PWD/dist/plasma-$here} exec node tools/check-skill.mjs "$@"
