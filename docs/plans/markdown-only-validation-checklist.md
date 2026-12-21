# Markdown-only validation checklist

[Plan and settings proposal](markdown-only-validation.md) · [#380](https://github.com/rendall/simple-comment/issues/380) · [Original checklist](https://github.com/rendall/simple-comment/blob/a522d7989862209f28094e2ec419a233e7b9f850/docs/plans/markdown-only-validation-checklist.md)

## Compare and validate · behavior

- [x] C01 / T01 (AC1) Parse NUL-delimited raw diffs without rename detection. Exercise multiple commits, mixed inputs, both published trees, unusual names, moves, deletion, modes and uncertain history in `scripts/tests/classify-markdown-changes.test.mjs`.
- [x] C02 / T02 (AC2) Run the isolated locked Markdown tools against literal selected files. Test valid, lint and formatting outcomes, ignored docs and deletion-only sets in `scripts/tests/validation.test.mjs`.
- [x] C03 / T03 (AC1–2) Route `scripts/ci-local.sh` through C01 and C02. Test default and explicit bases, dirty, force-full, missing and mixed paths.

## Decide PR results · behavior

- [x] C04 (AC2–3) Use the recorded base classifier, validate merge identity and propagate the mode through the PR jobs. Test exact validation result combinations and the read-only preview gate with `bash scripts/test-validation.sh`. Local replays of GitHub data for #505 and #533 had matching results. #365 and #457 lacked provider evidence.
- [x] C05 / C06 (AC1–3) Align CI parity, implementation norms, contribution and development guidance with both paths. Record required contexts, rollout order and rollback in the plan.
- [ ] T04 (AC2–3) After installation on the base, observe passing and failing docs PRs with no application install, build or tests. Confirm the final result does not depend on Netlify. Exercise application success, failed validation and absent or failed deployment. Verify merge eligibility under the approved settings and link evidence on #380. Coordinate the deployment rehearsal with #366.
- [ ] T05 (AC2–3) Record full local CI and actual implementation PR Actions results, including the independent deployment decision, on #380.

## Closeout · mechanical

- [ ] R01 (AC1–3) After maintainer acceptance archive both documents together, repair links, preserve evidence and deferrals and mark this item complete in the archive.
