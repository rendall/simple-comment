# Discussion comment counts · executable checklist

Rendall approved the [plan at 7c11cd1](https://github.com/rendall/simple-comment/blob/7c11cd1d114fd11979478dbd527fc976c685fc3b/docs/plans/discussion-comment-counts.md) on 27 December 2026. [#596](https://github.com/rendall/simple-comment/issues/596) · [Plan and acceptance criteria](discussion-comment-counts.md)

**Rendall approved this checklist on 27 December 2026.** See the [measurements and decisions](discussion-comment-counts-results.md) for S01–M07. Proceed with affordable counts. Shipping **Popularity** requires a separate decision. Record evidence with each completed item and leave unverified items open.

## 1. Establish comparable results · mechanical

**S01–S03.** Prepare one reproducible comparison before changing product code.

- [x] S01 `[source]` **A2** · Check the working tree, branch `show-discussion-counts`, tip and refreshed `master`. Compare with planned base `a432dc0`. Record the actual unchanged baseline, any intervening changes, Node and MongoDB versions and run conditions.
- [x] S02 `[data]` **A1, A2** · Seed disposable local MongoDB with the [required indexes](../../scripts/database-indexes.ts), 250 discussions and 10,000 descendants. Record the seed, indexes, depth and size distribution. Include sparse and ordinary pages, several threads of at least 2,000 comments on one page, deep chains and published replies below held and deleted parents.
- [x] S03 `[reference]` **A1, A2** · Derive expected counts, ordered permanent IDs and `hasMore` from the seed independently of MongoDB traversal. Preselect ordinary and large-thread cases at limits 25 and 50, first and later pages, unfiltered and selective searches. Include a pair with more matching roots outside the same date-sorted page. Verify identical displayed IDs and counts for that pair.

## 2. Measure and decide · behavior

**M01–M07.** Use S01–S03 and the same local `src/functions/topic.ts` handler for all three variants. Keep experimental changes disposable. Correctness precedes timing.

- [x] M01 `[baseline]` **A2** · Exercise unchanged `topicPageCursor` and `readTopicPage` in `src/lib/topic-query.ts`. Check the expected page, order and continuation against S03.
- [x] M02 `[counts]` **A1, A2** · Prototype one aggregation in `readTopicPage` after removing the lookahead row. Start from returned permanent IDs and follow `id` to `parentId` with `$graphLookup` and simple collation. Count descendants once, excluding deleted records and explicit `isApproved: false` only after traversal. Check totals against S03, including zero and case-distinct IDs under title sorting.
- [x] M03 `[popularity]` **A1, A2** · In the disposable query variant, filter matching live roots, count all matching threads as in M02 and discard descendant data. Sort by count descending, creation time descending, then `discussionId` and `_id` ascending before paging. Verify S03 including zeros, a winner from page three by date, a search excluding it and ties across a page boundary.
- [x] M04 `[timing]` **A2** · Warm up, alternate variants and retain 30 measured requests per variant per case. Record raw times, medians, 95th percentiles and differences from baseline and between popularity and page counts. Repeat borderline cases. Report any interrupted series as incomplete.
- [x] M05 `[database]` **A2** · Collect MongoDB `executionStats` separately from timing. Record indexes, keys and documents examined, scans, memory pressure and spills where available. Explain how work changes when only the off-page population grows. Identify missing evidence.
- [x] M06 `[decision]` **A2** · Report the counts result under the rule below. If expensive or uncertain, **stop before product changes** and bring Rendall the evidence and smallest alternatives. Otherwise proceed to slice 3 after recording M07.
- [x] M07 `[decision]` **A2** · Report popularity independently. Defer expensive or uncertain sorting. If promising, present the scaling evidence to Rendall for a separate decision. Confirm the experimental sort is absent from the delivery diff.

**Apply separately to each variant.** Subtract baseline p95 from variant p95 for the same case. Pause that variant for review above **+100 ms on ordinary pages** or **+250 ms on pages with large threads**. Also pause on timeouts, spills, unexpected scans or material resource costs on the public endpoint. A paused popularity experiment does not block affordable counts.

## 3. Deliver the summary field · behavior

**B01–B03, T01–T03.** Requires a favorable M06. Keep the existing read permissions, sort options and all write paths intact.

- [x] B01 `[database]` **A1, A2** · Apply the verified M02 aggregation to `src/lib/topic-query.ts`. Return only permanent root IDs and totals from the aggregation. Skip author joins. Verify with T01 and T02.
- [x] B02 `[api]` **A2, A3** · Add required `commentCount` to `TopicSummary` and merge totals by permanent ID in `readTopicPage`. Preserve row order and `hasMore`. Propagate calculation failures through the existing error path. Verify with T02 and T03.
- [x] B03 `[contract]` **A3** · Require an integer with minimum zero on `TopicPage` items in `src/schema/simple-comment-openapi3.json`. Align [API guidance](../API.md#topic) and the [summary example](../topic-browser.md). Verify with T03.
- [x] T01 `[backend]` **A1, A4** · Extend `src/tests/backend/topic-browser.test.ts` against MongoDB. Check the next fetch after posting, replying, holding, approving and deleting. A parent with two published replies counts as three, then two if held or deleted. Include missing approval flags, automatic and manual holds, deep replies and empty threads.
- [x] T02 `[backend]` **A2, A4** · In the same suite, verify one count aggregation for displayed IDs only, none on empty, invalid or denied requests. Cover all three existing sorts, literal search, case-distinct IDs, pagination and failed aggregation. Confirm `sort=popularity` still returns 400.
- [x] T03 `[contract]` **A1, A3** · Check handler output and `src/tests/backend/service-home-contract.test.ts` against the schema and example. Require the same published count across authorized viewers, no private fields, unchanged access restrictions, original unqualified list and single-topic responses.

## 4. Show the count in Service Home · behavior

**H01–H02, T04–T07.** Use slice 3’s verified summary. Preserve the existing list lifecycle.

- [x] H01 `[client]` **A3** · Validate the required count in `validSummary` in `src/entry/topic-browser.ts`. Reject malformed pages through `getTopicPage`. Verify with T04.
- [x] H02 `[home]` **A3** · Render the count beside the creation date in `src/entry/Discussions.svelte`. Keep the title, identifier, lock indicator, menu and default **Newest created** order. Retain the last fetched counts on ordinary Back navigation. Verify with T05 and T07.
- [x] T04 `[client]` **A3, A4** · In `src/tests/frontend/topic-browser.test.ts`, accept zero and positive integers. Reject missing, negative, fractional, null and string values. Check one summary request per fetch.
- [x] T05 `[component]` **A3, A4** · In `src/tests/frontend/components/Discussions.test.ts`, verify **0 comments**, **1 comment**, **2 comments**, row actions, refreshed counts and retry after errors without showing false zeros.
- [x] T06 `[component]` **A3, A4** · Give the late summary response in `src/tests/frontend/components/ServiceHome.test.ts` a valid count. Confirm signing out still prevents previous results from appearing.
- [x] T07 `[browser]` **A3, A4** · Extend `cypress/e2e/generic/discussion-browser.cy.js`. At 375 px and desktop width, check readable rows without horizontal overflow, keyboard navigation, focus and scroll restoration. Preserve search, sort and page on Back without another summary request.

## 5. Verify and close · mechanical

**V01–V07, G01.** Verify the final candidate after slices 3 and 4. Follow [release readiness](../norms/implementation.md#release-readiness-before-merging-into-master).

- [ ] V01 `[performance]` **A2, A4** · Repeat the matched counts comparison on the final implementation using S03 and M04–M06. Record results and resolve any new pause condition before acceptance.
- [ ] V02 `[widget]` **A4** · Compare matched [production builds](../PERFORMANCE.md#production-asset-report). Verify unchanged widget assets, all four budgets and a single initial JavaScript request.
- [ ] V03 `[ci]` **A4** · Run [full local validation](../norms/ci-parity.md#local-validation-before-a-pr) against refreshed `master`. Link successful hosted CI for the actual target and candidate in the PR.
- [ ] V04 `[review]` **A4** · Obtain independent engineering review of the integration diff. Check scope, resolve findings and record Linnea’s technical acceptance with the measurements. Confirm no widget or write changes, stored counters, migrations, new indexes, dependencies, background work or polling.
- [ ] V05 `[staging]` **A3, A4** · On [authorized isolated staging](../DEPLOYMENT.md#promote-a-staging-candidate), compare known totals with the API and rendered rows. Record revision, tree, deployment, relevant configuration differences, observations and Rendall’s product decision.
- [ ] V06 `[release]` **A4** · Reconcile the accepted and prospective merge trees and external inputs. Record Rendall’s separate release authorization before merging. Recheck if the candidate changes.
- [ ] V07 `[operations]` **A4** · After authorized integration, verify the actual tree and deployment, smoke-test the published result and record the outcome.
- [ ] G01 `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

— Linnea, Technical Director
