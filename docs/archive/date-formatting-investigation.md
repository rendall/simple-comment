# Investigate date formatting cost in large discussions

**Approved with the checklist at `ae1f2d0`.**

[Issue #356](https://github.com/rendall/simple-comment/issues/356) · [Scalability evidence](../PERFORMANCE.md#discussion-scalability) · [Performance policy](../PERFORMANCE_POLICY.md) · [Planning conventions](../norms/plan.md)

## Goal

Find out whether reusing date formatters makes large discussions ready to read sooner while keeping the dates readers see the same.

## Intent

Every displayed comment header formats a short date and a longer title. Large discussions can repeat that work hundreds of times before a reader can use the discussion. Test whether the browser can reuse the setup for those formats cheaply and safely, then recommend whether to pursue a separate production change.

## Starting Evidence

The #230 study attributed about 123 ms and 148 ms of sampled self time to date formatting before readability on the existing stress fixture and controlled chain case. That observation supports a focused comparison. The header calls `shortFormatDate` for the label and `longFormatDate` for its title. Deleted comments also use the long format. [Scalability evidence](../PERFORMANCE.md#database-and-browser-attribution) · [Existing formatters](../../src/frontend-utilities.ts#L207) · [Comment header](../../src/components/CommentDisplay.svelte#L273) · [Deleted comment label](../../src/components/CommentDisplay.svelte#L257)

An API-only Node 22.22.0 pilot used the two header format options for the ordinary same-year case and 736 prepared dates from the archived top-level fixture. In UTC with `en-US`, seven alternating pairs gave medians of 70.0 ms for the direct locale methods and 1.77 ms for two already constructed formatters. Outputs matched for all measured calls. That boundary covers formatting of prepared dates in a fixed environment. The proposed browser comparison includes the work needed to set up and use the reuse strategy.

The same pilot showed two differences that a prototype must handle. An existing `Intl.DateTimeFormat` retained UTC after the process switched to `America/Los_Angeles`, while the direct method used the new default. The direct method returned `Invalid Date` for an invalid date where `Intl.DateTimeFormat.format` threw a `RangeError`. The current short formatter uses the default locale for the same-day time label and honors its optional locale argument for other dates.

## In Scope

- Compare the current date helpers with one formatter-reuse prototype in an isolated copy of the same revision. Keep the prototype confined to the date-formatting work in `src/frontend-utilities.ts`.
- Preserve the visible short label, the long title and the long format used for deleted comments. Verify unchanged locale and time zone behavior, day and year transitions, and missing and invalid input handling.
- Compare date-formatting CPU time, the first readable frame and host main-thread blocking using the existing #260 browser diagnostics and captured #230 input.
- Publish the bounded comparison, its limitations and a recommendation about a separate production change.

## Out of Scope

- A production formatter change, a runtime dependency, and changes to date wording, sorting, APIs or storage.
- Deferring or caching rendered labels, changing which comments render, and comparing multiple optimization designs.
- New diagnostic infrastructure, a device or browser matrix, and numerical timing budgets.

## Comparison

Pin one `master` revision that includes the #353 threading optimization as the common source for both builds. The accepted post-threading historical reference is `3508474`. Build the base and disposable prototype with the same lockfile, build flags and relative functions URL. Prototype reuse of `Intl.DateTimeFormat` for the existing option sets. Record the cache's bounds, locale and effective time zone selection, and refresh behavior. Measure the cost of the lookup and any required refresh as part of the prototype. Retain the exact prototype diff with the investigation evidence so that the comparison can be reproduced. If preserving current behavior needs a broader renderer change, record that finding and defer the broader design. [Threading revision](https://github.com/rendall/simple-comment/commit/35084740566fc898780ab86c5146ce75c041f40a)

Use the #260 small control and the archived #230 736-comment top-level response with eight authors. The large case exercises repeated formatting with a fixed author mix. Check format parity under the timed conditions before using the existing `perf:browser` paired mode and custom topic input. Run five alternating pairs per case with the same Chromium version, viewport, fresh contexts, serving setup and locale and time zone settings. Record the first readable frame from navigation and from the topic response end. Keep the 1,000 ms host window and retain any marks that fall outside it. Use one targeted profile per build on the large fixture to inspect work in the date functions before readability. Attribute sampled stacks using the source map for each build and account for any formatter setup, lookup and refresh work introduced by the prototype. [Paired browser procedure](../PERFORMANCE.md#compare-production-revisions) · [Archived topic response](../PERFORMANCE.md#reproduce-the-study)

## Validation Strategy

- **Format parity.** Compare both helpers against the pinned base using `Date` and ISO string inputs, missing and invalid values, an ordinary same-year date, an older date and a same-day time label. Include an empty string and an invalid `Date` object. Use the default locale and an explicit locale that differs from it. Check UTC and a time zone with a different local date at the same instant. With a controlled clock, cross local midnight and New Year. Also check that reused formatters honor a change to the default time zone on later calls. Preserve the existing same-day locale choice and run the current date utility tests against both copies.
- **Reader parity.** Confirm a representative visible comment has the same short text and title in both builds while the clock and locale conditions match. Verify the long format for a deleted comment through the same helper. Confirm the paired browser visits reach readability and that Reply still opens an editable composer. Resolve parity differences within the bounded prototype before collecting timings. Record any unresolved mismatch as a correctness blocker.
- **Performance evidence.** Record revisions, fixture identities, environment, individual paired observations, medians and ranges. Report the date-attribution results separately from the page timings. Keep results diagnostic and qualify weak attribution or overlapped timing ranges. If a repeat could change the recommendation, run one confirming series with the same conditions.

## Delivery

Link the report and its reproduction instructions from the performance guide. Include the prototype diff and raw observations as evidence. Recommend whether to propose a separate production change based on output parity and the measured costs and benefits.

## Acceptance Criteria

1. The report identifies the one prototype and records where it matches the base or where it breaks existing date behavior. A prototype with unresolved parity differences remains exploratory evidence.
2. The report contains reproducible conditions and paired Chromium observations for the two fixtures, plus targeted date-formatting attribution for the large case where supported. It states what the results can establish about date-formatting work, readability and host blocking. If a parity failure prevents a comparable timing run, the report records the differing output and the affected case.
3. The investigation finishes after that comparison and at most one confirming series. It recommends a separate production change only when the evidence and behavior support one. It records inconclusive results or a correctness blocker as an outcome.
