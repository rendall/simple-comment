# Deliberate staging and production build filtering

[Issue #366](https://github.com/rendall/simple-comment/issues/366) · [PR #550](https://github.com/rendall/simple-comment/pull/550) · [Executable checklist](netlify-markdown-build-filter-checklist.md) · [Engineering and release review in #549](https://github.com/rendall/simple-comment/pull/549)

**Approved for implementation.** On December 22, 2026 the maintainer and PM approved the [revised plan](https://github.com/rendall/simple-comment/blob/398bc69/docs/plans/netlify-markdown-build-filter.md) and checklist with the AC3 staging amendment below. Settings, promotions, hosted rehearsals and merges remain separate decisions. The [December results](https://github.com/rendall/simple-comment/issues/366#issuecomment-7911197257) cover the earlier implementation.

## Goal and scope

Give reviewers a stable candidate. Deploy it when the team requests hosted evaluation. On production pushes, avoid publishing repository guides while ensuring that earlier unpublished code still ships.

Keep Netlify's Git integration, the existing application and installation assistant builds, Functions, database preparation, private moderation workflow and asset budgets. Remove GitHub PR lookups and branch filtering. No new deployment service, automatic promotion, runtime policy changes or production data in staging. [PR #549](https://github.com/rendall/simple-comment/pull/549) owns engineering validation, protection and the release record. Neither PR requires the other to be merged for code review.

## Acceptance criteria

### AC1 · Production alone can skip

In [the ignore command](../../scripts/should-skip-netlify-build.mjs), exit 0 only for a proven, opted-in production skip. Exit 1 to continue in every other case. A branch deploy, Deploy Preview or unknown context bypasses comparison and marker creation even if it inherits the production option. Remove the preview API client and branch alias logic from [the release helper](../../scripts/netlify-release.mjs).

Apply the [shared classifier](../../scripts/classify-markdown-changes.mjs) to the entire published-to-candidate difference. Only ordinary repository Markdown in the audited locations qualifies. Count additions, deletions and both sides of moves. Always build for mixed or unknown files, executable changes, configuration, dependencies, application copy and assets, including Markdown in `src/static/` and `src/deployment-pages/installation-assistant/`.

### AC2 · Compare with what production serves

The preceding commit and `CACHED_COMMIT_REF` cannot establish what survived a failed build, failed publication, deploy lock or rollback. Retain the public `/.well-known/simple-comment-release.json` marker inside the production artifact. After either successful build path, write only the verified site, branch, context and commit SHA. Keep browser and Netlify CDN `no-store` headers for both paths.

Read from the canonical production origin with a fresh query, no redirects and a four-second timeout. Require a successful response, matching identity, `no-store`, a Date within 60 seconds and absent or zero Age. The served SHA must be a distinct first-parent ancestor within 100 landings. Require both the net difference and **each landing** to qualify. A code change followed by a guide or a revert must build. Missing, stale, identical, shallow, divergent or uncertain evidence always builds. Suspend filtering if publication freshness becomes unreliable.

### AC3 · Promote a stable candidate

`staging` and `staging-2` are deployment pointers. Never develop on them or merge them back. After engineering review the tech lead reserves the branch for one acceptance activity. Require an explicit release or handoff from its owner and the recorded previous full SHA, or verified absence for a new branch. Record the owner, activity, slot, source revision and tree before promotion.

Move only the named staging ref to the exact reviewed commit with an explicit `--force-with-lease` against that reservation. This permits divergent candidates without a merge. Stop on an active reservation, unknown tip, race, no-op or historical skip directive. Check for suppression before accepting a deploy. See the [operator procedure](../INSTALLATION.md#promote-a-staging-candidate).

A later feature push leaves the hosted candidate unchanged. Promote corrections explicitly. Provision `staging-2` only for genuine concurrent work. Check origins, session configuration, nonproduction credentials and data isolation first. Share synthetic data only where safe. Use separate databases when test writes could interfere.

Record the deployed commit, tree, Netlify deploy ID, immutable deploy URL, relevant configuration differences and results in the #549 release record. Check the actual branch address for origin-sensitive behavior. A missing, failed or mismatched deploy cannot satisfy hosted acceptance. Keep the reviewed PR as the source for release.

For [#533](https://github.com/rendall/simple-comment/pull/533), verify the same candidate on staging before retiring the existing preview arrangement. Preserve [#534's accepted origin rehearsal and three overrides](https://github.com/rendall/simple-comment/issues/534#issuecomment-7813350010) through #533 acceptance and [#537's 31 checks and tab-return verification](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876). Recheck changed origins, API destinations, sessions and other affected behavior. Record any material differences. #533 still needs separate maintainer acceptance.

### AC4 · Intentional rebuilds and recovery

Keep filtering off by default. Allow an authorized private [build hook](https://docs.netlify.com/build/configure-builds/build-hooks/) to rebuild unchanged Git content after environment, private terms or other external changes. Verify a new deploy ID and the effective change. Keep hook URLs, terms and secrets out of evidence. If bypass behavior is uncertain, disable filtering in that context before rebuilding. Do not rely on retry semantics or skip directives in commits, PR titles or squash messages.

## Settings proposal

These settings require separate approval. First inventory effective dashboard settings, branch overrides, Git history and build metadata. Save a rollback snapshot without secret values. Confirm provider availability after the expected January 1, 2027 reset. December preview successes do not establish allowance recovery. A quota refusal before [the ignore command](https://docs.netlify.com/build/configure-builds/ignore-builds/) starts is an external blocker. No December retries, manual deploys or hooks.

1. Rehearse on an isolated site and database. Keep production on `master`. Add `staging` to the selected branch deploys, retaining #533 access during transition. Verify that branch-specific settings and data are safe before the first promotion. Verify AC3 before retiring any existing deployment path.
2. Coordinate one change window with #549. Keep ordinary previews available while GitHub still requires their results. After rehearsing engineering and release review, pause merges. Remove the three preview requirements as specified in #549, then disable automatic Deploy Previews and limit branch deploys to `staging` and any separately authorized staging branches. Verify ordinary PRs and feature pushes produce no deploy. Keep the Git integration enabled.
3. Separately approve production filtering last. For `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS` in **Builds**, leave all nonproduction contexts unset. On production only, go from unset to `observe` for a normal publication, verify the live marker and headers, then enable `1`. Smoke-test actual releases and confirm intended skips leave the published deploy ID unchanged.
4. **Rollback.** Unset the production option to resume normal builds. For a staging rollback, pause merges, restore the saved deploy settings and previews, confirm fresh results and restore GitHub protection with #549 before resuming. Preserve accepted evidence and never restore retired credentials.

## Verification and closeout

Engineering owns the [local fixtures and CI](netlify-markdown-build-filter-checklist.md). The maintainer controls settings and hosted acceptance. Record actual deployment evidence on #366, including the first authorized production observation. Keep hosted steps open until observed. Archive only after acceptance.
