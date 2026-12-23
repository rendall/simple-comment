# Trial Terser for production JavaScript

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [adoption decision](https://github.com/rendall/simple-comment/issues/530#issuecomment-7987737599) restored all four original budgets. The [archived checklist](terser-trial-checklist.md) records staging and final acceptance. The [performance record](../PERFORMANCE.md#production-javascript-minification-on-533) preserves the post-1.0 research.

[#530 budget review](https://github.com/rendall/simple-comment/issues/530#issuecomment-7966488454) · [#533 at `dbe008c`](https://github.com/rendall/simple-comment/commit/dbe008ce87167d116a67440938673ec8464c609c) · [Earlier measurements](../performance-service-home-widget.md) · [Approval sequence](../norms/plan.md#approval-sequence)

**Plan approved · 23 December 2026.** Nora approved the plan after reviewing the experimental results. Nora separately approved the [executable checklist](terser-trial-checklist.md) on 23 December. [Checklist review](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985484809) The maintainer and PM [approved adoption and restoration of all four original limits](https://github.com/rendall/simple-comment/issues/530#issuecomment-7987737599) after [review](https://github.com/rendall/simple-comment/issues/530#issuecomment-7986365915). [Approval record and reference hashes](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985413687)

## Goal and intent

Find out whether Vite’s standard Terser minifier can recover the original widget budgets while preserving functionality and responsiveness. The isolated `9bb18d8` probe saved 5,204 initial and 6,102 combined gzip bytes. Median local frontend build time rose from 9.57 to 15.65 seconds. Verify the trade-off on the current F31/F32 source before making a permanent decision.

## Scope and safeguards

Limit the trial to Vite’s default production JavaScript builds for the widget and Home. Propose `terser` 5.51.4 as an exact direct development dependency, matching the current Webpack resolution and Vite 6.4.5’s optional peer range. Retain esbuild for CSS, current JS and CSS targets, normal source maps and default safe minifier settings. Preserve custom config ownership, other modes, Webpack, API routing, permissions and privacy.

Exclude application rewrites, syntax target changes, extra splitting, CSS cleanup, new infrastructure and other optimizations. Keep the [temporary limits](../PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533) enforced until the adoption decision. No production, shared settings or master changes. A failed trial leaves the current esbuild build in place.

## Acceptance criteria and validation

| ID | Outcome and evidence |
| --- | --- |
| AC1 | Clean frozen installs work with Node 24.23.0 and Yarn 1.22.22 using both CI and Netlify’s production environment with `--production=false`. Confirm direct resolution and review the lockfile, license and dependency changes. Repeat clean production builds from the same inputs yield identical runtime bytes, chunk names and maps under matched paths. Explain any path-only differences across roots. |
| AC2 | Compare manifests, source maps and browser requests. Keep separate Home and widget graphs, one initial widget JS request, deferred Markdown, existing public paths, unchanged CSS and targets. Empty topics avoid the parser. Formatted content loads it on demand. No Home-only code or release request reaches the widget. |
| AC3 | For both entries and the deferred chunk, resolve the emitted map links, trace representative generated positions back to the right sources and compare retained license notices with the baseline. Verify the [documented custom sites](../DEVELOPMENT.md#customizing-your-server-site), extension, replacement and explicit minifier overrides. Check development, watch and preview behavior. A broken custom config must still fail visibly. |
| AC4 | Exercise compiled artifacts with existing local fixtures in explicit and automatic API modes. Check signed-out startup, sign-in, posting, Markdown, reply input and cancellation, and one representative moderation flow with correct visibility. Verify Home creation and review under F31/F32. Compare the [HTTPS CSP matrix](../CSP_TESTING.md#baseline-matrix) by profile with the accepted baseline. Preserve the ten passing profiles and report the five known gaps separately. Any new violation or functional regression blocks adoption. |
| AC5 | Record matched raw/gzip bytes, Home entry size and repeated frontend build times. Run the existing asset reporter and compare with the original limits of 228,000/74,000 initial and 332,000/117,000 combined raw/gzip bytes in both API modes. Preserve the live branch gate. Any miss goes back to the maintainer with the measured gap. |
| AC6 | Use [paired browser diagnostics](../PERFORMANCE.md#compare-production-revisions) with ten alternating matched iterations on empty and 20-comment discussions. Report sample spread and paired medians for first readable content, Markdown, Reply readiness, host blocking and traffic. Include actual typing. Investigate repeatable slowdowns against same-build variability. Unresolved material regressions or inconclusive evidence preclude a positive recommendation. |
| AC7 | Quantify the widget’s cost to a publisher using the controlled Lighthouse comparison below. Retain the individual observations, configuration, medians, ranges and paired differences. Flag incomplete loads and inconclusive differences. Keep AC6 independent. |

### Publisher impact (AC7)

Reuse the [local article and 20-comment fixture](../../scripts/performance/fixture-server.ts) with fixed anonymous responses. Compare the article alone, with esbuild and with Terser. Hold the markup, content, asset encoding and API mode constant apart from the embed. Verify the actual requests, including the deferred parser. Reuse earlier measurements only for matching widget assets and conditions.

Run all six orders once under simulated mobile conditions. Use three rotating orders for a smaller desktop comparison. Start each navigation with a fresh browser profile. Retain Lighthouse and Chromium versions, device and throttling settings, build hashes, order and per-run reports. For each profile, report the Performance score, FCP, LCP, Speed Index, TBT, CLS, HTTP requests and transferred bytes. Compare each widget with the bare page and Terser with esbuild within each round. Identify any changes to the largest painted element.

These are local lab observations for one article. Keep Lighthouse outside the project dependencies and CI. Introduce no score thresholds. Defer broader publisher research to post-1.0.

## Deferred performance research

Retain the [post-1.0 findings](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985413687) on stylesheet timing, font transfer, layout shifts and the sensitivity of simulated first paint to widget initialization. Compare representative publisher pages and measurement variability before considering Lighthouse-based budgets. These are future research questions outside this trial.

## Decision and handoff

The engineering report will identify revisions, toolchain, raw evidence, limitations and the build-time cost. Reuse earlier acceptance for unchanged behavior. Require applicable local CI, focused review and available PR checks. If the trial passes, recommend restoring the original limits. The maintainer must approve adoption and the final budget values before they take effect.

Coordinate one promotion of the reviewed candidate with the [existing staging assignment](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669). Confirm slot release, exact revision and tree, deploy ID and immutable URL. The maintainer and PM check the built widget and Home plus [F31 and F32](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384) together. Preserve `9bb18d8` until handoff. Keep unperformed hosted checks open on #530. Archive the approved documents after acceptance. #533 requires a separate release decision.
