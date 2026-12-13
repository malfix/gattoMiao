#!/bin/sh
# Keeps the NAS copy of the repo up to date with GitHub, for pushes that did not come from a machine
# with both push URLs (e.g. merges done on github.com). Run on the NAS, e.g. every hour from
# DSM → Control Panel → Task Scheduler (user: emanuele):
#   sh /volume1/git/nas-sync.sh
# Fast-forward only: a branch that moved on the NAS and on GitHub in different ways is left alone
# (and reported), so nothing on the NAS is ever thrown away.
REPO=/volume1/git/gattoMiao.git
URL=https://github.com/malfix/gattoMiao.git
cd "$REPO" || exit 1
git fetch --quiet "$URL" 'refs/heads/*:refs/remotes/github/*' || exit 1
status=0
for ref in $(git for-each-ref --format='%(refname:strip=3)' refs/remotes/github); do
  theirs=$(git rev-parse "refs/remotes/github/$ref")
  if ! ours=$(git rev-parse --quiet --verify "refs/heads/$ref"); then
    git update-ref "refs/heads/$ref" "$theirs" && echo "new branch $ref"
  elif [ "$ours" = "$theirs" ]; then
    :
  elif git merge-base --is-ancestor "$ours" "$theirs"; then
    git update-ref "refs/heads/$ref" "$theirs" "$ours" && echo "updated $ref"
  elif git merge-base --is-ancestor "$theirs" "$ours"; then
    : # the NAS is ahead (pushed here first): nothing to do
  else
    echo "diverged: $ref (left as is)" >&2
    status=1
  fi
done
exit $status
