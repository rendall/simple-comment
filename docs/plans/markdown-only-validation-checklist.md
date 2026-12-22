# Engineering validation and release readiness checklist

[Plan and protection proposal](markdown-only-validation.md) · [#380](https://github.com/rendall/simple-comment/issues/380) · [#549](https://github.com/rendall/simple-comment/pull/549) · [Previous checklist](https://github.com/rendall/simple-comment/blob/406bc9e/docs/plans/markdown-only-validation-checklist.md)

**For review.** Completed items carry forward [verified work at 406bc9e](https://github.com/rendall/simple-comment/issues/380#issuecomment-7910920599). Changed items and new acceptance checks remain open. Obtain implementation approval before code changes. Settings, promotions and merges need separate authorization.

## Compare and validate · behavior · C01–C03, T01–T03

Apply the same conservative decision locally and on the PR's actual base.

- [x] C01 [Git, AC1] Retain the NUL-delimited whole-range comparison in `scripts/classify-markdown-changes.mjs`. Both sides of moves count. Covered by the classifier fixtures. Repeat T01 on the revised head.
- [x] C02 [documents, AC2] Keep `scripts/validate-markdown.sh` and locked tools in `scripts/markdown-validation/`. Covered by the validation fixtures. Repeat T02.
- [x] C03 [local, AC1–2] Retain the default, `--base` and `--full` routes in `scripts/ci-local.sh`. Current route fixtures cover dirty and missing bases. Extend coverage in T03.
- [ ] T01 [Git, AC1] Run `node --test scripts/tests/classify-markdown-changes.test.mjs`. Verify multiple commits, mixed inputs, both published trees, text, unusual names, moves, deletion, modes and uncertain history.
- [ ] T02 [documents, AC2] Use `scripts/tests/validation.test.mjs` to confirm valid, malformed, ignored and deletion-only guide changes. Check a clean Markdown-only run installs no application dependencies.
- [ ] T03 [local, AC1–2] Compare a guide-only child with its integration base and with `master`. Replay [#548](https://github.com/rendall/simple-comment/pull/548) with `reviewChanges` using full SHAs. The classifier at `406bc9e` selected four guides for `7376320..c5b3cc1` and full validation for `ae790dc..c5b3cc1`. Repeat on the revised head. The older base lacks the classifier, so the replay provides no hosted evidence.

## Report one engineering result · behavior · C04, T04, T05

Every engineering PR receives an explicit outcome independent of Netlify.

- [ ] C04a [Actions, AC3] In `.github/workflows/netlify-api-test.yml`, remove the master-only restriction. Preserve the event-base classifier, merge verification and `always()` aggregate. Avoid duplicate push runs. Verify with T04a–c.
- [ ] C04b [Actions, AC3] Remove `deployment-gate`, its job-specific GitHub token reference and check/status permissions, `scripts/preview-gate.mjs` and `scripts/tests/preview-gate.test.mjs`. Remove the corresponding invocation in `scripts/test-validation.sh` and update the step name. Verify with T04a and T05.
- [ ] T04a [fixtures, AC2–3] Run `bash scripts/test-validation.sh`. Verify `scripts/validation-result.sh` accepts only the two combinations in AC3. Exercise failed quality, failed build or tests, unexpected skips, cancellation and missing mode. Check no deployment lookup remains.
- [ ] T04b [Actions, AC1–3] Observe passing and failing guide-only PRs to `master` with the workflow on the base. Verify no application jobs run. Confirm a mixed change requires the full path and failures block. Record event base, head, mode and job results.
- [ ] T04c [integration, AC1–3] Verify the target comparison and aggregate on a PR to an intermediate branch. Reject stale results after retargeting. Check #533 coverage explicitly. Until an older target has the workflow, record the gap and leave its hosted check open.
- [ ] T05 [CI, AC1–3] Run `yarn run ci:local --full` and inspect the revised PR's Actions jobs. Link results on #380. Distinguish the implementation PR's full run from the later T04b–c observations.

## Decide release readiness · behavior · C05–C06, T06–T07

Make the release decision visible before any merge to `master`.

- [ ] C05 [guidance, AC1–3] Align `docs/norms/ci-parity.md`, `docs/DEVELOPMENT.md` and `CONTRIBUTING.md` with actual target selection, local parity and the single engineering result. Check commands against T01–T05.
- [ ] C06a [review, AC4] Add a short release section to `.github/PULL_REQUEST_TEMPLATE.md` for master-bound PRs. Include engineering and review links, risk, hosted evidence or explicit rationale for omission, revision reconciliation and maintainer decision. Verify with T06.
- [ ] C06b [governance, AC4] Update `docs/norms/implementation.md` with the risk table, pre-merge hold conditions and post-release smoke check. Distinguish integration from release. Verify with T06–T07.
- [ ] T06 [review, AC4] Walk through a guide, an internal refactor, a low-risk correction, a user-facing feature and a security change. Hold a release with missing required evidence. Confirm equal squash trees preserve source evidence. In #548, `git rev-parse 'c5b3cc1^{tree}' 'd747464^{tree}'` returns the same tree twice. Check that a guide delta retains unaffected results and material code or configuration changes require renewed verification.
- [ ] T07 [transition, AC3–4] After approval and confirmed availability, inspect the saved protection settings. Rehearse the [ordered change and rollback](markdown-only-validation.md#settings-proposal) with [#550](https://github.com/rendall/simple-comment/pull/550). Verify success and failure without callbacks, one remaining required engineering context and a recorded release decision before merge. Link observed results on #380. Leave hosted evidence pending until observed.

## Closeout · mechanical · R01

- [ ] R01 [governance] After maintainer acceptance archive the plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark complete in the archived copy.
