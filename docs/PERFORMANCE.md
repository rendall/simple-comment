# Performance

## Production asset report

From a checkout with the reporter, use the Node version in `.nvmrc` and Yarn 1.22.22. Build the production embed with the same fixed inputs for both revisions.

```sh
yarn install --frozen-lockfile --production=false
CI=true TZ=UTC NODE_ENV=production SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend --mode production
yarn --silent run perf:assets dist
```

The report is JSON. It lists each measured file and the raw and gzip byte totals in two groups.

- **Initial** starts at `js/simple-comment.js` and `css/simple-comment-style.css`, follows local static imports and re-exports, and includes any widget preloads you supply.
- **Deferred** follows the regular embed's literal dynamic imports and the dependencies in their Vite preload tables. The current regular embed uses this path for Markdown. Files already counted in the initial group contribute zero additional deferred bytes.

The reporter measures JavaScript and CSS. It counts each file once and gzips each file separately at level 6 with Node's bundled zlib. Demo page assets, source maps, fonts, API responses, and HTTP overhead are outside this measurement. The totals describe the build under the reported compression settings. [Public embed contract](INSTALLATION.md#add-comments-to-your-website)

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

The build ran in production mode with `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The regular embed was measured without extra host preloads. Vite emitted a manifest for verification, and the same runtime files produced identical results in a copy without the manifest. The gzip measurements used level 6 per file and zlib `1.3.1-470d3a2`.

| Asset group                      |   Raw bytes | Gzip bytes |
| -------------------------------- | ----------: | ---------: |
| Initial JavaScript               |     202,609 |     67,049 |
| Initial CSS                      |      14,440 |      2,418 |
| **Initial total**                | **217,049** | **69,467** |
| **Additional deferred Markdown** | **101,698** | **42,163** |

## Required production asset budgets

`yarn run ci:local` and GitHub's required build gate call `yarn run ci:build`. It runs the existing production build once and checks the JavaScript and CSS emitted in `dist`. With the dependencies installed, run `yarn run ci:build` for the same build and check, or run `yarn --silent run perf:assets dist --check-budget` to check an existing build made under the same inputs.

The gate also checks that the regular embed starts with **one JavaScript file**. A static dependency can delay discussion retrieval by an extra network round trip even within budget. The [Service Home build decision](https://github.com/rendall/simple-comment/pull/485) keeps its graph separate. Use report-only mode to compare older split builds. Deferred Markdown counts toward the combined byte limits.

The four limits cover the regular embed's initial and combined initial-plus-deferred asset totals, in raw and gzip bytes, with no extra host preloads. Use the official distribution of the exact Node release in `.nvmrc`, Yarn 1.22.22 and the frozen lockfile. The check requires the bundled zlib version recorded in the reporter. The shared build sets `CI=true`, `NODE_ENV=production`, `TZ=UTC` and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The check prints all four measurements and limits, the asset paths, and the compression profile. Equality passes. An overage or a failed measurement exits nonzero. [Authoritative budget definition](../scripts/embed-asset-budgets.json) · [Reporter](../scripts/measure-embed-assets.ts) · [Required GitHub build gate](../.github/workflows/netlify-api-test.yml)

The approval baseline was measured on December 5, 2026 at master `ab977e0de1a9a33f0cb916f7f361ac577be6678c` on Debian 13.6 x86-64 with Node 22.22.0, zlib `1.3.1-470d3a2` and Vite 6.4.5. The build used the fixed inputs above, and two reports from the same fresh build matched exactly. [Baseline inventory and rationale](archive/widget-asset-budgets.md#fresh-master-measurement)

| Asset group | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| Initial JS/CSS | 220,464 | 70,825 |
| Additional deferred JS/CSS | 101,698 | 42,163 |
| Combined initial and deferred JS/CSS | 322,162 | 112,988 |

The approved startup limits leave room for a little more than twice the growth observed since the historical reference. The combined limits also constrain growth in deferred code and styles. When a check fails, use the listed asset paths and a matched base report to identify what grew. For performance-sensitive PRs, provide proportionate matched before-and-after evidence even when the check passes. A change to a limit or a scoped exception requires explicit maintainer approval and a documented rationale, evidence and any conditions. Apply approved changes through the authoritative budget definition and record the decision in the relevant issue or PR. [Initial approval record](https://github.com/rendall/simple-comment/pull/420#issuecomment-7441390809) · [Performance policy](PERFORMANCE_POLICY.md)

## Node 24 production asset reference

The December 7, 2026 comparison used Debian 13.6 x86-64, Yarn 1.22.22, Vite 6.4.5 and the same frozen lockfile. Both builds used `yarn run ci:build` with `CI=true`, `NODE_ENV=production`, `TZ=UTC`, and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The reporter used per-file gzip at level 6 and no extra host preloads. [Measurement inputs, file inventory, hashes and original reports](performance-assets-node24.json)

| Build and compressor | Initial raw | Initial gzip | Combined raw | Combined gzip |
| --- | ---: | ---: | ---: | ---: |
| Master `a069985c`, Node 22.22.0 and zlib `1.3.1-470d3a2` | 220,661 | 70,890 | 322,359 | 113,053 |
| Same frozen master assets, measured with Node 24.23.0 and zlib `1.3.2.1-motley-9f9f52c` | 220,661 | 70,890 | 322,359 | 113,053 |
| Candidate `889d2bcc`, built and measured with Node 24.23.0 and zlib `1.3.2.1-motley-9f9f52c` | 220,661 | 70,890 | 322,359 | 113,053 |

The new compressor produced the same byte counts on the frozen assets. The three measured JavaScript and CSS files from the Node 24 production build matched the frozen files byte for byte, and a repeated report against the same candidate build matched exactly. All four metrics pass the existing limits. These findings apply to the measured asset graph. [Node 24 migration #426](https://github.com/rendall/simple-comment/issues/426)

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
- **Widget traffic.** The report counts starts and sums completed encoded response-body bytes at each recorded reader milestone and the end of the host window. It lists paths still in flight at each boundary. Counted requests include the stylesheet, scripts, WOFF2 fonts, verification, topic and requested deferred assets. Verification returns the expected anonymous HTTP 401. Bytes exclude headers and the host document. The fixture server uses gzip level 6 and the browser HTTP cache is disabled. Eager Markdown builds can legitimately include the parser in their initial JavaScript. Lazy builds report parser assets as deferred even if they arrive before the first sampled frame.
- **Host impact.** Matched passive visits record the render time of the same tagged heading and main-thread blocking within the default 1,000 ms window from navigation start. For each long task, count the overlap between the portion after its first 50 ms and the observation window. The longest task is reported at its full measured duration if any part intersects the window. Deltas are embed-on minus embed-off. Added requests and encoded bytes use the same window. Reply runs in a separate visit.

All timestamps are relative to navigation start in their own visit. The report flags heading or passive reader milestones outside the observation window and retains their timing values. The visit watchdog defaults to 30 seconds. Missing milestones or incompatible setup produce an actionable diagnostic and a nonzero exit, with any earlier completed samples retained. Use `--timeout-ms` to allow a longer diagnostic visit and `--host-window-ms` to select a different observation window. Record these settings and use matching values in the runs being compared.

### Maintain a timing reference

Keep the build's `font/` directory alongside its scripts and styles. The browser requests the actual font files used by each discussion. When comparing historical reports, check the recorded requests for differences in font traffic. The asset budgets cover JavaScript and CSS only.

Use one environment for the base and candidate, keep competing workloads idle during the runs, and retain the reports and build inputs. Record the source revision, operating system and runtime profile, CPU and memory allocation, Node, Yarn, Vite and Chromium versions, the build options, cache and encoding settings, view size, fixtures, raw samples and timing summaries. Use `--environment` to label the profile in the report. To establish a replacement environment, measure a known reference revision with the same procedure there and retain both profiles and sets of results.

Use a same-build repeat to see how measurements move under equivalent conditions. Early repeats provide preliminary evidence about variability. Treat timing differences as inconclusive when the observed spread or differences in setup prevent a confident attribution. These fixture runs cover repeatable local browser work over loopback HTTP. They provide no reference for live-site latency, cross-origin serving, mobile devices or other host layouts.

## Initial browser timing reference

The measured production revision was `f3357ef51feb468115966c4de7250dda0874f3cf`. The build used its lockfile with Yarn 1.22.22, Node 22.22.0 and Vite 6.4.5. It used production mode and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Chromium loaded the emitted JavaScript and CSS from a manifest-free build served over loopback HTTP. [Measured revision](https://github.com/rendall/simple-comment/commit/f3357ef51feb468115966c4de7250dda0874f3cf)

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

## Discussion scalability

The study measured production revision `a3900d0e3d072807f472d9bf9ab31291fcf36c40` before the threading change in #353. It used the locked Node 22.22.0, Yarn 1.22.22 and Vite 6.4.5 build, headless Chromium 156.0.8078.79, and MongoDB 8.2.1. The browser visits used the #260 Codex Cloud profile, fresh contexts, the 1280 × 900 viewport, and the 1,000 ms host window. The fixture and replay support came from revision `c44349e` of the #353 diagnostic checkout. [Study plan](archive/discussion-scalability.md) · [Shared tooling](https://github.com/rendall/simple-comment/tree/c44349e6dd4b90cd3d1832ba5d1951423f207e9f/scripts/performance) · [Raw measures and conditions](performance-discussion-scalability.json)

### Results across the six cases

The HTTP study served the compiled Netlify topic handler over loopback HTTP. It used an anonymous reader, warm connections, three measured requests per case and only the default MongoDB indexes. The `comments` collection contained 6,010 documents, including 16 unrelated discussions with 64 replies each. The `users` collection held eight fixture authors and 128 background authors. Each Chromium case replayed a response captured from that handler in three measured iterations. The first comment stayed short in the long-payload case to keep its Reply action in the reference viewport. The other 735 bodies were varied and at least 1,200 characters long.

The table gives medians. JSON bytes are from the direct HTTP study with identity encoding. Gzip bytes are the topic response alone under the browser fixture server's gzip level 6. Response-to-readable time uses the difference within each run. Host blocking is the embed-on minus embed-off delta inside the fixed window.

| Case                             | JSON bytes | Gzip bytes | Topic first byte (ms) | Response to readable (ms) | Reply click to composer (ms) | Host blocking delta (ms) |
| -------------------------------- | ---------: | ---------: | --------------------: | ------------------------: | ---------------------------: | -----------------------: |
| 20 top-level                     |      6,554 |        621 |                  10.4 |                      92.4 |                         10.8 |                       11 |
| 736 top-level                    |    235,457 |      6,387 |                  55.4 |                     592.6 |                         84.0 |                      567 |
| 2,000 top-level                  |    644,623 |     16,882 |                 139.6 |                   1,406.6 |                        118.9 |                    851.7 |
| One root and 735 direct replies  |    239,875 |      6,382 |                  68.3 |                     524.1 |                        109.3 |                      484 |
| 736 in chains up to depth 64     |    241,192 |      8,711 |                 160.1 |                     697.3 |                         96.3 |                      685 |
| 736 top-level with longer bodies |  1,113,332 |     25,761 |                  63.6 |                     497.4 |                         85.7 |                    620.3 |

Browser work after the topic response grew substantially with comment count. All three 2,000-comment visits reached readability and Markdown formatting outside the fixed host window. The first-readable marks were 1,306.6–1,512.8 ms from navigation. The host column clips blocking to the window, while the raw report retains those later marks. The long bodies increased JSON size by 4.7 times and compressed transfer by 4.0 times at the same comment count. Short and long first-readable ranges overlapped. This local run leaves the payload effect on readability inconclusive. The single wide thread also had one much slower HTTP sample. Its three first-byte values were 59.5, 68.3 and 233.5 ms. Neither comparison changed the follow-up order, so the study stopped at the initial samples. A controlled transfer comparison would help if payload latency becomes decision-critical.

### Database and browser attribution

MongoDB's profiler counted approximately 20,900 documents examined for the 20-comment aggregation, 290,200 for 2,000 top-level comments and 496,900 for 736 comments in chains. All three used zero index keys. The 2,000-comment reply author join examined 272,000 documents. The chain case's reply author join examined 100,096 documents, and the `$graphLookup` stage showed much higher execution estimates than the top-level case. Those estimates and aggregate counts indicate where to test indexes. The explain output gives the aggregate total and the author join's counts, with limited separate counts for graph traversal. Deployed index and data distributions need their own inventory. [Topic retrieval](../src/lib/MongodbService.ts#L1509) · [Author index work](https://github.com/rendall/simple-comment/issues/294)

One CPU profile each on the original stress fixture and controlled chain case showed about 669 and 717 ms with comment components on the sampled stack before readability. Date formatting accounted for about 123 and 148 ms of sampled self time. Avatar generation accounted for about 125 ms on the existing stress fixture and about 4 ms with the controlled eight-author pool. Threading appeared on the stack for about 8 and 23 ms. The raw report includes the formatting intervals and layout counters. These measurements overlap across stacks, and native JSON decoding stayed unattributed.

In the 736-comment top-level case, one controlled successful reply took 163.5 ms from the local update handler's mark to the first sampled frame containing the reply under its parent. In a separate calibration on the original stress fixture, the visibility probe increased measured blocking by 53, 54 and 139 ms in three paired visits. The embed and long-task collector ran in both arms with a 2,500 ms window. That spread and the probe's layout work qualify the absolute blocking values and fine comparisons between shapes.

The study uses synthetic data, loopback HTTP and a single development profile. Treat timings as diagnostic. Direct HTTP, browser and profile clocks describe their own runs. [Raw samples, explain output and attribution](performance-discussion-scalability.json)

### Reproduce the study

The archive contains the exact captured topic responses, both raw CPU profiles and the study drivers. Use the existing #353 fixture generator and browser adapter from the pinned tooling revision. Export `STUDY_CHECKOUT` as the absolute path to the measured source checkout and `STUDY_DIAGNOSTICS` as the path to the diagnostic checkout. Install their frozen dependencies with the repository's Node and Yarn versions. Export `STUDY_MONGOD` for a local 8.2.1 binary and `STUDY_CHROMIUM` for a compatible executable when selecting them explicitly. The reference isolated Chromium process used `STUDY_NO_SANDBOX=1`. [Study drivers, captured responses and CPU profiles](archive/discussion-scalability-reproduction.tar.gz)

```sh
study_dir=$(mktemp -d)
tar -xzf docs/archive/discussion-scalability-reproduction.tar.gz -C "$study_dir"
git -C "$STUDY_CHECKOUT" rev-parse HEAD > "$study_dir/base-revision"
(
  cd "$STUDY_CHECKOUT"
  SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend \
    --mode production --outDir "$study_dir/base-dist" --emptyOutDir
  yarn run build:netlify
)
node "$study_dir/prepare-cases.mjs"
node "$study_dir/study-http.mjs" samples
node "$study_dir/study-http.mjs" explain
for fixture in wide-20 wide-736 wide-2000 thread-736 chains-736 long-736; do
  node "$STUDY_DIAGNOSTICS/scripts/measure-embed-browser.ts" \
    --build-dir "$study_dir/base-dist" --revision "$(cat "$study_dir/base-revision")" \
    --topic-fixture "$study_dir/replay/$fixture.json" --iterations 3 \
    > "$study_dir/browser-$fixture.json"
