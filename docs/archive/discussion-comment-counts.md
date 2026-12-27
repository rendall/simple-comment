# Comment counts in Service Home

[Issue #596](https://github.com/rendall/simple-comment/issues/596) · [Base a432dc0](https://github.com/rendall/simple-comment/commit/a432dc0273a55113520835b25af00c169fc3581f) · Approved by Rendall · 27 December 2026

**Decision.** Measure both queries first and add counts if the cost is acceptable. See the [approved checklist](discussion-comment-counts-checklist.md). The **Popularity** experiment will tell us whether to recommend a public sort option. Shipping it requires a separate decision.

**Completed.** Rendall accepted [#597](https://github.com/rendall/simple-comment/pull/597). Published counts shipped on 27 December 2026. Popularity remains deferred on [performance evidence](discussion-comment-counts-results.md). See the [release record](discussion-comment-counts-checklist.md#acceptance-and-release--27-december-2026).

## Goal and scope

Owners should be able to scan **Service Home → Discussions** and see which conversations have published contributions. Show **12 comments · Dec 24, 2026** beside the existing title and identifier. Keep the date of creation, lock indicator, menu and default **Newest created** order.

Limit delivery to the summary read, Service Home, contract documentation and tests. Leave the widget, individual discussions, unqualified `GET /topic` and all write paths unchanged. Exclude stored counters, migrations, new indexes, dependencies, background work, polling, activity scoring and discussion management changes.

## A1 · Count published contributions

Use the [existing publication rules](../../src/lib/MongodbService.ts) for every viewer who may read summaries. Count each nondeleted comment or reply once unless `isApproved` is explicitly false. Exclude the root and all deletion or hold placeholders. A parent with two published replies counts as three. Hiding or deleting the parent leaves two. Traversal must continue through that parent.

## A2 · Compare three reads before building the UI

Use the existing topic handler and disposable MongoDB with the [required indexes](../../scripts/database-indexes.ts). Keep the existing permission and query checks ahead of any counting.

1. **Baseline.** Run the unchanged [summary query](../../src/lib/topic-query.ts) for matched comparisons.
2. **Counts.** Keep search, ordering and pagination intact. Discard the extra row used for `hasMore` before counting. For a nonempty page, use one additional aggregation keyed by the returned roots’ permanent `id` values. Traverse indexed `parentId` links with `$graphLookup` and simple binary comparison, even under case-insensitive title sorting. Apply A1 after traversal. Return only IDs and totals to the handler. Skip author joins.
3. **Popularity.** In a disposable variant, filter roots by the same search, compute A1 for every match, discard descendant data and rank before paging. Sort by count descending, then newest creation date, then ascending `discussionId` and `_id`. Include zeros. Verify a winner originally on page three, a search excluding it, ties across pages and correct `hasMore` against known fixture results.

### Measurement

Recreate the [#528 study scale](../archive/service-home-528-api.md#verification-evidence) of 250 discussions and 10,000 replies. Use the same seeded data for all three reads and verify the expected rows and applicable counts before timing. Include a sparse page, a page with several threads of 2,000 or more comments, and deep replies. Add a comparison that grows the matching set outside a fixed date-sorted page. Cover 25 and 50 rows, first and later pages, unfiltered and selective searches.

Alternate the variants after warm-up. Record revisions, versions, fixture distribution, raw timings, median and 95th percentile over 30 requests per measured case. Collect MongoDB execution statistics separately, including index use, keys and documents examined, memory pressure and spills where available. Report absolute times and differences against baseline, including the extra cost of popularity over counts. Keep load tests local. Check the final counts implementation against the same baseline before acceptance.

### Decision after measurement

I propose review thresholds for this experiment. Compare each variant’s 95th percentile request time with the matched baseline. Pause that variant for review if it adds over **100 ms on ordinary pages** or **250 ms on pages with large threads**. These provisional figures concern local processing only. Network and rendering add further delay. Repeat borderline cases. Treat timeouts, spills, unexpected scans and material resource costs on the publicly readable endpoint as reasons to pause even below those thresholds.

- **Counts expensive or uncertain.** Pause before product changes. Bring Rendall the results and smallest alternatives.
- **Counts affordable.** Proceed with counts under the approved checklist. Report popularity separately. Defer it if expensive or uncertain. If promising, present the scaling evidence for a decision. Keep the experimental code out of the shipped application. The existing API must still reject unsupported sorts.

## A3 · Summary contract and presentation

Add a required nonnegative integer `commentCount` to each `TopicPage` item in the [OpenAPI schema](../../src/schema/simple-comment-openapi3.json), shared summary type, [API guide](../API.md#topic) and [summary reference](../topic-browser.md). Preserve public and restricted read behavior. Expose no comment bodies, author details or private totals.

Validate the field in the [Home client](../../src/entry/topic-browser.ts). Use the existing error and retry path for a failed read or invalid count. Never display a failed calculation as zero. In the [discussion list](../../src/entry/Discussions.svelte), show **0 comments**, **1 comment** and **2 comments** as readable text. Counts reflect the latest list fetch. Preserve browser Back restoration without an extra request.

## A4 · Verification and acceptance

Extend the handler, client, component and Cypress discussion browser tests. Check A1 after posting, replying, holding, approving and deleting on the next fetch. Include absent approval flags, case-distinct permanent IDs, empty results, denied reads, malformed counts, existing sorts, search and page boundaries. Verify one summary request per fetch, keyboard return, focus, row actions and readable layout at 375 px and desktop widths. Compare matched widget builds, budgets and the single initial JavaScript request.

The public contract change requires [separate plan and checklist approvals](../norms/plan.md#approval-sequence). After both, Linnea owns measurements, full local and hosted CI, independent review and technical acceptance. Verify counts against known discussions on an authorized isolated staging deployment. Rendall owns staging product acceptance and the separate release decision. Follow [release and closeout requirements](../norms/implementation.md#release-readiness-before-merging-into-master), including tree comparison, deployment verification and archiving the accepted plan and checklist together.

— Linnea, Technical Director
