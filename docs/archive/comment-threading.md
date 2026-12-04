# Eliminate quadratic grouping in comment threading

**Plan approved for checklist authoring.**

[Issue #353](https://github.com/rendall/simple-comment/issues/353) · [Discussion scalability #230](https://github.com/rendall/simple-comment/issues/230) · [Planning conventions](../norms/plan.md)

## Goal

Reduce the time the browser spends assembling a discussion tree, especially when many comments share a parent or the discussion contains many different parents.

## Intent

A reader should see the same comments in the same order and be able to reply in the same way. The browser should spend less time putting those comments under their parents. Deleted or held comments should still provide the context the current viewer is allowed to see.

## Starting evidence

`threadComments()` copies the parent index and the current sibling list as it adds each reply. A wide sibling group grows the array copies. Many distinct parents grow the index copies. Both can produce quadratic work before the function walks the tree and sorts siblings. [Parent grouping](../../src/frontend-utilities.ts#L48) · [Traversal and sort](../../src/frontend-utilities.ts#L61)

An exploratory run of the unchanged helper in Node 22.22.0 used fixed shuffled input, the production date comparator and visibility predicate, and seven measured calls per case after warm-up. Medians at 2,000 comments were approximately 14 ms for all top-level comments and 458 ms for chains up to 64 comments deep. The existing 736-comment fixture measured about 6 ms. These are isolated helper measurements. Capture a fresh matched baseline for implementation review.

## In Scope

- Replace the copying index construction with a single pass that appends each eligible reply to a bucket in a function-local parent index. Keep the existing tree assembly, sort and predicate behavior.
- Preserve the helper signature and output conventions. Keep caller-supplied ordering, current newest-first sibling order and ties for the same input. Apply visibility after descendants are assembled so deleted and held ancestors behave as they do today.
- Preserve input immutability and check the existing discussion load and local-update call paths. Keep input filtering and the omission of empty reply lists consistent with the existing helper.
- Measure the unchanged and candidate versions on identical inputs and publish the comparison with the PR evidence.

## Out of Scope

- API, storage, comment ID, timestamp ordering or visibility policy changes.
- Changing how partial trees work, revising recursion for unsupported depths, or replacing sorting and rendering.
- Worker offloading, date and avatar optimization, or numerical timing gates.

## Validation Strategy

### Correctness

Use the existing frontend utility tests as the base coverage. Add focused cases for many parents, an ordering tie, visibility with surviving descendants, a deleted leaf and a necessary deleted-parent placeholder, and frozen topic and reply inputs where existing cases leave a gap. For the same flat input, compare nested output and ordering with the base helper. Confirm that missing input, orphans and leaves retain the supported behavior. Verify the default sorting and caller-supplied comparison paths. Run `yarn run ci:local` for the PR. [Existing utility tests](../../src/tests/frontend/frontend-utilities.test.ts#L154) · [Discussion visibility predicate](../../src/components/DiscussionDisplay.svelte#L71)

### Comparable helper measurements

Use the same pinned Node version, TypeScript target, machine, deterministic input order, timestamps, text and inclusion predicate on both versions. Warm each combination with three unmeasured calls and record seven measured calls per version. Alternate the order of the two versions. Time the helper invocation and verify output outside the timed interval. Record revisions, conditions, raw samples, medians and ranges.

| Case                                        |      Comments | Purpose                                          |
| ------------------------------------------- | ------------: | ------------------------------------------------ |
| #260 small fixture                          |            20 | Small-discussion control                         |
| Existing Cypress fixture                    |           736 | Mixed-tree control shared with the browser work  |
| All top-level comments                      | 736 and 2,000 | Expose copying within one wide sibling group     |
| Many parents, chains up to 64 comments deep | 736 and 2,000 | Expose index copying while keeping depth bounded |

Review the grouping code for one append per eligible row and no copies of the accumulated index or sibling list during grouping. Sibling sorting still has its existing cost. Compare trends across the two sizes as well as the individual timings. If measurement spread obscures the result, run one confirming series and describe any remaining uncertainty.

### Shared Fixture Support

Use the shared deterministic recipe for the overlapping wide and many-parent cases. Use the same custom topic input to the existing browser runner for both builds in a matched comparison. If #353 is first to need the support after checklist approval, prepare it for reuse by #230. Each workstream can run the shared diagnostic checkout against its own build artifacts. [Coordination in the scalability plan](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/discussion-scalability.md#shared-fixture-support)

### Browser and feature checks

Compare production builds with the #260 browser procedure on the small control and the 736-comment many-parent case, using the same profile and fixture responses. Verify the readable frame and that Reply opens an editable composer. Relate the first-use timings to the helper measurements. Use a targeted trace with matched instrumentation if the browser result needs attribution. Use one local edit or insertion to check that the updated comment appears in the right place. Keep the original API payload and the visibility checks. [Browser procedure](../PERFORMANCE.md#browser-diagnostics)

## Acceptance Criteria

1. Each eligible reply is added to its parent bucket once without copying accumulated buckets or the index. The resulting tree, sort order and filtering match the existing helper for the same supported inputs.
2. Behavior checks cover ordering, visibility, deleted-parent handling and input immutability. The small and many-parent browser cases remain readable and replyable, and a local update still appears in the correct thread.
3. The PR contains matched helper and browser measurements with the conditions and individual samples. It shows the effect on wide and many-parent inputs, including how changes in helper time relate to browser behavior. Timings are diagnostic and the functional and CI-equivalent checks pass.

## Delivery

The scope, measurement cases and acceptance criteria are approved. Once the executable checklist is approved, deliver this optimization in its own PR. The broader #230 study can use its before-and-after evidence without waiting for the change. [Scalability plan](https://github.com/rendall/simple-comment/blob/3566eec7651f369221674725b4165b68db2b437b/docs/plans/discussion-scalability.md) · [Checklist conventions](../norms/checklist.md)
