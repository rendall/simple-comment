# Engineering validation and release readiness

[Issue #380](https://github.com/rendall/simple-comment/issues/380) · [PR #549](https://github.com/rendall/simple-comment/pull/549) · [Executable checklist](markdown-only-validation-checklist.md) · [Production filtering and staging in #550](https://github.com/rendall/simple-comment/pull/550)

**Approved for implementation.** On December 22, 2026 the maintainer and PM approved the [revised plan](https://github.com/rendall/simple-comment/blob/2a8ba9a/docs/plans/markdown-only-validation.md) and checklist with the AC3 retargeting amendment below. Settings changes, promotions and merges require separate authorization. [Earlier evidence](https://github.com/rendall/simple-comment/issues/380#issuecomment-7910920599) covers the previous proposal with the preview gate.

## Goal and scope

Give every engineering PR a conclusive GitHub Actions result appropriate to its changes, independent of Netlify. Promote a stable candidate when hosted verification is warranted. Since merging into `master` can deploy immediately, decide release readiness **before merge**.

Keep local parity, the shared classifier, application checks, existing budgets and independent CodeQL. Update the PR template and contributor guidance. Use existing review conventions for product acceptance. No automatic release gate, provider polling, deployment orchestration or new service. #550 owns Netlify settings, operator guidance and published-revision filtering. The changes remain independently reviewable.

## Acceptance criteria

### AC1 · Compare the entire PR

Use the current target branch as the base. Compare the clean committed tree across the full base-to-head range. On GitHub, read the [classifier](../../scripts/classify-markdown-changes.mjs) from the event base and verify the test merge parents and tree against the recorded base and head. For a missing classifier, dirty tree, missing or divergent history, empty diff, unusual file mode or comparison error, require full validation.

At `ae790dc`, the eligible set included 211 Markdown files under `docs/`, six named root files and `.github/PULL_REQUEST_TEMPLATE.md`. Only ordinary non-executable Markdown at audited locations qualifies. Count additions, deletions and both sides of moves. Always validate shipped assets, including `src/static/` and `src/deployment-pages/installation-assistant/`, visible copy, dependencies, configuration, scripts and mixed or unknown files in full. Narrow the classifier and fixtures with any new build input.

### AC2 · Keep local and hosted validation aligned

Use the locked Prettier and Markdownlint checks on literal surviving filenames, including guides ignored by repository-wide formatting. A deletion-only change validates the comparison and reports zero surviving files. Review removed references manually. No application install, build or tests on this path. Full runs retain installation, routing fixtures, lint, formatting, type checks, production build, budgets and test suites.

Refresh the intended base before `yarn run ci:local`. Use [the full target branch ref](../norms/ci-parity.md#local-validation-before-a-pr) and `--base FETCH_HEAD` on intermediate PRs and `--full` when needed. A guide-only child PR may qualify even when the parent integration branch contains application changes. Reclassify the complete integration PR against `master`.

### AC3 · One engineering result

Use `pull_request` across target branches in [the PR workflow](../../.github/workflows/netlify-api-test.yml). Removing the master-only filter covers integration branches without maintaining a branch list or adding a duplicate push workflow. Avoid workflow-level path filters and skip directives. Trigger on `opened`, `synchronize` and `reopened`. Exclude `edited` so a description or title edit cannot start full CI or replace a failure with a skipped result.

**After changing a PR target**, pause integration. Follow the [mandatory retarget procedure](../norms/ci-parity.md#after-changing-the-target-branch). Close and reopen the same PR without deleting the source branch. Require a new run for the new target and verify its event, base SHA, head SHA and test merge. Reject old results and reruns of old events even when the head is unchanged.

The [#533](https://github.com/rendall/simple-comment/pull/533) integration branch at `d747464` still has a master-only workflow. Confirm availability on older bases and coordinate any update with the maintainer. Record missing coverage separately from local results.

Keep `test-netlify-functions` as the final engineering result. Run it even after upstream failures. Accept exactly these combinations.

| Path                                  | Quality                           | Build                 | Tests                 |
| ------------------------------------- | --------------------------------- | --------------------- | --------------------- |
| Verified Markdown                     | Success including document checks | Intentionally skipped | Intentionally skipped |
| Full, including uncertain comparisons | Success                           | Success               | Success               |

Failures, cancellations, unexpected skips and missing or unknown results cannot pass. Remove `deployment-gate`, `scripts/preview-gate.mjs`, provider-specific tests and check/status read permissions. Neither path waits for Netlify. A green check establishes engineering validation only.

### AC4 · Record release readiness before merging into master

Use a short PR section. The tech lead records the risk assessment and either the staging evidence or the reason for omitting staging. Consider any earlier unpublished code that this release might publish. The maintainer reviews the applicable evidence before authorizing release. GitHub will enforce engineering checks. Reviewers must enforce this release decision.

| Change                                                   | Evidence expected                              |
| -------------------------------------------------------- | ---------------------------------------------- |
| Repository-only guides                                   | Document checks and reference review           |
| Internal refactoring or tests                            | Engineering verification                       |
| Small, low-risk runtime correction                       | Focused checks and a reasoned staging decision |
| User-facing feature                                      | Staging product acceptance                     |
| Authentication, security, database or deployment changes | Relevant hosted verification                   |

For overlapping risks, cover each applicable outcome. Required hosted work remains pending during an outage.

1. Link the engineering result, reviewed head and target, independent review and risk decision. Review changes to CI or decision scripts independently of their own green result.
2. Where staged, record the accepted commit and Git tree, deploy ID, immutable deploy URL, relevant configuration differences, tests and acceptance. Keep sensitive values out of the PR.
3. Compare the accepted tree with the prospective merge tree on the current base. A squash can change the SHA while preserving content. Inspect differing paths and external inputs. Retain unaffected evidence for a guide typo. Reverify material changes and renew affected acceptance. Reconcile again if the base or head changes.
4. Record the maintainer's decision and outstanding blockers. Hold the merge if evidence is missing, stale or unsuccessful. After merge, check the resulting tree and actual publication or intended skip. Smoke-test a published release.

## Settings proposal

Read-only inspection of `master` at `ae790dc` confirmed four required contexts for non-admins. No additional branch rules were returned. The earlier administrative query returned HTTP 403. The administrator must snapshot current settings and review the exact delta separately. Preserve other protections, review rules, bypasses and strictness.

| Context                  | Source app           | Proposed action                        |
| ------------------------ | -------------------- | -------------------------------------- |
| `test-netlify-functions` | GitHub Actions 15368 | Keep required                          |
| `deployment-gate`        | GitHub Actions 15368 | Never add                              |
| `deploy/netlify`         | Netlify 13473        | Remove together with both rules checks |
| `Header rules`           | Netlify 13473        | Remove                                 |
| `Redirect rules`         | Netlify 13473        | Remove                                 |

1. Keep all existing checks during review and the reported December outage. A temporary exception would require a separate maintainer decision. Verify the revised workflow, review process and staging handoff under the existing protections. Where the workflow must land first, require current checks and release approval for that merge.
2. After proof and separate settings approval, pause merges. Remove the three Netlify requirements together before #550 disables automatic previews. Confirm successful and blocking PR results without provider callbacks. Confirm the reviewer holds a release with a missing decision even when automated checks pass. Resume only after verification.
3. **Rollback.** Pause merges. Restore automatic previews with #550 and obtain fresh results. Restore the three Netlify contexts with their original app bindings, keep the engineering check and verify the snapshot before resuming. Keep merges blocked if the provider is unavailable.

## Verification and closeout

Engineering records local and Actions evidence on #380. The maintainer owns release approval, protection changes and hosted acceptance with #366. Recheck availability after the expected January 1, 2027 reset. December preview successes do not confirm allowance recovery. Record quota refusals as external blockers. Keep the [checklist](markdown-only-validation-checklist.md) active through observed acceptance.
