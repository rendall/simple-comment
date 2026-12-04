# Reproducible performance baseline checklist

Status — Approved for implementation

Source plan: [Reproducible performance baseline](performance-baseline.md) · [Issue #260](https://github.com/rendall/simple-comment/issues/260)

## Scope lock

- Use the regular production embed, an existing empty discussion, a fixed small discussion, and the optional 736-comment stress scenario. Keep both report commands opt-in.
- Measure build output with or without a manifest. Use the current development environment for the first timing reference and record the conditions needed to repeat or replace it.
- Measure first readable text, separate Markdown formatting, Reply latency, elapsed time from initialization to a usable Reply composer, widget traffic and matched host blocking.
- Use preliminary timing comparisons to show observed variability. Defer performance budgets, mandatory gates and detailed database and discussion scalability work.

## Delivery

Start PR 1 from `master`. Start PR 2 on a separate branch from updated `master` after PR 1 merges. Both PRs target `master` directly. Link the first PR without closing #260. Close it once both PRs have merged and the full plan is satisfied. The performance engineer owns the reference run and its validation. Open PR 2 when the implementation and local validation are complete. T11 records the project manager's independent review of the methodology, evidence and policy amendment before merge. The product owner retains authority over budgets, exceptions and product-level trade-offs. [Delivery and ownership](performance-baseline.md#delivery-and-ownership)

## PR 1 — Atomic implementation items

- [x] C01 `[tooling]` Add `measureEmbedAssets` in `scripts/measure-embed-assets.ts` and expose it as `perf:assets` in `package.json`. Read a supplied build directory. Use the regular script, stylesheet, local module dependencies and widget preloads to report distinct per-file and total raw and gzip bytes for the initial and additional deferred graphs. Accept compatible manifest-free outputs. Diagnose an unresolved graph edge and keep the input files intact.
  - Validation: T01, T02.
  - Trace:
    - “Report raw and per-file gzip bytes for the regular embed's initial JavaScript and CSS and additional deferred Markdown assets.” (Production asset report)
    - “Measure published artifacts read-only, including builds produced without a manifest.” (Production asset report)

- [x] C02 `[tooling]` Retire `cypress/e2e/generic/performance.cy.js` from default discovery by removing the legacy spec. Retain `cypress/fixtures/mockDiscussion.json` for the browser diagnostic.
  - Validation: T03.
  - Trace:
    - “Retire the legacy timing spec from default Cypress discovery.” (Legacy Cypress timing)
    - “Keep the existing fixture available for the opt-in stress scenario.” (Legacy Cypress timing)

- [x] C03 `[docs]` Document `perf:assets` in `docs/PERFORMANCE.md`. Describe the production build inputs, graph boundaries, gzip settings and how to measure a prebuilt directory with or without a manifest.
  - Depends on C01.
  - Validation: T01, T02.
  - Trace:
    - “Record the production build inputs and compression settings.” (Production asset report)
    - “Use `docs/PERFORMANCE.md` for the diagnostic commands, measurement definitions and reference results.” (Measurement and review documentation)

- [x] C04 `[docs]` Document the retired 2,500 ms and 2,000 ms thresholds in `docs/CYPRESS.md`. Link to the performance guide from the description of optional diagnostics.
  - Depends on C02 and C03.
  - Validation: T03.
  - Trace:
    - “Record its 2,500 ms page-load limit and 2,000 ms rendering limit as historical thresholds.” (Legacy Cypress timing)
    - “Point the Cypress guide to this guide and record the disposition of the legacy timing limits.” (Measurement and review documentation)

- [x] C15 `[docs]` Record the production asset reference from T01 in `docs/PERFORMANCE.md`. Include the measured revision, build and compression conditions, and initial and additional deferred raw and gzip totals. Check the recorded conditions and numbers against the reference build and report.
  - Depends on T01.
  - Trace:
    - “Record the production asset reference in `docs/PERFORMANCE.md` in PR 1.” (Production asset report)
    - “Include the measured revision, build and compression conditions, and initial and additional deferred asset totals.” (Production asset report)

## PR 1 — Validation items

- [x] T01 `[validation]` Measure the same regular embed output twice, using the documented command. Cross-check the inventory against the public embed markup and a Vite manifest generated for analysis in a scratch build. Run the reporter against equivalent copies with and without the manifest. Record exact agreement of the inventories and totals and verify the measured input files remain byte-identical.
  - Depends on C01 and C03.
  - Built `fe3137e` with Vite 6.4.5 in production mode. Repeated JSON matched byte for byte with and without the analysis manifest. The regular entry and stylesheet matched the manifest roots. The parser chunk was the only additional deferred file. All input SHA-256 digests matched before and after the runs.
  - Trace:
    - “Repeat the measurement of the same files with and without manifest metadata.” (Validation Strategy)
    - “Pass when the inventories and totals agree exactly and the input files are intact.” (Validation Strategy)

- [x] T02 `[validation]` Run the documented asset procedure on a real compatible historical manifest-free build, such as the eager build from `0bec75b`. Use existing output or the historical revision's own build tooling and source in an isolated directory. Check the reported graph against the emitted imports and record the input files' identity before and after measurement. Confirm that the eager build can legitimately report zero deferred Markdown bytes and compare this with the expected deferred parser in the current lazy-loading build.
  - Depends on C01 and C03.
  - Built `0bec75b` in isolation from its frozen lockfile without a manifest. The emitted script had no module dependencies. The inventory measured 316,293 raw and 110,506 gzip bytes initially, with zero deferred bytes as expected for eager Markdown. The input digests matched after measurement.
  - Trace:
    - “Measure a compatible historical build without a manifest, such as the eager Markdown build from `0bec75b`.” (Validation Strategy)
    - “Pass when initial files are counted once, any additional deferred files are accounted for, and the reporter leaves the historical runtime output intact.” (Validation Strategy)
    - “Describe expected eager Markdown behavior when evaluating historical builds.” (Production asset report)

- [x] T03 `[validation]` Verify default Cypress discovery against its prior inventory and run the existing embed smoke test with `yarn run test:cypress --spec cypress/e2e/generic/basic.cy.js` against the documented local frontend. Record that functional embed coverage remains available and that the legacy spec is omitted. Check the two historical limits and performance guide link in `docs/CYPRESS.md`.
  - Depends on C02 and C04.
  - The default Cypress pattern matches 19 specs after the removal, down from 20. The legacy timing spec is the only inventory change, and the fixture is intact. Both tests in `basic.cy.js` passed against the production preview with Cypress 15.14.1, headless Electron 138 and Node 22.22.0. The Cypress guide records both historical limits and links to the reporter.
  - Trace:
    - “Verify that the default Cypress spec list omits the legacy timing spec and retains the functional embed checks.” (Validation Strategy)
    - “Run an existing focused embed smoke test and verify the historical limits in the documentation.” (Validation Strategy)

- [x] T04 `[validation]` Run `yarn run ci:local` for PR 1 and record the result and any required failure disposition in the PR.
  - Depends on T01, T02, T03 and C15.
  - `yarn run ci:local` passed the frozen install, lint, formatting, type checks, both builds and all 1,181 tests on Node 22.22.0. The run used the workspace's MongoDB 8.2.1 binary and temporary Yarn tooling directories. The frozen-lockfile rebuild reproduced the recorded asset reference without a manifest.
  - Trace:
    - “Run `yarn run ci:local` for each PR and record the result in that PR.” (Validation Strategy)

## PR 2 — Atomic implementation items

- [x] C05 `[tooling]` Add `startFixtureServer` in `scripts/performance/fixture-server.ts` to serve an unchanged build directory over loopback HTTP. Serve the same minimal host with the embed off and on and provide controlled anonymous verification and topic responses for the empty, small and opt-in stress cases. Reuse `cypress/fixtures/mockDiscussion.json` for the stress case.
  - Depends on PR 1 merging to `master`.
  - Validation: T05, T07.
  - Trace:
    - “Serve each supplied production build from a loopback fixture server in the same regular embed host page.” (Browser scenarios and collection)
    - “Offer the existing 736-comment fixture as an opt-in stress case.” (Browser scenarios and collection)

- [x] C06 `[tooling]` Add `launchChromium` in `scripts/measure-embed-browser.ts` to drive standalone headless Chromium with fresh contexts. Expose `perf:browser` in `package.json` with explicit build directory, revision, scenario and optional browser executable inputs. Resolve the default executable from the system path and report missing prerequisites.
  - Depends on C05.
  - Validation: T07.
  - Trace:
    - “Use a local Node runner with standalone headless Chromium and fresh browser contexts.” (Browser scenarios and collection)
    - “Resolve the browser executable from an explicit input or the system path.” (Browser scenarios and collection)

- [x] C07 `[tooling]` Add `collectReaderMilestones` in `scripts/performance/browser-measurements.ts` to timestamp topic completion, the resolved empty state, the first visible frame of the selected body, and the expected Markdown formatting. Label the frame sample as a paint proxy.
  - Depends on C06.
  - Validation: T05.
  - Trace:
    - “Record topic response completion and the first frame where the expected comment text is in view.” (Reader milestones)
    - “Record the expected Markdown formatting independently.” (Reader milestones)

- [x] C08 `[tooling]` Add `measureReplyInteraction` in `scripts/measure-embed-browser.ts` and capture the browser events in `scripts/performance/browser-measurements.ts`. Click Reply on the selected on-screen comment and verify the composer accepts input. Measure from the input event and from the auto-mount trigger to the shared composer milestone. Record the time from the first readable frame to the click separately.
  - Depends on C07.
  - Validation: T05.
  - Trace:
    - “Measure both Reply interaction latency and elapsed time from initialization to successful interaction.” (Reader milestones)
    - “Use browser event times and stop both intervals at the first observation of that comment's visible, enabled reply composer.” (Reader milestones)
    - “Record the delay between the body coming into view and the click so the total elapsed time can be interpreted with the automation delay in view.” (Reader milestones)

- [x] C09 `[tooling]` Add `collectWidgetTraffic` in `scripts/performance/browser-measurements.ts` to report widget request starts, completed encoded body bytes and requests still in flight at the reader and formatting milestones or resolved empty state.
  - Depends on C07.
  - Validation: T05.
  - Trace:
    - “Count widget request starts and completed encoded response-body bytes by milestone.” (Widget traffic)
    - “Identify requests still in flight at each boundary, and record the serving and encoding conditions.” (Widget traffic)

- [x] C10 `[tooling]` Add `collectHostImpact` in `scripts/performance/browser-measurements.ts` to compare heading render time and main-thread blocking on the matched host pages. Count each task's time beyond 50 ms within the shared window. Report the paired delta, longest task and widget traffic from passive startup visits.
  - Depends on C06 and C09.
  - Validation: T06.
  - Trace:
    - “Compare the same host heading's render time and main-thread blocking across matched embed-off and embed-on visits.” (Host impact)
    - “Sum the portion of each browser long task beyond 50 ms that falls inside the window.” (Host impact)
    - “Collect the startup sample without an automated Reply click.” (Host impact)

- [x] C11 `[tooling]` Complete `measureEmbedBrowser` in `scripts/measure-embed-browser.ts` so one procedure measures a single build or a paired base and candidate in the same instance. Report the measurement conditions, individual samples, median and range. Surface invalid inputs and missing measurements explicitly. Preserve slow valid samples in the diagnostic output.
  - Depends on C08, C09 and C10.
  - Validation: T07, T08, T09.
  - Trace:
    - “Make the same measurement procedure work against two production builds, including a base that predates the tooling.” (Reference environment and comparison)
    - “Report medians and ranges.” (Reference environment and comparison)
    - “A slow valid measurement still produces a report.” (Reference environment and comparison)

- [x] C12 `[docs]` Document `perf:browser` in `docs/PERFORMANCE.md`. Specify the reference cases, prerequisites, milestone definitions, host observation window, matched comparison procedure and how to record a replacement environment. Explain both Reply intervals and how to interpret the preliminary same-build spread.
  - Depends on C11.
  - Validation: T07, T08, T09.
  - Trace:
    - “Explain how to run the same procedure on two revisions, how to check prerequisites and what to record when replacing a reference environment.” (Measurement and review documentation)
    - “Treat initial same-build comparisons as preliminary evidence of measurement variability.” (Reference environment and comparison)

- [x] C13 `[docs]` Record the performance engineer's validated reference results in `docs/PERFORMANCE.md`. Include the measured revision, conditions and spread, and link to the report with individual samples. Label the initial same-build comparisons as preliminary evidence.
  - Depends on T09.
  - Validation: Check the recorded reference against the report from T09 and verify the link to the individual samples.
  - Trace:
    - “Use `docs/PERFORMANCE.md` for the diagnostic commands, measurement definitions and reference results.” (Measurement and review documentation)
    - “Link to the supporting report with the individual samples.” (Measurement and review documentation)

- [x] C14 `[docs]` Add **Performance Measurement and Documentation** to `docs/PERFORMANCE_POLICY.md`. Define what warrants evidence, the treatment of variability and historical methods, and where to record baselines, targets, budgets, decisions and exceptions. Link to the procedure and reference results in `docs/PERFORMANCE.md`.
  - Depends on C13.
  - Validation: Verify the procedure and reference links and the location for future budget and exception records before opening PR 2.
  - Trace:
    - “Amend `docs/PERFORMANCE_POLICY.md` with a **Performance Measurement and Documentation** section.” (Measurement and review documentation)
    - “Define when review should ask for measurements, how to interpret valid and inconclusive results, and where to record baselines, targets, approved budgets, decisions and exceptions.” (Measurement and review documentation)

## PR 2 — Validation items

- [x] T05 `[validation]` Run the documented browser smoke measurement for empty and small discussions and exercise the stress option. Verify the empty case settles without a parser request, the selected comment is in view and Reply opens its composer, and formatting is timestamped separately. Check each interaction interval against its start and shared end events. Compare traffic totals with observed responses at the stated milestones.
  - Depends on C12.
  - Evidence: Chromium 156.0.8078.79 measured the 0-, 20- and 736-comment fixtures. The empty case made four widget requests without fetching a parser. Both nonempty cases accepted typing after a trusted Reply click, and all three intervals matched their event timestamps. Completed Resource Timing byte counts matched response lengths. A separate visit delayed just the parser and counted it in flight at readability, then added its 42,163 encoded bytes at formatting.
  - Trace:
    - “Verify that the empty topic settles without a parser request, the small topic opens the first comment's reply composer, formatting has its own mark, and the two interaction intervals use their documented start and shared end events.” (Validation Strategy)
    - “Confirm that the documented stress option selects the large fixture.” (Validation Strategy)

- [x] T06 `[validation]` Verify the matched host metrics with an embed-off and embed-on run. Use a validation visit with a known long task that begins before the window closes and ends after it. Check that the observer records the task and that only its excess time within the shared window is counted. Verify the ordinary passive visits report the host delta and widget traffic.
  - Depends on C12.
  - Evidence: The passive arms produced heading times, blocking totals and traffic deltas over the same 1,000 ms window. A separate validation visit observed a 310 ms task starting at 494.2 ms across a 650 ms boundary. It counted 105.8 ms of blocking and retained the full 310 ms task duration.
  - Trace:
    - “Verify that both arms emit the same host metrics over the same observation window.” (Validation Strategy)
    - “Include a task that begins before the window closes and ends after it to verify the clipping at the boundary.” (Validation Strategy)
    - “Pass when the observer records the task and the report counts its excess duration within the window.” (Validation Strategy)

- [x] T07 `[validation]` Verify the documented browser command with explicit executable and artifact locations and with a missing prerequisite. Record successful measurement, actionable setup diagnostics and the reporting of valid samples regardless of duration.
  - Depends on C12.
  - Evidence: An explicit Chromium executable and absolute build directory succeeded. A missing executable exited with path and permissions guidance. A deliberately short watchdog produced a missing-milestone error with an invalid sample identified. A valid sample with a 10 ms host window retained and flagged its later reader timings.
  - Trace:
    - “Exercise explicit browser and artifact locations and a missing prerequisite.” (Validation Strategy)
    - “Confirm that valid timing samples are reported regardless of their duration.” (Validation Strategy)

- [x] T08 `[validation]` Run the documented paired comparison in one provisioned instance with matched settings. Use a compatible base from before the tooling and a candidate build. Confirm the procedure measures both builds as supplied and records their conditions and samples.
  - Depends on C12.
  - Evidence: Two paired iterations per default case compared the manifest-free eager Markdown build from `0bec75b` with `f3357ef` in one Chromium instance. Both build and host-arm ordering alternated, and every supplied file passed a checksum check after the run. Eager formatting correctly added no deferred parser request. The lazy build requested the parser in the small case only.
  - Trace:
    - “Exercise a compatible base that predates the tooling.” (Validation Strategy)
    - “Pass when the same command measures both builds with matched inputs in one instance and records their conditions and samples.” (Validation Strategy)

- [x] T09 `[validation]` Have the performance engineer capture and validate the first timing reference and a same-build repeat in the current development environment. Record raw samples, medians, ranges and run conditions for the default scenarios. State the observed spread and its preliminary interpretation in the evidence.
  - Depends on T05, T06, T07 and T08.
  - Evidence: Two consecutive same-build runs measured ten iterations each of the empty and small cases in the current Codex Cloud profile. The conditions matched, all 40 iterations were valid and all passive reader marks fell inside the window. Small first-readable medians were 173.5 and 155.9 ms with overlapping ranges. This repeat is preliminary evidence of variability.
  - Trace:
    - “The performance engineer captures and validates the initial reference and a same-build repeat in the current development environment.” (Validation Strategy)
    - “The samples establish no general regression tolerance.” (Reference environment and comparison)

- [x] T10 `[validation]` Run `yarn run ci:local` for PR 2 and record the result and any required failure disposition in the PR.
  - Depends on C14.
  - Evidence: `yarn run ci:local` exited successfully with the pinned Node and Yarn versions and MongoDB 8.2.1. All 57 suites and 1,181 tests passed. The build, lint, formatting and project type checks passed. The diagnostic scripts also passed a standalone strict TypeScript check.
  - Trace:
    - “Run `yarn run ci:local` for each PR and record the result in that PR.” (Validation Strategy)

## PR 2 — Pre-merge review

- [ ] T11 `[review]` Record the project manager's review of the methodology, reference evidence and policy amendment after opening PR 2 and before merging it. Verify that the guide can reproduce the run and that policy links resolve to the relevant evidence and procedures.
  - Depends on C14, T10 and PR 2 being open.
  - Trace:
    - “Confirm the guide's documented commands and verify the links in the policy amendment.” (Validation Strategy)
    - “The project manager reviews the methodology, evidence and policy amendment after PR 2 opens and before it merges.” (Delivery and ownership)

## Behavior Slices

### PR 1

| Goal                                                                       | Items                   | Type       |
| -------------------------------------------------------------------------- | ----------------------- | ---------- |
| Measure current and historical production assets and record the reference. | C01, C03, T01, T02, C15 | behavior   |
| Retire unreliable timing assertions from functional discovery.             | C02, C04, T03           | behavior   |
| Record PR 1 parity evidence.                                               | T04                     | mechanical |

### PR 2

| Goal                                                                  | Items              | Type       |
| --------------------------------------------------------------------- | ------------------ | ---------- |
| Serve a selectable build and launch the browser.                      | C05, C06           | behavior   |
| Measure the reader experience, widget traffic and host impact.        | C07, C08, C09, C10 | behavior   |
| Provide and document repeated measurements and paired comparisons.    | C11, C12           | behavior   |
| Verify browser observations, portability and the paired procedure.    | T05, T06, T07, T08 | mechanical |
| Capture and document the first reference and preliminary variability. | T09, C13           | mechanical |
| Amend the policy and record the evidence for opening PR 2.            | C14, T10           | mechanical |
| Record the independent review before PR 2 merges.                     | T11                | mechanical |
