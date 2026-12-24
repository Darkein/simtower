#!/bin/sh
# Publishes dist/ on the gh-pages branch, which GitHub Pages serves. Run `npm run deploy`.
set -e
touch dist/.nojekyll
index=$(mktemp -u)
trap 'rm -f "$index"' EXIT
GIT_INDEX_FILE=$index git --work-tree=dist add --all --force .
tree=$(GIT_INDEX_FILE=$index git write-tree)
parent=$(git rev-parse --verify --quiet gh-pages || true)
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publication de $(git rev-parse --short HEAD)")
git update-ref refs/heads/gh-pages "$commit"
git push origin gh-pages
