# Reuse date formatters in large discussions

**Approved with the checklist at `2bfb0f8`.**

[Issue #371](https://github.com/rendall/simple-comment/issues/371) · [Investigation and evidence](../PERFORMANCE.md#date-formatter-reuse-investigation) · [Performance policy](../PERFORMANCE_POLICY.md)

## Goal

Reduce the work of formatting comment dates on browsers that can safely reuse a formatter. Keep the dates readers see and the existing formatting behavior on other browsers.

## Intent

A large discussion can format hundreds of dates before the first comment is readable. Reuse the setup that those calls share. Browsers without the required time-zone method continue using their native date methods with a lightweight path into the existing behavior.

## Starting Evidence

Issue #356 compared two builds from the same post-threading revision, `463006d`. In the 736-comment fixture, four of five pairs reached readability sooner and the median from topic response to readability improved from 566.5 to 423.1 ms. The prototype matched all 1,680 helper result comparisons and the rendered date fields. The small-control Reply finding remained inconclusive after its agreed repeat. [Investigation report](../PERFORMANCE.md#date-formatter-reuse-investigation) · [Prototype patch and profiles](../archive/date-formatting-reproduction.tar.gz)

## Browser Compatibility

The MDN data checked on December 2, 2026 lists `Temporal.Now.timeZoneId()` from Chrome and Edge 144, Firefox 139, and Safari 27.3. The dataset mirrors support to the corresponding Android or iOS variants where applicable. Older releases, including Safari and iOS releases before the listed support, use the native fallback. The #356 measurements exercised the supported path in Chromium 156. Feature detection in the running browser decides which path is used. [MDN compatibility data for the exact method](https://github.com/mdn/browser-compat-data/blob/main/javascript/builtins/Temporal/Now.json) · [Method reference](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Now/timeZoneId)

## In Scope

- Limit the runtime change to `shortFormatDate()`, `longFormatDate()` and their formatter support in `src/frontend-utilities.ts`. Preserve the existing short labels, long titles and deleted-comment dates. Keep the same-day default locale choice, explicit locales where supported today, and the existing behavior for local dates, time-zone changes, missing values, invalid dates and exceptions.
- Keep at most eight cached formatters, keyed by format, requested locale and the live time-zone identifier. Clear the cache in a microtask so subsequent turns pick up locale defaults. Read the current time-zone identifier on the supported path so a change cannot reuse a formatter for the previous zone.
- Detect the callable time-zone method and route missing or unusable capability to the native Date methods. Keep the missing-capability path free of per-comment time-zone detection, cache allocation or key work, and scheduled cleanup. Preserve the existing browser baseline and dependency set.

## Out of Scope

- Temporal polyfills, runtime dependencies, changes to browser targets, new date wording, deferred or cached labels, and changes to rendering, sorting, APIs or storage.
- Further timing of the small-control Reply finding, a broad browser matrix, additional CPU profiles by default, and numerical timing gates.
- Avatar generation as part of this change. Start #354 after the formatter implementation. Incremental loading, materialized paths and Web Workers remain deferred.

## Validation Strategy

- **Base and inputs.** Pin one current `master` revision containing the threading optimization as the common source for both builds. Use the same frozen lockfile, production flags, relative functions URL and archived `wide-736` response. Record the fixture digest, browser and runtime versions, viewport, encoding, cache, locale, time zone and calendar year used for the timing runs.
- **Helper parity and cache behavior.** Reuse the existing utility tests and cover the gaps around feature detection, output parity and cache lifetime in `src/tests/frontend/frontend-utilities.test.ts`. Compare exact text and exceptions against the pinned base for the #356 input cases, including different locales, a time-zone change in the same process or page, and local midnight and New Year. Exercise reuse, the eight-entry bound, time-zone keys and microtask cleanup. Verify that missing or incomplete API support invokes the native formatting path without adding formatter constructions or cleanup work.
- **Rendered parity.** Compare a visible comment's short label and title and a deleted-comment date in the two production builds. Check the supported and fallback paths under matched settings before timing. If a browser with native absence is readily available, run one rendered fallback smoke there and record its actual capability. Otherwise record the coverage limit of the feature-disabled Chromium check.
- **Matched timings.** Use five alternating pairs on `wide-736` with Temporal available and five pairs with the method absent in both builds. Verify capability before the embed starts. For the fallback series, register a document-start probe in a scratch copy of the runner that makes Temporal unavailable before page scripts execute in both builds. Serve the original production artifacts in both series. Keep the 1,000 ms host window and retain the individual observations for the first readable frame from navigation and topic response end, and for host blocking. The existing runner's editable Reply check verifies the interaction path. Assess the supported gain and fallback cost against the spread of matched pairs. If a repeat could change the decision, repeat only one affected series with the same settings.
- **Build and delivery.** Compare production initial and deferred assets with `perf:assets`, including gzip bytes, and account for any increase paid by fallback browsers. Preserve the browser entry points and confirm the locked dependency set. Publish raw results, commands, limitations and the conclusion through `docs/PERFORMANCE.md`. Run `yarn run ci:local` before opening the implementation PR.

## Acceptance Criteria

1. Both paths preserve the tested utility results and rendered dates. Repeated eligible calls reuse formatters within the eight-entry bound. Time-zone changes and the microtask boundary prevent reuse under stale defaults.
2. The fallback runs the native date methods without per-comment cache work. The matched fallback samples and asset evidence support the absence of a repeatable, meaningful cost in the tested setup. The compatibility record identifies the browsers exercised and any remaining coverage limits.
3. The matched large fixture shows a useful supported-path gain consistent with the investigation. The evidence accounts for spread and any fallback trade-off. Address any credible material slowdown within scope. Record an inconclusive comparison for maintainer disposition before merge.
4. The PR links the reproducible comparisons, focused parity evidence and local CI result. The production change and evidence are delivered together in one PR for #371.
