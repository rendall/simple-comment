#!/usr/bin/env bash

set -euo pipefail

# CI/local parity governance: any required PR-gate CI step/env change in
# .github/workflows/netlify-api-test.yml MUST be reflected here and in
# yarn run ci:local. Source of truth: docs/norms/ci-parity.md

TZ="UTC"
export TZ

yarn_version=$(yarn --version)
if [[ "$yarn_version" != "1.22.22" ]]; then
  printf 'ci:local requires Yarn 1.22.22 (found %s).\n' "$yarn_version" >&2
  exit 1
fi

yarn --frozen-lockfile --production=false
yarn run lint
yarn run prettier --list-different .
yarn run typecheck
yarn run ci:build

yarn test
