# Configured-service landing page checklist

Source plan: [Configured-service landing page](configured-service-landing-page.md) · [Approved revision](https://github.com/rendall/simple-comment/blob/4852a222b1ecedca97bb23e17cc125621193ac8a/docs/plans/configured-service-landing-page.md) · [#466](https://github.com/rendall/simple-comment/issues/466)

**Status** · Accepted and archived on December 16, 2026 · Approved for implementation on December 15, 2026

The maintainer approved [the revised checklist](https://github.com/rendall/simple-comment/blob/5377c378cf8be687eac52fff4ef8fe33873e529e/docs/plans/configured-service-landing-page-checklist.md) in the implementation thread. Continue on `plan-service-home` under [the implementation conventions](../norms/implementation.md). Work in slice order, one item per commit. Prepare a focused check before changing behavior. Each “Verify with” reference points to the evidence for that change.

**Amendment** · December 15, 2026. The maintainer authorized C16 and T14 in the PR #485 performance handoff. T10 records the original regression. Preserve that evidence and all outstanding acceptance work.

**Scope** · Use the existing authentication service and ordinary commenting stack. The signed-in home requires administrator or owner access. The topic follows normal discussion policy. No new endpoint, collection, model, composer, retrieval limit, authentication system, routing framework or topic restrictions. The referring website is a possible subject for later design work. Preserve existing referrer checks. If reuse fails an approved criterion, document the failing case and review the smallest remedy before expanding scope.

**File references** · `ServiceHome.svelte` below means the administrative component at `src/entry/ServiceHome.svelte`. Component tests belong in `src/tests/frontend/components/ServiceHome.test.ts`. Browser spec names below are relative to `cypress/e2e/generic/` and end in `.cy.js`. Reuse the current Vitest, Jest, Cypress and script fixtures.

## Baseline and widget coverage

- [x] T01 `[performance]` Record the pre-change production widget report and initial and deferred browser requests from the plan-only branch. Build with the Node version in `.nvmrc`. Compare the same public API setting and existing `/cypress/configured-discussion-host.html` page before and after. Save the base SHA and `yarn run perf:assets dist --check-budget` result for T10.
  - Trace:
    - “Compare production widget imports and requests with the baseline” (Validation Strategy)
  - Evidence — 5377c37, Node 24.23.0, relative API. Initial JS/CSS 221,446 raw and 70,939 gzip bytes. With Markdown 323,144 raw and 113,102 gzip. Chromium loaded the configured host, one widget JS, CSS, four local fonts, verify and topic calls, and one deferred Markdown module.

- [x] C01 `[browser tests]` Isolate the existing widget visits using a Cypress-only HTML fixture at `cypress/fixtures/widget-host.html`. Use a scoped document intercept for the affected specs so the real widget still auto-mounts at the expected URL and honors explicit topic selection. Keep the fixture out of published assets. Leave actual home visits unmocked.
  - Affected specs — `auth-draft-dismissal`, `authenticated-reply`, `auto-login`, `basic`, `comment-markdown-loading`, `comment-markdown`, `delete`, `edit`, `error-recovery`, `input-validation`, `login`, `logout`, `manual-hold`, `public-comment`, `reply`, `rtl` and `signup`.
  - Depends on: T01.
  - Verify with T02 and T09.
  - Trace:
    - “expectations that use `/` as a widget host to a test fixture.” (Validation Strategy)
    - “Retain topic selection and auto-mount coverage.” (Validation Strategy)

- [x] C02 `[smoke]` Move the `#simple-comment` host assertion in `scripts/smoke-frontend-embed.sh` to the widget fixture. Keep the served index entry, public asset and former secondary page checks. Validate the real widget’s API requests in Cypress if shared compiled modules move an API string out of the entry file.
  - Depends on: C01.
  - Verify with T02 and T09.
  - Trace:
    - “expectations that use `/` as a widget host to a test fixture.” (Validation Strategy)
    - “Preserve widget auto-mounting, public URLs, fonts, deferred Markdown, the former secondary page” (Build and installation boundaries)

- [x] T02 `[regression]` Before replacing the root, run `bash scripts/smoke-frontend-embed.sh dist` and the affected Cypress specs against the built site. Check the real default discussion ID and explicit topic selection, including the independent configured-host case in `basic.cy.js`. Record results for comparison with T09.
  - Depends on: C02.
  - Trace:
    - “Retain topic selection and auto-mount coverage.” (Validation Strategy)
  - Evidence — Smoke passed with a temporary loopback interface shim for the sandbox. Cypress 15.21.2 executable unavailable (download HTTP 403). Chromium 143 independently verified the fixture’s default URL slug, explicit topic, configured host, real auto-mount and Markdown rendering. The subsequent Cypress run is recorded in T09.

## Entrance and session

- [x] C03 `[frontend]` Mount `ServiceHome.svelte` from `src/entry/index.ts` in the existing `src/entry/index.html` entry. Replace the showcase metadata, public auto-start and `demo-layout.ts` wiring with the Simple Comment name, logo, established colors and local typography, a short service description, neutral loading state and [official website](https://simplecomment.org/) link. Keep imports one-way from home to shared components.
  - Depends on: T02.
  - Verify with T03, T07, T09 and T10.
  - Trace:
    - “Keep the Simple Comment name, logo, colors, local typography” (The configured entrance)
    - “The configured root opens the entrance without loading or creating a discussion until an authorized user opens Test.” (Acceptance Criteria)

- [x] C04 `[session]` Gate `ServiceHome.svelte` with one `createAuthService` from `src/lib/auth-service.ts`. Call `init()` once without an initial user. For a retry, run a fresh check through the same `verifyCurrentUser` → `verifySelf` flow. `runOperation` rejects a second `init()` on a started instance. Make the smallest change needed to reuse the existing verification and operation guards.
  - In `src/apiClient.ts`, retain `resolveBody`’s HTTP error handling. Require a successful `GET /verify` with a nonempty user ID and a finite, unexpired `exp` in seconds. In `getSelf`, check the profile request succeeded and returned a well-formed matching identity before accepting its body. A type assertion alone cannot verify the result.
  - Grant access only while the claim is still valid and the matching profile confirms administrator (2) or owner (3). Keep the privilege gate in the home. Preserve normal widget access for lower roles. Distinguish signed out, signed in without access and verification failure with retry. Never trust a cached profile or a URL parameter for access or the API destination.
  - Depends on: C03.
  - Verify with T03 and T07.
  - Trace:
    - “Only a successful verification and matching administrator or owner profile open the home.” (One existing session)
    - “A stored profile, public user lookup or URL alone cannot establish access.” (One existing session)

- [x] C05 `[session]` Wire the labeled username and password form in `ServiceHome.svelte` to the same service’s `login()`. Use `InputField.svelte` and `PasswordInput.svelte` in `src/components/low-level/`. Offer **Sign in** and a clear retry on bad credentials. Leave guest access and registration on client websites.
  - Depends on: C04.
  - Verify with T03 and T07.
  - Trace:
    - “Use the existing `InputField` and `PasswordInput` components for the two-field form.” (One existing session)
    - “Give invalid credentials a clear retry message.” (One existing session)

- [x] C06 `[session]` Connect **Sign out** in both authorized and denied states in `ServiceHome.svelte` to the existing `logout()`. Hide the home immediately, offer retry on failure and allow another account to sign in after success.
  - Depends on: C04.
  - Verify with T03 and T07.
  - Trace:
    - “If sign-out fails, keep the administrative view hidden and offer retry.” (One existing session)
    - “Guests, ordinary users and moderators can sign out of a denied session.” (One existing session)

- [x] C07 `[session]` Invalidate the previous viewer’s state in `ServiceHome.svelte` on sign-out, expiry or observed account or role change. Reuse the viewer revision pattern in `src/components/SimpleComment.svelte` and tear down obsolete subscriptions and views. On tab or browser history return, use C04’s fresh check through the same service. Do not call `init()` again or start a second authentication flow. Ignore superseded results. If needed, pass `exp` from the existing `verifySelf` callback in `src/lib/auth-service.ts` to the home. Preserve the API contract and both cookie modes.
  - Depends on: C04 and C06.
  - Verify with T03, T04 and T07.
  - Trace:
    - “Recheck the session on return from browser history or a different tab.” (One existing session)
    - “Use the existing viewer revision and component teardown behavior to discard late results.” (One existing session)
    - “If needed, pass that value through the same verification flow for the home’s expiry check.” (One existing session)

- [x] T03 `[components]` Exercise the access decision in `ServiceHome.test.ts` and the real verification path in `src/tests/frontend/auth-service.transport.test.ts`. Cover neutral startup without topic requests, first owner login, existing sessions, all role outcomes, bad credentials, failed logout, expiry and delayed results after account changes.
  - Deny entry for a malformed or expired claim, including expiry during the profile request. Test an unsuccessful profile response whose body claims administrator privileges, a malformed 200 response (HTML, null or missing required fields), a mismatched ID and insufficient privileges. No failure may expose administrative controls or start a discussion request.
  - Prove retry after a failed check, tab return and history restoration each issue a new `/verify` request and fetch the matching profile on success. Exercise recovery and a changed or revoked session. Keep the one-time initialization behavior and existing widget auth tests passing.
  - Depends on: C05 and C07.
  - Trace:
    - “Check role decisions, invalid credentials, mismatched profiles, verification errors, expiry, sign-out failure and late results after a viewer change.” (Validation Strategy)
  - Evidence — 97 auth-service unit tests and 14 service home component cases passed, including repeated verification and rejection of expired, malformed and unsuccessful responses.

## Test your installation

- [x] C08 `[frontend]` Add in-page navigation in `ServiceHome.svelte` for **Test your installation**, **Connect your website**, **Help and documentation** and return home. Resolve `#test` only after successful verification. Ignore `?topicId` and preserve the ordinary widget’s topic selection on client sites.
  - Depends on: T03.
  - Verify with T04 and T07.
  - Trace:
    - “Use simple in-page navigation and a way home.” (The configured entrance)
    - “Neither a fragment nor `?topicId` can grant access or select a different discussion.” (The configured entrance)

- [x] C09 `[discussion]` Render `src/components/DiscussionDisplay.svelte` only inside the authorized Test view in `ServiceHome.svelte`. Use the widget stylesheet and `.simple-comment` wrapper. Supply the existing service, current user, viewer revision and getter, ID `simple-comment-installation-test` and title “Test your installation”. Let the component load or create the topic normally. Leave stored records and settings intact. Place this exact notice above the composer on every visit.
  - **Approved text** — This is a regular Simple Comment discussion. By default, anyone can read it, and posts may trigger email notifications. Try posting “Hello, world!” Please don't include sensitive information.
  - Depends on: C08.
  - Verify with T04, T05, T07 and R02.
  - Trace:
    - “Display this guidance above the existing composer whenever Test opens.” (Test your installation)
    - “This keeps the existing composer, thread, replies, editing, deletion, moderation and loading behavior.” (Test your installation)
    - “Reuse an existing topic at that ID without replacing its records or changing its settings.” (Test your installation)

- [x] T04 `[components]` Verify the Test lifecycle in `ServiceHome.test.ts`. Check the exact visible notice and its order, single session, fixed ID, initial missing-topic creation and reuse on return. Verify that leaving Test unmounts the discussion and losing access clears drafts and privileged data. Late responses must not restore the former viewer’s controls or data.
  - Depends on: C09.
  - Trace:
    - “Confirm the warning precedes the composer. Opening Test must reuse the signed-in session.” (Validation Strategy)
    - “Expired sessions and late responses cannot restore privileged controls or data.” (Acceptance Criteria)
  - Evidence — 16 home component cases passed, including topic creation, navigation, exact notice and stale reads.

- [x] T05 `[API parity]` Compare the fixed ID with an ordinary control topic through `src/functions/topic.ts` and `src/functions/comment.ts` on disposable MongoDB. Reuse the Jest setup in `src/tests/backend/comment.moderation.test.ts` for any missing cases. Check public listing and direct reads under the default policy, authenticated posts and replies, author edits and deletion, rejected edits by others and role-based moderation. Compare statuses and visible fields. Confirm parent links and unrelated records in `comments`.
  - Depends on: C09.
  - Trace:
    - “On disposable MongoDB, compare equivalent requests against Test and a normal topic using the existing handlers.” (Validation Strategy)
    - “Verify the same policy outcomes and field visibility for both topics.” (Validation Strategy)
  - Evidence — 53 moderation tests passed against disposable MongoDB 7.0.24. Both IDs allowed the same reads, replies, author updates and moderation, and rejected unauthorized changes. The 8.2.1 binary could not initialize its CPU allocator in this environment.

## Connect and help

- [x] C10 `[embed]` Present the three-element embed in `ServiceHome.svelte` using the HTTPS origin of the configured absolute `SIMPLE_COMMENT_API_URL`. Match `renderEmbed` in `src/deployment-pages/installation-assistant/assistant.js`. Explain placement of the stylesheet, container and module. For a relative or uncertain address, direct the installer to configuration guidance without guessing a production host.
  - Depends on: C08.
  - Verify with T06 and T13.
  - Trace:
    - “Use the HTTPS origin of the standard absolute `SIMPLE_COMMENT_API_URL`.” (Connect and help)
    - “Never silently substitute localhost or a preview address.” (Connect and help)

- [x] C11 `[embed]` Make the generated HTML in `ServiceHome.svelte` copyable. Follow the assistant’s `bindCopy` behavior with manual selection if clipboard access fails. Avoid importing the assistant’s page initialization into the home.
  - Depends on: C10.
  - Verify with T06.
  - Trace:
    - “Offer copy and manual selection.” (Connect and help)

- [x] C12 `[help]` Link `ServiceHome.svelte` to version-appropriate installation, configuration and recovery guidance, including exact origins, referrers and session mode for Connect. Use working documentation links until #447 provides hosted help. Keep recovery reachable without sign-in or a working API.
  - Depends on: C08.
  - Verify with T06 and T07.
  - Trace:
    - “Keep help and recovery available even when signed out or the API is unavailable.” (Connect and help)
    - “Reuse its embed contract and link to guidance on exact origins, referrers and session mode.” (Dependencies and conflicts)

- [x] T06 `[components]` Verify Connect and help in `ServiceHome.test.ts`. Compare copied and manually selected HTML with the assistant’s output for the same production address. Check relative, local and preview guidance. Confirm that documentation and recovery links resolve when signed out or verification fails.
  - Depends on: C11 and C12.
  - Trace:
    - “Compare copied HTML with the assistant for the same production address.” (Validation Strategy)
    - “Help links work without a session.” (Acceptance Criteria)
  - Evidence — 22 home component cases passed. The copy and manual selection contain the three expected elements. Invalid deployment addresses show configuration help.

- [x] T07 `[browser]` Exercise the actual root in `service-home.cy.js`, outside the widget fixture. Check keyboard navigation, focus, errors and narrow and desktop layouts. Verify that only an authorized visit to Test loads its topic, the approved warning precedes posting and a hard reload of Test fetches the saved post and reply. Cover denied access, sign-out, tab and history return and account changes.
  - Depends on: T04 and T06.
  - Trace:
    - “Test the new root separately, including keyboard use, mobile layout, hard reload, history navigation and account changes.” (Validation Strategy)
    - “Owners and administrators can sign in, reach all three destinations and sign out.” (Acceptance Criteria)
  - Evidence — Chromium 143 at 1140 and 375 px against locally built Functions and disposable MongoDB. Checked credential retry, keyboard navigation, all three panels, topic create, saved post and reply IDs after reload, back navigation and logout. Component tests cover denied sessions and tab changes. T09 records the later Cypress results.

## Installation handoff

- [x] C13 `[assistant]` Change only the final handoff paragraph of `src/deployment-pages/installation-assistant/index.html`. Direct the owner to **Sign in → Test your installation**, post a harmless comment and reload before connecting their website. Preserve the existing owner credentials guidance.
  - Depends on: C09.
  - Verify with T08.
  - Trace:
    - “to the final handoff directing owners to **Sign in → Test your installation**.” (Build and installation boundaries)

- [x] T08 `[deployment]` Run `node scripts/build-netlify.mjs` with configured, empty and configured settings in an isolated checkout using a disposable database. Verify the configured validation and preparation sequence, the assistant-only output with no Functions or stale service assets, and the return to the entrance. Check the static assistant locally, including settings, session recommendations and both copy actions. Run `node --test scripts/build-netlify.test.mjs scripts/installation-assistant.test.mjs`.
  - Depends on: C13.
  - Trace:
    - “Exercise the real launcher with configured, empty and configured settings in sequence.” (Validation Strategy)
    - “Preserve local inspection, configuration, session recommendations and both copy actions.” (Build and installation boundaries)
  - Evidence — Two configured production-context builds each ran setup once. The empty build between them matched the standalone assistant directory exactly with zero Functions. All 40 launcher and assistant tests passed. Chromium verified local cross-site recommendation, settings copy, embed copy and final handoff.

- [x] C14 `[docs]` Update the first-comment checkpoint in `docs/INSTALLATION.md` and `docs/INSTALLATION_LOCAL.md` to match C13 and the ordinary visibility of Test. Keep each guide’s existing setup route. Check that the hosted guide links to [simplecomment.org](https://simplecomment.org/).
  - Depends on: T07 and T08.
  - Verify both guides against the screens exercised in T07 and the final handoff in T08.
  - Trace:
    - “Align the affected handoffs and README with the entrance and official website.” (Dependencies and conflicts)

- [x] C15 `[docs]` Align the descriptions of the service home and official demonstration in `README.md` and `docs/INSTALLATION_VISION.md`, especially §§9.6–11. Distinguish the three available destinations from future management features. Check the links and descriptions against C08 and T07.
  - Depends on: T07.
  - Trace:
    - “Align the affected handoffs and README with the entrance and official website.” (Dependencies and conflicts)

## Cypress corrections

The maintainer authorized these test corrections and verification on December 15, 2026 after the first T09 run at `8142f79`. Keep application changes outside this work. Report user-visible races separately. Preserve assertions and time limits. Run the affected specs repeatedly before a full fresh production run.

- [x] C17 `[browser tests]` Correct the successful verification claims in the generic Cypress specs using `cypress/fixtures/session.js`. Return an email only on the mocked self profile in both Markdown specs. Verify with T09.
  - Trace:
    - “A missing or expired session leads to sign-in.” (One existing session)
    - “Follow `GET /verify` with the matching user profile.” (One existing session)

- [x] C18 `[browser tests]` Activate the focused Test link with native Enter in `service-home.cy.js`. Verify with T09.
  - Trace:
    - “Test the new root separately, including keyboard use, mobile layout, hard reload, history navigation and account changes.” (Validation Strategy)

- [x] C19 `[browser tests]` Wait for the authenticated discussion response and rendered viewer in `delete.cy.js`, `edit.cy.js` and `comment-markdown.cy.js` via `waitForSignedInDiscussion` before using the menu or checking a reload. Verify with T09.
  - Trace:
    - “This keeps the existing composer, thread, replies, editing, deletion, moderation and loading behavior.” (Test your installation)

- [x] C20 `[browser tests]` Wait for the initial verification response and visible guest controls in `error-recovery.cy.js` before exercising validation. Verify with T09.
  - Trace:
    - “Preserve those choices on client websites.” (One existing session)

## Build and integration evidence

- [x] T09 `[regression]` Verify the production build with `bash scripts/validate-frontend-artifacts.sh dist` and `bash scripts/smoke-frontend-embed.sh dist`. Use a build made with `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Serve it at `http://localhost:5000` and run `yarn run test:cypress`. Compare with T02. Check the distinct entry points and that shipped assets contain no credentials or user data.
  - Depends on: T02, T07 and C17–C20.
  - Trace:
    - “Keep credentials and user data out of static output.” (Build and installation boundaries)
    - “Retain topic selection and auto-mount coverage.” (Validation Strategy)
  - First run — After the download returned HTTP 403, the maintainer supplied Cypress 15.21.2. At `8142f79`, 50 of 54 tests passed with no skips. Markdown editing, Service Home keyboard activation, deletion and guest validation failed. See C17–C20 and the PR evidence.
  - Final verification — [9790ff2](https://github.com/rendall/simple-comment/commit/9790ff2bf74656bec253ba7d40a6f240934307db) on Node 24.23.0, Yarn 1.22.22, Cypress 15.21.2 and headless Electron 138. The 13 affected specs passed three complete runs of 27 tests each. The full suite then passed all 54 tests across 21 specs with zero pending or skipped against the fresh production output from `yarn run ci:local`. Served at `http://localhost:5000` with the relative API, offline Netlify Functions and disposable MongoDB 7.0.24 over loopback TCP. A harmless moderation term enabled the optional display-name case. No retries, added sleeps, timeout increases or relaxed assertions.
  - During investigation, Markdown editing exposed the same refresh race as deletion. Both now wait for verification, the matching self profile, the authenticated topic refresh and rendered readiness. The guest recovery test waits for signed-out verification and the visible guest form. Service Home activates its focused link with native Enter. Success claims use current timestamps and private email appears only in the Markdown self responses.
  - Artifact and embed smoke passed. Chromium 143 reproduced T02’s default and explicit topic selection and configured auto-mount. The signed-out home issued only verification and had no widget global. Checked the former secondary page, deferred Markdown, public styles and fonts, source maps and output for test data. The fresh `dist` matched the verified 8142f79 output byte for byte.
  - Local CI passed all 1,563 tests with the T14 environment. The asset gate passed at 222,123 raw and 71,159 gzip bytes initially, 323,821 raw and 113,322 gzip with Markdown. One initial script. The old split build failed the request check. Under T14 conditions, median topic request start was 870 ms at 3df2a21 and 698 ms at 9790ff2 over five cold visits each. Paired empty and small diagnostics also passed with the disposable WOFF2 fixture correction tracked in [#491](https://github.com/rendall/simple-comment/issues/491).
  - Separate runtime findings — Controlled Chromium clicks on both 48bef7c and 8142f79 confirmed [#492](https://github.com/rendall/simple-comment/issues/492) and [#493](https://github.com/rendall/simple-comment/issues/493). Releasing the same author’s refreshed topic closed the open menu. Releasing a pending verification with 401 left stale progress text after early submission. Draft preserved, no unintended writes. Both fixes remain outside #485.
  - Environment notes — Preliminary runs were interrupted by blocked external background requests. A proxy misconfiguration also left one local API unavailable (500 on verification). The successful full run used offline Functions and a signed-out 401 preflight before Cypress.

- [x] T10 `[performance]` Compare the production widget’s module imports and browser requests to T01. Run `yarn run perf:assets dist --check-budget` under the same conditions. Verify no home, navigation or test configuration reaches initial or deferred widget assets and all existing budgets pass.
  - Depends on: T01 and T09.
  - Trace:
    - “Confirm that initial and deferred widget assets exclude administrative code.” (Validation Strategy)
  - Evidence — Node 24.23.0. Initial JS/CSS 223,130 raw and 71,990 gzip bytes. With Markdown 324,828 raw and 114,153 gzip. All budgets pass. Vite adds one shared DiscussionDisplay module request. No service home, test topic, navigation or assistant imports in the widget graph.

- [x] T11 `[build]` In a disposable checkout, build the existing `vite.custom.config.ts` example from `docs/DEVELOPMENT.md` with `yarn run build:frontend`. Confirm the custom pages still replace the default HTML and retain the public widget assets.
  - Depends on: C03.
  - Trace:
    - “Existing widget budgets and custom builds still pass.” (Acceptance Criteria)
  - Evidence — The documented example produced Field Notes and Site notes, both widget entries, stylesheet and font in an isolated checkout.

- [x] T12 `[CI]` Run `yarn run ci:local` on the pinned Node version with Yarn 1.22.22. Record the revision and result. Keep any unresolved failure visible in the PR evidence.
  - Depends on: T05, C14, C15, T08, T09, T10 and T11.
  - Trace:
    - “Run `yarn run ci:local`, affected browser suites and `yarn run perf:assets dist --check-budget` on pinned Node.” (Validation Strategy)
  - Evidence — 8744c3c passed yarn run ci:local on Node 24.23.0 and Yarn 1.22.22 with three CPUs. All 50 script, 10 environment, 1,118 backend, 291 frontend unit and 93 component tests passed. Two earlier runs had timing or database fixture failures. No thresholds changed. Local host used a loopback interface shim and MongoDB 7.0.24 in place of 8.2.1. Cypress is separate (T09).

- [x] T13 `[integration]` Paste the actual Connect output from an absolute production API configuration into a separate HTTPS client page. Exercise both supported session modes in their respective arrangements. Verify CSS, rendered fonts and deferred Markdown load from the server, API requests reach the intended installation, and sign-in, posting, reload and logout work. Reuse the #388 rehearsal where available. Record sanitized observations for each mode.
  - Depends on: T06 and T09.
  - Trace:
    - “Verify remote CSS, fonts, Markdown, API destination, posting, reload and logout on an external HTTPS client.” (Validation Strategy)
    - “Cover both supported session modes.” (Validation Strategy)
  - Evidence — Chromium 143 with production-built assets and compiled Functions. Separate HTTPS origins were routed to a local server via Playwright. Both same-site and partitioned cross-site client pages loaded remote fonts, CSS and Markdown, posted to the expected API, retained sign-in and comment IDs on reload and signed out. See R02 and R03 for the subsequent hosted checks.

## Implementation review

The engineer records evidence in the implementation PR. For any outstanding hosted or maintainer check, leave the item open and document what remains, its owner or tracking issue and the evidence needed. For post-merge checks, carry the open items into the PR handoff. Only a maintainer’s explicit disposition can defer an acceptance requirement. Record its rationale, owner and follow-up link where available.

- [x] R01 `[evidence]` Prepare the implementation PR for #466 with the tested SHA, build and browser results, asset comparison, sanitized hosted observations and any outstanding acceptance work. Keep secrets and personal data out of the evidence.
  - Depends on: T12 and T13, subject to the recorded disposition rule above.
  - Trace:
    - “The engineer records the tested revision, build and browser results, asset comparison and sanitized hosted evidence in the implementation PR.” (Phase Closeout)
  - Evidence — Draft PR prepared for #466. See the PR body for the tested SHA, asset comparison, local HTTPS evidence and browser and hosted checks. T09 subsequently passed. See R02–R04 and G01 for subsequent acceptance and closeout.

## Independent bundles

- [x] C16 `[build]` Isolate Service Home in `vite.default.config.ts` using Vite's existing build environments. Preserve the widget and former secondary page graph, HTML and CSS paths, watch rebuilds and the custom configuration contract. Guard the regular embed's initial JavaScript count in `checkBudgets` in `scripts/measure-embed-assets.ts` and cover it in `scripts/measure-embed-assets.test.ts`. Document the check in `docs/PERFORMANCE.md`.
  - Depends on: T10 and T11. Verify the failure on the old graph and the passing production build with T14.
  - Trace:
    - “Bundle the widget and Service Home independently.” (Build and installation boundaries)
    - “Check the initial JavaScript count in the production asset gate.” (Validation Strategy)

- [x] T14 `[performance]` Compare `3df2a21` with C16 under T01 conditions. Record browser requests, matched timings, distributed size, comparison with the authentication control and the unchanged asset budgets. Repeat artifact and embed smoke checks, inspect both widget asset groups, check signed-out startup and repeat the custom build and relevant CI checks.
  - Depends on: C16. T09 and maintainer acceptance remain separate.
  - Trace:
    - “Compare matched builds and cold browser requests before and after the correction.” (Validation Strategy)
    - “Neither initial nor deferred widget assets include administrative code or styles.” (Acceptance Criteria)
  - Evidence — [bd12d65](https://github.com/rendall/simple-comment/commit/bd12d654e8ad4d4ebb142660de0bb7ab1f2b5089) against 3df2a21 with T01 inputs. Initial JS requests fell from two to one. JS/CSS measured 222,123 raw and 71,159 gzip bytes, or 323,821 raw and 113,322 gzip with deferred Markdown. The new check rejected the old build. All four byte budgets are unchanged and pass. The three widget files match 48bef7c with the revised API and authentication sources byte for byte. Source maps exclude administrative sources. Distributed JS grew by 65,194 gzip bytes across all outputs.
  - Chromium 143, 1280 × 900, five alternating cold visits per build to the 20-comment fixture, cache disabled, CDP latency 150 ms, down/up 1.6/0.75 Mbps. With fonts served, median topic request start from navigation fell from **856 ms** (852–867) to **689 ms** (682–703), 167 ms earlier. The first series without fonts measured 846 → 691 ms. These are local simulations. The stock `perf:browser` stopped on the baseline because its fixture omits WOFF2. A disposable copy serving WOFF2 passed paired empty and small diagnostics twice and supplied the font-enabled timing series. No fixture changes in this PR.
  - Artifact and embed smoke, custom pages, manifests and independent watch rebuilds passed. Chromium verified signed-out startup without a widget global or discussion request, default and explicit topics, configured host and the former secondary page. Repeated T13 with the generated embed in both local HTTPS modes, including CSS, fonts, deferred Markdown, posting, reload and logout.
  - `yarn run ci:local` passed all 1,563 tests (51 scripts, 10 environment, 1,118 backend, 291 frontend unit and 93 component) on three CPUs. As in the original evidence, local tests used a loopback interface shim and MongoDB 7.0.24. The sandbox blocked the first database startup. Disabling the Unix socket for the disposable server and using loopback TCP resolved it. No thresholds changed. The Cypress download returned HTTP 403 at this stage. See T09 for the later archive-based run.

## Review and phase closeout

- [x] R02 `[hosted review]` Record the maintainer’s disposable deployment rehearsal. Sign in as owner, post a harmless comment and reply, and confirm the same IDs and parent links after a hard reload and another configured deployment. Record both deploy IDs, the unchanged topic ID and the result.
  - Accepted using the [#495 final runbook](https://github.com/rendall/simple-comment/issues/495#issuecomment-7746612063). All three disposable deployments ran [6d973b3](https://github.com/rendall/simple-comment/commit/6d973b3cb65bb5dba529fda05d7fa766c4ae3389). On [preview 6b217a91314ff605acc7f4f9](https://app.netlify.com/projects/simple-comment/deploys/6b217a91314ff605acc7f4f9) the test owner signed in, posted and replied in Test, reloaded and signed out.
  - [Rebuild 6b217d0a3e5cf6e405392ce7](https://app.netlify.com/projects/simple-comment/deploys/6b217d0a3e5cf6e405392ce7) returned the same topic `simple-comment-installation-test`, comment `simple-comment-in_680-3qfk-c29kr` and reply `680-3qfk-c29kr_y5w-3qfq-c29kr` with both parent links intact. [Branch 6b21840bcf24853a89c10128](https://app.netlify.com/projects/simple-comment/deploys/6b21840bcf24853a89c10128) read those records. Both APIs also returned the branch's new comment and reply.
  - On [89fb661](https://github.com/rendall/simple-comment/commit/89fb6613924da8f3accc2f4016bfbe90c2f30595) with master merged, local Chromium 158 verified a cache-disabled reload at 1440 and 390 CSS pixels. The same topic retained comment `simple-comment-inst_kd5-3j-c29ks` and reply `kd5-3j-c29ks_gmb-3j-c29ks` with the original parent links.
  - Depends on: R01.
  - Trace:
    - “A hard reload and a subsequent deployment retrieve the same records from the same topic.” (Acceptance Criteria)
    - “verifies test persistence across disposable deployments” (Phase Closeout)

- [x] R03 `[maintainer review]` Record the maintainer’s desktop and mobile review of the entrance and all three destinations, including confirmation of the external posting result from T13. Record the resolution and recheck of any in-scope review findings.
  - The maintainer accepted the current design. [#502](https://github.com/rendall/simple-comment/issues/502) tracks later polish. The [#495 runbook](https://github.com/rendall/simple-comment/issues/495#issuecomment-7746612063) resolves the initial preview verification error. Both pilot permalinks showed Sign in at 1440 and 390 CSS pixels in Chrome 159 and received 401 from their own Functions. The later #504 rehearsal verified root and nested creation with an empty origin list.
  - The [hosted external rehearsal](https://app.netlify.com/projects/simple-comment-install-rehearsal/deploys/6b215675ee86d9ed0f791c89) used the absolute API and partitioned sessions. The nested publisher signed in, posted, reloaded and signed out. The API granted the exact publisher origin and returned comment `https-gentle-paprenja_3pq-38bn-c29kr` and reply `3pq-38bn-c29kr_nyh-38d6-c29kr`.
  - Rechecked [89fb661](https://github.com/rendall/simple-comment/commit/89fb6613924da8f3accc2f4016bfbe90c2f30595) locally at both widths. Sign-in, Test, Connect, Help and sign-out passed. No widget startup or discussion requests preceded Test. The actual Connect snippet loaded CSS, fonts and deferred Markdown and preserved a post and reply on reload in both HTTPS session modes. Cypress passed all 54 tests across 21 specs.
  - On an empty database an automated submit before the initial topic creation completed returned 404. Submitting after the topic read returned 200 succeeded. The shared composer and discussion components are unchanged from master. This observation is separate from the hosted persistence check.
  - Depends on: R01.
  - Trace:
    - “The maintainer reviews desktop and mobile, verifies test persistence across disposable deployments and confirms external commenting.” (Phase Closeout)

- [x] R04 `[production review]` After the corresponding production deployment, record the maintainer’s confirmation that the default server shows the same entrance and [simplecomment.org](https://simplecomment.org/) uses the ordinary widget and intended API. Identify the deployed revision. Record the result without making any production changes.
  - Passed on December 16, 2026. The maintainer confirmed R04 after [PR #485](https://github.com/rendall/simple-comment/pull/485) shipped in [209fa7a](https://github.com/rendall/simple-comment/commit/209fa7a0e88316f9c6dac935db3daccfe98a6edb). The [default server](https://simple-comment.netlify.app/) showed the accepted Service Home entrance and [simplecomment.org](https://simplecomment.org/) used the ordinary widget with the intended API.
  - Depends on: R01 and the corresponding production deployment.
  - Trace:
    - “After the corresponding production deployment, the maintainer checks the default server entrance” (Phase Closeout)

- [x] G01 `[governance]` Archive the completed implementation plan and checklist in `docs/archive/`. Preserve approval history, validation evidence and explicitly deferred items with their dispositions and follow-up links. Update affected repository references and mark this item complete in the archived copy.
  - Archived both documents after R04. The [implementation PR](https://github.com/rendall/simple-comment/pull/485) records final regression results. The approval history, hosted evidence, separate runtime observations and deferrals remain here. [#502](https://github.com/rendall/simple-comment/issues/502) covers subsequent design polish.
  - Depends on: final acceptance of R01, R02, R03 and R04, including any explicit maintainer dispositions. While acceptance is pending, keep both files in `docs/plans/` and leave this item unchecked. Merge alone does not close the phase.
  - Trace:
    - “Then archive the plan and checklist together under `docs/archive/`.” (Phase Closeout)

## Behavior Slices

| Goal                                                                  | Items                        | Type       |
| --------------------------------------------------------------------- | ---------------------------- | ---------- |
| Preserve existing widget coverage independently of the homepage       | T01, C01, C02, T02           | mechanical |
| Verify the session and limit the home to administrators and the owner | C03, C04, C05, C06, C07, T03 | behavior   |
| Test through an ordinary discussion with the approved notice          | C08, C09, T04, T05           | behavior   |
| Connect a client and reach help from the service                      | C10, C11, C12, T06, T07      | behavior   |
| Lead installers from the assistant and guides to the configured home  | C13, T08, C14, C15           | behavior   |
| Exercise authenticated and signed-out browser flows reliably          | C17, C18, C19, C20           | mechanical |
| Verify default and custom builds, widget isolation and CI             | T09, T10, T11, T12           | mechanical |
| Prove the copied embed works on a separate website                    | T13                          | behavior   |
| Record the implementation PR evidence                                 | R01                          | mechanical |
| Restore single-request widget startup and verify both builds          | C16, T14                     | behavior   |
| Record hosted acceptance and maintainer review                        | R02, R03, R04                | mechanical |
| Archive only after final acceptance                                   | G01                          | mechanical |

## Conformance QC

- **Missing from plan** — None. The entrance, shared session, ordinary topic, embed, help, installation handoff and release checks cover all six acceptance criteria.
- **Extra beyond plan** — None. Topic restrictions, including referrer-based rules, remain deferred.
- **Atomicity fixes needed** — None. Each item has one commit-sized outcome. Slices define execution order only.
- **Validation mapping gaps** — None. T03 verifies fresh session checks and unsuccessful or malformed profiles. T08 precedes C14 in both the item list and the handoff slice.
- **Pass/Fail: checklist achieves plan goals** — Pass. Maintainer approval recorded December 15, 2026.
