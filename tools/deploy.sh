#!/bin/sh
# Publishes dist/ on the gh-pages branch, which GitHub Pages serves.
# `npm run deploy` replaces the game and keeps the preview; `npm run deploy:preview` replaces only /apercu.
set -e
touch dist/.nojekyll
new=$(mktemp -u)
site=$(mktemp -u)
trap 'rm -f "$new" "$site"' EXIT
GIT_INDEX_FILE=$new git --work-tree=dist add --all --force .
tree=$(GIT_INDEX_FILE=$new git write-tree)
parent=$(git rev-parse --verify --quiet gh-pages || true)
if [ "$1" = apercu ]; then
  GIT_INDEX_FILE=$site git read-tree gh-pages
  GIT_INDEX_FILE=$site git rm -r --cached --quiet --ignore-unmatch apercu
  GIT_INDEX_FILE=$site git read-tree --prefix=apercu/ "$tree"
  tree=$(GIT_INDEX_FILE=$site git write-tree)
elif [ -n "$parent" ] && preview=$(git rev-parse --verify --quiet gh-pages:apercu); then
  GIT_INDEX_FILE=$new git read-tree --prefix=apercu/ "$preview"
  tree=$(GIT_INDEX_FILE=$new git write-tree)
fi
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publication de $(git rev-parse --short HEAD)")
git update-ref refs/heads/gh-pages "$commit"
git push origin gh-pages
