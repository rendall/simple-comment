# Discussion scalability investigation checklist

Status — Approved for implementation

Source plan: [Investigate discussion scalability](discussion-scalability.md) · [Issue #230](https://github.com/rendall/simple-comment/issues/230)

## Scope Lock

- Measure the six approved fixtures. Use short top-level comments at 20, 736 and 2,000 comments. At 736, change one dimension at a time with a single wide thread, chains up to 64 comments deep and longer bodies on top-level comments.
- Keep the existing 736-comment Cypress fixture distinct. Use it for the targeted trace and probe check. Preserve the #260 small reference as a historical anchor.
- Measure the real topic GET and its database work, controlled browser startup and one local update. Start with three recorded runs per case and allow at most one confirmatory repeat per decision-critical comparison.
- Deliver evidence and recommendations. Production optimizations, changes to required CI checks, index rollout, budgets, and experiments with incremental loading, ancestry paths or workers remain follow-up work. [Plan boundaries](discussion-scalability.md#out-of-scope) · [Stopping conditions](discussion-scalability.md#stopping-conditions)

## Shared Tooling and Delivery

Apply the [shared fixture support](discussion-scalability.md#shared-fixture-support) rule after checklist approval. Issue #353 owns the shared recipe and browser adapter. Issue #230 reuses them. Record the owner before changing shared files. If work overlaps before merge, use the owner's diagnostic checkout against each workstream's build artifacts. Record the shared revision in the evidence. A consumer completes C01 or C02 by checking the existing support against its own approved cases and recording the revision. Extend the same recipe if a case is missing. [Threading checklist](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/comment-threading-checklist.md#shared-tooling-and-delivery)

Pin the production revision at the start of the investigation. If #353 lands first, identify that state in the report and use a focused pre-change comparison only when needed for attribution. Record evidence with each validation item. The report can be delivered for review after T09. Close #230 after the evidence review and follow-up disposition in R01 and R02. [Comparable results](discussion-scalability.md#comparable-results) · [Acceptance criteria](discussion-scalability.md#acceptance-criteria)

## Atomic Implementation Items

- [x] C01 `[tooling]` Prepare the deterministic fixture recipe in `scripts/performance/discussion-fixtures.ts` with `makeDiscussionFixture` to produce the six controlled cases for seeding and the metadata needed to replay each case. Use the same IDs, timestamps, author pool and text recipe for comparable inputs. Reuse or extend the shared recipe if #353 provided it.
  - Validation: T01.
  - Evidence: Reused the recipe from #353 at `c44349e6dd4b90cd3d1832ba5d1951423f207e9f`. The six inputs use the same generator, with per-case parent and text inputs.
  - Trace:
    - “Characterize the full-discussion GET and browser processing across the six controlled fixtures below.” (In Scope)
    - “Use fixed seeds, IDs, timestamps and a small shared pool of authors.” (Required measurement matrix)
    - “The other workstream reuses that support.” (Shared Fixture Support)

- [x] C02 `[tooling]` Enable one custom topic replay in `measureEmbedBrowser` and the CLI of `scripts/measure-embed-browser.ts` through `startFixtureServer` in `scripts/performance/fixture-server.ts`. Use one optional `--topic-fixture` input with the case name, topic response, selected comment ID and marker. Replay the supplied topic response and report the case identity. Preserve the default cases, loopback serving and paired build behavior. Reuse the same input if #353 provided it.
  - Validation: T01.
  - Evidence: Reused the #353 diagnostic checkout at `c44349e6dd4b90cd3d1832ba5d1951423f207e9f` for `--topic-fixture`. The build under investigation is supplied independently of the tooling checkout.
  - Trace:
    - “Use one deterministic fixture recipe and one opt-in custom topic input for the existing browser runner.” (Shared Fixture Support)
    - “Keep the #260 built-in cases available and identify custom cases by their own names.” (Shared Fixture Support)
    - “Replay the same topic payloads in the #260 loopback setup, using a production build, fresh Chromium contexts and the same viewport and cache conditions.” (Browser and host)

- [x] C03 `[docs]` Write the investigation procedure and observed results in a discussion scalability section of `docs/PERFORMANCE.md`. Include links to raw outputs with the revision, fixture identity, conditions and limits for each case. Present medians and ranges and attribute costs across the measured stages. State the effects of measurement spread, local update behavior and probe overhead on the conclusions.
  - Depends on: T08.
  - Validation: R01.
  - Evidence: Published the measured conditions, bounded results and attribution in the performance guide. The raw report retains the endpoint, explain, browser, update and calibration data. The reproduction archive includes the captured topic responses, CPU profiles and study drivers.
  - Trace:
    - “The #230 evidence links to a procedure and raw results for the required cases, with checks on count, shape and payload.” (Acceptance Criteria)
    - “It distinguishes database and HTTP work from browser work and explains what the measurements can establish about threading, rendering, local updates and probe overhead.” (Acceptance Criteria)

- [x] C04 `[docs]` Record the ranked recommendations and the #282 disposition in the investigation report. Identify the first justified change or explain the limits of the evidence.
  - Depends on: C03.
  - Validation: R01.
  - Evidence: The report ranks threading, date formatting, index verification and avatar deferral. It keeps #282 deferred with explicit evidence for revisiting the decision.
  - Trace:
    - “The report recommends a first improvement and ranks any other supported candidates by observed cost and scope.” (Acceptance Criteria)
    - “It records whether #282 is worth pursuing and what evidence or product decision that depends on.” (Acceptance Criteria)

## Atomic Validation Items

- [x] T01 `[validation]` Verify the fixture recipe and replay input. Generate the same cases twice and check stable IDs, counts, parent links, body profile, author distribution and selected readable comment. Smoke-test a custom case with the #260 runner and compare the served topic with the supplied response. Use an existing smoke result for the built-in empty, small and stress cases if reuse is verified. For a new adapter, run those built-ins with one iteration and confirm their identity and normal diagnostic milestones.
  - Depends on: C01, C02.
  - Evidence: All six cases regenerated identically with the planned counts, depths, root distributions, eight shared authors and distinct short and long text profiles. The initial long-fixture smoke placed the selected Reply button below the viewport. Keeping the same short first comment as the short control made that interaction comparable, with longer bodies on the other 735 comments. The revised case replayed the same topic object and reached the reader and Reply milestones. Built-in smoke evidence comes from #353 T01.
  - Trace:
    - “The #230 evidence links to a procedure and raw results for the required cases, with checks on count, shape and payload.” (Acceptance Criteria)
    - “Keep the #260 built-in cases available and identify custom cases by their own names.” (Shared Fixture Support)

- [x] T02 `[measurement]` Measure the real topic GET in `src/functions/topic.ts` across the six cases. Pin the source revision and build settings. Seed disposable local MongoDB with the cases and a fixed set of unrelated discussions and users. Use a warm connection and the same anonymous viewer. Record three requests per case, time to first byte and completion, raw UTF-8 bytes and encoded bytes under the recorded HTTP settings. Save the actual successful response bodies and record returned comment counts and setup details.
  - Depends on: T01.
  - Evidence: The compiled topic handler returned HTTP 200 on 18 measured anonymous GETs with one warm-up per case. The study recorded byte counts and timings and saved an actual response from each case for browser replay.
  - Trace:
    - “Seed a disposable local MongoDB instance and exercise the real topic GET with the same anonymous viewer and build settings.” (Real endpoint and database)
    - “Report request duration, time to first byte, completion time, uncompressed UTF-8 bytes and encoded bytes under the recorded HTTP settings.” (Real endpoint and database)
    - “Start with three recorded runs per case and retain all valid observations.” (Comparable results)

- [x] T03 `[measurement]` Capture `explain("executionStats")` for the actual aggregation in `MongodbService.topicGET` in `src/lib/MongodbService.ts`. Use the 20- and 2,000-comment top-level cases and the 736-comment many-parent case. Record the indexes and available examination counts or work signals for topic lookup, descendant traversal and author joins. Identify work outside the aggregation when it affects attribution. Record what the engine exposes and whether the #294 author index is present.
  - Depends on: T02.
  - Evidence: MongoDB 8.2.1 profiling captured the lookup and actual aggregation from the compiled handler. Execution stats were collected for the 20- and 2,000-comment top-level inputs and the 736-comment chains on a fresh instance with only the default indexes.
  - Trace:
    - “Capture execution plans and available execution statistics for the 20- and 2,000-comment top-level cases and the many-parent case.” (Real endpoint and database)
    - “Record whether the author index is present and coordinate that assumption with #294.” (Real endpoint and database)

- [x] T04 `[measurement]` Replay the saved responses for the six cases through `perf:browser` with `--iterations 3` on the pinned production build. Check the separate heading, host-blocking, traffic, first-readable, Markdown and Reply observations. Record build and browser conditions, the host observation window and any marks beyond it. Use a common declared window in any extended comparison.
  - Depends on: T01, T02.
  - Evidence: Three Chromium iterations per controlled case replayed the actual anonymous topic response with fresh contexts and gzip level 6. All 18 iterations reached the reader and Reply milestones. Samples retain marks outside the 1,000 ms host window.
  - Trace:
    - “Reuse its heading and long-task comparison, reader milestones, Markdown mark and Reply validation.” (Browser and host)
    - “When a large render outlasts the host window, retain the late marks and use a declared common window for any extended comparison.” (Browser and host)
    - “Start with three recorded runs per case and retain all valid observations.” (Comparable results)

- [x] T05 `[measurement]` Profile the existing stress fixture and the controlled 736-comment many-parent case with targeted Chromium traces. Reuse `launchChromium` in `scripts/measure-embed-browser.ts`. Record what the traces can attribute to decoding, threading, component creation, dates, avatars, Markdown and layout. If a separate diagnostic build needs marks, record its instrumentation and scope.
  - Depends on: T04.
  - Evidence: Source-mapped Chromium CPU profiles cover the existing stress fixture and the controlled 736-comment chains. Both include the response-to-readable and formatting intervals with sampled attribution and layout counters. Native decoding is only observable where the available stacks expose it.
  - Trace:
    - “Use a targeted Chromium trace on the existing stress fixture and the many-parent case to distinguish decoding, threading, component creation, dates, avatars, Markdown and layout where the trace supports it.” (Browser and host)
    - “If attribution requires timing marks, add them to the diagnostic build and record the instrumentation.” (Browser and host)

- [x] T06 `[measurement]` Observe one successful local edit or reply insertion into a loaded large case. Use the existing `onCommentUpdated` or `onCommentPosted` path in `src/components/DiscussionDisplay.svelte`. Record the work from applying the successful response through the visible update, and check its placement in the thread.
  - Depends on: T04.
  - Evidence: A controlled successful POST used the existing onCommentPosted path on the 736-comment top-level case. A scratch build marked the response application and measured the first sampled frame containing the reply under its parent.
  - Trace:
    - “Check the cost of one local edit or reply insertion into a loaded discussion” (In Scope)
    - “Check one edit or reply insertion on one loaded large case.” (Browser and host)

- [x] T07 `[measurement]` Run one matched probe-on/off series on the existing 736-comment stress fixture. Keep `observeHostImpact` in `scripts/performance/browser-measurements.ts` active in both arms. Vary only the visibility instrumentation under comparison. Use the same build, fresh-context settings and observation window. Record the difference in blocking and its effect on attribution.
  - Depends on: T05.
  - Evidence: Three paired visits alternated the reader probe on and off on the existing stress fixture. Both arms kept the long-task collector and the embed active over a common 2,500 ms window. The raw report retains each paired delta.
  - Trace:
    - “Run one matched probe-on/off series on the existing stress fixture with the long-task collector active in both arms.” (Browser and host)
    - “Use the matched series to estimate its added cost.” (Browser and host)

- [x] T08 `[validation]` Check the comparability of the recorded conditions and samples. Use up to one confirmatory repeat with more samples per comparison whose spread could change the recommendation. Retain valid late observations, record any limits or missed milestones, and label remaining inconclusive results with the next observation that could affect the decision.
  - Depends on: T02, T03, T04, T05, T06, T07.
  - Evidence: All six cases share the pinned build and browser conditions. Count growth and the unindexed chain retrieval cost are clear at the sampled scale. Overlap between short and long first-readable ranges and a single wide-thread HTTP outlier limit finer timing claims. These comparisons do not change the follow-up order, so the study stopped without a confirmatory repeat. Late valid milestones were retained.
  - Trace:
    - “Report medians and ranges with raw samples, including failures or missed milestones as labeled outcomes.” (Comparable results)
    - “Use at most one confirmatory repeat per decision-critical comparison.” (Stopping Conditions)
    - “If attribution remains uncertain, record it as inconclusive and state the one next observation that could change the recommendation.” (Stopping Conditions)

- [x] T09 `[validation]` Run `yarn run ci:local` for the delivery PR and record the result or the failure disposition required by the implementation conventions.
  - Depends on: C03, C04.
  - Evidence: `yarn run ci:local` passed the frozen install, lint, formatting, type checks, builds and the full test suite. The reproduction scripts passed a syntax check, and the archived captured topic digests matched the measured HTTP payloads.
  - Trace:
    - “Run `yarn run ci:local` for work delivered through a PR.” (Delivery and Decisions)

## Investigation Review

- [ ] R01 `[review]` Record the project manager's evidence review on #230. Link the procedure and raw evidence from the issue and check coverage of the required questions, ranked follow-ups and the proposed decision about #282. Record any material gap and its effect on the recommendation.
  - Depends on: C03, C04, T09.
  - Trace:
    - “The project manager reviews the evidence and the disposition.” (Acceptance Criteria)
    - “The issue can close when the required questions have supported answers or the review records a specific limitation and its effect on the recommendation.” (Acceptance Criteria)

- [ ] R02 `[triage]` Route supported improvements to separate issues and record the disposition on #230. Use existing follow-up issues where they fit. Open or advance an optimization issue when the report identifies a growing cost, a bounded change and a way to verify it. Record questions that need further investigation under the appropriate follow-up.
  - Depends on: R01.
  - Trace:
    - “Open or advance a separate optimization issue when the evidence identifies a growing cost, a bounded change and a before-and-after check.” (Stopping Conditions)
    - “Close #230 on the investigation and disposition, regardless of the delivery schedule of those changes.” (Stopping Conditions)

## Behavior Slices

| Goal                                                                | Items         | Type       |
| ------------------------------------------------------------------- | ------------- | ---------- |
| Share reproducible fixtures and browser replay.                     | C01, C02, T01 | behavior   |
| Measure the real endpoint and MongoDB work.                         | T02, T03      | mechanical |
| Measure browser startup, processing and one local update.           | T04, T05, T06 | mechanical |
| Qualify the probe cost and determine which findings are conclusive. | T07, T08      | mechanical |
| Publish the evidence and decisions and record parity.               | C03, C04, T09 | mechanical |
| Review and record the investigation disposition.                    | R01, R02      | mechanical |
