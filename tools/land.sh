#!/bin/sh
# Fast-forward `main` to the branch checked out here. Run after rebasing onto main and testing.
set -eu
branch=$(git symbolic-ref --short HEAD)
[ "$branch" != main ] || { echo "run this from a task branch" >&2; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "commit your changes first" >&2; exit 1; }
git merge-base --is-ancestor main "$branch" || { echo "main moved: git rebase main, test, retry" >&2; exit 1; }
main_tree=$(git worktree list --porcelain | awk '/^worktree /{w=$2} /^branch refs\/heads\/main$/{print w}')
if [ -n "$main_tree" ]; then git -C "$main_tree" merge --ff-only -q "$branch"
else git update-ref refs/heads/main "$branch"; fi
echo "main is now $(git rev-parse --short main)"
