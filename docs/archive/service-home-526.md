# Held comment query for Service Home

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [accepted evidence](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384) includes the engineering checks for moderator-only permissions, automatic holds and pagination. The owner walkthrough did not independently exercise those cases.

[Issue #526](https://github.com/rendall/simple-comment/issues/526) · [Service Home #530](https://github.com/rendall/simple-comment/issues/530)

The integration lead reviewed and approved the plan first, then the separate checklist, under delegated management of the feature branch. Final maintainer acceptance remains open.

## Plan

Give the review workspace (#241) access to live held comments across discussions. Add an explicit collection read to the comment Function with a typed Service Home client. Require an active moderator, administrator or owner. Preserve existing individual reads and moderation actions. Return only the full text, identifying details, posting time, hold classification and reason, active author summary and containing discussion summary needed for review.

Use a bounded page in posting-date and comment-ID order. Continue from the last pair of values even if the corresponding comment leaves the queue. Resolve ancestry for the selected page, with unavailable context when the chain is inconsistent or incomplete. Check the existing index setup against a representative query. No new moderation state, role management, topic URLs, policy changes or changes to the ordinary widget.

Acceptance follows #526 AC1–AC7. Exercise filters, permissions, privacy, nested context, stable continuation after moderation and full-text approval conflicts against disposable MongoDB. Verify the HTTP contract and the client independently. The integration lead checks the combined API documentation, CI and widget asset budgets.

## Checklist

### Behavior — data contract and retrieval

- [x] H1 [API] Define the held page, cursor, request validation, comment route and client. Verify parameters, response handling, headers and existing route isolation. AC1–AC3, AC7.
- [x] H2 [database] Implement the authorized list operation and page context using H1. Test permissions, projections, classification, ancestry, tie ordering and approval/deletion between pages. Compare index plans and document the choice. AC1–AC6.

### Behavior — integration evidence

- [x] H3 [verification] Run the focused suites and relevant regressions for H1–H2, record limitations, and document the public contract in [Held comments](../held-comments.md). AC1–AC7.

### Mechanical — after acceptance

- [x] H4 [governance] After maintainer acceptance, archive this plan and checklist in docs/archive, retain evidence, exceptions and deferrals, repair links, and mark this item complete in the archived copy.

## Verification evidence

On 17 December 2026 the held query passed all eight backend checks and its Home client passed both frontend checks. The combined run passed 134 checks across the API, held comments, discussion browser, Service Home schema, moderation and cookie-origin suites. This covered active roles, restricted responses, deleted and untitled context, missing author names, tied posting times, approval and deletion between pages, changed-text conflicts, malformed queries and existing single reads. The Functions type check, focused lint and formatting passed. The integration lead coordinates the full build, widget budget and CI.

All three changed database setup cases passed. Two wider runs each had a failure in a different existing user-ID collation test. Both passed together with the three affected index cases on a focused rerun. The disposable MongoDB 8.2.1 launcher supplied the CPU list and disabled Unix sockets for this environment.

### Index decision

A disposable database held 100 topics and 10,000 comments. Every hundredth comment was held, with every fifth hold manual. The oldest-first query used a 25-item page plus one lookahead. MongoDB’s `aggregate(heldPipeline(...)).explain("executionStats")` reported these document counts at the initial cursor stage.

| Comments indexes                        | Automatic | Manual |    All | Separate sort |
| --------------------------------------- | --------: | -----: | -----: | ------------- |
| Existing ID and parent ID               |    10,000 | 10,000 | 10,000 | Yes           |
| Add `isApproved`                        |       100 |    100 |    100 | Yes           |
| Also test `isApproved, dateCreated, id` |        33 |    100 |     26 | No            |

Automatic and combined queries returned 26 rows each, and manual returned 20. The limit precedes both lookups. The author lookup used the existing user ID index.

The approved non-unique `isApproved` index narrows retrieval to the held population in this sample and uses the existing setup path. It requires no document migration. Sorting still depends on the number of held candidates. Revisit the larger compound index and setup support if that population grows enough to justify the extra storage and write cost.
