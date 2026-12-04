# Defer comment avatar generation until visible

**Proposed for approval.**

[Issue #378](https://github.com/rendall/simple-comment/issues/378) · [Investigation and reproduction steps](../PERFORMANCE.md#avatar-generation-investigation) · [Performance policy](../PERFORMANCE_POLICY.md)

## Goal

Reduce the work of opening a large discussion by generating comment-header avatars when they enter the viewport. Preserve the avatar each author gets, the accessible name and its place in the comment header.

## Intent

Readers can start reading and replying while the small pictures next to author names are still being prepared. Reserve their space from the start so the surrounding content stays in place. Older browsers that lack the visibility feature continue preparing the pictures as soon as the comments render.

## Starting Evidence

#354 compared two builds from the same post-formatter revision, `8934d46`. On the 736-comment fixture with 572 effective seeds, median time from topic response to readability improved from 694.1 to 459.8 ms and host blocking fell in all three pairs. The tested avatar was ready about 18 ms later on first scroll. The eight-seed startup and click-to-composer effects remained inconclusive after the agreed repeat. The production comparison will extend the coverage to initial visible-avatar readiness and continuous scrolling. [Historical report](../PERFORMANCE.md#avatar-generation-investigation) · [Raw observations](../performance-avatar-generation.json) · [Archived fixtures and prototype](../archive/avatar-generation-reproduction.tar.gz)

## In Scope

- Change the avatar image in `src/components/CommentDisplay.svelte`. Use one lazily initialized, shared `IntersectionObserver` with the viewport as its root. Start with the prototype's intersection behavior and transparent image placeholder in the existing box.
- Keep `idIconDataUrl(comment.user?.id ?? comment.id)` and its existing memoization. Preserve visibility rules, avatar identity, accessible names and avatar, header and body geometry. Use eager generation with the same function when the observer is unavailable or cannot initialize.
- Release observations and pending callbacks after generation and on removal. Ignore queued entries for removed or completed images. Generate with the latest seed if a pending image updates, and refresh a generated image when its seed changes.

## Out of Scope

- Other avatar surfaces, avatar design, cache policy, visibility tuning, Web Workers, alternative loading strategies, runtime dependencies and browser target changes.
- New discussion fixtures for timing, a device or browser matrix, additional #354 investigation series and new numerical gates.

## Validation Strategy

- **Matched builds.** Pin a current `master` revision containing formatter reuse and the merged #354 record as the common source for both builds. Reuse `avatar-stress.json` (572 effective seeds) and `avatar-repeated.json` (eight effective seeds) from the #354 archive. Record the revisions, fixture digests, frozen lockfile, production flags, relative API URL, browser and environment, viewport, time zone, cache and compression settings. Serve identical fixture bytes to both builds within each pair. Run the existing discussion Markdown and moderation component tests on the base to check the surrounding behavior.
- **Lifecycle and fallback.** Add a focused component regression in `src/tests/frontend/components/CommentDisplay.avatars.test.ts`. With a controlled observer, verify one instance is shared, off-screen targets wait, entering targets generate and release, and removing a comment or tearing down the discussion releases all of its outstanding registrations. Deliver queued entries after release and exercise seed updates before and after generation. Verify eager output and zero registrations with the API missing and with initialization failing.
- **Rendered parity.** Compare generated image URLs, browser-computed accessible names and avatar, header and body bounds for sampled initially visible and later comments in both builds. Verify that the candidate's placeholder and ready image have the same accessible name and bounds at a fixed scroll position after the existing header transition settles. Cover an anonymous seed and the existing deleted and hidden comment states with the archived correctness case. Run a candidate browser smoke with the observer disabled at document start and confirm eager output matches the base.
- **Startup and Reply.** Use `perf:browser` for three alternating pairs per fixture in fresh Chromium contexts with the 1,000 ms host window. Record first readability from navigation and response end, and the difference in blocking between embed-on and embed-off. Include observer setup, registration, placeholders and callbacks in the production artifact under measurement. Retain click-to-editable-composer, initialization-to-editable-composer, automation delay and successful text entry from the runner's separate Reply visit.
- **Initial avatar readiness.** In separate matched passive visits, record which eligible avatar images are on screen at the first-readable frame. Record how many are ready at that frame and the elapsed time until that set is ready, including any unresolved images at the visit watchdog. Treat a decoded generated image as ready and use sampled frames as paint proxies. Report the sampled IDs so the comparison accounts for changes in which comments are visible.
- **Continuous scroll.** Continue the three matched passive visits on the stress fixture after the header and initial view settle. Use one fixed continuous downward gesture covering three viewport heights over about two seconds, then return once over the same region. Record the actual scroll path, frame gaps and long-task blocking. Use a fixed 1,000 ms observation tail after each gesture. Track a small fixed set of distinct seeds first encountered along the route, including the time from first visibility to readiness, viewport exits before readiness and readiness on revisit. Use identical input and sampling in both builds. Keep lifecycle and generator counting in correctness visits and limit frame sampling to the selected images.
- **Assets.** Compare initial and deferred JavaScript and CSS with `perf:assets`, recording raw and gzip byte totals and deltas. Account for the initial bytes paid by fallback browsers and verify the existing embed entry points and locked dependency set.
- **Stopping and reporting.** Complete the three initial pairs per startup and passive fixture. Repeat at most one decision-critical production series under the same settings, preserving the original observations. Label unresolved results as inconclusive. Append a production comparison to `docs/PERFORMANCE.md` and link the raw paired observations, fixture digests, exact commands and passive probe. Record raw samples in `docs/performance-avatar-deferral.json` and archive the passive probe with its replay instructions. Preserve the #354 findings and reproduction record. Run `yarn run ci:local` before opening the standalone implementation PR against `master`.

## Acceptance Criteria

1. Sampled generated images, names, bounds and visibility match the eager base. The supported path uses one shared observer with correct release and seed handling. The unsupported path produces the same avatars eagerly.
2. The paired many-author evidence supports a useful startup improvement and accounts for host blocking. The comparison also shows initial visible-avatar readiness, continuous-scroll and revisit costs, and both Reply intervals. Consider the repeated-author and Reply spread when assessing the trade-off. Resolve a credible material deterioration within scope or record the product decision before merge. Keep inconclusive results explicit.
3. The performance record shows the actual compressed asset change and any remaining coverage limits. The implementation PR provides the completed checklist, reproducible evidence and local CI result. The project manager reviews the evidence and the product owner decides any material trade-off.
