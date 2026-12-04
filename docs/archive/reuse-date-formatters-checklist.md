# Date formatter reuse implementation checklist

Status — Approved for implementation at `2bfb0f8`

Source plan: [Reuse date formatters in large discussions](reuse-date-formatters.md) · [Issue #371](https://github.com/rendall/simple-comment/issues/371)

## Scope Lock

- Change the two date helpers and their formatter support. Preserve native output and exception behavior, including the locale rules and date boundaries.
- Keep the eight-entry bound, live time-zone keys and microtask cleanup. The fallback uses the native Date methods with lightweight dispatch. Keep the existing browser baseline and dependency set.
- Use one post-threading base for the supported and feature-disabled comparisons on the archived `wide-736` response. Keep the small-control Reply finding as recorded.
- Deliver the production change with parity, asset, browser and CI evidence in one PR. [Plan scope](reuse-date-formatters.md#in-scope) · [Plan boundaries](reuse-date-formatters.md#out-of-scope)

## Atomic Checklist

- [x] T01 `[validation]` Pin the comparison source and inputs. Verify that the current `master` SHA includes `3508474`. Record the archived `wide-736` response digest and the matched production and browser settings. Run `yarn run test:frontend:unit --runTestsByPath src/tests/frontend/frontend-utilities.test.ts` against the pinned source to establish the base behavior.
  - Evidence — Pinned `cdf21ee2178cb8c198846cb68c31628f485e4889` and confirmed ancestry of `3508474`. The archived `wide-736` response matched SHA-256 `129bc86b18a3bcf7536a10842dcf7b6b5f75bb6b6adf1631da60c8975836de56`. The base passed all 103 utility tests. Both builds use the recorded production and browser settings.
  - Trace
    - “Pin one current `master` revision containing the threading optimization as the common source for both builds.” (Validation Strategy)
    - “Use the same frozen lockfile, production flags, relative functions URL and archived `wide-736` response.” (Validation Strategy)

- [x] C01 `[frontend]` Implement bounded formatter reuse in `shortFormatDate()`, `longFormatDate()` and their formatter support in `src/frontend-utilities.ts`. Guard the time-zone capability and keep unsupported execution on the native Date methods without cache work. Add focused regression cases for the cache and native fallback in `src/tests/frontend/frontend-utilities.test.ts`, reusing the existing date assertions for covered behavior.
  - Depends on T01.
  - Validate with T02, T03, T04 and T06.
  - Evidence — The module selects the native formatter once when the capability is absent. On the supported path a live zone key and microtask cleanup bound reuse to at most eight retained formatters. Added nine focused tests. The three cache checks failed against the original implementation, then all 112 utility tests passed with the change.
  - Trace
    - “Limit the runtime change to `shortFormatDate()`, `longFormatDate()` and their formatter support in `src/frontend-utilities.ts`.” (In Scope)
    - “Keep at most eight cached formatters, keyed by format, requested locale and the live time-zone identifier.” (In Scope)
    - “Clear the cache in a microtask so subsequent turns pick up locale defaults.” (In Scope)
    - “Detect the callable time-zone method and route missing or unusable capability to the native Date methods.” (In Scope)

- [x] T02 `[validation]` Verify exact helper parity against the pinned base for both capability paths. Compare returned text and exceptions for the #356 cases, including valid `Date` and string inputs, missing and invalid values, default and explicit locales, same-day locale choice, local midnight and New Year, and time-zone changes on later calls. Verify formatter reuse, the eight-entry bound and microtask clearance. Check that the missing or incomplete capability case adds no formatter constructions or cleanup work, and run the focused utility suite.
  - Depends on C01.
  - Evidence — All 112 focused utility tests passed. The pinned base and candidate matched on 672 Node comparisons and 1,008 Chromium comparisons in each capability mode, including exact exceptions and in-page locale and time-zone changes. The supported Chromium probe constructed one formatter across three calls. The absent-mode probe constructed none.
  - Trace
    - “Compare exact text and exceptions against the pinned base for the #356 input cases, including different locales, a time-zone change in the same process or page, and local midnight and New Year.” (Validation Strategy)
    - “Exercise reuse, the eight-entry bound, time-zone keys and microtask cleanup.” (Validation Strategy)
    - “Verify that missing or incomplete API support invokes the native formatting path without adding formatter constructions or cleanup work.” (Validation Strategy)

- [x] T03 `[validation]` Verify rendered date parity in both production builds. Compare a visible short date and title and a deleted-comment date with Temporal available and with it absent. If a browser with native absence is readily available, check the fallback rendering there once and record the version and detected capability. Record the coverage limit when the feature-disabled Chromium check supplies the browser fallback evidence.
  - Depends on T02.
  - Evidence — Both production builds rendered the same visible date and title and the same deleted-parent date in both capability modes. The document-start probe verified the expected mode in all eight visits. The available Chromium supplied the feature-disabled fallback check. A natively unsupported browser was unavailable in this environment.
  - Trace
    - “Compare a visible comment's short label and title and a deleted-comment date in the two production builds.” (Validation Strategy)
    - “Check the supported and fallback paths under matched settings before timing.” (Validation Strategy)
    - “If a browser with native absence is readily available, run one rendered fallback smoke there and record its actual capability.” (Validation Strategy)

- [x] T04 `[measurement]` Measure the two matched modes on `wide-736` using the existing browser runner. Verify the capability state before the embed starts. Run five alternating pairs with Temporal available and five with Temporal hidden by the same document-start probe in both builds. Keep the production artifacts and fixture identical between modes. Record first readability from navigation and response end, host blocking in the 1,000 ms window, and the editable Reply check. Retain the full pairs and conditions.
  - Depends on T03.
  - Evidence — The two initial five-pair series produced 20 valid browser samples and 60 verified document-start capability observations. All samples reached the readable and Markdown milestones and accepted Reply text. The supported response-to-readable median fell from 553.3 to 449.9 ms. All five absent-mode response-to-readable pairs were slower, warranting one repeat.
  - Trace
    - “Use five alternating pairs on `wide-736` with Temporal available and five pairs with the method absent in both builds.” (Validation Strategy)
    - “For the fallback series, register a document-start probe in a scratch copy of the runner that makes Temporal unavailable before page scripts execute in both builds.” (Validation Strategy)
    - “The existing runner's editable Reply check verifies the interaction path.” (Validation Strategy)

- [x] T05 `[measurement]` Decide whether one repeat of a comparison could change the supported-path or fallback conclusion. If warranted, repeat that series once under the same conditions and retain both runs. Record the reason for stopping and any remaining uncertainty.
  - Depends on T04.
  - Evidence — Repeated only the absent mode. The response-to-readable differences were −108.0, +20.7, +85.1, −75.8 and +60.9 ms. Both series had slower candidate medians, while two repeat pairs were faster. The fallback timing remains inconclusive and is recorded for maintainer disposition before merge. The matched runs stopped after this repeat.
  - Trace
    - “Assess the supported gain and fallback cost against the spread of matched pairs.” (Validation Strategy)
    - “If a repeat could change the decision, repeat only one affected series with the same settings.” (Validation Strategy)

- [x] T06 `[validation]` Compare the two builds with `perf:assets`. Record initial and deferred raw and gzip bytes, accounting for the shipped cost to fallback browsers. Verify the browser entry points, build targets and locked dependency set against the base.
  - Depends on C01 and T03.
  - Evidence — The initial embed measured 217,077 → 217,705 raw bytes and 69,468 → 69,692 gzip bytes. The entire increase is in initial JavaScript, +224 gzip bytes. Both builds reported 42,163 gzip bytes for deferred assets, with identical entry points, build targets and lockfile.
  - Trace
    - “Compare production initial and deferred assets with `perf:assets`, including gzip bytes, and account for any increase paid by fallback browsers.” (Validation Strategy)
    - “Preserve the browser entry points and confirm the locked dependency set.” (Validation Strategy)

- [x] C02 `[docs]` Record the production comparison in `docs/PERFORMANCE.md`. Link the raw samples, fixture and capability settings, reproduction commands and asset results. State what the paired evidence shows about the supported gain and fallback overhead, with the browser coverage limits. Check the report links and figures against the saved evidence.
  - Depends on T02 through T06.
  - Evidence — Published the evidence and exact reproduction inputs, including the fallback repeat, compatibility limits and pre-merge disposition. Reapplied the saved patches and verified the candidate sources and scratch runner match the measured files. Checked guide figures and links against the raw data. [Report](../PERFORMANCE.md#production-date-formatter-reuse)
  - Trace
    - “Publish raw results, commands, limitations and the conclusion through `docs/PERFORMANCE.md`.” (Validation Strategy)
    - “The matched large fixture shows a useful supported-path gain consistent with the investigation.” (Acceptance Criteria)
    - “Record an inconclusive comparison for maintainer disposition before merge.” (Acceptance Criteria)

- [x] T07 `[validation]` Run `yarn run ci:local` on the implementation branch and include the result in the PR evidence.
  - Depends on C02.
  - Evidence — `yarn run ci:local` passed the frozen install, lint and format checks, type checks, builds and all 1,192 tests using the Cloud environment’s MongoDB 8.2.1 binary.
  - Trace
    - “Run `yarn run ci:local` before opening the implementation PR.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Establish the common base and fixture inputs. | T01 | mechanical |
| Reuse formatters while preserving both paths' behavior. | C01, T02, T03 | behavior |
| Confirm the supported benefit and evaluate fallback cost. | T04, T05, T06 | mechanical |
| Publish the evidence and verify CI parity. | C02, T07 | mechanical |