done
node "$study_dir/study-browser.mjs" profile
node "$study_dir/study-browser.mjs" probe
```

Pass the existing runner's `--browser` and `--no-sandbox` flags as needed for the chosen environment. The browser loop can use the archived replay inputs directly. To repeat the local update check, build an isolated copy of the measured source into `update-dist` under the study directory. In that copy place `performance.mark("scalability-apply-reply")` at entry to `onCommentPosted` in `src/components/DiscussionDisplay.svelte`. Use the same production flags and run `node "$study_dir/study-update.mjs"`. The driver supplies the controlled POST response and verifies the nested result.

### Recommended follow-ups

1. Review the standalone threading change in #353 first. Its matched helper comparison removes a clear growth cost on many-parent inputs while preserving the ordered trees. Its browser comparison gives directional evidence on chains and shows why ordinary rendering still deserves attention. [Threading PR #358](https://github.com/rendall/simple-comment/pull/358)
2. Compare date-formatter reuse under #356. Date formatting accounted for substantial sampled work on both profiled cases. Check first-use timings and preserve locale, time zone and date-boundary behavior in a focused change if the evidence supports it. [Date formatting #356](https://github.com/rendall/simple-comment/issues/356)
3. Give discussion read indexes a separate scoped follow-up. Inventory the deployed indexes and compare `comments.parentId` and `comments.id` on a disposable copy using the observed query shapes. Coordinate the `users.id` comparison with #294. The unindexed scans justify an index experiment, with migration and write costs evaluated before rollout. [User ID integrity #294](https://github.com/rendall/simple-comment/issues/294)
4. Use #354 to test avatar deferral with a larger mix of distinct authors. Compare work before first use with work after scroll, preserving avatar identity and layout. The controlled eight-author cases give a low-cost comparison point. [Avatar investigation #354](https://github.com/rendall/simple-comment/issues/354)

Keep #282 deferred. Revisit incremental loading if full retrieval, transfer or component construction still delays meaningful first use after targeted improvements, or if a representative network comparison changes the payload conclusion. A proposed batch should reduce work per request, including for one large thread. Compare the first usable comment with the total cost after remaining history loads. Leave materialized paths and workers to their existing follow-ups if measured problems warrant them. [Incremental endpoint #282](https://github.com/rendall/simple-comment/issues/282) · [Ancestry paths #355](https://github.com/rendall/simple-comment/issues/355) · [Workers #357](https://github.com/rendall/simple-comment/issues/357)

## Post-threading discussion reference

Production revision `35084740566fc898780ab86c5146ce75c041f40a` is the accepted post-threading historical reference. Its immediate parent, `d6708b99611d00b4c4329ce8204ef2414ea9888b`, matches the application and build inputs used for the earlier #230 study. The comparison replayed the same six captured topic responses against both builds, with three alternating pairs per fixture on December 2, 2026. All 36 samples reached the readable and Markdown frame proxies and opened a Reply composer that accepted input. The builds share the same topic handler and MongoDB query, so the earlier HTTP and database measurements still apply to this change. [Pre-threading study](#discussion-scalability) · [Threading PR #358](https://github.com/rendall/simple-comment/pull/358) · [Raw samples, fixture digests and run conditions](performance-discussion-post-threading.json) · [Reproduction procedure](#reproduce-the-post-threading-comparison)

Both builds used the frozen lockfile, Node 22.22.0, Yarn 1.22.22, Vite 6.4.5 in production mode and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The `simple-comment-codex-cloud-2026-12` profile used Linux 6.18.64 x86-64 on an AMD EPYC 9V74, five visible logical CPUs with a four-CPU quota, and a 16 GiB memory limit. Headless Chromium 156.0.8078.79 ran in UTC with a 1280 × 900 viewport, fresh contexts and HTTP caching disabled. The fixture server used loopback HTTP and gzip level 6.

The table gives before → after medians in milliseconds. Reader intervals start at the topic response end. Host blocking is the embed-on minus embed-off delta in the first 1,000 ms of navigation. Reply runs in a separate visit, and the initialization interval includes the automated click delay.

| Discussion                       | Response to readable | Response to Markdown | Reply click to composer | Initialization to composer | Host blocking delta |
| -------------------------------- | -------------------: | -------------------: | ----------------------: | -------------------------: | ------------------: |
| 20 top-level                     |         107.2 → 97.3 |        133.2 → 129.8 |             12.2 → 12.8 |              206.5 → 198.8 |         17.0 → 16.0 |
| 736 top-level                    |        631.7 → 658.4 |        862.9 → 845.9 |            75.9 → 126.5 |          1,039.9 → 1,164.7 |       637.0 → 610.0 |
| 2,000 top-level                  |    1,766.7 → 1,462.3 |    2,249.1 → 1,842.0 |           149.6 → 133.5 |          2,169.1 → 2,067.2 |       845.9 → 838.8 |
| One root and 735 direct replies  |        583.5 → 653.4 |        766.5 → 847.3 |             78.9 → 85.5 |          1,162.9 → 1,038.4 |       561.0 → 615.0 |
| 736 in chains up to depth 64     |        789.9 → 720.9 |      1,048.7 → 994.6 |             93.7 → 95.1 |          1,374.6 → 1,405.4 |       731.0 → 678.0 |
| 736 top-level with longer bodies |        749.7 → 584.9 |      1,059.1 → 907.8 |             65.0 → 79.8 |          1,314.3 → 1,298.8 |       747.0 → 647.0 |

Each passive embed-on visit made five widget requests. Compressed topic sizes matched the earlier six cases. The compressed initial JavaScript grew by one byte, from 67,049 to 67,050 bytes. The stylesheet and deferred Markdown response sizes matched. The 2,000-comment visits all reached readability after the host window ended. Their reader timings are retained at full length, while their blocking measurements cover only the fixed window. [Earlier six cases](#results-across-the-six-cases)

The results are generally positive. The optimization removed quadratic copying during grouping and reduced isolated helper time most in the larger cases. In the deep-chain fixture, all three browser pairs reached readability sooner by 26–194 ms and showed 29–95 ms less host blocking. The largest flat discussion and the long-body case had lower startup medians with mixed pair directions. The three pairs per case and the variability observed in the visibility-probe check leave the other startup and interaction changes uncertain. Use these measurements as a historical comparison point. [Isolated threading measurements](performance-threading-helper.json)

The single wide thread was initially slower to read in all three pairs. One confirmatory series reused the same builds, fixture and settings. The after-minus-before readability differences were −126.1, +165.9 and +50.2 ms. The confirmatory ranges overlapped (491.4–759.7 ms before and 541.6–686.8 ms after), leaving the possible slowdown inconclusive. The investigation stopped after that series. [Initial and confirmatory samples](performance-discussion-post-threading.json)

For #356, pin one revision containing the threading optimization for both comparison builds and vary only the date formatter. This isolates the date-formatting effect from the threading change. [Date formatting investigation #356](https://github.com/rendall/simple-comment/issues/356)

### Reproduce the post-threading comparison

Build the revisions with the settings above. From the `3508474` checkout, set `before_dist` and `after_dist` to the corresponding absolute build paths and `chromium_path` to the Chromium executable. Extract the archived responses and run the paired browser diagnostic. [Paired production build procedure](#compare-production-revisions)

```sh
reference_dir=$(mktemp -d)
tar -xzf docs/archive/discussion-scalability-reproduction.tar.gz -C "$reference_dir" ./replay
for fixture in wide-20 wide-736 wide-2000 thread-736 chains-736 long-736; do
  TZ=UTC yarn --silent perf:browser \
    --base-dir "$before_dist" --base-revision d6708b99611d00b4c4329ce8204ef2414ea9888b \
    --build-dir "$after_dist" --revision 35084740566fc898780ab86c5146ce75c041f40a \
    --topic-fixture "$reference_dir/replay/$fixture.json" --iterations 3 \
    --environment simple-comment-codex-cloud-2026-12 --browser "$chromium_path" \
    > "$reference_dir/browser-$fixture.json"
