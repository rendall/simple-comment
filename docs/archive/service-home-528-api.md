# Discussion summaries for Service Home

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [cross-review](https://github.com/rendall/simple-comment/issues/530#issuecomment-7791428567) and [acceptance record](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384) cover the bounded listing and discussion reads. Paging relied on engineering evidence. Page associations and activity summaries remained outside this assignment.

Part of [#528](https://github.com/rendall/simple-comment/issues/528) under [#530](https://github.com/rendall/simple-comment/issues/530). The delegated feature-branch lead reviewed and approved this plan first and its executable checklist separately on 17 December 2026. Final maintainer review remains open.

## Plan

Support the discussion browser without retrieving comment threads. AC1 covers predictable literal search, stable ordering, and numbered pages. AC2 covers a bounded MongoDB query returning public summary fields under the existing topic-read policy. AC6 covers failure handling in the client. AC7 covers keeping the new code out of the ordinary widget. The conversation view and its navigation are the #528 UI assignment. New permissions, recent activity, URL association, and held-comment discovery are outside this change.

Extend the existing topic list with an explicit summary view. Preserve the unqualified list and the single-discussion endpoint. Validate bounds before database work. Select live roots, return only the page and a continuation flag, and use topic ID and database identity to break sort ties. Test with disposable MongoDB and inspect query plans before considering new indexes. Check encoded browser requests and errors with mocked responses. The integration lead coordinates OpenAPI, CI, production asset checks and acceptance.

## Executable checklist

### Behavior T01–T03

- [x] T01 [contract] Parse summary query parameters in the topic GET handler. Cover accepted and rejected queries, duplicates, bounds and compatibility in topic-browser backend tests. AC1, AC2.
- [x] T02 [database] Add the projected, filtered topic page to MongodbService. Verify permissions, ordering, literal matches, paging and query plans on a disposable database. AC1, AC2.
- [x] T03 [client] Add the Home-only topic browser client. Test request encoding, malformed responses, and HTTP failures. AC1, AC2, AC6.

### Mechanical T04–T05

- [x] T04 [delivery] Document the contract and query evidence, check types and formatting, and verify integration with the API reference and independent builds. AC2, AC7.
- [x] T05 [governance] After maintainer acceptance archive this plan and checklist together, preserve decisions and evidence, repair affected links and mark closeout only in the archived copy.

## Verification evidence

On 17 December 2026 the unchanged topic-origin suite passed 10/10. Seven of the eight new backend checks failed on the original list implementation. With the summary view, all eight and the ten topic-origin tests passed, including public and restricted reads. Two frontend client tests passed, covering HTTP status, encoded input, malformed pages and duplicate IDs. Focused lint and the Functions type check passed. The [query contract](../topic-browser.md) matches the [API reference](../API.md#topic) and OpenAPI schema.

A disposable MongoDB 8.2.1 instance held 250 live topics and 10,000 replies with the existing `parentId_1` and `id_1` indexes. `topicPageCursor(...).explain("executionStats")` used `parentId_1` in all five checks. Newest page 1, oldest page 3, title page 1, title page 1 searching for `Post 1` and newest page 2 searching for `1` each examined 250 keys and 250 documents. Each returned 26 projected records for a 25-item page including one lookahead. No reply documents were examined. The local MongoDB launcher provided the machine's CPU list to the allocator and disabled Unix sockets.

Search and ordering still inspect candidate topics and sort matching roots. This focused check supports retaining the current index for the measured case. It does not establish a fixed cost for large installations.

A focused production build used the repository's Node 24.23.0 and Vite configuration with an isolated output directory. The source maps included `topic-browser.ts` in the Home entry alone. The regular widget and its deferred Markdown module excluded it. The widget budget check passed at 224,984 initial and 326,682 combined raw bytes, or 72,293 initial and 114,456 combined gzip bytes. API, contract and summary tests passed 39/39 in the integration snapshot. The integration review covers the complete feature branch and maintainer acceptance.
