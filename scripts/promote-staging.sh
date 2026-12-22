#!/usr/bin/env bash
# The owner must first reserve the slot in the shared acceptance record.
# See docs/INSTALLATION.md. No bare force or implicit tracking-branch lease.
set -euo pipefail

stop() { printf '%s\n' "$1" >&2; exit 1; }

[[ $# == 4 ]] || stop "Usage: bash scripts/promote-staging.sh staging|staging-2 PR_NUMBER CANDIDATE_SHA new|released:OLD_SHA"
slot=$1
activity=$2
candidate=$3
reservation=$4
[[ $slot == staging || $slot == staging-2 ]] || stop "Use an approved staging slot."
[[ $activity =~ ^[1-9][0-9]*$ ]] || stop "Supply the acceptance PR number."
[[ $candidate =~ ^[0-9a-f]{40}$ ]] || stop "Supply the reviewed full commit SHA."
[[ $(git --no-replace-objects cat-file -t "$candidate") == commit ]] || stop "Missing candidate commit."
if [[ $reservation == new ]]; then
  expected=""
elif [[ $reservation =~ ^released:([0-9a-f]{40})$ ]]; then
  expected=${BASH_REMATCH[1]}
else
  stop "Require a new slot or its recorded owner release."
fi
[[ $candidate != "$expected" ]] || stop "Already assigned. A no-op push cannot request a rebuild."

message=$(git --no-replace-objects show -s --format=%B "$candidate")
shopt -s nocasematch
if [[ $message =~ \[(skip[[:space:]]+(ci|netlify)|(ci|netlify)[[:space:]]+skip)\] ]]; then
  stop "Skip directive in the candidate. Leave staging unchanged and review the rebuild procedure."
fi
shopt -u nocasematch

ref=refs/heads/$slot
tree=$(git --no-replace-objects rev-parse "$candidate^{tree}")
# Inspect the same destination we update. Never fan out a promotion.
target=$(git remote get-url --push --all origin)
[[ $target != *$'\n'* && $target == "$(git remote get-url origin)" ]] || stop "Require one matching fetch and push URL for origin."
current=$(git ls-remote --refs origin "$ref")
[[ ${current%%$'\t'*} == "$expected" ]] || stop "The slot differs from its release record. Reconcile with the owner."

printf 'PR #%s  %s  previous=%s  candidate=%s  tree=%s\n' "$activity" "$slot" "${expected:-absent}" "$candidate" "$tree"
report=$(git push --porcelain --no-follow-tags --recurse-submodules=no --force-with-lease="$ref:$expected" origin "${candidate}^{commit}:$ref")
# A concurrent push to this very SHA returns success without updating the ref.
if grep -q $'^=\t' <<<"$report"; then
  stop "Concurrent no-op. Confirm ownership and deployment before proceeding."
fi
current=$(git ls-remote --refs origin "$ref")
[[ ${current%%$'\t'*} == "$candidate" ]] || stop "Slot changed. Stop acceptance and reconcile."
printf 'Pointer verified. Check the actual deploy before acceptance.\n'
