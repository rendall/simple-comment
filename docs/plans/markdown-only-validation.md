# Markdown-only local and hosted validation

[Issue #380](https://github.com/rendall/simple-comment/issues/380) · [Executable checklist](markdown-only-validation-checklist.md) · [Original proposal](https://github.com/rendall/simple-comment/blob/a522d7989862209f28094e2ec419a233e7b9f850/docs/plans/markdown-only-validation.md)

The maintainer authorized focused implementation and PRs in December 2026. Protection and provider settings require separate approval. This revises the proposal to cover both shipped directories and to resolve the missing checks identified in [#366](https://github.com/rendall/simple-comment/issues/366).

## Goal and scope

Give guide edits fast feedback and a complete PR decision. Preserve full validation and deployment evidence for application changes. Keep CodeQL independent. Netlify filtering, live configuration and operator rebuilds belong to #366.

## Audit and acceptance criteria

1. **AC1 · Comparison.** At `ae790dc`, 211 of 220 tracked Markdown files live in `docs/`. Six named root guides and the PR template are also repository-only. The Vite public tree includes `src/static/img/showcase/README.md`. The unconfigured build copies `src/deployment-pages/installation-assistant/vendor/README.md` along with the entire assistant. Reviewed build scripts, frontend, Functions and test inputs. Allow only the [audited locations](../../scripts/classify-markdown-changes.mjs). Both sides of every move must qualify. Reject unusual modes, unknown inputs, empty comparisons, missing, shallow or divergent history and comparison errors. A new build input must narrow the allowlist in the same change.
2. **AC2 · Validation.** Compare the clean committed tree to the current ancestor base. GitHub reads the classifier from the event base and verifies both merge parents and the head tree. An absent base classifier selects full validation, including this implementation PR. Run pinned Prettier 3.8.1 and Markdownlint 0.42.2 with existing rules and an isolated npm lock under Node 24.23.0. Use literal filenames, including under `docs/`, and no application dependencies for this path. Full runs retain all application steps plus routing fixtures.
3. **AC3 · Required result.** Every PR to master enters the workflow. The legacy aggregate accepts only successful quality with explicitly classified Markdown and both application jobs skipped, or full validation with all three jobs successful. The final `deployment-gate` runs even after failure. Successful Markdown needs no provider callback. Full requires successful validation and authenticated provider results on the PR head. Missing results time out, lookup errors fail and ambiguous results block. Rerun the gate after a late provider result or redeploy. A completed Actions job is a snapshot and cannot continuously observe subsequent redeploys.

## Settings proposal

Read-only inspection of [master](https://github.com/rendall/simple-comment/branches) via `GET /repos/rendall/simple-comment/branches/master` confirmed protection for non-admins. No additional branch rules were returned. The admin endpoint returned 403. Preserve the existing strictness, review, bypass and other settings. Have the administrator snapshot them before rollout.

| Required context on master | App ID                 | Proposed change |
| -------------------------- | ---------------------- | --------------- |
| test-netlify-functions     | 15368 (GitHub Actions) | Keep            |
| deployment-gate            | 15368 (GitHub Actions) | Add first       |
| deploy/netlify             | 13473 (Netlify)        | Remove last     |
| Header rules               | 13473 (Netlify)        | Remove last     |
| Redirect rules             | 13473 (Netlify)        | Remove last     |

The read-only gate checks the latest deploy status from Netlify bot 40209326, the exact preview URL for this PR, and two completed Netlify app checks from the same project and deploy ID. Only success or the specific neutral no-rules outcome is valid for rule checks. The pending status URL ties results to the deploy when available. For manual retries, rule checks must post after the previous final status. Reject truncated evidence. The site identity is specific to this repository. Fork operators need to adapt it before requiring the gate.

1. Keep all existing requirements and filtering disabled through the outage. A temporary merge exception requires a separate maintainer decision. The old requirements can block these PRs. After reset, land the reviewed workflow with native checks passing. Test the application and docs paths under the existing requirements on fresh PRs. Avoid copied skip directives in PR titles and squash messages.
2. Before replacing independent checks, protect the Actions definition and decision scripts against unreviewed changes. Require trusted owner review for `.github/workflows/**`, `.github/CODEOWNERS` and `scripts/**` (proposed owner `@rendall`, subject to maintainer review of self-approval constraints). App binding alone cannot distinguish jobs defined by different workflows. If trusted review cannot be enforced, retain native requirements. Add the new Actions context alongside the four current requirements. Verify green and blocking outcomes on current heads including the hosted checklist.
3. Only after approval and proof, remove the three raw Netlify requirements together. Leave the integration enabled. Require both Actions contexts. Enable #366 filtering last. Update outstanding PRs to the reviewed base before relying on the new checks.
4. **Rollback.** Disable the Netlify ignore opt-ins, restore all three app-bound Netlify contexts before removing the new gate, retain the legacy aggregate, refresh missing previews and verify the saved settings. Revert the workflow only after restoring protection. Keep merges blocked if the provider is unavailable.

## Verification and closeout

Run the [checklist](markdown-only-validation-checklist.md) with disposable Git histories, controlled GitHub responses and full CI. The maintainer owns settings and post-reset acceptance. Keep these records active until observed hosted results are linked. The reported allowance reset is January 1, 2027. Neither a local fixture nor a successful validation aggregate proves deployment.
