#!/usr/bin/env bash

set -euo pipefail

# CI/local parity governance: any required PR-gate CI step/env change in
# .github/workflows/netlify-api-test.yml MUST be reflected here and in
# yarn run ci:local. Source of truth: docs/norms/ci-parity.md

TZ="UTC"
export TZ

base=refs/remotes/origin/master
case "${1:-}" in
  "") ;;
  --base) base=${2:?Provide the base revision} ; shift 2 ;;
  --full) base="" ; shift ;;
esac
if (( $# )); then echo 'Usage: yarn run ci:local [--base REF | --full]' >&2; exit 2; fi

if [[ -n "$base" ]]; then
  selection=$(mktemp)
  trap 'rm -f "$selection"' EXIT
  if mode=$(node scripts/classify-markdown-changes.mjs "$selection" "$base") && [[ "$mode" == markdown ]]; then
    bash scripts/validate-markdown.sh "$selection"
    exit 0
  fi
fi

echo 'Running full application validation'
yarn_version=$(yarn --version)
if [[ "$yarn_version" != "1.22.22" ]]; then
  printf 'ci:local requires Yarn 1.22.22 (found %s).\n' "$yarn_version" >&2
  exit 1
fi

yarn --frozen-lockfile --production=false
bash scripts/test-validation.sh
yarn run lint
yarn run prettier --list-different .
yarn run typecheck
yarn run ci:build

yarn test
