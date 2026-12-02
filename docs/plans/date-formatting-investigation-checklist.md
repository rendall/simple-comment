# Date formatting investigation checklist

Status — Approved for investigation at `ae1f2d0`

Source plan: [Investigate date formatting cost in large discussions](date-formatting-investigation.md) · [Issue #356](https://github.com/rendall/simple-comment/issues/356)

## Scope Lock

- Start both builds from one revision that contains the #353 threading change. Compare the current date helpers with one disposable formatter-reuse prototype.
- Preserve the visible short date, long title and deleted-comment date. Check locale selection, time zone changes, date boundaries and missing and invalid inputs.
- Use the existing browser diagnostics for the #260 small control and the archived #230 736-comment top-level response. Keep timing diagnostic and run at most one decision-critical confirming series.
- Deliver reproducible evidence and a recommendation about a separate production change. Runtime integration, new dependencies, rendering changes and numerical budgets are outside this investigation. [Plan scope](date-formatting-investigation.md#in-scope) · [Plan boundaries](date-formatting-investigation.md#out-of-scope)

## Atomic Checklist

- [x] T01 `[validation]` Pin the common source and comparison inputs. Record the full `master` SHA and verify that it includes `3508474`. Record the diagnostic revision, #260 `small` fixture, archived `wide-736` response digest and agreed browser and build settings. Use this same source, fixture content and diagnostic runner throughout the comparison.
  - Evidence — Pinned source and browser runner to `463006d1ad0a85e36a7a5808be0bfa740a86681d`, which contains `3508474`. The #260 `small` fixture is built into that runner. The archived `wide-736` topic body matches SHA-256 `129bc86b18a3bcf7536a10842dcf7b6b5f75bb6adf1631da60c8975836de56` after replay validation. The pinned base passed all 103 targeted utility tests. The evidence records the build flags, lockfile and initial browser conditions.
  - Trace
    - “Pin one `master` revision that includes the #353 threading optimization as the common source for both builds.” (Comparison)
    - “Use the #260 small control and the archived #230 736-comment top-level response with eight authors.” (Comparison)

- [x] C01 `[experiment]` Prepare one disposable `Intl.DateTimeFormat` reuse prototype confined to `shortFormatDate()`, `longFormatDate()` and their formatter support in `src/frontend-utilities.ts`. Record its exact diff, the cache bounds, and how it selects and refreshes the effective locale and time zone. Leave the prototype in a scratch source copy and retain its diff as evidence for the report.
  - Depends on T01.
  - Validate with T02 and T03.
  - Evidence — Prepared a disposable patch confined to the date helper block in `src/frontend-utilities.ts`. Its SHA-256 is `690b97b68dbf4398a5ed9b2d1a86a775a2922aee8be370481288d011a4f383c1`. It uses up to eight formatters per synchronous turn, keys by format, requested locale and the live Temporal time-zone ID, and retains native formatting for invalid dates and unavailable time-zone detection.
  - Trace
    - “Keep the prototype confined to the date-formatting work in `src/frontend-utilities.ts`.” (In Scope)
    - “Record the cache's bounds, locale and effective time zone selection, and refresh behavior.” (Comparison)
    - “Retain the exact prototype diff with the investigation evidence so that the comparison can be reproduced.” (Comparison)

- [x] T02 `[validation]` Compare exact helper results against the pinned base before timing, including returned text and exceptions. Exercise `Date` and ISO string inputs, same-day, same-year and older dates, missing values, empty and malformed strings, and invalid `Date` values. Include default and explicit locales, UTC and a contrasting time zone, a default time zone change within the same process, and clock-controlled local midnight and New Year. Preserve the current same-day locale choice. Run `yarn run test:frontend:unit --runTestsByPath src/tests/frontend/frontend-utilities.test.ts` against both copies. Record any unresolved mismatch as a correctness blocker.
  - Depends on C01.
  - Evidence — All 1,680 exact result comparisons passed, including returned values and exceptions, in Node and Chromium. The same process and page checked default time-zone changes, and Chromium also checked a default locale change. Three repeated live calls created one formatter with Temporal enabled. Both copies passed all 103 targeted utility tests.
  - Trace
    - “Compare both helpers against the pinned base using `Date` and ISO string inputs, missing and invalid values, an ordinary same-year date, an older date and a same-day time label.” (Validation Strategy)
    - “With a controlled clock, cross local midnight and New Year.” (Validation Strategy)
    - “Also check that reused formatters honor a change to the default time zone on later calls.” (Validation Strategy)
    - “Preserve the existing same-day locale choice and run the current date utility tests against both copies.” (Validation Strategy)

- [x] T03 `[validation]` Check rendered dates in both production builds before timing. Use the same lockfile, build flags and relative functions URL. Under matched clock, locale and time zone conditions, compare a visible comment's short label and title and verify the long date used for deleted comments through the same helper. Resolve differences within scope or record the blocker and defer the timed comparison.
  - Depends on T02.
  - Evidence — Both production Vite builds used the pinned lockfile, flags and functions URL. Chromium matched the exact dates and titles of the selected `small` and `wide-736` comments at a fixed clock in `en-US` and UTC. A correctness-only fixture retained a deleted parent above its live reply and rendered identical deletion text in both builds.
  - Trace
    - “Build the base and disposable prototype with the same lockfile, build flags and relative functions URL.” (Comparison)
    - “Confirm a representative visible comment has the same short text and title in both builds while the clock and locale conditions match.” (Validation Strategy)
    - “If a parity failure prevents a comparable timing run, the report records the differing output and the affected case.” (Acceptance Criteria)

- [x] T04 `[measurement]` Run `perf:browser` in paired mode on both fixtures after format parity passes. Record five alternating build pairs per fixture with the same settings, a 1,000 ms host window and any marks beyond it. Record navigation-to-readable and topic-response-to-readable, host blocking and the raw observations. Check that the selected comment is readable and its Reply composer accepts input in both builds.
  - Depends on T03.
  - Evidence — Five alternating pairs per fixture yielded 20 usable samples. Each reached readability and Markdown formatting and accepted Reply text. The 736-comment case reached readability sooner after the response in four pairs, with medians of 566.5 ms and 423.1 ms. The raw report retains the variations in host blocking and Reply timings and marks beyond the observation window.
  - Trace
    - “Run five alternating pairs per case with the same Chromium version, viewport, fresh contexts, serving setup and locale and time zone settings.” (Comparison)
    - “Record the first readable frame from navigation and from the topic response end.” (Comparison)
    - “Confirm the paired browser visits reach readability and that Reply still opens an editable composer.” (Validation Strategy)

- [x] T05 `[measurement]` Take one focused Chromium CPU profile per build on the 736-comment fixture after format parity passes. Map sampled work between topic response completion and readability using each build's source map. Include formatter setup, lookup and refresh in the attribution and report any profiling limits with the raw observations.
  - Depends on T03.
  - Evidence — Captured one Chromium CPU profile per production build. Between response end and the first readable frame on `wide-736`, source-mapped date work accounted for 243.6 ms on the base stack and 22.0 ms on the prototype stack, including the reuse helper. These are sampled attributions from individual visits. The evidence retains the source ranges and raw traces.
  - Trace
    - “Use one targeted profile per build on the large fixture to inspect work in the date functions before readability.” (Comparison)
    - “Attribute sampled stacks using the source map for each build and account for any formatter setup, lookup and refresh work introduced by the prototype.” (Comparison)

- [x] T06 `[measurement]` Decide whether one confirmatory browser series could change the recommendation. If so, repeat the decision-critical comparison once with the same settings and retain both series. Otherwise record why the initial comparison or correctness blocker is sufficient to stop.
  - Depends on the disposition of T04 and T05.
  - Evidence — Repeated only the small control because all five initial Reply-click pairs took longer. Its confirmatory click differences were −4.6, −0.6, +1.1, −0.8 and +1.3 ms. This leaves the small-case click cost inconclusive. The investigation stopped with both series retained.
  - Trace
    - “If a repeat could change the recommendation, run one confirming series with the same conditions.” (Validation Strategy)
    - “The investigation finishes after that comparison and at most one confirming series.” (Acceptance Criteria)

- [x] C02 `[docs]` Publish the investigation report and recommendation through `docs/PERFORMANCE.md`. Link the exact prototype diff, paired observations and profile evidence with reproduction conditions. Qualify page-level timing differences against the observed spread and distinguish them from sampled date-formatting work. Include unresolved parity, measurement or attribution limits. Verify the guide links and figures against the raw data, and check that the publication diff contains only documentation and evidence.
  - Depends on T06 and the evidence or blocker from T02 through T05.
  - Evidence — Published the paired results, compatibility limits and recommendation for a separate production proposal. Reapplied the archived patch to the pinned source and confirmed it matches the measured prototype exactly. Checked the guide links and medians against the raw evidence. [Report](../PERFORMANCE.md#date-formatter-reuse-investigation) · [Raw observations](../performance-date-formatting.json)
  - Trace
    - “Link the report and its reproduction instructions from the performance guide.” (Delivery)
    - “Record revisions, fixture identities, environment, individual paired observations, medians and ranges.” (Validation Strategy)
    - “It recommends a separate production change only when the evidence and behavior support one.” (Acceptance Criteria)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Establish the common post-threading source and fixture inputs. | T01 | mechanical |
| Check that the disposable prototype preserves date output. | C01, T02, T03 | behavior |
| Compare browser and date-formatting costs within the agreed limits. | T04, T05, T06 | mechanical |
| Record the evidence and the recommendation. | C02 | mechanical |
