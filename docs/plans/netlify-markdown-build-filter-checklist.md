# Deliberate staging and production filtering checklist

[Plan and rollout](netlify-markdown-build-filter.md) · [#366](https://github.com/rendall/simple-comment/issues/366) · [#550](https://github.com/rendall/simple-comment/pull/550) · [Previous checklist](https://github.com/rendall/simple-comment/blob/32f113c/docs/plans/netlify-markdown-build-filter-checklist.md)

**Approved with the AC3 amendment.** The maintainer and PM approved the [December 22 checklist](https://github.com/rendall/simple-comment/blob/398bc69/docs/plans/netlify-markdown-build-filter-checklist.md) with a safe handoff procedure. Retain [earlier evidence](https://github.com/rendall/simple-comment/issues/366#issuecomment-7911197257) for unchanged behavior. No live changes are authorized by this checklist.

## Production decisions · behavior · C01–C04, T01–T03

Only a verified production guide change may skip.

- [x] C01 [Git, AC1] Reuse `markdownDelta` and `reviewChanges` from `scripts/classify-markdown-changes.mjs`. Verified at `32f113c` by the classifier fixtures. Repeat T01 on the revised head.
- [x] T01 [Git, AC1] Run `node --test scripts/tests/classify-markdown-changes.test.mjs`. Check additions, deletion, moves across the boundary, both shipped directories, text, mixed inputs and unavailable history.
- [x] C02 [build, AC2] Restrict `release` and `publishMarker` in `scripts/netlify-release.mjs` to production. Keep `scripts/write-netlify-release-marker.mjs` after successful builds and the two no-store headers in `netlify.toml`. Verify with T02.
- [x] T02 [artifacts, AC2] Exercise configured and assistant builds with synthetic metadata. Confirm failed builds cannot publish a marker. Inspect `dist/.well-known/simple-comment-release.json`, allowed fields and header rules. Check opt-out, invalid identity and all nonproduction contexts emit no marker. Confirm actual response headers in T04a.
- [x] C03 [filter, AC1–2] Keep `published` and `docsSincePublish` on the production origin. Remove `preview`, PR metadata lookup and branch URL handling. Make `skipBuild` bypass all nonproduction contexts before Git or HTTP access. Verify with T03a–b.
- [x] C04 [operations, AC4] Preserve the disabled, observation and incoming-hook paths in `skipBuild` and the continue-on-error behavior of `scripts/should-skip-netlify-build.mjs`. Verify with T03c.
- [x] T03a [fixtures, AC1] Replace preview and branch skip expectations in `scripts/tests/netlify-release.test.mjs`. Assert exit 1 and zero requests for staging, another branch, previews and unknown contexts even with `1` set.
- [x] T03b [fixtures, AC1–2] Check exit 0 for consecutive eligible landings. Require exit 1 for earlier unpublished or reverted code, mixed merges, unexpected marker identity, stale responses, rollback to a code gap, network errors, identical or missing revisions and the history limit.
- [x] T03c [fixtures, AC4] Run `node --test scripts/tests/netlify-release.test.mjs` with Node 18 before dependency installation. Assert normal builds with unset, `observe` or hook inputs, including unchanged Git. Check logs for synthetic secret leakage.

## Operator guidance and regression · behavior · C05–C06, T05–T06

Make the deployment decision reproducible before requesting activation.

- [x] C05 [guidance, AC1–4] Use [the deployment guide](../DEPLOYMENT.md) for production-only opt-in, deliberate staging, private rebuilds and rollback. Check against the plan, effective `netlify.toml` and [#549](https://github.com/rendall/simple-comment/pull/549). Remove obsolete preview and branch opt-in instructions.
- [x] C06 [staging, AC3] Document a single owner and release record per slot, skip checks, an exact leased update of the deployment pointer and a ban on development and merging back. Guard the push in `scripts/promote-staging.sh`. Verify with T06 and T04d.
- [x] T06 [local Git, AC3] In `scripts/tests/staging.test.mjs`, use a disposable bare remote. Exercise creation, divergent reassignment, preserved trees, active or stale slots, missing authority, wrong refs, unchanged tips and historical skip markers. No live pushes.
- [ ] T05 [CI, AC1–4] Run `yarn run ci:local` on the whole PR. Check the revised fixtures, both build paths and existing budgets. Link the revision, local and Actions results and any limitations on #366. Keep the two PRs independently reviewable. Final run links belong on #366 after the push.

## Hosted acceptance · behavior · T04a–T04g

Pending availability after the expected January 1, 2027 reset. Rehearse on an isolated site and database first. Record context, Git commit and tree, deploy ID, immutable URL, observed decision and results without secrets. Stop and record any quota refusal.

- [ ] T04a [baseline, AC2] Inventory settings and confirm available Git history. In the rehearsal site's production context publish with `observe`. Check both build modes, response freshness, marker identity and the marker after rollback.
- [ ] T04b [filter, AC1–2] Enable `1` there. Confirm consecutive guides keep the same published ID. Prove shipped Markdown and application changes deploy. After an unpublished code change, confirm a guide push publishes the missing code.
- [ ] T04c [rebuild, AC4] Change a harmless external input with unchanged Git. Verify an authorized private hook publishes a new ID with the intended behavior. Unset the option and verify normal building resumes.
- [ ] T04d [staging, AC3] Record a reservation and promote a reviewed commit. Verify handoff across divergent candidates, the deployed tree, skip handling and isolation. Prove a feature update leaves staging unchanged, a deliberate second promotion builds, and a failed candidate cannot be accepted.
- [ ] T04e [migration, AC3] Before retiring #533 access, compare its chosen candidate on staging, confirm actual API routes and session behavior and link reused evidence. Preserve the three overrides through acceptance. Record changed checks and obtain the maintainer's transition decision.
- [ ] T04f [cutover, AC3–4] With approval, follow the [settings order and rollback](netlify-markdown-build-filter.md#settings-proposal) with #549. Confirm ordinary PRs complete without previews, only selected branches deploy and recovery restores required checks. Record the observed configuration.
- [ ] T04g [production, AC1–4] After separate approval, verify the production marker before activation. Observe the next ordinary guide skip and application publication with smoke results. Do not generate extra releases for evidence. Leave unobserved cases pending.

## Closeout · mechanical · R01

- [ ] R01 [governance] After maintainer acceptance archive the plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark complete in the archived copy.

## Integration update

The operator procedure moved out of the first-time installation guide after #562. See [the original T05 verification](https://github.com/rendall/simple-comment/issues/366#issuecomment-7949222538), [first staging promotion and technical comparison](https://github.com/rendall/simple-comment/issues/366#issuecomment-7955637991) and [final Service Home acceptance](https://github.com/rendall/simple-comment/issues/530#issuecomment-7988919628). These observations cover part of T04d and the application comparison in T04e. Keep the remaining hosted checks, protection changes and production activation separate.
