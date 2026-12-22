# CI Parity Norms

[Development guide](../DEVELOPMENT.md#contributor-quick-start-canonical) · [Cypress browser tests](../CYPRESS.md)

## Local Validation Before a PR

Run `yarn run ci:local` before opening a PR. Refresh the actual target first. The default is `refs/remotes/origin/master`. Use the remote that hosts the PR target, often `upstream` for forks. Follow the [fetch example](../DEVELOPMENT.md#contributor-quick-start-canonical) with the actual branch name. Run `git fetch "$remote" "refs/heads/$target"` and only on success immediately run `yarn run ci:local --base FETCH_HEAD` in the same checkout. Repeat the comparison against `master` for the eventual integration PR. Use the same complete comparison as the hosted review. Only regular, non-executable Markdown under `docs/`, the named root guides and the PR template qualify. See the [classifier](../../scripts/classify-markdown-changes.mjs). Both names of moves count. Every shipped path, unknown or mixed delta, missing history or uncertain decision takes full validation.

Both runners use the locked [Markdown checks](../../scripts/validate-markdown.sh) for eligible changes, including files ignored by repository-wide Prettier. Review links, anchors, examples and policy accuracy separately. Honor stronger checks in approved plans with `--full`. Record the selected path and results in the PR.

Full validation includes the routing fixtures, application checks and tests. On PRs to any branch, Actions verifies the test merge parents against the event before classification. A mismatched checkout fails. When the checkout is correct but the comparison cannot be proven, including an older base missing the classifier, use full validation.

`test-netlify-functions` is the engineering result. It requires successful quality and either a verified Markdown path with both application jobs skipped or a full path with successful build and tests. It never waits for Netlify. Existing protection still applies until the [approved transition](../plans/markdown-only-validation.md#settings-proposal). Follow [release readiness](implementation.md#release-readiness-before-merging-into-master) before merging into `master`.

## After changing the target branch

**Hold integration immediately.** Editing a PR target, title or description does not trigger this workflow. An old green check can still appear on the same head. The person changing the target must obtain fresh evidence.

1. Disable any pending auto-merge before retargeting. Record the new target and head. Check the new base for conflicts and workflow availability. Re-evaluate the diff and local path against that base.
2. After saving the new target, use GitHub's **Close pull request** and then **Reopen pull request** on the same PR. Keep the source branch. Use a human account. Rerunning the previous event would reuse its original base and head.
3. Link the **new** `reopened` run in the PR. Verify its target in the run name. Compare the summary's base and head SHAs with the current PR values, for example using `gh api repos/rendall/simple-comment/pulls/NUMBER --jq '[.base.ref, .base.sha, .head.sha]'`. Check the reported test merge, selected path and successful `test-netlify-functions` for that run.
4. If reopening is unavailable, open a replacement PR on the intended base and link the previous discussion. If no fresh run appears, the base lacks the workflow or results are stale or unsuccessful, hold integration and resolve the gap. A later source push triggers `synchronize` and needs its own review. Never use a description edit or an old run as proof.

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
