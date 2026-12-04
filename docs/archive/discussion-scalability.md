# Investigate discussion scalability

**Plan approved for checklist authoring.**

[Issue #230](https://github.com/rendall/simple-comment/issues/230) · [Performance policy](../PERFORMANCE_POLICY.md) · [Planning conventions](../norms/plan.md)

## Goal

Find what makes a discussion take longer to load or use as it grows, and identify the first changes worth making.

## Intent

Readers should be able to read a comment and open its reply composer while the host page stays responsive. Measure where the time and work go as the discussion gets larger, deeper or heavier to download. Use those results to choose improvements that can ship on their own.

## Starting evidence

The current topic GET reads the full discussion from MongoDB, joins author records and applies viewer visibility. The browser decodes the flat response, assembles and sorts the tree, creates comment components and formats Markdown. Local edits and new replies also rebuild the tree. [Topic retrieval](../../src/lib/MongodbService.ts#L1509) · [Browser update path](../../src/components/DiscussionDisplay.svelte#L51) · [Local updates](../../src/components/DiscussionDisplay.svelte#L167)

Exploratory helper timings showed that parent-index construction grows quickly when there are many distinct parents. Two Chromium 156 profiles of the existing 736-comment fixture attributed more sampled time to date formatting and avatar generation than to threading before readability. Those visits also showed style and layout work on the visibility probe's stack. The probe's marginal cost and the database contribution remain open questions. [Threading issue #353](https://github.com/rendall/simple-comment/issues/353) · [Date formatting issue #356](https://github.com/rendall/simple-comment/issues/356) · [Avatar issue #354](https://github.com/rendall/simple-comment/issues/354)

## In Scope

- Characterize the full-discussion GET and browser processing across the six controlled fixtures below.
- Attribute the larger costs to database and API work, response transfer, decoding, threading, component rendering or formatting as far as the evidence supports.
- Check the cost of one local edit or reply insertion into a loaded discussion and qualify the browser measurements with a targeted probe-overhead check.
- Publish reproducible evidence, a ranked list of follow-ups and a disposition for the incremental endpoint candidate.

## Out of Scope

- Production optimizations, API or storage changes, index rollout, production data collection, and changes to required CI checks.
- Numerical performance budgets, a deployment or device matrix, load tests, and an exhaustive set of thread shapes or moderation states.
- Implementation of incremental fetching, materialized paths, workers, or changes to comment identity and presentation.

## Required measurement matrix

Use the all-top-level case with 736 comments as the point of comparison for the shape and body variations. Use fixed seeds, IDs, timestamps and a small shared pool of authors. Keep the text recipe and author distribution stable in the count and shape comparisons. Use longer varied text at the same markup density for the payload case. Record actual response bytes and returned comment counts.

| Comments | Structure                        | Body profile        | Purpose                                 |
| -------: | -------------------------------- | ------------------- | --------------------------------------- |
|       20 | All top-level                    | Short               | Small-case anchor for the growth sweep  |
|      736 | All top-level                    | Short               | Shared reference for the comparisons    |
|    2,000 | All top-level                    | Short               | Growth beyond the reference count       |
|      736 | One root with 735 direct replies | Short               | Cost of one very wide thread            |
|      736 | Chains up to 64 comments deep    | Short               | Cost of depth and many distinct parents |
|      736 | All top-level                    | Longer, varied text | Effect of payload size at fixed count   |

Retain the #260 small result as a historical anchor. Use the existing 736-comment Cypress fixture for the probe check. Its shape and avatar mix differ from the controlled sweep, so record it under its own fixture name. [Browser reference](../PERFORMANCE.md#initial-browser-timing-reference) · [Existing stress fixture](../../cypress/fixtures/mockDiscussion.json)

## Shared Fixture Support

Use one deterministic fixture recipe and one opt-in custom topic input for the existing browser runner. Keep the #260 built-in cases available and identify custom cases by their own names. Use the recipe for seeded data and replay the response captured from the real endpoint.

Issue #353 prepares the shared support. Record the tooling revision and fixture inputs with the evidence. The other workstream reuses that support. When work overlaps, use the same diagnostic checkout with each workstream's build artifacts. Each workstream measures the cases in its own approved plan. [Threading plan](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/comment-threading.md#shared-fixture-support)

## Validation Strategy

### Real endpoint and database

Seed a disposable local MongoDB instance and exercise the real topic GET with the same anonymous viewer and build settings. Add a fixed set of unrelated discussions and users, and record their counts. Record the MongoDB version, indexes and warm connection conditions. Report request duration, time to first byte, completion time, uncompressed UTF-8 bytes and encoded bytes under the recorded HTTP settings. Compare serialized body sizes at the same endpoint boundary even if the local service sends uncompressed responses.

Capture execution plans and available execution statistics for the 20- and 2,000-comment top-level cases and the many-parent case. Inspect topic lookup, descendant traversal and author join work, including documents and keys examined where reported. Record service work outside the aggregation when it affects attribution. Track the role of `comments.id`, `comments.parentId` and `users.id`. Record whether the author index is present and coordinate that assumption with #294. [Account uniqueness issue #294](https://github.com/rendall/simple-comment/issues/294)

### Browser and host

Replay the same topic payloads in the #260 loopback setup, using a production build, fresh Chromium contexts and the same viewport and cache conditions. Reuse its heading and long-task comparison, reader milestones, Markdown mark and Reply validation. Record the existing host window and the observed work through the reader milestones. When a large render outlasts the host window, retain the late marks and use a declared common window for any extended comparison. [Browser procedure](../PERFORMANCE.md#browser-diagnostics)

Use a targeted Chromium trace on the existing stress fixture and the many-parent case to distinguish decoding, threading, component creation, dates, avatars, Markdown and layout where the trace supports it. If attribution requires timing marks, add them to the diagnostic build and record the instrumentation. Check one edit or reply insertion on one loaded large case. Run one matched probe-on/off series on the existing stress fixture with the long-task collector active in both arms. Treat work attributed to a layout query as a clue about where layout was triggered. Use the matched series to estimate its added cost.

### Comparable results

Start with three recorded runs per case and retain all valid observations. Choose one revision and record the fixtures, build, runtime, browser, MongoDB, index state, serving and cache conditions and window. Report medians and ranges with raw samples, including failures or missed milestones as labeled outcomes. Repeat a comparison once with more samples when its spread could change the priority. Keep timing diagnostic. Use the existing browser runner and ordinary HTTP and MongoDB diagnostics, with a small fixture adapter only if needed.

The threading change can proceed independently. If it lands first, pin and report the revision used for the sweep. Use the pre-change build for a focused threading comparison when attribution requires it. [Threading plan](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/comment-threading.md)

## Acceptance Criteria

1. The #230 evidence links to a procedure and raw results for the required cases, with checks on count, shape and payload. The report states the measurement boundary, conditions and limits for each result.
2. The report identifies which costs grow with count, shape and body size. It distinguishes database and HTTP work from browser work and explains what the measurements can establish about threading, rendering, local updates and probe overhead.
3. The report recommends a first improvement and ranks any other supported candidates by observed cost and scope. It records whether #282 is worth pursuing and what evidence or product decision that depends on.
4. The project manager reviews the evidence and the disposition. The issue can close when the required questions have supported answers or the review records a specific limitation and its effect on the recommendation.

## Stopping Conditions

- End the main sweep at the six fixtures and the targeted trace, interaction and instrumentation checks. Treat a fixture that reaches a diagnostic or storage limit as a result to record.
- Use at most one confirmatory repeat per decision-critical comparison. If attribution remains uncertain, record it as inconclusive and state the one next observation that could change the recommendation. Bring material coverage gaps to review.
- Open or advance a separate optimization issue when the evidence identifies a growing cost, a bounded change and a before-and-after check. Record the expected effect and the behavior that must be preserved. Close #230 on the investigation and disposition, regardless of the delivery schedule of those changes.

## Optional Follow-up Experiments

- Compare a particular index in a disposable copy if execution plans show significant scan work. Vary author cardinality, investigate render scheduling or simplify the probes if those costs affect a decision.
- Compare an indexed internal ancestry path with indexed parent links if scoped subtree retrieval proves important. Prototype a worker for one operation if expensive threading or Markdown remains after simpler changes. [Ancestry paths issue #355](https://github.com/rendall/simple-comment/issues/355) · [Workers issue #357](https://github.com/rendall/simple-comment/issues/357)
- If a bounded batch is justified, use #282 to compare work before meaningful first use and after the remaining history loads. Require evidence that a batch bounds actual retrieval work, including one very large thread. The existing proposal is a candidate design. #278 and #279 are parallel work, and #280 delivered the deletion records relevant to refresh. [Endpoint issue #282](https://github.com/rendall/simple-comment/issues/282) · [Incremental fetching draft](../plans/incremental-fetch.md) · [Edit length #278](https://github.com/rendall/simple-comment/issues/278) · [Edit timestamps #279](https://github.com/rendall/simple-comment/issues/279) · [Deletion records #280](https://github.com/rendall/simple-comment/issues/280)

## Delivery and Decisions

The required matrix, targeted checks and closure criteria are approved. Run `yarn run ci:local` for work delivered through a PR. If the results favor batching, the product owner decides which reader journey to prioritize and how much remaining history to fetch in the background. Budget decisions follow the performance policy.
