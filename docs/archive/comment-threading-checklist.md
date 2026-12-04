# Comment threading optimization checklist

Status — Approved for implementation

Source plan: [Eliminate quadratic grouping in comment threading](comment-threading.md) · [Issue #353](https://github.com/rendall/simple-comment/issues/353)

## Scope Lock

- Change parent-index construction in `threadComments()`. Preserve the existing traversal, sibling sort, visibility predicate and call paths.
- Keep input immutability, ordering with ties, visibility and deleted-parent behavior. Use focused tests for gaps and compare output against the current helper.
- Measure the helper in matched Node runs and the same selected cases before and after the change in Chromium. Keep the timings diagnostic.
- Deliver #353 in its own PR. API, storage, comment ID, recursion, sorting, rendering and worker changes remain follow-up work. [Plan scope](comment-threading.md#in-scope) · [Plan boundaries](comment-threading.md#out-of-scope)

## Shared Tooling and Delivery

Apply the [shared fixture support](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/discussion-scalability.md#shared-fixture-support) rule after checklist approval. Issue #353 owns the shared recipe and browser adapter. Issue #230 reuses them. Record the owner before changing shared files. If work overlaps before merge, use the owner's diagnostic checkout against each workstream's build artifacts. Record the shared revision in the evidence. A consumer completes C01 or C02 by checking the existing support against its own approved cases and recording the revision. Extend the same recipe if a case is missing. [Scalability checklist](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/discussion-scalability-checklist.md#shared-tooling-and-delivery)

Pin the pre-optimization source revision. Deliver the standalone PR with the exact source revisions, conditions and raw helper and browser samples. #230 may use these results on its own schedule. [Delivery](comment-threading.md#delivery)

## Atomic Implementation Items

- [x] C01 `[tooling]` Prepare the shared wide and many-parent fixture recipe in `scripts/performance/discussion-fixtures.ts` with `makeDiscussionFixture`. Generate the two sizes for each shape and preserve the same deterministic input for both versions under test. Reuse or extend the recipe if #230 provided it.
  - Validation: T01.
  - Trace:
    - “Use the shared deterministic recipe for the overlapping wide and many-parent cases.” (Shared Fixture Support)
    - “If #353 is first to need the support after checklist approval, prepare it for reuse by #230.” (Shared Fixture Support)

- [x] C02 `[tooling]` Enable one custom topic replay in `measureEmbedBrowser` and the CLI of `scripts/measure-embed-browser.ts` through `startFixtureServer` in `scripts/performance/fixture-server.ts`. Use the shared `--topic-fixture` input with the case name, topic response, selected comment ID and marker. Use the same input for both builds and preserve the #260 built-ins and paired build behavior. Reuse the existing adapter if #230 provided it.
  - Validation: T01.
  - Trace:
    - “Use the same custom topic input to the existing browser runner for both builds in a matched comparison.” (Shared Fixture Support)
    - “Compare production builds with the #260 browser procedure on the small control and the 736-comment many-parent case, using the same profile and fixture responses.” (Browser and feature checks)

- [x] C03 `[tests]` Cover gaps in the `threadComments` contract in `src/tests/frontend/frontend-utilities.test.ts`. Use focused cases for many parents, same-input ties, visibility after descendants are assembled, deleted leaves and necessary deleted-parent placeholders, and frozen topic and reply inputs. Reuse existing assertions that cover a requirement.
  - Validation: T02, T03.
  - Trace:
    - “Add focused cases for many parents, an ordering tie, visibility with surviving descendants, a deleted leaf and a necessary deleted-parent placeholder, and frozen topic and reply inputs where existing cases leave a gap.” (Correctness)
    - “Behavior checks cover ordering, visibility, deleted-parent handling and input immutability.” (Acceptance Criteria)

- [x] C04 `[frontend]` Replace the copying parent-index construction in `threadComments()` in `src/frontend-utilities.ts` with a function-local index that appends each eligible reply to its bucket once. Preserve the filter, traversal, sort and predicate behavior and the input values. Keep the helper signature and the output conventions.
  - Depends on: T02.
  - Validation: T03, T04, T05, T06, T07.
  - Trace:
    - “Replace the copying index construction with a single pass that appends each eligible reply to a bucket in a function-local parent index.” (In Scope)
    - “Apply visibility after descendants are assembled so deleted and held ancestors behave as they do today.” (In Scope)
    - “Preserve input immutability and check the existing discussion load and local-update call paths.” (In Scope)

## Atomic Validation Items

- [x] T01 `[validation]` Verify stable input generation at 736 and 2,000 comments across the wide and many-parent shapes. Check counts, parent distribution, maximum depth and reproducible input order. Smoke-test the 736-comment many-parent topic in the shared browser adapter. For a new adapter, also smoke-test the built-in empty, small and stress cases with one iteration. When reusing the adapter, record the existing built-in smoke evidence.
  - Depends on: C01, C02.
  - Evidence: Wide and chain inputs regenerated identically at 736 and 2,000 comments. The observed root counts and maximum depths matched the recipe. A loopback response matched the supplied topic object. One Chromium 156 visit per built-in case and the custom 736-comment chain case produced the expected reader milestones and an editable Reply composer on each nonempty discussion.
  - Trace:
    - “Use the same pinned Node version, TypeScript target, machine, deterministic input order, timestamps, text and inclusion predicate on both versions.” (Comparable helper measurements)
    - “Use the same custom topic input to the existing browser runner for both builds in a matched comparison.” (Shared Fixture Support)

- [x] T02 `[validation]` Record the pre-optimization source revision and run `yarn run test:frontend:unit --runTestsByPath src/tests/frontend/frontend-utilities.test.ts` against the unchanged helper with the focused coverage. Verify that the expected behavior matches the base implementation and retain that revision for the later paired build.
  - Depends on: C03.
  - Evidence: The expanded targeted suite passed all 103 tests against the unchanged helper from `a3900d0`. The base embed was built from the same production sources with the pinned lockfile and relative functions URL.
  - Trace:
    - “Capture a fresh matched baseline for implementation review.” (Starting evidence)
    - “For the same flat input, compare nested output and ordering with the base helper.” (Correctness)

- [x] T03 `[validation]` Verify the candidate grouping and result contract. Review the grouping code for a single append with each eligible input and the absence of accumulated bucket or index copies during grouping. Run the focused utility suite on the candidate and compare its nested results and order with the pinned base for the same inputs, including missing input, orphans, leaves, the default comparator and caller-supplied ordering.
  - Depends on: C04.
  - Evidence: All 103 targeted tests passed on the candidate. The single grouping loop appends to local buckets. Base and candidate returned identical ordered trees on six frozen fixture inputs plus missing, empty and disconnected input cases.
  - Trace:
    - “Each eligible reply is added to its parent bucket once without copying accumulated buckets or the index.” (Acceptance Criteria)
    - “Confirm that missing input, orphans and leaves retain the supported behavior.” (Correctness)
    - “Verify the default sorting and caller-supplied comparison paths.” (Correctness)

- [x] T04 `[measurement]` Compare the pinned base and candidate in Node using the plan's six helper cases. Keep the existing #260 small and Cypress stress controls. Run both sizes of wide and many-parent cases with matching inputs, compiler target, comparator and predicate. Warm each combination with three unmeasured calls and record seven measured calls per version with alternating version order. Verify output outside the timed interval. Link the sample values, medians, ranges and size trends in the PR evidence. Run at most one confirming series if spread obscures the result.
  - Depends on: T01, T03.
  - Evidence: Six helper cases used the same frozen inputs, three warm-ups and seven measured calls per version in alternating order. Outputs matched outside the timed interval. The raw report records the medians, ranges, input digests and size trends. [Helper measurements](../performance-threading-helper.json)
  - Trace:
    - “Warm each combination with three unmeasured calls and record seven measured calls per version.” (Comparable helper measurements)
    - “Alternate the order of the two versions.” (Comparable helper measurements)
    - “Compare trends across the two sizes as well as the individual timings.” (Comparable helper measurements)
    - “If measurement spread obscures the result, run one confirming series and describe any remaining uncertainty.” (Comparable helper measurements)

- [x] T05 `[measurement]` Run a matched `perf:browser` comparison of the two production builds on the #260 small control and the controlled 736-comment many-parent fixture. Pass the pinned base build and the candidate to the same diagnostic checkout. Verify readable text and an editable Reply composer under the same settings. Record the paired raw results and relate the browser observations to the helper measurements in the PR. Use a matched trace only if attribution is needed.
  - Depends on: T01, T03, T04.
  - Evidence: Three alternating paired Chromium visits per case compared `a3900d0` and `7e7dcac`. All 12 samples reached a readable frame and accepted Reply text. Browser timings include rendering and automation variability, so the helper speedup is assessed separately. [Raw browser comparisons](../performance-threading-browser.json)
  - Trace:
    - “Compare production builds with the #260 browser procedure on the small control and the 736-comment many-parent case, using the same profile and fixture responses.” (Browser and feature checks)
    - “Verify the readable frame and that Reply opens an editable composer.” (Browser and feature checks)
    - “Relate the first-use timings to the helper measurements.” (Browser and feature checks)

- [x] T06 `[validation]` Run `yarn run test:cypress --spec cypress/e2e/generic/authenticated-reply.cy.js` against the candidate's local frontend. Confirm the posted reply appears beneath the selected parent through the existing `onCommentPosted` path, using the spec's controlled response.
  - Depends on: C04.
  - Evidence: Cypress 15.14.1 with headless Electron passed the authenticated-reply spec against the candidate production preview. The reply used the controlled POST response and appeared below its selected parent.
  - Trace:
    - “Use one local edit or insertion to check that the updated comment appears in the right place.” (Browser and feature checks)
    - “The small and many-parent browser cases remain readable and replyable, and a local update still appears in the correct thread.” (Acceptance Criteria)

- [x] T07 `[validation]` Run `yarn run ci:local` before opening the standalone PR. Record the result and any failure disposition required by the implementation conventions.
  - Depends on: T03, T04, T05, T06.
  - Evidence: `yarn run ci:local` passed the frozen install, lint, formatting, type checks, builds and the full test suite. A standalone strict TypeScript check passed for the diagnostic scripts.
  - Trace:
    - “Run `yarn run ci:local` for the PR.” (Correctness)
    - “Timings are diagnostic and the functional and CI-equivalent checks pass.” (Acceptance Criteria)

## Behavior Slices

| Goal                                                       | Items         | Type       |
| ---------------------------------------------------------- | ------------- | ---------- |
| Share reproducible fixtures and browser replay.            | C01, C02, T01 | behavior   |
| Establish behavior before changing grouping.               | C03, T02      | mechanical |
| Remove quadratic grouping while preserving results.        | C04, T03, T06 | behavior   |
| Record matched helper and browser measurements and parity. | T04, T05, T07 | mechanical |
