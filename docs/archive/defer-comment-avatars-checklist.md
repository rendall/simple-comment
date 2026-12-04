# Comment avatar deferral implementation checklist

**Approved at `fef122a`. Completed.**

Source plan: [Defer comment avatar generation until visible](defer-comment-avatars.md) · [Issue #378](https://github.com/rendall/simple-comment/issues/378)

## Scope Lock

- Change only the discussion comment-header avatar path. Use the existing seeded generator, cache, image box and accessible name, with one shared viewport observer and eager fallback.
- Use one post-formatter base and the two archived #354 fixtures. Preserve the historical observations and keep other avatar surfaces, cache policy, Web Workers and additional dependencies outside this phase.
- Deliver the production change with behavior, browser, asset and CI evidence in one PR. [Plan scope](defer-comment-avatars.md#in-scope) · [Plan boundaries](defer-comment-avatars.md#out-of-scope)

## Atomic Checklist

- [x] T01 `[validation]` Pin the comparison source and inputs. Verify that `master` includes `8934d46` and the #376 merge. Extract `./reference/fixtures/avatar-stress.json` and `./reference/fixtures/avatar-repeated.json` from `docs/archive/avatar-generation-reproduction.tar.gz`. Record their digests and the matched production and browser settings. On the pinned base, run `yarn run test:frontend:components src/tests/frontend/components/DiscussionDisplay.markdown.test.ts src/tests/frontend/components/DiscussionDisplay.moderation.test.ts`.
  - Evidence. The approved checklist at `fef122a` runs against common base `dce4ce6`. Both archived topic digests match #354. The base Markdown and moderation run passed all 17 tests.
  - Trace
    - “Pin a current `master` revision containing formatter reuse and the merged #354 record as the common source for both builds.” (Validation Strategy)
    - “Serve identical fixture bytes to both builds within each pair.” (Validation Strategy)
    - “Run the existing discussion Markdown and moderation component tests on the base to check the surrounding behavior.” (Validation Strategy)

- [x] C01 `[frontend]` Defer comment-header avatar generation in `src/components/CommentDisplay.svelte`. Preserve the existing box, name, seed and generator. Use one lazy, shared observer, release pending images on generation or removal, and use the latest seed. Keep eager generation when the observer is unavailable or fails to initialize. Exercise the action through `src/tests/frontend/components/CommentDisplay.avatars.test.ts` with a controlled observer. Check observation sharing, delayed generation, release on entry and teardown, queued entries after release, seed updates before and after generation, and both fallback cases. Run `yarn run test:frontend:components src/tests/frontend/components/CommentDisplay.avatars.test.ts`.
  - Evidence. The new tests exposed three expected failures against the eager base. All four passed with deferral. Frontend validation passed all 275 tests, and targeted lint and type checking passed.
  - Depends on T01.
  - Validate with the focused component run and T02, T03, T04 and T06.
  - Trace
    - “Use one lazily initialized, shared `IntersectionObserver` with the viewport as its root.” (In Scope)
    - “Keep `idIconDataUrl(comment.user?.id ?? comment.id)` and its existing memoization.” (In Scope)
    - “Use eager generation with the same function when the observer is unavailable or cannot initialize.” (In Scope)
    - “Release observations and pending callbacks after generation and on removal.” (In Scope)
    - “Deliver queued entries after release and exercise seed updates before and after generation.” (Validation Strategy)
    - “Verify eager output and zero registrations with the API missing and with initialization failing.” (Validation Strategy)

- [x] T02 `[validation]` Verify rendered avatar parity. Build both artifacts with the pinned lockfile and `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend --mode production`. Compare ready images, browser-computed names and geometry in the initial viewport and after scrolling. Check candidate placeholder-to-ready accessibility and geometry at a fixed scroll position after the header settles. Reuse the archived correctness case for anonymous, deleted and hidden comments. Repeat that smoke with the observer disabled at document start in the candidate and verify eager parity.
  - Evidence. Both production builds matched sampled PNGs, computed names, geometry and the 730 mounted avatar IDs in each fixture. The real browser saw one shared observer and releases on entry. The anonymous, deleted and hidden states also matched with the API available and disabled.
  - Depends on C01.
  - Trace
    - “Compare generated image URLs, browser-computed accessible names and avatar, header and body bounds for sampled initially visible and later comments in both builds.” (Validation Strategy)
    - “Verify that the candidate's placeholder and ready image have the same accessible name and bounds at a fixed scroll position after the existing header transition settles.” (Validation Strategy)
    - “Cover an anonymous seed and the existing deleted and hidden comment states with the archived correctness case.” (Validation Strategy)
    - “Run a candidate browser smoke with the observer disabled at document start and confirm eager output matches the base.” (Validation Strategy)

- [x] T03 `[measurement]` Measure matched cold startup and Reply on both archived fixtures. Run `yarn --silent run perf:browser` with both artifact paths and revisions, `--topic-fixture`, `--iterations 3` and `--host-window-ms 1000`. Use fresh contexts in alternating build order. Keep production observer and placeholder work in the measured build. Save readability from navigation and response end, embed-on minus embed-off blocking, both Reply intervals, automation delay and successful text entry.
  - Evidence. All 12 initial build samples reached readability and accepted Reply text. The 572-seed fixture reached readability sooner from the response end in all three pairs. The eight-seed click-to-composer interval increased in the initial pairs.
  - Depends on T02.
  - Trace
    - “Use `perf:browser` for three alternating pairs per fixture in fresh Chromium contexts with the 1,000 ms host window.” (Validation Strategy)
    - “Include observer setup, registration, placeholders and callbacks in the production artifact under measurement.” (Validation Strategy)
    - “Retain click-to-editable-composer, initialization-to-editable-composer, automation delay and successful text entry from the runner's separate Reply visit.” (Validation Strategy)

- [x] T04 `[measurement]` Measure passive avatar readiness from first readability through scrolling. Use three alternating pairs per fixture in separate visits. Record the visible avatar IDs and ready count at first readability and time until that set is ready, with unresolved images retained. On stress, continue each settled visit with the defined two-second descent over three viewport heights and one return gesture. Record the scroll path, frame gaps, long-task blocking and readiness of a fixed set of avatars as they enter, leave and return. Keep both gestures' 1,000 ms tails and preserve the exact probe and inputs.
  - Evidence. All six pairs sampled the same initial avatar IDs in both builds. The candidate still showed placeholders at readability. The nine sampled first-scroll avatars became ready in the next sampled frame, all were ready on revisit, and the 12 gesture windows recorded zero long tasks.
  - Depends on T02.
  - Trace
    - “In separate matched passive visits, record which eligible avatar images are on screen at the first-readable frame.” (Validation Strategy)
    - “Record how many are ready at that frame and the elapsed time until that set is ready, including any unresolved images at the visit watchdog.” (Validation Strategy)
    - “Use one fixed continuous downward gesture covering three viewport heights over about two seconds, then return once over the same region.” (Validation Strategy)
    - “Use a fixed 1,000 ms observation tail after each gesture.” (Validation Strategy)
    - “Keep lifecycle and generator counting in correctness visits and limit frame sampling to the selected images.” (Validation Strategy)

- [x] T05 `[measurement]` Apply the production stopping rule. Review the paired observations and repeat one affected series only if the repeat could change the decision. Retain the original and any repeat, documenting the reason for stopping and the remaining uncertainty.
  - Evidence. Repeated the eight-seed startup and Reply series once because all three initial click-to-composer pairs were slower. The repeat was mixed. The repeated-author startup and click-to-composer effects remain inconclusive, and sampling stopped.
  - Depends on T03 and T04.
  - Trace
    - “Repeat at most one decision-critical production series under the same settings, preserving the original observations.” (Validation Strategy)
    - “Label unresolved results as inconclusive.” (Validation Strategy)
    - “Preserve the #354 findings and reproduction record.” (Validation Strategy)

- [x] T06 `[validation]` Compare both production artifacts with `perf:assets`. Record initial and deferred raw and gzip JavaScript and CSS totals and deltas. Verify the embed entry points and locked dependency set against the base.
  - Evidence. Initial JavaScript grew by 827 raw bytes and 403 gzip bytes, including for browsers using the eager fallback. Initial CSS and deferred Markdown were byte-identical. Embed entry points and locked dependencies matched.
  - Depends on T02.
  - Trace
    - “Compare initial and deferred JavaScript and CSS with `perf:assets`, recording raw and gzip byte totals and deltas.” (Validation Strategy)
    - “Account for the initial bytes paid by fallback browsers and verify the existing embed entry points and locked dependency set.” (Validation Strategy)

- [x] C02 `[docs]` Publish the production comparison in `docs/PERFORMANCE.md`. Link the paired results in `docs/performance-avatar-deferral.json` and the archived probe, commands and fixture references. Describe the startup gain, host blocking, visible-avatar delay, scroll and Reply costs, exact asset change and any remaining uncertainty. Preserve the #354 record and identify any trade-off that needs a pre-merge decision.
  - Evidence. The guide links matched raw samples, fixture digests, the executable probes and replay inputs. Checked the reported figures and both archived patches. The later initial avatar readiness is recorded for the product owner's merge decision.
  - Depends on T03 through T06.
  - Validate by checking report figures and links against the raw evidence.
  - Trace
    - “Append a production comparison to `docs/PERFORMANCE.md` and link the raw paired observations, fixture digests, exact commands and passive probe.” (Validation Strategy)
    - “Record raw samples in `docs/performance-avatar-deferral.json` and archive the passive probe with its replay instructions.” (Validation Strategy)
    - “Resolve a credible material deterioration within scope or record the product decision before merge.” (Acceptance Criteria)

- [x] T07 `[validation]` Run `yarn run ci:local` and record the result for the implementation PR against `master`.
  - Evidence. `yarn run ci:local` passed on the implementation snapshot using the Cloud environment's MongoDB 8.2.1 binary. All 1,244 tests passed (9 environment, 960 backend, 225 frontend unit and 50 component).
  - Depends on C02.
  - Trace
    - “Run `yarn run ci:local` before opening the standalone implementation PR against `master`.” (Validation Strategy)
    - “The implementation PR provides the completed checklist, reproducible evidence and local CI result.” (Acceptance Criteria)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Establish the comparison source and fixtures. | T01 | mechanical |
| Defer generation while preserving the original avatar behavior. | C01, T02 | behavior |
| Measure startup, readiness, scrolling, Reply and shipped assets. | T03, T04, T05, T06 | mechanical |
| Publish comparable evidence and verify CI parity. | C02, T07 | mechanical |
