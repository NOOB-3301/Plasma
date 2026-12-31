#!/bin/sh
# Save every branch as a bundle in the shared folder and push `main`.
set -eu
cd "$(dirname "$0")/.."
git bundle create /tmp/plasma.bundle --branches 2>/dev/null
[ -d /mnt/project-files/plasma ] && cp /tmp/plasma.bundle /mnt/project-files/plasma/plasma.bundle
git push -q origin main
echo "saved $(git rev-parse --short main)"
