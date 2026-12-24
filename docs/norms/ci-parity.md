# CI Parity Norms

[Development guide](../DEVELOPMENT.md#contributor-quick-start-canonical) · [Cypress browser tests](../CYPRESS.md)

## Local Validation Before a PR

Run `yarn run ci:local` before opening a PR. The only exception is a PR limited to human-readable Markdown edits, such as correcting prose, fixing links or archiving an accepted plan.

Check the entire diff. Run full local CI if it changes executable examples, commands, build or test inputs, contracts, security guidance, governance rules or acceptance requirements. If in doubt, run full local CI.

For an eligible PR, check the diff for whitespace errors, verify changed links and anchors, and check the accuracy of affected instructions and references. Record these checks and the reason for omitting local CI in the PR. A stricter requirement in an approved plan still applies.

All required GitHub checks still apply.

## Required Parity

- Local parity commands MUST run install with the same lockfile/options as the mirrored CI workflow.
- Local parity commands MUST run the same validation sequence as the mirrored CI workflow (lint/format/build/test steps).
- CI env values that affect determinism or runtime behavior (for example `TZ`) MUST be mirrored exactly in local parity.
- Any change to mirrored CI steps/env MUST include the corresponding local parity update in the same PR.

## Explicit Non-Goals

- Local parity does not emulate CI runner/bootstrap steps (`actions/checkout`, `actions/setup-node`, global tool install).
- Local parity does not imply parity with separate security-analysis workflows (for example CodeQL) unless explicitly planned.

## Repository Mapping

- PR-gate workflow: `.github/workflows/netlify-api-test.yml`
- Local parity script: `scripts/ci-local.sh`
- Local parity command: `yarn run ci:local`
