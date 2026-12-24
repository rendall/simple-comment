# Terser trial · executable checklist

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [staging record](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669) identifies `f97d03dae008374923f43a7509604964280187fe`, tree `716e032ace501f4a708112bf584330d9787bfc4f` and [immutable deployment](https://6b2b9af45d8a83c6f1dfe85b--simple-comment.netlify.app/). The maintainer and PM [accepted all seven hosted checks](https://github.com/rendall/simple-comment/issues/530#issuecomment-7988919628), including the widget, Home, F31 and F32. The [adoption decision](https://github.com/rendall/simple-comment/issues/530#issuecomment-7987737599) restored all four original budgets. The [research notes](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985413687) remain separate.

[Approved plan](terser-trial.md) · [Approval, reference hashes and post-1.0 findings](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985413687) · [Decision and handoff](terser-trial.md#decision-and-handoff)

**Approved for implementation · 23 December 2026.** [Checklist review](https://github.com/rendall/simple-comment/issues/530#issuecomment-7985484809). Target `530-umbrella-complete-service-home-for-10` (#533). Record the candidate SHA, evidence and exceptions against each ID. Keep the temporary gate enforced until the adoption decision. Do not change production, shared settings or master.

## 1. Make production minification reproducible

Mechanical · T01, C01, T02, T03. Establish a clean baseline and a reproducible installation.

- [x] T01 `[baseline]` Verify the working tree and #533 head against `dbe008c`. Record any intervening changes affecting builds or fixtures. Confirm Node 24.23.0, Yarn 1.22.22 and the reporter’s zlib version. **AC1, AC5**
- [x] C01 `[dependencies]` Pin `terser` 5.51.4 in `package.json` devDependencies and update only the necessary Yarn 1 lock entries in `yarn.lock`. **AC1 → T02, T03**
- [x] T02 `[dependencies]` Review the dependency diff, integrity, BSD-2-Clause license and Vite peer range. Confirm the existing Webpack resolution and absence of new runtime dependencies. **AC1**
- [x] T03 `[install]` In separate clean directories, run `yarn install --frozen-lockfile --production=false` under CI and under `NODE_ENV=production` as configured for Netlify. Verify direct 5.51.4 resolution and unchanged lockfiles in both. **AC1**

**Installation evidence.** The #533 head matched `dbe008c`. Both fresh installs passed with the pinned toolchain and zlib `1.3.2.1-motley-9f9f52c`. The added selector shares the existing tarball and verified SHA-512. Vite 6.4.5 and terser-webpack-plugin 5.6.1 resolved the same file. Yarn skipped the unchanged optional unix-dgram native module after its Node 24 compilation failed.

## 2. Verify delivered output

Behavior · C02, T04–T10. Use the clean installs to verify both graphs and the build contract.

- [x] C02 `[build]` In the `defineConfig` callback in `vite.default.config.ts`, use Vite’s standard Terser settings for production JS builds only and keep esbuild for CSS. Preserve targets, source maps, `independentHome`, other modes, custom config ownership and Webpack. **AC1–AC3, AC5 → T04–T10**
- [x] T04 `[build]` Run the [production build](../PERFORMANCE.md#production-asset-report) from both installs. Repeat from clean output at a matched path. Compare names, SHA-256 values and maps. Explain any path-only differences across roots. Record elapsed times and compare with the [matched build series](../performance-service-home-widget.md#reproduction-and-limits). **AC1, AC5**
- [x] T05 `[evidence]` Build both `/.netlify/functions` and `*/.netlify/functions` via `SIMPLE_COMMENT_API_URL`. Compare emitted files and fixture to the reference SHA-256 values above, per mode. Document reuse for matching inputs and conditions or retest only the affected cases. **AC2–AC7**
- [x] T06 `[bundles]` Compare resolved targets, CSS bytes, Vite manifests and emitted imports with esbuild. Verify stable public paths, separate Home and widget graphs, one initial widget JS and dynamic Markdown. Confirm manifest builds match normal runtime files. **AC2**
- [x] T07 `[maps]` Resolve map URLs for both entries and the deferred chunk. Trace generated positions to the expected source files and compare retained license notices with esbuild. **AC3**
- [x] T08 `[compatibility]` Check the [documented extension and replacement](../DEVELOPMENT.md#customizing-your-server-site), explicit minifier override and visible failure for a malformed config. **AC3**
- [x] T09 `[compatibility]` Verify dev and preview serve the intended pages, watch retains both outputs after an edit and nonproduction settings match the base. Exercise selection paths changed since the probe. **AC3**
- [x] T10 `[performance]` Save `yarn --silent run perf:assets dist` and run it with `--check-budget` for each mode. Record Home JS separately. Compare initial raw/gzip with 228,000/74,000 and combined with 332,000/117,000 bytes. Report any miss and its size even if the temporary gate passes. **AC5**

**Build evidence · 23 December.** Three relative builds across both installs matched all 33 outputs, including maps. Both API modes reproduced the probe’s 30 runtime files each. Only the dependency path prefixes in three maps changed from the symlinked probe. Map traces and all three notices matched their expected sources. Both Vite manifests preserved the separate graphs, single initial widget script and dynamic Markdown. Manifest and standard builds agreed. Targets, both stylesheets and nonproduction settings matched the base.

The documented extension, independent replacement, explicit opt-outs, invalid config, dev, preview and two-graph watch update passed. An extension can disable both minifiers by setting both `minify` and `cssMinify` to `false`. Relative frontend builds under overlapping load took 13.78, 19.73 and 16.58 seconds, automatic 24.43 seconds. Use the matched series above for comparative cost.

| Production mode  | Initial raw / gzip | Combined raw / gzip | Home JS raw / gzip |
| ---------------- | -----------------: | ------------------: | -----------------: |
| esbuild relative |   229,733 / 75,055 |   331,431 / 117,218 |   282,276 / 93,130 |
| Terser relative  |   223,571 / 69,851 |   324,547 / 111,116 |   274,895 / 85,969 |
| Terser automatic |   223,572 / 69,852 |   324,548 / 111,117 |   274,897 / 85,972 |

Both candidates passed the enforced temporary gate and fit the original budgets.

## 3. Establish runtime equivalence

Behavior · T11, T12a–T12c, T13–T15. After T05, cite [existing verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7984626184) where the relevant artifacts, fixture and conditions match. Check build settings separately. For any mismatch, explain it and repeat only the affected coverage.

- [x] T11 `[network]` Confirm a single initial widget script, no Home code or release request, no parser on empty discussions and deferred Markdown on formatted content. Check API destinations in both modes. **AC2, AC4**
- [x] T12a `[runtime]` Cover signed-out startup, owner sign-in, guest posting, Markdown, immediate Reply typing and cancellation in both modes. **AC4**
- [x] T12b `[Home]` Verify F31 creates two distinct IDs for one title and embeds the second without changing the first. Verify F32 defaults to Both states / Oldest posted and preserves a chosen filter on return. **AC4**
- [x] T12c `[moderation]` Unpublish and republish. Verify a separate anonymous reader loses and regains the comment without receiving the private reason in the response or UI. **AC4**
- [x] T13 `[CSP]` Compare the [HTTPS matrix](../CSP_TESTING.md#baseline-matrix) by profile, including the partitioned session. Confirm ten passes and account for each of the five known gaps. Run `yarn run test:csp` if fixture or build equivalence cannot be established. Block on new violations or regressions. **AC4**
- [x] T14 `[timing]` Verify the [paired diagnostic](../PERFORMANCE.md#compare-production-revisions) covers ten alternating pairs each for empty and 20-comment topics. Report medians and ranges for readable text, Markdown, Reply, host blocking and traffic. Confirm typing and compare slowdowns with same-build variability. **AC6**
- [x] T15 `[publisher]` Link the [three-way pilot](https://github.com/rendall/simple-comment/issues/530#issuecomment-7972351776), [30-round analysis](https://github.com/rendall/simple-comment/issues/530#issuecomment-7972903726) and applied-throttling results. Account for individual metrics, score, bytes, requests, ranges, paired changes, LCP element and settings. Reuse matching reports. Repeat only an invalidated comparison. Keep timing controls and applied throttling distinct from simulated results. **AC7**

**Reused evidence.** Verified all 227 archived checksums, publisher fixture, both runtime sets and the HTTPS CSP build at the recorded synthetic origin. Rechecked the saved assertions for network, typing, paired diagnostics and CSP. The linked local behavior and timing results apply unchanged. Ten CSP profiles passed. The same five profiles restricted inline style elements, style attributes, data images or combinations of those. The eight write scenarios passed. No new Lighthouse runs. Hosted confirmation remains open.

## 4. Review and hand off one candidate

Mechanical · T16, T17a–T17b, T18a–T18b, T19–T21. Follow the plan’s decision and handoff sequence.

- [x] T16 `[CI]` Run `yarn run ci:local` on the implementation before opening the PR. Resolve failures or record a specific blocker. **Decision and handoff**
- [x] T17a `[PR]` Open a focused PR against the #533 branch with the diff, evidence, limitations and remaining checks. **AC1–AC7**
- [x] T17b `[review]` Obtain independent review and resolve findings. Record checks on the final revision. Identify unavailable runs, including any excluded by branch targeting. **AC1–AC7**
- [x] T18a `[report]` Present measured savings, build cost, limitations, links to raw evidence and any gaps on #530. Escalate unresolved material regressions or inconclusive required checks. On failure retain esbuild. **AC1–AC7**
- [x] T18b `[decision]` Recommend restoring all four original limits only after successful review and verification. Record explicit maintainer decisions before adoption or a budget edit. **AC1–AC7, Decision and handoff**
- [x] T19 `[staging]` Coordinate one reviewed candidate with the [staging assignment](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669). Preserve `9bb18d8` until slot release and authorized handoff. Record the candidate revision, tree, Netlify deploy ID and immutable URL. **Decision and handoff**
- [x] T20 `[acceptance]` Record maintainer and PM confirmation of the built widget and Home together with [F31 and F32](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384). Preserve #537 and #530 evidence. Track outstanding checks on #530 and leave #533 unmerged pending release approval. **AC4, Decision and handoff**
- [x] T21 `[governance]` After acceptance or explicit disposition, archive both documents together in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark this item complete in the archived copy. **Decision and handoff**

**Local verification.** `yarn run ci:local` passed on the implementation with 55 tooling, 10 environment, 1,235 backend, 369 frontend unit and 256 component tests. The existing MongoDB dynamic dependency warning remains. Independent review of the diff and evidence found no blockers. [PR #560](https://github.com/rendall/simple-comment/pull/560) targets #533. The [review report](https://github.com/rendall/simple-comment/issues/530#issuecomment-7986365915) records the reviewed revision, preview checks and GitHub Actions branch restriction.

**Decision · 23 December 2026.** The maintainer and PM [approved Terser 5.51.4 and restoration of all four original budgets](https://github.com/rendall/simple-comment/issues/530#issuecomment-7987737599). With the original gate restored, local CI passed all 55 build checks and 1,870 tests. Fresh relative and automatic builds each matched all 30 reviewed runtime files. The gate rejected the previous esbuild output for initial raw, initial gzip and combined gzip. The [performance record](../PERFORMANCE.md#production-javascript-minification-on-533) preserves the rationale and research follow-ups. Track the final integration checks, staging assignment and confirmation on [#530](https://github.com/rendall/simple-comment/issues/530).
