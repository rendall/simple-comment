# Browse discussions in Service Home

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [accepted walkthrough](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384) covered search, sorting, opening discussions and context restoration. The earlier narrow-screen and paging evidence stands.

[Issue #528](https://github.com/rendall/simple-comment/issues/528) · [Service Home #530](https://github.com/rendall/simple-comment/issues/530)

The delegated integration lead reviewed and approved this technical plan, then reviewed and approved the executable checklist separately for the feature branch on 17 December 2026. Final maintainer acceptance remains open.

## Goal and scope

Give moderators a compact list and a dedicated conversation with existing review controls. Reuse the authenticated Home session and the ordinary comment components. Keep the new navigation and browsing code in the Home build. The bounded summary query belongs to the backend part of #528. Queue selection and advancement belong to #241 and creation belongs to #529. No role changes, guessed website URLs, activity timestamps or topic management controls are included.

## Acceptance and validation

- AC1–2. Submit literal title or identifier search, sort by creation time or title and navigate bounded pages. Show dates, identifiers, locks, loading, failures and distinct empty states. Check requests against the agreed topic client in component tests.
- AC3–4. A validated discussion route reads that conversation and never creates a topic. Reuse the shared authoring and moderation controls. Verify unavailable and missing cases as well as a normal discussion.
- AC5. Returning from a row restores filters, page, scroll and keyboard focus. A review deep link highlights its nested target without dropping ancestors or replies. Check successful actions, context and return navigation.
- AC6. Retain drafts after failed writes and ordinary refreshes. Ignore superseded results and discard private views with their authenticated viewer. Exercise deletion, replies and stale reads.
- AC7. Check keyboard navigation and a narrow layout with the integrated Home. Compare widget budgets and run repository checks with #502. Final evidence is reviewed on the feature branch.

## Executable checklist

### Baseline · mechanical

- [x] B01 [governance] Record approvals and verify the existing discussion moderation and refresh suites against the #530 starting point. AC1–7. Both suites passed, 32 tests on Node 24.23.0.

### List and shared conversation · behavior

- [x] C01 [Home] Use getTopicPage in Discussions.svelte, handle distinct states and administrator/owner creation. AC1–2, verify V01.
- [x] C02 [Home] Implement guarded reads in Conversation.svelte with shared comment controls and no first-visit creation. AC3–4, verify V01.
- [x] C03 [navigation] Restore the list, mark nested targets and preserve action outcomes while #241 makes fresh reads on return. AC5, verify V01.
- [x] C04 [discussion] Preserve removal reasons and reply drafts through failures and same-viewer refreshes. Reject obsolete read results and clear private content on denied access. AC6, verify V01.

### Verification · behavior

- [x] V01 [component] Run focused list, route, missing/failed, nested review, viewer, draft and existing moderation regressions. AC1–6.
- [x] V02 [integration] Verify mobile and keyboard operation and the widget build alongside the integrated Home. AC7.

### Results on 17 December 2026

The #241 queue refreshes on return or advance so its server state takes precedence over local actions. A failed removal previously cleared the reason on submit. The regression test failed before the fix and passed afterward. Review also exposed denied nested actions that left private text visible. The integration lead approved an optional write-failure callback under AC6. Home now clears the discussion and cached list on 401/403 before requesting a session check. The embedded widget supplies no such callback.

- V01 passed across all 16 component suites, 171 tests at this checkpoint, with `node_modules/.bin/vitest --config vitest.components.config.ts run --maxWorkers=3`. ESLint passed on the affected components, viewer helper and tests.
- V02 passed against a production build with intercepted responses in Chromium 138 at 375 × 812 and 1280 × 812. Verified keyboard opening on page two, search, sort, browser Back and explicit return with exact focus and scroll, long titles, missing discussion and zero topic writes. Independent review also verified nested context and a denied approval with the same viewer on recheck. The Cypress binary download returned HTTP 403, so the committed Cypress scenarios were exercised via Playwright locally.
- `node scripts/measure-embed-assets.ts <build-directory> --check-budget` passed on Node 24.23.0. The widget's initial assets measured 224,984 bytes raw and 72,293 gzip. Combined assets measured 326,682 raw and 114,456 gzip. Both totals increased by 137 bytes raw and 56 gzip from the branch baseline. The separate Home browser and moderation routes stay outside the widget.

### Closeout · mechanical

- [x] R01 [governance] After maintainer acceptance archive the plan and checklist together, preserve decisions and evidence, repair references and record remaining deferrals.
