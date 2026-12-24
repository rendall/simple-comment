# Implementation Conventions

Use [AGENTS.md](../../AGENTS.md#authorization) to determine the authorization required. For planned work, follow the approved [checklist](checklist.md). For directly authorized corrections, use the maintainer’s stated scope and expected result.

## Start State

Check `git status` and the current revision. Continue on the assigned branch. For new work from `master`, name the branch for the intent using lowercase kebab-case (`<verb>-<optionalAdj>-<noun>`), such as `fix-auth-cookie` or `upgrade-dependencies`. Preserve existing work and isolate unrelated changes. Establish the baseline with checks relevant to the task.

## Atomic Commits

Make each commit one coherent change that can be reviewed and reverted independently. Closely related checklist items may share a commit when they serve that change, for example a fix and its regression test. Keep unrelated work separate.

Verify each item before marking it complete. Include the corresponding checklist updates in the commit. Leave any unverified items open. Use a short imperative subject under 50 characters without tags or checklist IDs.

## Validation Selection

- For behavior and contract changes, prefer a focused test that fails before the fix and passes afterward.
- For build and tooling changes, verify the artifact contract and exercise the resulting application.
- For documentation and governance, check references, commands and cited evidence against the repository. Check related guidance for contradictions.

## Working Loop

Work in dependency order. Use existing checks when they cover the requirement. Implement the smallest change that satisfies it and check for regressions. Correct invalid test assumptions with evidence. Never weaken a test to hide a failure.

Follow [Judgment and scope](../../AGENTS.md#judgment-and-scope) when new findings arise. If passing a required check would require unrelated changes, explain the blocker and seek direction on that work.

## PR Readiness

- Follow the [local validation rule](ci-parity.md#local-validation-before-a-pr) for the entire PR. Record the selected validation path. If a change makes repository Markdown a build input, narrow the shared classifier and add regression coverage in the same PR. Fix relevant lint and formatting errors and repeat affected checks. Document any concrete blocker and the resulting evidence gap.
- Push the reviewed commits and verify the PR diff. Summarize scope, validation results and limitations. Identify any remaining acceptance work and its owner or tracking issue.
- Account for every planned item. Obtain explicit maintainer approval before deferring an agreed requirement or reducing its required verification. Record the rationale and disposition. Leave outstanding acceptance and closeout items open.

## Release readiness before merging into master

Integration PRs need independent engineering review and successful validation against their actual target. After retargeting, [obtain a fresh result](ci-parity.md#after-changing-the-target-branch). Review CI and decision script changes independently of their own green result.

A merge into `master` can publish immediately. The tech lead records the following decision in the [PR](../../.github/PULL_REQUEST_TEMPLATE.md) before merging. Consider all changes that could ship, including earlier unpublished work. Use the strongest applicable verification for overlapping risks.

| Change                                                   | Evidence                                        |
| -------------------------------------------------------- | ----------------------------------------------- |
| Repository-only guides                                   | Document checks and reference review            |
| Internal refactoring or tests                            | Engineering verification                        |
| Small, low-risk runtime correction                       | Focused checks and an explicit staging decision |
| User-facing feature                                      | Staging product acceptance                      |
| Authentication, security, database or deployment changes | Relevant hosted verification                    |

1. Link the current engineering result and review. Explain any decision to omit staging. Where required, record the acceptance activity, reviewed source commit, Git tree, Netlify deploy ID, immutable deploy URL, relevant configuration differences, tests and acceptance. Keep secrets out of the record. Use only a deliberately promoted candidate for staging. Never develop on staging or merge it back.
2. Compare the accepted tree with the current prospective merge tree using `git rev-parse "$accepted^{tree}" "$merge^{tree}"` on verified local revisions. A squash can preserve the tree under a new SHA. If trees differ, inspect `git diff --name-status "$accepted" "$merge"` and the actual changes. Check external inputs separately. Preserve unaffected evidence for a guide typo. Reverify material changes and renew affected acceptance. Reconcile again if the base or head changes.
3. **Record the maintainer's release decision before merge.** Hold for missing, stale or unsuccessful evidence, including required hosted checks during an outage. A passing engineering result alone cannot authorize release. Keep skip directives out of the squash message.
4. After merge, reconcile the actual result with the approved tree. Confirm the intended deployment or verified skip. Smoke-test a published release and record the outcome. Investigate unexpected differences before the next release.

## Phase Closeout

Complete the [standard closeout item](checklist.md#mandatory-phase-closeout) once all acceptance requirements are met or the maintainer has recorded an explicit disposition. A merge alone does not establish final acceptance.

- While required verification or review remains outstanding, keep the planning documents in `docs/plans/`. Record what remains, who owns it and what evidence will resolve it.
- After acceptance, move the combined document or the separate plan and checklist to `docs/archive/`. Include the moves in the implementation PR if possible. Submit a documentation follow-up when acceptance comes after merge.
- Preserve approval history, validation evidence, exceptions and the disposition of deferred or superseded items. Link outstanding work to its tracking issue.
- Repair affected references and mark closeout complete only in the archived copy.
