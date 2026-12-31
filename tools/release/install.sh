#!/bin/sh
# Installs Plasma for this user: no sudo, no questions, nothing downloaded.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
home=${PLASMA_HOME:-$HOME/.plasma}
case "$(uname -s)-$(uname -m)" in Darwin-arm64|Linux-x86_64) ;; *) echo "Plasma runs on Apple silicon Macs and x86-64 Linux, not on $(uname -s) $(uname -m)" >&2; exit 1 ;; esac

mkdir -p "$home/bin"
cp "$here/plasma" "$home/bin/.plasma.new"
chmod 755 "$home/bin/.plasma.new"
# A downloaded file carries a mark that makes macOS refuse it; only our own copy loses it.
if [ "$(uname -s)" = Darwin ]; then xattr -d com.apple.quarantine "$home/bin/.plasma.new" 2>/dev/null || true; fi
mv -f "$home/bin/.plasma.new" "$home/bin/plasma"
echo "program: $home/bin/plasma"

case ":$PATH:" in
  *":$home/bin:"*) ;;
  *":$HOME/.local/bin:"*)
    link=$HOME/.local/bin/plasma
    if [ -e "$link" ] && [ ! -L "$link" ]; then echo "left alone: $link is another program"
    else mkdir -p "$HOME/.local/bin"; ln -sf "$home/bin/plasma" "$link"; echo "link:    $link"; fi ;;
  *) echo "PATH:    add this line to your shell's profile (~/.zshrc on a Mac):"
     echo "         export PATH=\"$home/bin:\$PATH\"" ;;
esac

mkdir -p "$HOME/.claude/skills/plasma"
cp "$here/skill/plasma/SKILL.md" "$HOME/.claude/skills/plasma/SKILL.md"
echo "skill:   $HOME/.claude/skills/plasma"

if [ -d "$here/npm/plasma-e2e" ]; then
  mkdir -p "$home/npm"
  rm -rf "$home/npm/plasma-e2e"
  cp -R "$here/npm/plasma-e2e" "$home/npm/plasma-e2e"
  # The package looks for the program in its own bin/ before PATH.
  mkdir -p "$home/npm/plasma-e2e/bin"
  ln -sf "$home/bin/plasma" "$home/npm/plasma-e2e/bin/plasma"
  echo "e2e:     $home/npm/plasma-e2e (npm i -D $home/npm/plasma-e2e)"
fi

"$home/bin/plasma" version || { echo "the program does not start on this computer" >&2; exit 1; }
"$home/bin/plasma" selftest
