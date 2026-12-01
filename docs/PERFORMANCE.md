# Performance

## Production asset report

From a checkout with the reporter, use the Node version in `.nvmrc` and Yarn 1. Build the production embed with a fixed API URL so that both revisions use the same build input.

```sh
yarn install --frozen-lockfile --production=false
VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend --mode production
yarn --silent run perf:assets dist
```

The report is JSON. It lists each measured file and the raw and gzip byte totals in two groups.

- **Initial** starts at `js/simple-comment.js` and `css/simple-comment-style.css`, follows local static imports and re-exports, and includes any widget preloads you supply.
- **Deferred** follows the regular embed's literal dynamic imports and the dependencies in their Vite preload tables. The current regular embed uses this path for Markdown. Files already counted in the initial group contribute zero additional deferred bytes.

The reporter measures JavaScript and CSS. It counts each file once and gzips each file separately at level 6 with Node's bundled zlib. Demo page assets, source maps, fonts, API responses, and HTTP overhead are outside this measurement. The totals describe the build under the reported compression settings. [Public embed contract](INSTALLATION.md#embed-the-widget)

If the host page explicitly preloads a widget asset, include its path relative to the build directory. Repeat `--preload` for additional files.

```sh
yarn --silent run perf:assets dist --preload assets/extra-widget-module.js
```

## Compare builds

Build each revision with its own lockfile and the same production options. Keep the report's Node and zlib versions and the preload list consistent across the comparison. Run the same command against each directory from the checkout that contains the reporter.

```sh
yarn --silent run perf:assets /path/to/base/dist
yarn --silent run perf:assets /path/to/candidate/dist
```

A compatible archive can be measured directly. The reporter follows the emitted local module references and Vite preload tables, so the procedure works with archived builds that have no manifest. A Vite manifest can independently verify the inventory. For a scratch build with a manifest, use `yarn run build:frontend --mode production --manifest` with the same API URL and verify that the measured runtime files match the original output before using its metadata. The reporter reads both directories as supplied. It exits with an explanation if a file is missing or the graph contains an unsupported reference, such as a computed import or a CSS `@import` left in the output.

