# Widget initialization plan and checklist

[Browser coverage #488](https://github.com/rendall/simple-comment/issues/488) · [Initialization fix #486](https://github.com/rendall/simple-comment/issues/486)

**Status** — Accepted and archived. The maintainer approved the [test-first plan and checklist at d607d0d](https://github.com/rendall/simple-comment/blob/d607d0d6f2245d3253b674e0fbb6966f0dbe17de/docs/plans/widget-initialization-checklist.md) in the implementation conversation. The two issues were reviewed in sequence for combined delivery.

## Plan

The [widget entry point](../../src/simple-comment.ts) chooses its container when the module runs, waits only for `DOMContentLoaded` and mounts on every manual call. A later placeholder can be missed, a late module can wait forever and two startup paths can create duplicate discussions. Source inspection established these risks. Record actual browser outcomes before changing the widget.

### Acceptance criteria

- **AC1 — Timing.** The ordinary three-element embed starts once from the head or body. Late loading works after `DOMContentLoaded` and after page load. Hosts can still configure the widget in a following module before automatic startup. The browser can report `interactive` on either side of `DOMContentLoaded`.
- **AC2 — Placement and identity.** At mount time use the explicit element, otherwise the current `#simple-comment`, otherwise `document.body`. Preserve the existing discussion ID and title defaults and overrides.
- **AC3 — Control.** Cancellation suppresses automatic work. Explicit mounting still works. Each element accepts one successful mount. Repeated attempts leave it intact and independent elements can host different discussions.
- **AC4 — Cost and compatibility.** Preserve public functions, sessions, styling, deferred Markdown, one initial widget JavaScript request and all four [asset budgets](../../scripts/embed-asset-budgets.json). Preserve ordinary startup performance.
- **AC5 — Evidence.** Exercise real production bundles with repeatable Cypress tests. Compare the same cases before and after the fix and report limitations.

Use one shared mount path with a small per-element guard and a one-shot automatic trigger. Choose the simplest readiness mechanism supported by the baseline. Keep the existing embed, dependencies and API. Exclude automatic CSS or placeholder insertion ([#483](https://github.com/rendall/simple-comment/issues/483)), polling, persistent observers, SPA lifecycle management and authentication changes.

## Executable checklist

Record evidence beside each item or link to a revision-specific report. A reproduced defect completes a baseline observation only. Leave unverified work open.

### Establish the baseline · mechanical · B01–B02

Goal — Make the two builds comparable and keep all browser writes local.

- [x] B01 `[build]` Record checklist approval. Start `test-widget-initialization` from current master with only the planning document added. Record the master SHA and clean working tree. Save an untouched production build and asset report using the [production procedure](../PERFORMANCE.md#production-asset-report). Record Node, Yarn, lockfile, build flags and API URL. Verify the initial JS inventory. AC4, AC5.
- [x] B02 `[browser]` Confirm the existing [generic specs](../../cypress/e2e/generic) for basic startup, embed options, manual loading and Markdown pass against that build. Record the browser and version, commands and any pre-existing failures. Use local hosts, synthetic data and intercepted API requests. AC1–AC5.

**Baseline evidence.** The clean branch at `d607d0d` differed from [master `8689205`](https://github.com/rendall/simple-comment/commit/8689205daac59783a3e9ca7d3de6ef8cd8c70bfc) only by this document. Saved the unmodified production build on Debian 13.6 x64 using Node 24.23.0, Yarn 1.22.22, Vite 6.4.5 and frozen `yarn.lock` (SHA-256 `290748f559e3194dc9a2e1302d70b0fd47f8ee5a959c75ed2efb2483002355de`). Used `CI=true TZ=UTC NODE_ENV=production SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend --mode production` and Vite preview on localhost port 5000. The entry was `js/simple-comment.js` with deferred Markdown. Initial JS/CSS measured 223,431 raw and 71,748 gzip bytes. Combined totals were 325,129 and 113,911 bytes. All four passed. Cypress 15.21.2 on headless Electron 138 passed all eight [companion tests](../CYPRESS.md#widget-initialization) with intercepted responses.

### Capture the contract in #488 · behavior · T01–T09

Goal — Expose defects on unchanged application code and protect working configurations.

- [x] T01 `[Cypress]` Add `cypress/e2e/generic/widget-initialization.cy.js` and reuse existing host fixtures where possible. Use isolated HTML fixtures loading the built stylesheet and `/js/simple-comment.js`. Capture event order and ready state around evaluation and mount. Assert the target, instance count and verification/topic request destinations and counts at the relevant milestones. Use controlled events and responses without sleeps. Keep fixtures separate from Service Home. Confirm traffic stays local. AC4, AC5.
- [x] T02 `[Cypress]` Exercise head and end-of-body scripts. Assert one widget in the placeholder, the default discussion and one initial widget script. Include a host without a placeholder to verify the existing body fallback. AC1, AC2, AC4.
- [x] T03 `[Cypress]` During `interactive` before `DOMContentLoaded`, insert the placeholder after module evaluation. Confirm it receives the widget instead of the body. AC1, AC2.
- [x] T04 `[Cypress]` Before `DOMContentLoaded`, configure a custom target and title with `setSimpleCommentOptions` and override the discussion with `setSimpleCommentDiscussion`. Verify only the intended target and topic are used. Assert the supplied title in a stubbed topic creation request. AC1, AC2.
- [x] T05 `[Cypress]` Load the module after `DOMContentLoaded` while the page is still `interactive` and separately insert it after `load`. Prove both event orders in the fixture. Assert one automatic mount in each case without replaying browser events. AC1.
- [x] T06 `[Cypress]` Set `cancel: true` in the following module. Through page load assert zero instances and zero widget API requests. Call `loadSimpleComment` deliberately and verify one working discussion. AC1, AC3.
- [x] T07 `[Cypress]` Cover duplicate inclusion of the same script URL, repeated manual calls and manual startup before automatic startup. Check after both paths have run that the original instance remains, with no duplicate verification or topic requests. AC3, AC4.
- [x] T08 `[Cypress]` Mount different discussions into two distinct elements. Assert both independently display the intended content and remain usable. Reuse `comment-markdown-loading.cy.js` for deferred loading. AC2–AC4.
- [x] T09 `[evidence]` Document setup and the focused `yarn run test:cypress --spec cypress/e2e/generic/widget-initialization.cy.js` command and any reused specs in [the Cypress guide](../CYPRESS.md). Run T02–T08 on the baseline with the production bundle unchanged. Record expected and actual results per case, including passes. Separate fixture errors from product defects. Commit the tests and evidence before changing application code. AC5.

**Baseline observations.** On the saved master build, the [focused command](../CYPRESS.md#widget-initialization) with default timeouts returned exit 5. Six passed and five failed. The failures below reproduce widget defects. The tests remain enabled. During fixture development, scoping the text assertion to the rendered paragraph fixed Cypress body selection and whitespace from the Markdown wrapper.

| Case | Master result |
| --- | --- |
| T02 head, body, missing placeholder | All three passed. One initial script in each ordinary placement. |
| T03 following module adds placeholder | Failed. The widget mounted outside the new placeholder. |
| T04 options, target, ID and title | Passed. The stubbed creation request used the configured title. |
| T05 after DOM readiness, after page load | Both failed. The script evaluated in the intended state but no widget mounted. |
| T06/T08 cancellation and independent mounts | Passed. No initial requests, then two discussions and independent drafts. |
| T07 same URL included twice | Passed. The browser reused the module. |
| T07 manual then automatic, automatic then manual | Both failed. Each produced two widgets in one container. |

### Correct startup in #486 · behavior · C01–C03

Goal — Branch `fix-widget-initialization` from the recorded T09 commit. Keep production changes separate from test authoring.

- [x] C01 `[widget]` Resolve the target in `loadSimpleComment` in [src/simple-comment.ts](../../src/simple-comment.ts) using AC2 precedence. Preserve option merging and the public setters. Verify T02–T04 and T08.
- [x] C02 `[widget]` Route early and late automatic startup through one cancellable, one-shot path. Preserve the pre-event configuration window. Do not infer event delivery from `interactive` alone. AC1, AC3. Verify T02–T07.
- [x] C03 `[widget]` Guard automatic and manual mounts by element identity. A failed mount must allow a retry. Verify T06–T08 and review the failure path for a stale guard. AC3, AC4.

**Implementation evidence.** Branched from [T09 at `1400cf7`](https://github.com/rendall/simple-comment/commit/1400cf779ab7b57eb52b9639f1d2b2fb725c9171). All eleven focused and eight companion cases passed with the same tests and browser. The shared mount path reserves the resolved element before calling Svelte. On failure it releases the reservation and rethrows the original exception. It commits options only on success. The automatic trigger checks navigation timing for late modules. If no usable timestamp exists, page load covers a missed readiness event. The first event removes both listeners even on cancellation.

### Demonstrate the correction · behavior · V01–V03

Goal — Establish the corrected behavior and quantify the startup cost.

- [x] V01 `[browser]` Repeat the T09 runs on the candidate with the same fixtures, browser and assertions. Record the test commit, both production SHAs and results side by side. Require all supported cases to pass. If a test assumption needs correction, explain it and repeat both sides. No skips or relaxed assertions. AC1–AC5.
- [x] V02 `[regression]` Run the full `yarn run test:cypress` suite per the [development guide](../DEVELOPMENT.md#contributor-quick-start-canonical). Confirm existing login, guest, styling and Markdown behavior and inspect the host for unintended DOM changes. Record failures or blocked checks explicitly. AC3–AC5.
- [x] V03 `[performance]` Match B01 inputs. Compare raw and gzip initial and combined sizes, run `yarn --silent run perf:assets dist --check-budget` and confirm one initial JS request. Run [paired browser diagnostics](../PERFORMANCE.md#compare-production-revisions) on empty and small discussions. Record conditions, request counts, topic start, reader timings and spread. Investigate material regressions or inconclusive results before claiming acceptance. AC4, AC5.

#### Browser results

[Application revision `28665ce`](https://github.com/rendall/simple-comment/commit/28665ce67c15606eb0713e92fc578f96695adc73) used the same Cypress specs as [test revision `1400cf7`](https://github.com/rendall/simple-comment/commit/1400cf779ab7b57eb52b9639f1d2b2fb725c9171) on [master `8689205`](https://github.com/rendall/simple-comment/commit/8689205daac59783a3e9ca7d3de6ef8cd8c70bfc). The focused run and companion specs used Cypress 15.21.2, headless Electron 138 and the default timeouts.

| Check | Master | Candidate |
| --- | --- | --- |
| Head, end of body and body fallback | 3/3 | 3/3 |
| Placeholder inserted by a following module | 0/1 | 1/1 |
| Target, ID and title configured while interactive | 1/1 | 1/1 |
| Late module while interactive and after load | 0/2 | 2/2 |
| Same URL included twice | 1/1 | 1/1 |
| Manual then automatic, automatic then manual | 0/2 | 2/2 |
| Cancelled startup and independent editable drafts | 1/1 | 1/1 |
| Existing companion tests | 8/8 | 8/8 |

The first full run was interrupted after guest flow timeouts. Direct `/verify` requests to the local Netlify CLI also took about five seconds. Running `netlify functions:serve --offline --functions functions --port 9999` brought the same requests down to 2–101 ms. With fresh loopback MongoDB, the prepared indexes, Strict cookies and a harmless matching local terms file, `yarn run test:cypress --env displayNameTerm=orchid-ember-486` passed **73/73 across 23 specs** with no skips or timeout changes. On Chromium 156.0.8078.79 the small fixture had one widget and 20 comments on both revisions. The host heading and paragraph markup and sampled fonts, widths and colors matched. The CSS and deferred Markdown module were byte-identical.

#### Performance and local CI

Matched the B01 production inputs and ran `yarn --silent run perf:assets dist --check-budget`. The cost of the new startup checks and per-element guard was 367 raw and 179 gzip bytes in the entry. All four metrics passed.

| JS and CSS bytes | Master | Candidate | Limit |
| --- | ---: | ---: | ---: |
| Initial raw | 223,431 | 223,798 | 228,000 |
| Initial gzip | 71,748 | 71,927 | 74,000 |
| Combined raw | 325,129 | 325,496 | 332,000 |
| Combined gzip | 113,911 | 114,090 | 117,000 |

Ran the [paired browser procedure](../PERFORMANCE.md#compare-production-revisions) twice against the above revisions with the default ten alternating samples per build and discussion, Chromium 156.0.8078.79 on Debian 13.6 x64, 1280 × 900, fresh contexts, HTTP cache disabled, gzip level 6 and unthrottled loopback. Used `--environment sc486-debian13-loopback --no-sandbox` inside the isolated runner. All 80 samples completed. Both builds made one initial JS request, six total requests for empty discussions and nine for small discussions. Timings are median milliseconds from navigation with min–max in parentheses. The reader frame is the first resolved empty state or readable comment.

| Run | Discussion | Build | Topic request start | Reader frame | Markdown formatted |
| --- | --- | --- | --- | --- | --- |
| 1 | Empty | Master | 69.5 (49.8–133.2) | 124.2 (97.2–213.9) | — |
| 1 | Empty | Candidate | 66.5 (58.9–107.6) | 122.9 (102.7–182.8) | — |
| 1 | 20 comments | Master | 69.9 (47.2–131.6) | 209.1 (158.8–327.2) | 248.6 (165.4–615.9) |
| 1 | 20 comments | Candidate | 64.6 (51.5–134.4) | 246.1 (152.7–287.4) | 246.1 (152.7–287.4) |
| 2 | Empty | Master | 65.3 (56.6–128.3) | 125.6 (109.2–209.5) | — |
| 2 | Empty | Candidate | 67.2 (59.9–105.5) | 122.2 (104.2–176.6) | — |
| 2 | 20 comments | Master | 62.2 (50.7–88.7) | 209.7 (142.7–310.4) | 221.8 (142.7–600.6) |
| 2 | 20 comments | Candidate | 62.1 (44.0–94.7) | 206.6 (135.2–298.7) | 236.3 (135.2–598.9) |

The first run's 37 ms later median reader frame on the small fixture prompted a repeat. The candidate was 3.1 ms earlier on the repeat. Reader and formatted frames coincided in 37 of 40 small visits. The ranges overlap and neither topic start nor reader timing showed a consistent regression. These local runs do not establish a speedup or predict hosted latency.

`yarn run ci:local` passed on the candidate application and test files, including lint, formatting, type checks, production build, budgets, 53 build checks and 10 environment, 1,197 backend, 291 frontend unit and 99 component tests. These results cover the initial implementation. The review correction below followed that run.

#### Review correction on [PR #519](https://github.com/rendall/simple-comment/pull/519)

The maintainer accepted the timing evidence and requested one guard change before integration. Host code wrapping `fetch` can call the loader again while Svelte is mounting. In Cypress against `0f59169`, both automatic and manual startup produced two widgets. A forced insertion failure allowed a retry. With the AC3 reservation in place, all 14 cases passed in Electron 138, including one widget and one set of requests on reentry, the original exception reaching the caller and a successful retry on the same element. These three new cases extend the original eleven.

The correction adds 34 gzip bytes over the reviewed build. Initial bytes are 223,845 raw and 71,961 gzip. Combined bytes are 325,543 raw and 114,124 gzip. All four budgets pass with one initial script. CSS and deferred Markdown still match the baseline.

#### Delivery evidence

The maintainer reviewed #519 and authorized merging after the nested-call correction. [The correction at `0fae295`](https://github.com/rendall/simple-comment/commit/0fae2955fed88ac3d02f7891fc13299bb76f910b) passed all 14 initialization cases. [PR #519](https://github.com/rendall/simple-comment/pull/519) merged into the test branch at `ce9bf4b`. [PR #523](https://github.com/rendall/simple-comment/pull/523) delivers both issues against master.

The [combined code at `1ddbb04`](https://github.com/rendall/simple-comment/commit/1ddbb04678c612ccc56bd9d5136e6fa91afb2a73) incorporates master `7819ad5`, including #517 and #518. Local CI passed 53 build checks and 10 environment, 1,197 backend, 307 frontend unit and 108 component tests. The [four required GitHub jobs](https://github.com/rendall/simple-comment/actions/runs/49905140887) passed. The published diff matched the local changes. Separately, Cypress 15.21.2 on headless Electron 138 passed all 80 tests across 24 specs with no skips, including server errors, guest recovery and the three guard cases. Used the same offline local Functions setup and a fresh disposable MongoDB database.

With the B01 production inputs, initial JS/CSS rose from 224,337 raw and 72,048 gzip bytes on `7819ad5` to 224,751 and 72,230. Combined bytes rose from 326,035 and 114,211 to 326,449 and 114,393. All four budgets passed. The initial script count stayed at one. Stylesheet and deferred Markdown bytes matched the updated base. The maintainer accepted the earlier paired timing evidence. No hosted browser rehearsal was required.

### Review and close out · mechanical · R01–R03

Goal — Keep failing baseline tests off master and preserve both review histories.

- [x] R01 `[review]` Run `yarn run ci:local` before opening the #486 PR against the #488 branch. Verify the fix diff against T09. Link the baseline, passing Cypress evidence and performance comparison. Obtain review before integrating the fix into the test branch. AC1–AC5.
- [x] R02 `[delivery]` Verify the combined revision against current master. Repeat affected checks after reconciliation. Follow [CI parity](../norms/ci-parity.md), run local CI and submit the combined PR against master referencing both issues. Verify its diff and required GitHub checks. Record Cypress separately because the hosted gates do not run it. Leave final merge to the maintainer. Local browser evidence and maintainer review are sufficient for this scope. No hosted deployment rehearsal is planned. AC1–AC5.
- [x] R03 `[governance]` After maintainer acceptance, archive this plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark this item complete in the archived copy. Follow [phase closeout](../norms/implementation.md#phase-closeout).