done
```

The reference used `--no-sandbox` in the isolated environment. To reproduce the confirmatory series, run the same command for `thread-736` alone and save it under a distinct filename.

## Date formatter reuse investigation

Issue #356 compared the existing embed with a disposable formatter-reuse prototype. Both builds started from `463006d1ad0a85e36a7a5808be0bfa740a86681d`, which includes the threading optimization. The prototype changes only date formatting in `src/frontend-utilities.ts`. It retains up to eight `Intl.DateTimeFormat` instances until a microtask clears them. The lookup keys include the display format, requested locale and live `Temporal.Now.timeZoneId()`. The native Date methods handle invalid dates and runtimes without that time-zone API. [Approved plan and checklist](archive/date-formatting-investigation-checklist.md) · [Raw browser data and conditions](performance-date-formatting.json) · [Prototype patch and raw profiles](archive/date-formatting-reproduction.tar.gz)

Both copies passed 103 utility tests. All 1,680 helper result comparisons matched in Node and Chromium. The checks cover returned text and exceptions, default and explicit locales, same-day labels, local midnight and New Year, missing and invalid values, and default time-zone changes in the same process or page. The Chromium probe confirmed reuse on repeated calls and matched output after an in-page locale change. The two production builds rendered the same visible dates and titles and the same deleted-comment date. [Parity results and reproduction drivers](archive/date-formatting-reproduction.tar.gz)

The December 2, 2026 runs used Node 22.22.0, Yarn 1.22.22, Vite 6.4.5 in production mode, and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The Codex Cloud profile used headless Chromium 156.0.8078.79, `en-US` and UTC, a 1280 × 900 viewport, fresh contexts with HTTP cache disabled, and loopback HTTP with gzip level 6. The live clock put the January 2026 fixture dates on the same-year formatting path. Each series used five pairs with alternating build order. The larger fixture replays #230's captured 736-comment top-level topic with eight authors. All 30 samples recorded the reader milestones and a Reply composer that accepted input. [Run settings, fixture hash and individual outcomes](performance-date-formatting.json)

Medians are in milliseconds, base → prototype. Readable frames are paint proxies. Host blocking is the embed-on minus embed-off delta in the first 1,000 ms of navigation. Reply runs in a separate visit. The initialization-to-composer interval includes the automated click delay.

| Fixture | Navigation to readable | Topic response to readable | Host blocking delta | Click to composer | Initialization to composer |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20-comment control | 156.3 → 154.2 | 88.8 → 78.7 | 3.0 → 0.0 | 9.8 → 12.9 | 180.2 → 182.1 |
| 736 top-level | 626.3 → 485.3 | 566.5 → 423.1 | 579.0 → 411.0 | 83.4 → 73.6 | 1,027.3 → 879.5 |
| 20-comment control repeat | 169.8 → 173.7 | 89.9 → 85.6 | 9.0 → 11.0 | 10.9 → 12.0 | 192.5 → 190.8 |

On 736 comments, the median time from topic response to readability fell by 143.4 ms, about 25%. Four pairs improved by 37.7–326.8 ms and one was 40.2 ms slower. All five initialization-to-composer pairs were faster. The host-blocking median was lower, with improvement in three pairs. One source-mapped CPU profile per build attributed 243.6 ms and 22.0 ms to the date code before readability, including the prototype's formatter setup and lookup. Those single visits support the startup finding as attribution evidence. The matched browser series independently measures the elapsed time.

The small control's Reply-click interval increased by 0.9–5.5 ms in all five initial pairs. The one confirmatory series was faster in three pairs and slower in two, with differences from −4.6 to +1.3 ms. The small startup and Reply effects remain inconclusive. Both builds made five widget requests per passive visit. Gzipped initial JavaScript increased by 172 bytes, from 67,050 to 67,222 bytes. Topic, stylesheet and deferred Markdown response sizes matched. The investigation stopped after the small repeat.

**Recommendation.** A separate production implementation is justified by the large-fixture startup improvement, reduced sampled date work and exact parity in the tested cases. Retain the native fallback and check browser support for the time-zone API when evaluating that implementation. The measured gain applies to a synthetic discussion in one Chromium environment where that API was available. [Issue #356](https://github.com/rendall/simple-comment/issues/356)

### Reproduce the date formatting comparison

From a checkout containing `463006d`, use the pinned Node and Yarn versions. The archive applies the prototype patch to a scratch copy of the base, builds both copies, checks parity, and runs the browser series and profiles. Keep competing workloads idle. Record the current calendar year because it determines the short-format branch used for the January 2026 fixtures. [Reproduction archive](archive/date-formatting-reproduction.tar.gz)

```sh
study_dir=$(mktemp -d)
tar -xzf docs/archive/date-formatting-reproduction.tar.gz -C "$study_dir"
DATE_CHROMIUM=/path/to/chromium bash "$study_dir/reproduce.sh" "$PWD"
```

Set `DATE_NO_SANDBOX=1` only in an isolated environment that requires it, as in the reference run. The archive keeps the original parity records and CPU profiles in `reference/`.

## Production date formatter reuse

Issue #371 compared production builds from the common post-threading base `cdf21ee2178cb8c198846cb68c31628f485e4889`. Candidate `0203679615b34a07a57a9e6637ec5fdc3c0c4561` changes the date helper block in `src/frontend-utilities.ts`. It selects the native path when the time-zone capability is missing. The supported path uses the live zone, format and requested locale to share up to eight formatters until microtask cleanup. Both builds used the same dependency set, browser targets and entry points. [Approved plan and checklist](archive/reuse-date-formatters-checklist.md) · [Raw reports and settings](performance-date-formatter-reuse.json) · [Reproduction archive](archive/date-formatter-reuse-reproduction.tar.gz)

The candidate passed all 112 focused utility tests. Exact text and exceptions matched across 672 Node comparisons and 1,008 Chromium comparisons per capability mode, including date boundaries and in-page time-zone and locale changes. The two builds rendered matching short dates, titles and deleted-comment dates in both modes. The absent capability goes directly to the native Date methods. The focused checks confirmed that it adds no formatter constructions or cleanup work.

The December 2, 2026 measurements used Node 22.22.0, Yarn 1.22.22, Vite 6.4.5 in production mode, and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The Codex Cloud profile used Chromium 156.0.8078.79, `en-US` and UTC, a 1280 × 900 viewport, fresh contexts, disabled HTTP cache and loopback gzip level 6. The archived #230 `wide-736` response and the original production artifacts were identical across capability modes. The runner verified the capability at document start in all 90 visits. All 30 samples across 15 pairs recorded reader milestones and an editable Reply composer.

Medians are in milliseconds, base → candidate. Readable frames are paint proxies. Host blocking covers the first 1,000 ms of navigation as the embed-on minus embed-off delta. Initialization-to-composer includes the automated click delay.

| Browser mode | Navigation to readable | Topic response to readable | Host blocking delta | Click to composer | Initialization to composer |
| --- | ---: | ---: | ---: | ---: | ---: |
| Temporal available | 627.0 → 530.6 | 553.3 → 449.9 | 531.0 → 514.0 | 59.3 → 65.2 | 969.2 → 915.9 |
| Temporal absent | 588.2 → 632.7 | 515.0 → 556.4 | 493.0 → 527.0 | 74.4 → 85.9 | 1,015.6 → 1,040.6 |
| Temporal absent repeat | 632.7 → 688.6 | 573.1 → 619.7 | 560.0 → 574.0 | 107.3 → 89.9 | 1,131.1 → 1,065.0 |

With Temporal available, the response-to-readable median fell by 103.4 ms, about 19%. Four pairs improved by 82.1–259.2 ms and one was 2.1 ms slower. All five initialization-to-composer pairs were faster. The host-blocking pairs changed in both directions. The supported startup benefit is consistent with the earlier investigation in this fixture.

In the fallback series, all five initial response-to-readable pairs were slower. The one repeat yielded two faster and three slower pairs, with differences from −108.0 to +85.1 ms. The candidate median was slower in both series. These results leave fallback startup overhead inconclusive despite functional parity and the native execution path. The investigation stopped after the one repeat. The approved plan calls for maintainer disposition before merge. [Raw pairs and variation](performance-date-formatter-reuse.json)

The initial embed measured 217,077 → 217,705 raw bytes and 69,468 → 69,692 gzip bytes. The entire increase is in the initial JavaScript, **224 gzip bytes**. Both builds reported 42,163 gzip bytes for deferred Markdown assets. Fallback coverage used Chromium with the capability disabled before page scripts. Safari, Firefox and naturally unsupported browsers are outside the measured coverage. [Compatibility assessment](archive/reuse-date-formatters.md#browser-compatibility)

### Reproduce the production date comparison

Extract the archive from a checkout containing `cdf21ee`. The script rebuilds both artifacts from the frozen source and lockfile, applies the recorded source patch to the candidate copy, and uses the existing diagnostics with a scratch document-start probe. It runs both initial series and the one recorded repeat. Keep competing workloads idle and record the current calendar year because it determines the short-format branch used by the January 2026 fixtures. [Reproduction archive](archive/date-formatter-reuse-reproduction.tar.gz)

```sh
study_dir=$(mktemp -d)
tar -xzf docs/archive/date-formatter-reuse-reproduction.tar.gz -C "$study_dir"
DATE_CHROMIUM=/path/to/chromium bash "$study_dir/reproduce.sh" "$PWD"
```

The reference used `DATE_NO_SANDBOX=1` in the isolated environment. The archive retains the original helper results and capability checks in `reference/`.

## Avatar generation investigation

Issue #354 used `8934d4689d9c550da688a8c31f6c1bd7c2e74550` as the common source for the base and candidate. This revision includes formatter reuse. The disposable candidate keeps the existing avatar generator and memoization. It reserves the image box with a transparent placeholder, uses one `IntersectionObserver` to generate visible avatars, releases observations on generation or removal, and generates eagerly without the API. The archive retains the exact scratch diff in `src/components/CommentDisplay.svelte`. [Approved checklist](archive/avatar-generation-investigation-checklist.md) · [Raw observations](performance-avatar-generation.json) · [Reproduction archive](archive/avatar-generation-reproduction.tar.gz)

Both cases replay the same 736-comment structure with 730 rendered avatar boxes. The captured stress case has 572 effective seeds. The control maps existing author IDs to eight repeated IDs while keeping names, content, dates, structure, order and anonymous fallback. Each base and candidate pair received identical topic bytes. The archived topic bodies contain 73,585 and 64,218 gzip bytes respectively. [Fixture digests and run conditions](performance-avatar-generation.json)

The December 2, 2026 measurements used Node 22.22.0, Yarn 1.22.22, Vite 6.4.5 in production mode, and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The Codex Cloud profile used Chromium 156.0.8078.79, UTC, a 1280 × 900 viewport, fresh contexts, disabled HTTP cache and loopback gzip level 6. The startup comparison uses the full render path, including any observer setup and registration, placeholder creation, callbacks and lifecycle work within the measured intervals. The correctness and scroll probes wait for the existing anonymous-header transition to settle.

The two builds matched sampled generated URLs, browser-computed accessible names and geometry in both fixtures. The off-screen placeholder retained the avatar's name and bounds through image replacement. A correctness-only topic verified a visible anonymous avatar, deleted and hidden comments, and eager fallback with `IntersectionObserver` disabled. The candidate used one observer and registered 730 avatar nodes per timing fixture in the correctness checks. Browser observations confirmed release on generation, and the scratch action check verified release after removal and use of the latest seed.

### Startup and first use

The following are medians in milliseconds, base → candidate. Each row represents three alternating pairs. Readable frames are paint proxies. Host blocking covers the first 1,000 ms of navigation as the embed-on minus embed-off delta. Initialization-to-composer includes the automated click delay.

| Fixture | Navigation to readable | Topic response to readable | Host blocking delta | Click to composer | Initialization to composer |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stress, 572 seeds | 754.9 → 544.0 | 694.1 → 459.8 | 728.0 → 466.0 | 59.9 → 96.9 | 1,307.6 → 1,087.6 |
| Control, eight seeds | 554.1 → 475.2 | 443.3 → 414.5 | 508.0 → 483.0 | 76.7 → 98.8 | 1,075.8 → 932.0 |
| Control repeat, eight seeds | 639.0 → 515.9 | 551.7 → 460.5 | 558.0 → 463.0 | 98.2 → 93.1 | 988.0 → 981.4 |

The stress median from response end to readability fell by 234.3 ms, about 34%. All three pairs reached readability sooner, had less host blocking and reached an editable Reply composer sooner from initialization. The narrower click-to-composer interval had mixed pairs and a higher median on stress. The control's lower readability and blocking medians came with mixed pairs. The repeat checked the case where memoization already keeps generation cheap. The startup effect in the control and the click-to-composer effect across fixtures remain uncertain. The investigation stopped after that one repeat. [Individual pairs, medians and ranges](performance-avatar-generation.json)

### Scrolling and reuse

In three matched stress sequences, the base image was ready at first scroll. The median time from scroll to the first sampled frame with the ready avatar was 15.1 ms for the base and 33.1 ms for the candidate. The candidate added 16.6–19.5 ms across the pairs. The avatar and nearby content kept the same geometry when the image appeared. The avatar was ready at revisit in both builds, with a median ready frame of 0.8 ms in each. The 1,000 ms first-scroll and revisit windows contained zero Long Task entries for both builds. These observations cover one target and one browser profile. [Scroll observations and bounds](performance-avatar-generation.json)

The separate matched counting visits recorded 572 → 0 completed PNG generations by the first-readable mark on stress and eight → zero on the control. On stress the candidate generated two PNGs before the first scroll, five in the first-scroll window and zero on revisit. The base generated zero new PNGs in the two scroll windows. The counting results show that some visible avatar work follows the readable frame and that the first scroll can require additional generation. [Diagnostic counts and timestamps](performance-avatar-generation.json)

### Recommendation

The consistent startup improvement on the many-author fixture and the bounded measured first-scroll cost justify a separate production proposal. That proposal should preserve the identity, accessibility and geometry checks and evaluate visible-avatar readiness and Reply latency in both author distributions. The measured benefits and costs describe this synthetic workload and Chromium profile. [Issue #354](https://github.com/rendall/simple-comment/issues/354)

### Reproduce the avatar comparison

Extract the archive from a checkout containing `8934d46`. The script rebuilds both artifacts from the frozen source and lockfile, applies the prototype patch in the scratch copy and verifies the replay captures. It runs the parity checks, both cold cases, the scroll and generation observations and the recorded control repeat. Keep competing workloads idle during the timing runs. [Reproduction archive](archive/avatar-generation-reproduction.tar.gz)

```sh
study_dir=$(mktemp -d)
tar -xzf docs/archive/avatar-generation-reproduction.tar.gz -C "$study_dir"
AVATAR_CHROMIUM=/path/to/chromium bash "$study_dir/reproduce.sh" "$PWD"
```

The reference used `AVATAR_NO_SANDBOX=1` in the isolated environment. The archive keeps the original fixture inputs in `reference/fixtures/`.

## Production comment avatar deferral

Issue #378 compared common post-formatter base `dce4ce61a929111278e5fdc8ab927812208025f2` with candidate `a87896f05320e3ee5aba67ddaf993dadc6afb6c2`. The candidate defers discussion header avatars with one shared viewport observer. It uses the same generator, cache, image box and accessible name, with eager generation when the observer is unavailable or fails to initialize. Both builds replayed the same archived #354 topic bodies within each pair. The two 736-comment fixtures have 572 and eight effective avatar seeds. [Historical #354 record](#avatar-generation-investigation) · [Raw observations and fixture digests](performance-avatar-deferral.json) · [Completed checklist](archive/defer-comment-avatars-checklist.md)

The December 3, 2026 comparisons used Node 22.22.0, Yarn 1.22.22, Vite 6.4.5 in production mode, the same frozen lockfile and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. The Codex Cloud reference used headless Chromium 156.0.8078.79 on the AMD EPYC 9V74 profile, UTC, a 1,280 × 900 viewport, fresh contexts with HTTP cache disabled, and loopback gzip level 6. Measurements describe these fixtures and this browser profile.

### Startup and Reply

Medians are in milliseconds, base → candidate. Each row contains three alternating pairs. Host blocking is embed-on minus embed-off in the first 1,000 ms of navigation. The report retains reader and Markdown milestones beyond that window. Both Reply intervals end at the first editable composer frame in a separate visit. The raw observations retain the automated click delay and successful text entry.

| Fixture | Navigation to readable | Topic response to readable | Host blocking delta | Click to composer | Initialization to composer |
| --- | ---: | ---: | ---: | ---: | ---: |
| 572 seeds | 830.2 → 618.7 | 754.2 → 526.4 | 712.0 → 571.0 | 102.8 → 103.1 | 1,270.6 → 1,014.2 |
| Eight seeds | 503.4 → 499.6 | 442.2 → 432.6 | 452.0 → 416.0 | 64.2 → 107.7 | 933.7 → 958.1 |
| Eight seeds, repeat | 536.6 → 526.4 | 468.9 → 458.7 | 489.0 → 458.0 | 98.5 → 96.3 | 1,035.9 → 908.0 |

The many-author fixture reached readability from the topic response about 30% sooner at the median. All three pairs reduced that interval by 189.5–436.1 ms, reduced host blocking and reached an editable Reply composer sooner from initialization. Click-to-composer was mixed. The repeated-author click-to-composer interval increased in all three initial pairs by 1.5–54.2 ms. The single repeat had two faster pairs and one slower pair. The repeated-author startup and click-to-composer effects remain inconclusive after the agreed stop, and the historical #354 conclusions still apply to that study. [Paired values and ranges](performance-avatar-deferral.json)

### Initial avatars and continuous scrolling

Separate passive visits sampled the same three initially visible avatar IDs in every pair. At the first-readable frame the eager base had loaded all three generated sources. The candidate still showed three placeholders. The probe confirmed decoded images on subsequent sampled frames in both builds. Median time from readability to that confirmation was 157.8 → 304.4 ms with 572 seeds and 101.9 → 307.6 ms with eight seeds. From navigation, the corresponding medians were 892.5 → 827.5 ms and 614.9 → 837.9 ms. The many-author pairs were mixed from navigation. With eight seeds, confirmation arrived 201.1–240.9 ms later in all three pairs. These frame observations are proxies for appearance. The one-time viewport scan took 2.9–5.0 ms and ran separately from the startup and Reply series. [Initial avatar observations](performance-avatar-deferral.json)

In three matched many-author visits, the gesture moved from scroll offset 0 to 2,700 CSS pixels and back, at 1,350 CSS pixels per second. Each gesture had a 1,000 ms observation tail. The three fixed avatars per visit were ready on entry in the base and reached readiness 16.4–16.8 ms after their first visible frame in the candidate. All were ready on revisit and none left the viewport before readiness. Across the 12 gesture windows there were zero Long Task entries. Median frame gaps were about 16.7 ms in both builds. Maximum gaps across visits ranged from 18.2–20.4 ms in the base and 17.6–30.4 ms in the candidate. The comparison covers one route and scroll speed. [Scroll paths, frame gaps and target IDs](performance-avatar-deferral.json)

### Correctness, shipped cost and review

The builds matched sampled generated PNG URLs, browser-computed names and image, header and body bounds. Anonymous, deleted and hidden comments matched in the archived correctness case, including a visit with the observer disabled. The candidate registered 730 images with one observer per test page and released each observed target on generation. Component tests covered shared observation, removal and teardown, queued callbacks, seed changes and both eager fallback cases. In the separate many-author correctness visits, the eager base generated 572 PNGs before the first scroll. The candidate generated two before that scroll and five more by the end of the scroll check.

Initial gzip assets increased from 69,692 to 70,095 bytes. The entire **403-byte gzip increase** came from initial JavaScript, which increased by 827 raw bytes. The eager fallback pays the same shipped cost. Initial CSS and the 42,163 gzip bytes of deferred Markdown matched byte for byte. The embed entry points and locked dependencies match. [Asset inventories and compression settings](performance-avatar-deferral.json)

The main review trade-off is later initial avatar appearance, especially in the repeated-author fixture, in exchange for earlier readable content and reduced host blocking in the many-author fixture. Author names, accessible names and image space are present from the start. The implementation PR records the trade-off for the product owner's merge decision.

### Reproduce the production avatar comparison

From a repository containing `dce4ce6`, extract the archive to a fresh directory. Its script uses the frozen lockfile and applies the exact production avatar patch in the candidate copy. It verifies the archived #354 payloads, reuses the correctness probe, and runs the same startup, passive and asset commands. Keep competing workloads idle during the timing runs. [Reproduction archive](archive/avatar-deferral-production-reproduction.tar.gz)

```sh
study_dir=$(mktemp -d)
tar -xzf docs/archive/avatar-deferral-production-reproduction.tar.gz -C "$study_dir"
AVATAR_CHROMIUM=/path/to/chromium bash "$study_dir/reproduce.sh" "$PWD"
```

The reference used `AVATAR_NO_SANDBOX=1` in the isolated development environment.

## Performance records

This guide is the index for reference baselines, targets, approved budgets and approved exceptions. Keep earlier references and their measurement conditions accessible when adding a new reference. Link raw observations and summaries from each baseline entry. Record targets, budgets and exceptions here as they are agreed.

- **Target.** Record the desired outcome, the metric and conditions used to evaluate it, and the product decision.
- **Budget.** Record the metric, units, measurement boundary, applicable scenarios or profiles, and the approval. Record the approved limit here or link directly to the authoritative value used by an automated check.
- **Exception.** Link the affected budget, the scoped departure, supporting evidence, rationale, approval and any review date or conditions.

In reviews for changes that affect a budget, link the entry and show the measured effect against the limit, or link the approved exception. Product-level trade-offs and limits are decisions for the product owner, with maintainer approval for budget changes and exceptions under the [performance policy](PERFORMANCE_POLICY.md).

### Production JavaScript minification on #533

On 23 December 2026 the maintainer and PM [approved Terser 5.51.4 and restored the original budgets](https://github.com/rendall/simple-comment/issues/530#issuecomment-7987737599). The [reviewed results](https://github.com/rendall/simple-comment/issues/530#issuecomment-7986365915) show savings of 5,204 initial and 6,102 combined gzip bytes on the relative API build. The median local frontend build took about six seconds longer. CSS still uses esbuild. The [same gate](#required-production-asset-budgets) enforces the [original limits](../scripts/embed-asset-budgets.json) for the widget.

The [post-1.0 research record](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985413687) covers stylesheet timing, font transfer, layout shifts, initialization timing and potential Lighthouse budgets. Keep the [simulated](https://github.com/rendall/simple-comment/issues/530#issuecomment-7972903726) and [directly throttled](https://github.com/rendall/simple-comment/issues/530#issuecomment-7984626184) measurements separate. Lighthouse remains diagnostic.

### Temporary exception for Service Home refinements on #533

**Expired on 23 December 2026.** On 22 December the maintainer authorized a [temporary exception and joint review](https://github.com/rendall/simple-comment/issues/530#issuecomment-7962580819) for the shared controls, publication status and draft safeguards. The [matched build results](archive/unified-discussion.md#engineering-evidence) explain the increase.

| Widget bytes | Prior limit | Temporary ceiling |
| --- | ---: | ---: |
| Initial raw | 228,000 | 230,250 |
| Initial gzip | 74,000 | 75,250 |
| Combined raw | 332,000 | 332,000 |
| Combined gzip | 117,000 | 117,500 |

The [widget investigation](performance-service-home-widget.md) traces the growth through the accepted revision and compares local options for the joint review.

The temporary ceilings applied only to #533 during refinement. The [joint decision](#production-javascript-minification-on-533) ended the exception.
