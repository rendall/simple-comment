# Widget API origin implementation checklist

[Approved plan](widget-api-origin.md) · [Issue #534](https://github.com/rendall/simple-comment/issues/534) · [Integration target #533](https://github.com/rendall/simple-comment/pull/533)

**Approved.** The maintainer approved the plan on 17 December 2026 and separately approved the checklist as written in the project conversation. Coordinate shared Netlify changes before making them. Keep #533 open. Every AC and R reference below refers to the approved plan. Record evidence with each completed item. Keep blocked items open.

## 1. Select the destination · behavior · B01, T01, C01–C03, T02

Goal — identify the API origin once per application and preserve the operator’s path.

- [x] B01 `[baseline]` Record the source revision, clean working state, Node and Yarn versions, and the existing relative and absolute request destinations. Capture matched production asset reports and widget startup requests before edits. Use the same build inputs in T09. **AC3, AC6.**
- [x] T01 `[unit]` Add table-driven resolver tests under `src/tests/frontend/`. Demonstrate the missing automatic behavior first. Cover `*/.netlify/functions`, `*/api/v1`, a nondefault port, supported local development, existing absolute and page-relative values and missing settings. Reject bare `*`, `*/`, aliases, extra leading or trailing slashes, origin overrides, backslashes, controls, whitespace, query, fragment, dot segments and encoded forms that could alter routing. Assert no request on invalid input. **R1, R2, AC1, AC3.**
- [x] C01 `[configuration]` Implement a shared parser and resolver for `SIMPLE_COMMENT_API_URL` at the frontend boundary. Validate automatic paths before URL normalization. Check HTTPS or supported local transport and exact resolved origin including port. Keep one required setting, no implicit provider path and no fallback. Verify with T01. **AC1, AC3.**
- [x] C02 `[widget]` In `src/simple-comment.ts`, supply the delivered entry’s `import.meta.url` before the first API call. Preserve `getDefaultDiscussionId`, explicit discussion IDs, existing mount timing and public options. Verify with T02 and T06. **AC1, AC2, AC6.**
- [x] C03 `[Home]` In `src/entry/index.ts`, resolve from the Home page origin before mounting Service Home. Keep it independent of the widget entry and prevent invalid configuration from starting authentication. Verify with T02 and T04. **AC1, AC3, AC6.**
- [x] T02 `[build]` Check the delivered default and custom Vite builds, including `vite.default.config.ts`, `vite.config.ts` and the configured versus unconfigured paths in `scripts/build-netlify.mjs`. Verify literal star preservation, unchanged missing-setting handling, explicit CDN/API split and publisher proxy, and independent startup. Exercise two HTTPS origins with paths and ports that make wrong resolution observable. **AC1, AC3, AC6.**

## 2. Apply one request policy · behavior · C04–C06, T03–T04

Goal — cover all authenticated and public API calls after slice 1, including direct Service Home requests.

- [x] C04 `[client]` Apply the resolved base and automatic-only `redirect: "error"` through a shared request path in `src/apiClient.ts`. Preserve existing methods, bodies, credentials, authorization, error handling and redirects for explicit modes. Cover verify, auth, guest, user, topic, comment and moderation operations. Verify with T03 and T05. **AC1, AC3, AC4.**
- [x] C05 `[Home]` Route `getHeldComments` in `src/entry/held-client.ts`, `getTopicPage` in `src/entry/topic-browser.ts` and the manual POST in `src/entry/CreateDiscussion.svelte` through the same policy. Audit remaining first-party API requests. Leave the unrelated public release check alone. Verify with T03 and T06. **AC1, AC4.**
- [x] C06 `[feedback]` Use the existing public error handling in `src/lib/public-error.ts` and the relevant startup or Home views to give actionable guidance for invalid automatic settings. When a network error is ambiguous, suggest checking the exact route and trailing slash without diagnosing a redirect, authentication failure or database fault. Preserve safe messages and private-data cleanup. Verify with T04. **R2, AC3, AC4, AC5.**
- [x] T03 `[client tests]` Exercise both automatic paths and both explicit modes in the request tests, including `src/tests/frontend/held-client.test.ts`, `src/tests/frontend/topic-browser.test.ts` and `src/tests/frontend/components/CreateDiscussion.test.ts`. Verify the destination and request options for each API family and all three direct Home operations. Reuse the auth, held-client, topic-browser and creation suites. Confirm the application never switches destinations on error. **AC1, AC3, AC4.**
- [x] T04 `[browser]` With the built applications, return redirects to another origin, another same-origin path and slash-added or slash-removed URLs. Include a body-preserving redirect on a synthetic write. Verify no follow-up request reaches any redirect target and no fallback occurs. Compare explicit modes with the baseline. Test an ordinary network failure and invalid configuration separately. Check the guidance and confirm no private details appear. **R2, AC3, AC4, AC5.**

## 3. Prove real routing and session behavior · behavior · T05–T07

Goal — exercise the built clients with real handlers after slice 2. Reuse the HTTPS hosts, `startFixture`, `startBackend` and proxy pattern in `scripts/widget-csp/fixture.ts` with disposable data. Keep test-only changes isolated from production handlers.

- [x] T05 `[routing]` Serve both standard and custom public paths in the fixture. Internally map the custom prefix to the existing Functions routes. Exercise verification and a nested moderation write such as `POST /api/v1/comment/{id}/approve` with the reviewed text. Check the public request, handler response and persisted result. Confirm unauthorized writes and restricted first-visit creation fail without persistence or fallback. **AC1, AC3, AC4.**
- [x] T06 `[destinations]` For each automatic path, switch the three-element embed’s two asset URLs between two deployments on a nested publisher page. Capture widget and Home requests including login, guest, reads, writes and logout. Verify exact origin, port and path and zero unintended API traffic. Check both page-derived and explicit discussion identity. **AC1, AC2.**
- [x] T07 `[sessions]` Use the acceptance matrix below with one unchanged build, API host, browser profile and partitioned session configuration. Record server-verified identities after reload, logout and re-verification, with distinguishable synthetic accounts. Record browser versions, prerequisites and actual sharing. Raise mismatches for maintainer review before any change in session policy. **R4, AC2, AC4.**

| Context | Evidence for T07 |
| --- | --- |
| Service Home | Sign in, post in Test, reload and perform a privileged action. Perform a fresh privileged action after the unrelated publisher signs out. Verify Home logout at the end. |
| Same-origin widget | Verify the current Home identity, post and reload. Check the result of signing out and re-establish Home login as needed. |
| Authorized same-site publisher on a different origin | Verify actual sharing on sibling HTTPS hosts. Check posting, reload, logout and Home re-verification. Restore Home login before the cross-site test. |
| Authorized unrelated publisher | Check guest posting where permitted. Sign in independently, post, reload and sign out. Verify the unrelated session ended while Home remained usable. |

## 4. Explain and validate the integration · behavior · C07–C08, T08–T09

Goal — keep installation guidance accurate and demonstrate the widget still meets its contract.

- [x] C07 `[Connect]` Update `embedFor` and related guidance in `src/entry/ServiceHome.svelte` for automatic mode. Derive asset URLs from an established public asset origin without including the API prefix. Preserve the existing temporary-host and uncertain-address safeguards. Verify with T08. **R3, AC5.**
- [x] T08 `[embed]` Extend `src/tests/frontend/components/ServiceHome.test.ts` and reuse existing embed checks. Copy and run both automatic snippets on an external publisher. Confirm CSS and JS load from the expected asset origin and API calls use the configured path. Verify uncertain or temporary hosts receive guidance instead of a misleading production snippet. **AC1, AC5.**
- [x] C08 `[documentation]` Update `docs/CONFIGURATION.md`, `docs/TROUBLESHOOTING.md` and relevant operator guidance. Check examples against T04–T08. Cover quoted shell values, all three modes, module redirects and CDNs, the need for a working route, internal rewrites versus browser redirects including slash normalization, origin permissions, observed session behavior, browser prerequisites and rollback. Keep the new-install default with [#535](https://github.com/rendall/simple-comment/issues/535). **AC2, AC3, AC4, AC5.**
- [x] T09 `[performance]` Compare B01 with equivalent production outputs using `yarn run perf:assets dist --check-budget` and browser traces. Require one initial widget script, deferred Markdown, no discovery request or Home code in widget assets and unchanged budgets. Record raw and compressed deltas. **AC6.**

## 5. Integrate and record acceptance · mechanical · V01–V04, R01

Goal — deliver the approved change to the review branch and preserve evidence through closeout.

- [x] V01 `[verification]` Run `yarn run ci:local` on the full implementation diff, plus the focused browser checks outside that command. Check changed links and examples. Record results, evidence gaps and any limitations by criterion. **AC1, AC2, AC3, AC4, AC5, AC6.**
- [x] V02 `[review]` Open the focused implementation PR against `530-umbrella-complete-service-home-for-10`. Verify the head, base and reviewed diff. Record independent review and applicable hosted checks before feature-branch integration. Revisit the target if #533 closes. Leave #533 unmerged pending separate acceptance. **AC1, AC2, AC3, AC4, AC5, AC6.**
- [x] V03 `[hosted]` After integration and maintainer coordination, rehearse the refreshed #533 preview and another isolated test deployment with `*/.netlify/functions`. Use the explicit temporary embed, authorize exactly `https://gentle-paprenjak-38d0b4.netlify.app` for the rehearsal publisher, and verify page restrictions and `PARTITIONED_COOKIES=true` before testing. Follow the [migration procedure](../MAINTENANCE.md#change-or-roll-back-the-cookie-mode) before any coordinated cookie-mode change. Switch deployments, verify the request hosts, test sign-in, post, reload and sign out. Record deploy IDs and sanitized evidence on #534. **AC1, AC2, AC4, AC5.**
- [x] V04 `[restoration]` Restore temporary embeds and test settings, rebuilding as needed, and confirm the prior test setup works. Follow the established signing-key migration procedure if changing cookie modes. Never restore an old signing secret. Record maintainer acceptance or outstanding work on #534. **AC2, AC5.**
- [x] R01 `[governance]` After final acceptance archive the approved plan and checklist together in `docs/archive/`. Preserve decisions, approval history, evidence and deferrals. Repair affected links and mark this item complete only in the archived copy.

## Local verification record

- **B01, T01–T03, C01–C05.** Started clean at 4336f41 (planning only over #533 at 920fa69). Node 24.23.0, Yarn 1.22.22. Before the change the two explicit cases passed and both automatic cases failed. Chromium sent the literal star path to the publisher under `/nested/article/*/api/v1`. The resolver, transport and Home tests now verify the four destinations, invalid settings before fetch and request options. A source audit found only the independent public release check outside the shared transport. The Netlify wrapper suite covers literal stars and the unconfigured assistant.
- **T02, T06, T08, C02–C03, C07.** In Chromium 156.0.8078.79 on local HTTPS, load Home on each service below. Copy Connect HTML to the same external `/nested/article/` page. Switch only the two asset URLs. Verify both root asset paths return 200. Exercise Home sign-in and logout, then guest posting and logout with the page-derived ID and an explicit `known-article` ID. The first four runs recorded 21 API fetches each. Repeating on 1d86e77 recorded 21, 21, 21 and 23 (two additional topic reads after guest writes). All went to the selected host, port and prefix. No duplicate writes. The fixture used disposable MongoDB and Netlify CLI. Temporary and uncertain hosts have component coverage.
  - Default Vite config, `*/.netlify/functions` on service.one.test:39075 and service.two.test:40017.
  - Adopter Vite config extending defaults with source maps off, `*/api/v1` on service.one.test:39647 and service.two.test:46323.
- **T04, C06.** Intercept built Home and widget fetches in Chromium. Redirect verification to another origin, another path or a slash-added path. Redirect a slash-ended widget topic to its slashless URL. Return a body-preserving 307 on a write. Automatic requests stopped at the original destination. The explicit publisher proxy and separate absolute API followed redirects as before. Connection reset gave route and slash guidance without diagnosing a redirect. A 403 did not disclose private response text. Invalid and missing settings produced startup guidance without API traffic. Loopback HTTP worked and insecure nonlocal automatic origins stopped before fetch. Independent review identified a leading control character and a trailing-dot preview hostname. Both fixes have passing regressions.
- **T05, T07.** [Mixed sessions and routing rehearsal for #500](widget-api-origin-sessions.md) records both paths, the nested writes, denied requests and browser limitations. The existing CSP suite produced 10 passes and its five documented style and image gaps.
- **C08.** [Configuration](../CONFIGURATION.md#choose-an-api-address) and [troubleshooting](../TROUBLESHOOTING.md#the-widget-cannot-load-a-discussion-or-cannot-post) cover routing, observed session sharing, prerequisites and rollback. No installation default changed.
- **T09.** Compared 4336f41 and 1d86e77 using identical production builds with `CI=true`, `TZ=UTC`, `NODE_ENV=production` and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Both passed `yarn run perf:assets dist --check-budget`. Three matched Chromium iterations per scenario and build using `perf:browser` reported six requests for empty and nine for small in every run. One initial script, two API requests (topic and verify), no discovery, Markdown only on small. Source maps show no Home modules in the widget or widget entry in Home.

| JS and CSS bytes | Baseline | Candidate | Change | Limit |
| --- | ---: | ---: | ---: | ---: |
| Initial raw | 224984 | 226095 | +1111 | 228000 |
| Initial gzip | 72293 | 73013 | +720 | 74000 |
| Combined raw | 326682 | 327793 | +1111 | 332000 |
| Combined gzip | 114456 | 115176 | +720 | 117000 |

**V01.** Full `yarn run ci:local` passed on the implementation through faaa763 with MongoDB 8.2.1. All 55 build checks, 10 environment tests, 1,235 backend tests, 369 frontend unit tests and 185 component tests passed. Checked changed local links, anchors, configuration examples and whitespace. The real Netlify wrapper preserved the literal automatic setting in both built entries with synthetic preview configuration. Without configuration it produced only the installation assistant. Independent review found no remaining blocking issues after the T04 fixes.

## Maintainer acceptance

**V02.** [Independent review and verification](https://github.com/rendall/simple-comment/issues/534#issuecomment-7807741001) preceded integration of [#540](https://github.com/rendall/simple-comment/pull/540) into the #533 feature branch at `e834747`.

**V03.** The maintainer accepted the [hosted rehearsal](https://github.com/rendall/simple-comment/issues/534#issuecomment-7813031491). Preview `6b240d17f0c64059b3ad5df9` and branch deploy `6b240eedf66bf3b28a528191` served identical widget JavaScript from that commit. In Chromium, each deployment received all 17 expected API requests during sign-in, posting, reload and sign-out. Both services could read both test comments from shared nonproduction storage. Network traces verified the destination of every request.

**V04.** The temporary embeds existed only in isolated browser contexts. Both contexts were closed and the original published asset references were verified unchanged. The maintainer explicitly chose to retain the three branch overrides through #533 acceptance in place of immediate restoration. Keep `ALLOW_ORIGIN` set to the exact rehearsal publisher, `PARTITIONED_COOKIES=true` and the dedicated nonproduction `JWT_SECRET`. Coordinate their disposition at #533 acceptance. Never reinstate a retired signing key. Production was unchanged.

**R01.** Archived the approved plan, checklist and [session observations](widget-api-origin-sessions.md) together. The [installer handoff](https://github.com/rendall/simple-comment/issues/500#issuecomment-7807561779) remains with #500. New-install defaults remain with #535. Acceptance of #534 does not authorize merging #533.
