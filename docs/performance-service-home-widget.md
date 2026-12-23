# Widget size through the Service Home refinements

22 December 2026 · [#533](https://github.com/rendall/simple-comment/pull/533) · [Accepted walkthrough](https://github.com/rendall/simple-comment/issues/530#issuecomment-7965875324) · [Final budget decision](PERFORMANCE.md#production-javascript-minification-on-533)

**Outcome · 23 December 2026.** The maintainer and PM [adopted Terser and restored all four original budgets](https://github.com/rendall/simple-comment/issues/530#issuecomment-7987737599) after [independent review and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7986365915). The measurements below describe the earlier investigation.

**Recommendation at the time of the review.** Test Vite’s Terser option in a separate build change before raising the permanent limits. The isolated build recovered 5,204 initial gzip bytes and 6,102 combined gzip bytes at the current browser targets. It fit all four prior budgets with room to spare. The median local frontend build took about six seconds longer. No build setting, dependency, product behavior or ceiling changed in this investigation.

## Where the widget stands

All figures are bytes. Initial includes the single startup script and stylesheet. Combined adds the deferred Markdown script once. The [temporary exception](PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533) was in effect when these measurements were taken.

| Metric | Prior limit | Accepted and refined widget | Temporary limit | Temporary room |
| --- | ---: | ---: | ---: | ---: |
| Initial raw | 228,000 | 229,733 | 230,250 | 517 |
| Initial gzip | 74,000 | 75,055 | 75,250 | 195 |
| Combined raw | 332,000 | 331,431 | 332,000 | 569 |
| Combined gzip | 117,000 | 117,218 | 117,500 | 282 |

Returning to the prior limits requires recovering at least **1,733 initial raw**, **1,055 initial gzip** and **218 combined gzip** bytes. Combined raw already fits. Moving code behind a later request alone cannot close the combined gap.

## Growth by revision

The [master reference](https://github.com/rendall/simple-comment/commit/ae790dc) and the pre-Home base produced identical totals. Initial size grew by 4,886 raw bytes (2.2%) and 2,818 gzip bytes (3.9%). The combined figures grew by the same byte counts. The Markdown file was byte-identical across the historical builds at 101,698 raw and 42,163 gzip. Deltas compare adjacent measured revisions along the feature branch.

| Revision | Work | Initial raw | Initial gzip | Δ raw | Δ gzip | Combined raw | Combined gzip |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `640a0db` | Before Service Home | 224,847 | 72,237 | — | — | 326,545 | 114,400 |
| `ec755ff` | #531 Data layer | 224,847 | 72,237 | 0 | 0 | 326,545 | 114,400 |
| `920fa69` | #532 Home workspace | 224,984 | 72,293 | +137 | +56 | 326,682 | 114,456 |
| `e834747` | [#540 API origin](https://github.com/rendall/simple-comment/pull/540) | 226,095 | 73,013 | +1,111 | +720 | 327,793 | 115,176 |
| `04b76c3` | Master synchronization | 226,095 | 73,013 | 0 | 0 | 327,793 | 115,176 |
| `b42c824` | #544 Moderation | 224,384 | 72,957 | −1,711 | −56 | 326,082 | 115,120 |
| `e6652af` | [#545 Replies and confirmations](https://github.com/rendall/simple-comment/pull/545) | 227,180 | 73,977 | +2,796 | +1,020 | 328,878 | 116,140 |
| `602f59f` | #546 Immediate replies | 226,623 | 73,790 | −557 | −187 | 328,321 | 115,953 |
| `7376320` | #547 Verification lifecycle | 226,672 | 73,812 | +49 | +22 | 328,370 | 115,975 |
| `1771bb2` | #552 Password control | 226,859 | 73,886 | +187 | +74 | 328,557 | 116,049 |
| `be154bf` | [#553 Shared discussion](https://github.com/rendall/simple-comment/pull/553) | 229,733 | 75,055 | +2,874 | +1,169 | 331,431 | 117,218 |
| `9bb18d8` | #554 Navigation, accepted | 229,733 | 75,055 | 0 | 0 | 331,431 | 117,218 |
| `bb13433` | [#557 Both states](https://github.com/rendall/simple-comment/pull/557) | 229,733 | 75,055 | 0 | 0 | 331,431 | 117,218 |
| `223e5cf` | [#558 Title-only creation](https://github.com/rendall/simple-comment/pull/558) | 229,733 | 75,055 | 0 | 0 | 331,431 | 117,218 |

### What explains the increases

- **#540.** All 1,111 raw and 720 gzip bytes came from JavaScript. Source maps show the new API base resolver, a smaller API client and shared safe error handling. An automatic path (`*/.netlify/functions`) added just one byte to each total compared with the fixed path at `9bb18d8`. Both build modes include resolver code. Preserve validation, origin isolation, redirect handling and route diagnostics.
- **#545 and #546.** Immediate replies already recovered 557 raw and 187 gzip bytes. The remaining net cost from #544 is 2,239 raw and 833 gzip. JavaScript accounts for 2,044/743 and CSS for 195/90. The largest mapped change is in CommentDisplay, with smaller changes to comment lists and inputs. Keep cancellation, focus, scroll correction and deletion safeguards.
- **#553.** JavaScript added 2,244/1,019 and CSS added 630/150 raw/gzip bytes. Source maps show the shared action icons and publication status, comment controls and draft handling. The two eye components already shipped for the password field. Each appears once in the widget. Removing all icons would overstate the available saving and undermine the approved design.
- **Home separation.** The accepted widget has 212,890/72,188 JS bytes and 16,843/2,867 CSS bytes. Its source map has no Home entries. F32 and F31 kept all three widget files byte-identical. The separate Home entry moved from 282,668/93,090 to 282,662/93,092 to 282,276/93,130. Source maps help locate code. Gzip deltas above are measured across complete files because compression shares context.

## Isolated experiments

Each row changes one choice against `9bb18d8`. These are local size probes. No row constitutes behavioral or hosted acceptance. Savings across rows cannot be added.

| Probe | Initial raw | Initial gzip | Combined raw | Combined gzip | Prior limits met |
| --- | ---: | ---: | ---: | ---: | --- |
| Current esbuild | 229,733 | 75,055 | 331,431 | 117,218 | 1 of 4 |
| Remove duplicate CSS prefixes and three comments | 228,913 | 74,940 | 330,611 | 117,103 | 1 of 4 |
| Explicit UTF-8 output | 229,733 | 75,055 | 331,431 | 117,218 | 1 of 4 |
| Vite Terser, same browser targets | 223,571 | 69,851 | 324,547 | 111,116 | 4 of 4 |
| ES2021 JavaScript target | 226,993 | 74,241 | 327,881 | 116,257 | 3 of 4 |
| ES2022 JavaScript target | 223,537 | 73,280 | 324,081 | 115,175 | 4 of 4 |

### Small changes

1. **Optional style cleanup.** Removing duplicate `-webkit-animation`, `-webkit-transform` and `-webkit-transform-origin` declarations in SkeletonText and three inline CSS comments in SelfDisplay saved 820 raw and 115 gzip bytes. The standard properties remained. Svelte embeds those styles in JS. Check supported WebKit versions and loading visuals first. This leaves 940 initial gzip bytes to recover. Explicitly requesting UTF-8 brought no gain.
2. **Best measured option for a focused trial.** Switch only Vite’s JavaScript minifier to Terser and keep esbuild for CSS. The same change on the automatic path measured 223,572/69,852 initial and 324,548/111,117 combined, giving identical savings. Markdown itself saved 722 raw and 898 gzip. Home also fell to 275,328/85,984 on the fixed path. Terser 5.51.4 is already installed transitively through Webpack. A deliberate build dependency and review would avoid depending on hoisting. There is no new browser dependency.

Before adopting the minifier, verify reproducible installs, notices and source maps, the single initial script and separate Home graph, both API modes, signed-out startup and first Markdown rendering, CSP, and the affected sign-in, reply and moderation paths. Use the existing browser timing fixtures to compare startup and first interaction. Recheck both asset groups. If these pass, restore the prior limits. Otherwise bring the residual measured gap to the maintainer before release.

### Larger product or architecture decisions

- **Browser support.** ES2021 still misses the original initial gzip limit by 241 bytes. ES2022 fits, but changes the syntax older publishers’ browsers must parse. Keep the current targets unless the project makes an independent compatibility decision.
- **Splitting or replacing shared code.** Svelte and XState are the largest mapped libraries in the entry. Moving authentication or moderation behind another request could slow first use and complicate session, draft and focus handling. Deferred bytes still count. Do not introduce a second startup request, rewrite state ownership or weaken the API resolver for this gap. Consider deeper work only with separate usage and timing evidence.

## Reproduction and limits

Follow the [production asset report](PERFORMANCE.md#production-asset-report) on isolated copies of the revisions above. The builds used Debian 13.6 x86-64, Node 24.23.0, Yarn 1.22.22, Vite 6.4.5, production mode, CI enabled, UTC and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Matching frozen lockfiles shared an installed dependency tree. Older revisions used their own frozen lockfile. The reporter was identical across builds. It used zlib `1.3.2.1-motley-9f9f52c` at gzip level 6 per file, with no additional host preloads.

For the probes, use separate copies of the accepted source. Set `build.minify` to `terser` with `build.cssMinify` set to `esbuild`, or vary only `build.target` with `build.cssTarget` held at Vite’s current modules list. The encoding probe set `esbuild.charset` to `utf8`. Repeated frontend builds ran in the order current, Terser, Terser, current, current, Terser. The three current runs took 9.57, 13.10 and 8.00 seconds. Terser took 17.63, 14.60 and 15.65 seconds. All six reports matched their respective original byte counts. These wall times include both frontend graphs and reflect one local machine. They do not measure Netlify duration, browser speed or network transfer.