An older eager Markdown build can legitimately report zero deferred bytes because the parser is included in its initial JavaScript. For a revision intended to lazy-load Markdown, check that the report shows the parser in the deferred group. Investigate an unexpected change to that inventory, along with the total effect on a visit that displays comments. [Eager Markdown implementation](https://github.com/rendall/simple-comment/pull/317) · [Lazy-loading comparison](https://github.com/rendall/simple-comment/pull/319)

## Production asset reference

The regular embed was measured at `fe3137e615a7e2c3f9d14756426b6e43c346c7a8` on December 1, 2026. The build used the revision's lockfile, Node 22.22.0, Yarn 1.22.22 and Vite 6.4.5 on Debian 13.6 x86-64. [Measured revision](https://github.com/rendall/simple-comment/commit/fe3137e615a7e2c3f9d14756426b6e43c346c7a8)

The build ran in production mode with `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions`. The regular embed was measured without extra host preloads. Vite emitted a manifest for verification, and the same runtime files produced identical results in a copy without the manifest. The gzip measurements used level 6 per file and zlib `1.3.1-470d3a2`.

| Asset group                      |   Raw bytes | Gzip bytes |
| -------------------------------- | ----------: | ---------: |
| Initial JavaScript               |     202,609 |     67,049 |
| Initial CSS                      |      14,440 |      2,418 |
| **Initial total**                | **217,049** | **69,467** |
| **Additional deferred Markdown** | **101,698** | **42,163** |

## Browser diagnostics

Use the Node version in `.nvmrc`, Yarn 1 and a standalone Chromium or Chrome executable that supports Element Timing, Long Tasks and `Element.checkVisibility()`. Install the repository's existing dependencies and build the production embed with the relative API URL from the [production asset procedure](#production-asset-report). Archived builds can be supplied directly when they use the same public embed contract and API path. The diagnostics serve the original files over loopback HTTP and supply fixed anonymous verification and topic responses. They require only the frontend build.

The default cases are an empty discussion and a 20-comment discussion with a root comment and 19 replies. The small case contains a known Markdown body in the reference viewport. The opt-in stress case uses the existing 736-comment Cypress fixture, with the selected root's body marked for observation. It is a useful diagnostic for large renders on this setup. Discussion scalability and database measurement are tracked separately. [Stress fixture](../cypress/fixtures/mockDiscussion.json) · [Issue #230](https://github.com/rendall/simple-comment/issues/230)

### Run a smoke measurement

```sh
yarn --silent perf:browser --build-dir dist --revision "$(git rev-parse HEAD)" --iterations 1 > browser-smoke.json
yarn --silent perf:browser --build-dir dist --revision "$(git rev-parse HEAD)" --scenario stress --iterations 1 > browser-stress.json
```

By default the command finds Chromium on `PATH`. Use `--browser /path/to/chromium` to select an executable. Use `--no-sandbox` only when Chromium requires it and the surrounding environment already isolates the browser processes. Run `yarn --silent perf:browser --help` for the available inputs.

### Compare production revisions

Build both revisions with their respective lockfiles and the same production flags and API setting. Finish both builds before sampling. Run the measurement from the checkout with the diagnostic tools. Give both artifact locations and their matching source revisions.

```sh
yarn --silent perf:browser \
  --base-dir /path/to/base/dist --base-revision BASE_COMMIT \
  --build-dir /path/to/candidate/dist --revision CANDIDATE_COMMIT \
  --browser /path/to/chromium --environment REFERENCE_PROFILE \
  > browser-comparison.json
```

The command defaults to ten measured iterations per case. Each iteration uses fresh contexts for the matched passive embed-off and embed-on visits, plus a separate interaction visit for nonempty discussions. A paired run alternates which build runs first. Both builds alternate the order of the passive arms. The report retains those orders, the individual samples, and the median, minimum and maximum of each measurement. Paired comparisons also summarize the candidate-minus-base differences for matched iterations.

### Read the browser report

- **Reader milestones.** The topic completion timestamp is the Resource Timing response end. The tool samples the first visible frame with the expected body and the first with the marker rendered in bold. These animation frame observations are paint proxies. One frame can satisfy both. The empty case uses the first visible empty state after the topic has completed and the skeleton has cleared.
- **Reply.** An input click opens Reply on the selected comment after its body is in view. Both intervals end at the first sampled frame with its visible, enabled reply composer. One starts at the trusted click event timestamp. The other starts at `DOMContentLoaded` event start, when the default embed initializes. The tool confirms that the composer accepts typed text and leaves it unsubmitted. It records the delay from the readable frame to the successful click and any repeated click attempt after a layout shift.
- **Widget traffic.** The report counts starts and sums completed encoded response-body bytes at each recorded reader milestone and the end of the host window. It lists paths still in flight at each boundary. Counted requests include the stylesheet, scripts, verification, topic and requested deferred assets. Verification returns the expected anonymous HTTP 401. Bytes exclude headers and the host document. The fixture server uses gzip level 6 and the browser HTTP cache is disabled. Eager Markdown builds can legitimately include the parser in their initial JavaScript. Lazy builds report parser assets as deferred even if they arrive before the first sampled frame.
- **Host impact.** Matched passive visits record the render time of the same tagged heading and main-thread blocking within the default 1,000 ms window from navigation start. For each long task, count the overlap between the portion after its first 50 ms and the observation window. The longest task is reported at its full measured duration if any part intersects the window. Deltas are embed-on minus embed-off. Added requests and encoded bytes use the same window. Reply runs in a separate visit.

All timestamps are relative to navigation start in their own visit. The report flags heading or passive reader milestones outside the observation window and retains their timing values. The visit watchdog defaults to 30 seconds. Missing milestones or incompatible setup produce an actionable diagnostic and a nonzero exit, with any earlier completed samples retained. Use `--timeout-ms` to allow a longer diagnostic visit and `--host-window-ms` to select a different observation window. Record these settings and use matching values in the runs being compared.

### Maintain a timing reference

Use one environment for the base and candidate, keep competing workloads idle during the runs, and retain the reports and build inputs. Record the source revision, operating system and runtime profile, CPU and memory allocation, Node, Yarn, Vite and Chromium versions, the build options, cache and encoding settings, view size, fixtures, raw samples and timing summaries. Use `--environment` to label the profile in the report. To establish a replacement environment, measure a known reference revision with the same procedure there and retain both profiles and sets of results.

Use a same-build repeat to see how measurements move under equivalent conditions. Early repeats provide preliminary evidence about variability. Treat timing differences as inconclusive when the observed spread or differences in setup prevent a confident attribution. These fixture runs cover repeatable local browser work over loopback HTTP. They provide no reference for live-site latency, cross-origin serving, mobile devices or other host layouts.

## Initial browser timing reference

The measured production revision was `f3357ef51feb468115966c4de7250dda0874f3cf`. The build used its lockfile with Yarn 1.22.22, Node 22.22.0 and Vite 6.4.5. It used production mode and `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions`. Chromium loaded the emitted JavaScript and CSS from a manifest-free build served over loopback HTTP. [Measured revision](https://github.com/rendall/simple-comment/commit/f3357ef51feb468115966c4de7250dda0874f3cf)

The reference and same-build repeat ran back to back on December 1, 2026 in the `simple-comment-codex-cloud-2026-12` development profile. The profile used Debian 13.6 x86-64, a Linux 6.18.64 kernel, an AMD EPYC 9V74 CPU, five visible logical CPUs with a four-CPU quota, and a 16 GiB memory limit. Headless Chromium 156.0.8078.79 ran with `--no-sandbox` in the isolated environment. The runs used fresh browser contexts with HTTP cache disabled, gzip level 6 with zlib `1.3.1-470d3a2`, a 1280 × 900 CSS-pixel viewport at device scale factor 1, and a 1,000 ms host window. [Raw samples, run settings and full summaries](performance-browser-reference.json)

Each run contributed ten valid iterations per scenario. The table shows medians and observed ranges in milliseconds. Host deltas use the matched passive visits within each iteration.

| Case  | Observation                | Reference median (range) | Repeat median (range) |
| ----- | -------------------------- | -----------------------: | --------------------: |
| Empty | Topic response end         |        75.8 (54.2–100.4) |      77.5 (60.3–92.5) |
| Empty | Resolved empty frame       |       114.3 (87.1–149.8) |   115.3 (106.2–145.1) |
| Small | Topic response end         |        82.4 (66.6–118.4) |      65.3 (57.0–76.1) |
| Small | First readable frame       |      173.5 (150.8–215.0) |   155.9 (139.5–180.6) |
| Small | Markdown formatted frame   |      196.0 (172.2–243.2) |   183.5 (164.2–215.1) |
| Small | Reply click to composer    |         12.2 (11.6–13.9) |       11.5 (9.3–12.4) |
| Small | Initialization to composer |      209.8 (171.4–277.6) |   187.1 (147.2–207.5) |
| Small | Readable frame to click    |        70.8 (57.5–151.6) |      64.8 (56.0–94.2) |
| Empty | Host heading delta         |         2.0 (−20.0–40.0) |       8.0 (−8.0–16.0) |
| Empty | Host blocking delta        |           0.0 (0.0–17.0) |        2.0 (0.0–26.0) |
| Small | Host heading delta         |         6.0 (−16.0–64.0) |        8.0 (0.0–16.0) |
| Small | Host blocking delta        |           7.0 (0.0–28.0) |        7.5 (0.0–28.0) |

Empty visits added four requests and 69,625 encoded body bytes. Small visits added five requests and completed 112,036 encoded body bytes by Markdown formatting. At the first readable frame the parser request was sometimes still in flight, with 69,873 completed bytes. The embed-off pages made zero widget requests.

The two runs provide preliminary evidence of same-build variability. The small first-readable median moved by 17.6 ms and its ranges overlapped. Host-heading deltas varied in magnitude and sign. The initialization-to-composer metric also includes the recorded delay before the automated click. Use the spread to interpret future comparisons in this profile. A regression tolerance would require additional evidence.

## Performance records

This guide is the index for reference baselines, targets, approved budgets and approved exceptions. Keep earlier references and their measurement conditions accessible when adding a new reference. Link raw observations and summaries from each baseline entry. Record targets, budgets and exceptions here as they are agreed.

- **Target.** Record the desired outcome, the metric and conditions used to evaluate it, and the product decision.
- **Budget.** Record the metric, units, measurement boundary, applicable scenarios or profiles, and the approval. Record the approved limit here or link directly to the authoritative value used by an automated check.
- **Exception.** Link the affected budget, the scoped departure, supporting evidence, rationale, approval and any review date or conditions.

In reviews for changes that affect a budget, link the entry and show the measured effect against the limit, or link the approved exception. Product-level trade-offs and limits are decisions for the product owner, with maintainer approval for budget changes and exceptions under the [performance policy](PERFORMANCE_POLICY.md).
