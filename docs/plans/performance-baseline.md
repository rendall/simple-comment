# Reproducible performance baseline

Status — Approved for implementation on 2026-12-01.

[Issue #260](https://github.com/rendall/simple-comment/issues/260) · [Performance policy on master](https://github.com/rendall/simple-comment/blob/fe3137e615a7e2c3f9d14756426b6e43c346c7a8/docs/PERFORMANCE_POLICY.md)

## Goal

Establish a repeatable performance baseline for the regular production embed and give contributors a way to compare two revisions.

## Intent

A contributor can tell how much the widget downloads, how soon a visitor can read and reply to a comment, and how much the widget delays or blocks the host page. The contributor can repeat the measurement when reviewing a change and explain the result with enough context for another reader to evaluate it.

## In Scope

### Production asset report

Report raw and per-file gzip bytes for the regular embed's initial JavaScript and CSS and additional deferred Markdown assets. Start with the public script and stylesheet. Follow local static imports and widget preloads, then follow the parser's deferred dependencies. Count each distinct file once and count a deferred asset only if it is absent from the initial set. Record the production build inputs and compression settings. [Public embed contract](../INSTALLATION.md#embed-the-widget) · [Markdown lazy-loading evidence](lazy-load-comment-markdown-checklist.md)

Record the production asset reference in `docs/PERFORMANCE.md` in PR 1. Include the measured revision, build and compression conditions, and initial and additional deferred asset totals. Describe expected eager Markdown behavior when evaluating historical builds. A build that intentionally loads Markdown at startup can report zero deferred bytes. Investigate unexpectedly missing deferred Markdown in a revision intended to lazy-load it.

Measure published artifacts read-only, including builds produced without a manifest. Use an existing parser to read the emitted module dependencies and account for preload declarations in the supported build layout. When a Vite manifest is available, use it to cross-check the inventory. It can also be generated as analysis metadata in a scratch build with the historical revision's tools. Before using scratch metadata for an existing artifact, verify that the measured runtime files match that artifact byte for byte. The report uses the same asset boundaries for both generations of output. Resolve unexpected graph edges explicitly and diagnose graphs that the reporter cannot verify.

### Legacy Cypress timing

Retire the legacy timing spec from default Cypress discovery. Record its 2,500 ms page-load limit and 2,000 ms rendering limit as historical thresholds. Keep the existing fixture available for the opt-in stress scenario. Timing measurements run through an explicit local diagnostic command. Functional Cypress validation, the extended local validation proposed in #259, `ci:local` and required GitHub CI retain their current roles. [Legacy timing spec](https://github.com/rendall/simple-comment/blob/4522689821a90627dd2b987557c72f2f1fd58fa7/cypress/e2e/generic/performance.cy.js) · [Issue #259](https://github.com/rendall/simple-comment/issues/259) · [CI parity](../norms/ci-parity.md)

### Browser scenarios and collection

Serve each supplied production build from a loopback fixture server in the same regular embed host page. Use equivalent settings with the embed off and on. Serve controlled anonymous verification and topic responses over HTTP. The existing empty discussion follows the API shape without a replies array. Use a fixed small discussion of about 20 comments with an eligible Markdown body in view at a 1280 × 900 CSS-pixel reference viewport and device scale factor of one. Offer the existing 736-comment fixture as an opt-in stress case. [Empty discussion projection](../../src/lib/MongodbService.ts#L1673) · [Existing stress fixture](../../cypress/fixtures/mockDiscussion.json)

Use a local Node runner with standalone headless Chromium and fresh browser contexts. Resolve the browser executable from an explicit input or the system path. Accept the production build directory and revision as inputs. Use portable paths and a locally available port, and document the browser capabilities and version used for a reference. Use equivalent API settings when building both revisions. For example, the supported build-time API URL can point to the relative loopback functions path. Measure a compatible earlier build as supplied, or produce one from its original source and build command with the shared fixture settings. The diagnostics measure supplied outputs without patching them. If an archive has incompatible API settings, report that prerequisite for the browser run while its asset sizes remain measurable.

### Reader milestones

Record topic response completion and the first frame where the expected comment text is in view. Label the frame observation as a paint proxy. Record the expected Markdown formatting independently. For an empty topic, record the resolved empty state. A useful first interaction is an on-screen comment that can be read and whose Reply action opens a usable composer. [Comment display and reply controls](../../src/components/CommentDisplay.svelte#L308)

Measure both Reply interaction latency and elapsed time from initialization to successful interaction. For the auto-mounted embed, use the browser's `DOMContentLoaded` event start as the initialization trigger. Click the selected comment's Reply button when the body is in view. Use browser event times and stop both intervals at the first observation of that comment's visible, enabled reply composer. Validate that the composer accepts input. Report click-to-composer time and initialization-to-composer time separately. Record the delay between the body coming into view and the click so the total elapsed time can be interpreted with the automation delay in view. [Auto-initialization](../../src/simple-comment.ts#L68)

### Widget traffic

Count widget request starts and completed encoded response-body bytes by milestone. Include the stylesheet, scripts, verification, topic retrieval and deferred assets. Report what has completed at the first readable body and again after the expected Markdown formatting appears. Use the resolved empty state in the empty case. Identify requests still in flight at each boundary, and record the serving and encoding conditions. Group parser assets as deferred even when they finish downloading before the first sampled frame.

### Host impact

Compare the same host heading's render time and main-thread blocking across matched embed-off and embed-on visits. Prefer the browser's Element Timing entry for the tagged heading. Use a common fixed window from navigation start, chosen during reference preflight and recorded with the results. Sum the portion of each browser long task beyond 50 ms that falls inside the window. Report the paired delta and longest task, and flag milestones outside the window. Collect the startup sample without an automated Reply click. Use the widget traffic report to show the additional requests and bytes.

### Reference environment and comparison

Use the current Simple Comment Codex Cloud development environment as the initial timing reference. The observed setup is Debian 13.6 on x86-64, an AMD EPYC 9V74 CPU, five visible logical CPUs with a quota equivalent to four CPUs, and a 16 GiB memory limit. The repository's Node 22.22.0 toolchain has Yarn 1.22.22 and Vite 6.4.5 available. The installed Chromium observed during planning is 156.0.8078.79. Verify and record the actual environment at the reference run. These observations describe the initial profile. The commands accept build and browser locations on other compatible machines.

Make the same measurement procedure work against two production builds, including a base that predates the tooling. Measure base and candidate in the same provisioned instance under matched inputs, and alternate the order of comparable runs after both builds have finished. Start with ten measured visits per case. Record revision, environment configuration version or equivalent provenance, machine characteristics, Node, Chromium and build versions, fixture, viewport, encoding, cache state, observation window and individual samples. Report medians and ranges. Report setup failures, unmatched profiles and missing milestones explicitly. A slow valid measurement still produces a report.

Treat initial same-build comparisons as preliminary evidence of measurement variability. Record their observed spread and discuss uncertain timing deltas as inconclusive. The samples establish no general regression tolerance. When establishing a new reference environment, run the same known revision with the same procedure there and retain both sets of results with their respective conditions.

### Measurement and review documentation

Use `docs/PERFORMANCE.md` for the diagnostic commands, measurement definitions and reference results. Explain how to run the same procedure on two revisions, how to check prerequisites and what to record when replacing a reference environment. Link to the supporting report with the individual samples. Point the Cypress guide to this guide and record the disposition of the legacy timing limits.

Amend `docs/PERFORMANCE_POLICY.md` with a **Performance Measurement and Documentation** section. Define when review should ask for measurements, how to interpret valid and inconclusive results, and where to record baselines, targets, approved budgets, decisions and exceptions. Link to the measured reference and the procedure. Retain the previous method and context when measurements change, and rerun the reference under the new method where practical. The guide identifies the authoritative place for future budget and exception records. An automated budget, when approved, should have one authoritative value.

### Delivery and ownership

Deliver the asset report and legacy timing retirement in PR 1. Deliver the browser baseline, reference evidence and policy amendment in PR 2. Open each PR against `master` from its own branch. Start PR 2 from updated `master` after PR 1 merges. Link both PRs to #260 and keep the issue open until both are merged and the full acceptance criteria are met.

The performance engineer conducts and validates the reference measurements and can open PR 2 once implementation and local validation are complete. The project manager reviews the methodology, evidence and policy amendment after PR 2 opens and before it merges. The product owner retains authority over performance budgets, exceptions and product-level trade-offs, subject to the policy's maintainer approval and documented rationale for budget changes and exceptions.

## Out of Scope

- Production application, API or deployment changes, optimizations suggested by the results, runtime dependencies and mandatory performance CI gates.
- Numerical budgets or definitive timing regression tolerances.
- Real deployment, cross-origin or mobile timing profiles for this first reference.
- Detailed database, index and discussion scalability work under #230 and incremental loading under #282.
- Broader Cypress stabilization and an extended functional validation command under #259. [Issue #230](https://github.com/rendall/simple-comment/issues/230) · [Issue #282](https://github.com/rendall/simple-comment/issues/282) · [Issue #259](https://github.com/rendall/simple-comment/issues/259)

## Acceptance Criteria

1. **Assets and discovery.** Repeated reports for the same output return identical per-file counts and totals. A current manifest-free build and a compatible historical manifest-free build are both measurable. For a build with verification metadata, the inventory and totals agree with the verified graph. The reports leave the input files intact. PR 1 records the measured asset reference revision, build and compression conditions, and initial and additional deferred totals. Default Cypress discovery omits the retired timing spec and the old limits are documented.
2. **Reader and host measurements.** The opt-in browser command runs the controlled empty and small cases and the matched host comparison. It reports network totals, the reader and Markdown milestones, both Reply timing intervals, a host-content milestone and main-thread blocking. The stress case is selectable.
3. **Comparable evidence.** One procedure measures two production builds and supports different compatible build directories and browser locations. The performance engineer records the first reference in the current development environment. The report preserves valid samples and makes invalid data and inconclusive deltas clear. The same-build repeat is identified as preliminary.
4. **Review guidance and delivery.** The project manager reviews the methodology, reference evidence and policy amendment. The amended policy links to the procedure and reference and identifies a location for future budget and exception decisions. Both PRs independently target `master` and #260 stays open through the first merge.

## Validation Strategy

- **Asset graph.** Review the initial and deferred inventories against the public embed and an analysis-only Vite manifest. Repeat the measurement of the same files with and without manifest metadata. Pass when the inventories and totals agree exactly and the input files are intact.
- **Historical compatibility.** Measure a compatible historical build without a manifest, such as the eager Markdown build from `0bec75b`. Record the original inputs and compare the reported assets with the emitted imports. Pass when initial files are counted once, any additional deferred files are accounted for, and the reporter leaves the historical runtime output intact.
- **Cypress discovery.** Verify that the default Cypress spec list omits the legacy timing spec and retains the functional embed checks. Run an existing focused embed smoke test and verify the historical limits in the documentation.
- **Reader and network smoke.** Verify that the empty topic settles without a parser request, the small topic opens the first comment's reply composer, formatting has its own mark, and the two interaction intervals use their documented start and shared end events. Check the request and byte accounting, including any in-flight parser request, against observed responses. Confirm that the documented stress option selects the large fixture.
- **Host measurement.** Verify that both arms emit the same host metrics over the same observation window. Check the blocking calculation with a known long task in a validation visit. Include a task that begins before the window closes and ends after it to verify the clipping at the boundary. Pass when the observer records the task and the report counts its excess duration within the window. Check that the normal report attributes added widget traffic to the embed-on case.
- **Portability.** Exercise explicit browser and artifact locations and a missing prerequisite. Pass when a compatible setup runs and a failed prerequisite yields an actionable diagnostic. Confirm that valid timing samples are reported regardless of their duration.
- **Paired comparison.** Exercise a compatible base that predates the tooling. Pass when the same command measures both builds with matched inputs in one instance and records their conditions and samples.
- **Reference evidence.** The performance engineer captures and validates the initial reference and a same-build repeat in the current development environment. Pass when the guide and report record the revisions, conditions, raw samples and timing spread, and describe this repeat as preliminary.
- **Policy review.** Confirm the guide's documented commands and verify the links in the policy amendment. The project manager reviews the method, evidence and amendment. Record the review and disposition in the open PR before merging PR 2.
- **Parity.** Run `yarn run ci:local` for each PR and record the result in that PR. Record and investigate any relevant failure under the repository's implementation and CI parity norms. [Implementation norms](../norms/implementation.md#pr-readiness) · [CI parity](../norms/ci-parity.md)
