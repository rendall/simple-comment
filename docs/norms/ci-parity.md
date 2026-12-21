# CI Parity Norms

[Development guide](../DEVELOPMENT.md#contributor-quick-start-canonical) · [Cypress browser tests](../CYPRESS.md)

## Local Validation Before a PR

Run `yarn run ci:local` before opening a PR. Refresh the base first. Use the same complete comparison as the hosted review. Only regular, non-executable Markdown under `docs/`, the named root guides and the PR template qualify. See the [classifier](../../scripts/classify-markdown-changes.mjs). Both names of moves count. Every shipped path, unknown or mixed delta, missing history or uncertain decision takes full validation.

Both runners use the locked [Markdown checks](../../scripts/validate-markdown.sh) for eligible changes, including files ignored by repository-wide Prettier. Review links, anchors, examples and policy accuracy separately. Honor stronger checks in approved plans with `--full`. Record the selected path and results in the PR.

Full validation includes the routing fixtures, existing application checks and tests. GitHub additionally verifies the PR merge checkout and checks the exact job outcomes. Its final deployment check requires the Netlify preview and rules results for the PR head on the full path. The local command does not query hosted results. Keep branch protection in force during [rollout](../plans/markdown-only-validation.md#settings-proposal).

## Required Parity

- Within each validation path, local parity commands MUST run install with the same lockfile/options as the mirrored CI workflow.
- Within each validation path, local parity commands MUST run the same validation sequence as the mirrored CI workflow (lint/format/build/test steps).
- CI env values that affect determinism or runtime behavior (for example `TZ`) MUST be mirrored exactly in local parity.
- Any change to mirrored CI steps/env MUST include the corresponding local parity update in the same PR.

## Explicit Non-Goals

- Local parity does not emulate CI runner/bootstrap steps (`actions/checkout`, `actions/setup-node`, global tool install).
- Local parity does not imply parity with separate security-analysis workflows (for example CodeQL) unless explicitly planned.

## Repository Mapping

- PR-gate workflow: `.github/workflows/netlify-api-test.yml`
- Local parity script: `scripts/ci-local.sh`
- Local parity command: `yarn run ci:local`
