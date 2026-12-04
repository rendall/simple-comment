# Investigate deferring avatar generation

**Approved for checklist authoring at `1b116c7`.**

[Issue #354](https://github.com/rendall/simple-comment/issues/354) · [Scalability evidence](../PERFORMANCE.md#database-and-browser-attribution) · [Performance policy](../PERFORMANCE_POLICY.md)

## Goal

Find out whether delaying avatar generation outside the first view helps visitors read and reply sooner while keeping scrolling responsive and avatars correct.

## Intent

The widget currently makes an image for a comment's author when the header renders. Many readers never reach the later comments in a large discussion. Check whether making those images as their headers come into view saves meaningful startup work and what that does to the first scroll.

## Starting Evidence

Regular headers call `idIconDataUrl()` while rendering. The generator already reuses PNGs for matching inputs. The existing stress fixture has 736 comments, 578 distinct potential seeds and six rows that fall back to their comment ID before visibility filtering. The post-threading CPU profiles attributed about 180 ms of sampled avatar work to the stress fixture before readability and about 4 ms to a chain fixture with eight authors. The fixtures differ in shape as well as seed count, so those profiles motivate a controlled comparison. [Comment header](../../src/components/CommentDisplay.svelte#L267) · [Memoized generator](../../src/lib/blockies.ts#L109) · [Post-threading profiles](../performance-discussion-post-threading.json)

## In Scope

- Compare the current header with one disposable prototype that runs the same avatar generator when a reserved avatar box enters the viewport. Share an `IntersectionObserver`, release observations after generation or when the header is removed, and use eager generation when the API is absent.
- Preserve the seed rules, the generated URL for each seed, accessible names, current avatar dimensions and the existing handling of deleted or hidden comments. Keep the existing memoization and compare how often it has to produce a PNG.
- Use one common source revision containing the merged #371 formatter change for both builds. Confine the prototype to `CommentDisplay.svelte` and any small observer support it requires in the scratch copy. [Formatter merge](https://github.com/rendall/simple-comment/pull/373)
- Measure startup and one defined scroll sequence. Publish the evidence, its limitations and a recommendation about a separate production change.

## Out of Scope

- Production adoption, alternative deferral algorithms, changes to avatar design or cache policy, and a new runtime dependency.
- A device or browser matrix, additional discussion shapes, numerical performance gates, incremental loading, materialized paths and Web Workers.

## Comparison

- **Two fixed cold cases.** Reuse the built-in 736-comment `stress` fixture and derive one control from its served body. In the control, map existing author IDs to eight repeated IDs while retaining anonymous fallback, names, text, dates, structure and order. Within each case the base and candidate receive the same captured bytes. Record the payload sizes and effective seed counts after current visibility rules.
- **Startup.** Use the existing #260 browser diagnostics for three alternating pairs per case in fresh contexts with a 1,000 ms host window. Measure the full candidate startup, including observer setup and registration, placeholder creation and lifecycle work within the recorded intervals. Record first readability from navigation and topic response end, host blocking and both Reply intervals. Keep the Markdown milestone and existing automated click delay available in the raw results.
- **Scroll and reuse.** In three separate matched pairs on the stress fixture, visit one selected off-screen comment after startup, then scroll away and revisit it in the same page. Record time to its avatar, long tasks and the avatar and header geometry. Use the same target and actions for both builds. Count PNG generations before readability, during the first scroll and on revisit in matching diagnostic observations. Use the repeated-seed control to check whether fewer misses change the startup effect.

## Validation Strategy

- **Correctness first.** Compare generated URLs and accessible names for the same visible and later comments, including an anonymous seed. Check the reserved box and nearby content position before and after the avatar appears. Verify the eager fallback in one controlled visit with the API unavailable. Resolve parity problems within the prototype or record the blocker before collecting timing evidence.
- **Matched evidence.** Record revisions, the exact prototype diff, fixture digests, browser settings, individual pairs, medians and ranges. Report avatar generation counts and the post-scroll cost alongside startup. Use separate observations for generation counting where the probe would affect the startup comparison.
- **Stopping conditions.** Finish after the initial cases and scroll sequence. Repeat at most one decision-critical series with the same settings. Record unresolved measurements as inconclusive. A need for a different prototype or broader coverage belongs in a follow-up proposal.

## Acceptance Criteria

1. The report demonstrates avatar identity and geometry parity in the bounded prototype or records the correctness blocker.
2. The report contains comparable startup and scroll observations, or explains which could not be collected and why. It relates the result to seed cardinality and cache reuse and accounts for work shifted to the first scroll.
3. The recommendation weighs the observed startup benefit against visible avatar latency, scroll work and layout stability. Propose a production issue only if the behavior and measured trade-off justify it.
