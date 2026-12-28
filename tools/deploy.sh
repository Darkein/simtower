#!/bin/sh
# Publishes dist/ on the gh-pages branch, which GitHub Pages serves.
# Each change of main is published by .github/workflows/deploy.yml; the commands below do it by hand.
# `npm run deploy` replaces the game and keeps the preview; `npm run deploy:preview` replaces only /apercu.
set -e
touch dist/.nojekyll
new=$(mktemp -u)
site=$(mktemp -u)
trap 'rm -f "$new" "$site"' EXIT
GIT_INDEX_FILE=$new git --work-tree=dist add --all --force .
tree=$(GIT_INDEX_FILE=$new git write-tree)
# What is online may come from another machine: the local branch, if any, is not used.
online=refs/remotes/origin/gh-pages
git fetch --quiet origin "+refs/heads/gh-pages:$online" || echo 'No gh-pages branch yet?' >&2
parent=$(git rev-parse --verify --quiet "$online" || true)
if [ "$1" = apercu ]; then
  GIT_INDEX_FILE=$site git read-tree "$online"
  GIT_INDEX_FILE=$site git rm -r --cached --quiet --ignore-unmatch apercu
  GIT_INDEX_FILE=$site git read-tree --prefix=apercu/ "$tree"
  tree=$(GIT_INDEX_FILE=$site git write-tree)
elif [ -n "$parent" ] && preview=$(git rev-parse --verify --quiet "$online:apercu"); then
  GIT_INDEX_FILE=$new git read-tree --prefix=apercu/ "$preview"
  tree=$(GIT_INDEX_FILE=$new git write-tree)
fi
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publication de $(git rev-parse --short HEAD)")
git push origin "$commit:refs/heads/gh-pages"
