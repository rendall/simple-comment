# Active account session validity checklist

Status — Implemented under checklist approval `af7a2b5` · Validated on master base `ab977e0`

Source plan: [Reconciled plan at `0518a3e`](https://github.com/rendall/simple-comment/blob/0518a3e15cddf3098c5e1c3d60b670256a5c3459/docs/plans/account-session-validity.md) · [Approved design at `c8ede38`](https://github.com/rendall/simple-comment/blob/c8ede38fcf3fa80f95f9949395589d89740bc4e1/docs/plans/account-session-validity.md) · [Issue #293](https://github.com/rendall/simple-comment/issues/293)

## Scope Lock

- Require a live account for authenticated privileges. An inactive account gets `401` on protected requests and `/verify`. Public requests can use their anonymous path. An account lookup failure remains a service error. [Account authorization](account-session-validity.md#account-authorization)
- Establish guest and owner accounts before issuing sessions. Reuse the merged #212 operation, verification, persistence and draft boundaries. Preserve the existing cookie policy, account data and participation rules. [Account creation](account-session-validity.md#account-creation-and-session-issuance) · [Merged handoff](https://github.com/rendall/simple-comment/issues/293#issuecomment-7440170647)
- Session infrastructure and #316's moderation behavior stay outside this implementation. The later #316 PR wires the name decision into the guest write on the current merge order. Demo rollout uses the existing maintenance procedure under separate operator approval. [Scope boundaries](account-session-validity.md#out-of-scope) · [Demo upgrade](account-session-validity.md#demo-upgrade)

## Start State

Use the rebased branch with PR #416 and the merged #278 edit-length check. Complete owner and guest creation before enabling account status on `/verify`, since the previous guest sequence verifies before registration. Make the test fixture changes required by each behavior in that item's commit. The validation items below record combined evidence. [Auth operation checklist](authentication-operation-ownership-checklist.md) · [Edit-length checklist](comment-edit-length-checklist.md)

## Atomic Implementation Items

- [x] C01 `[backend]` Narrow `isTokenClaim()` in `src/lib/backend-utilities.ts` to a nonempty string user ID and a valid numeric expiration. Use that check in the existing signed-token parsing paths for resource requests and `/verify`. Preserve cookie selection and the existing handling of malformed and expired credentials. Validate with T01.
  - Trace
    - “validate the token signature, expiry and nonempty string user ID” (In Scope / Account authorization)
    - “retain existing handling of malformed and expired credentials” (In Scope / Account authorization)

- [x] C02 `[backend]` Make `findActiveUser()` in `src/lib/MongodbService.ts` use a primary read over the existing `users.id` index. Accept only the exact requested ID on an active record, exclude reservations, and skip the lookup when no usable ID is present. Let database errors propagate. Validate with T01 and T05.
  - Trace
    - “Centralize the check in the existing active-account lookup, using the `users.id` index and primary reads.” (In Scope / Account authorization)
    - “An active result must match the signed ID and exclude deleted-account reservations.” (In Scope / Account authorization)

- [x] C03 `[backend]` Move owner initialization and the existing best-effort role backfill from `MongodbService.userGET()` to `authPOST()`. Check the current configured password first. Preserve the owner defaults and effective role, and keep ID and stored-email sign-in for an existing owner. Reuse the ID-specific duplicate-key check on the insert and accept a concurrent active owner after re-reading it. Preserve a reservation and propagate unrelated initialization failures. Issue the token after a successful creation or resolution of the active owner. Validate with T02 and T04.
  - Depends on C02.
  - Trace
    - “checks the configured password before creating a missing owner” (In Scope / Account creation and session issuance)
    - “Reuse the profile defaults, role initialization and duplicate-key handling.” (In Scope / Account creation and session issuance)

- [x] C04 `[contract]` Cut over guest signup to one account creation and session request. Update the handler, service contract and widget together so they use the same request and response shape. Validate with T02, T03 and T04.
  - In `src/functions/gauth.ts`, `src/lib/AbstractDbService.ts` and `MongodbService.gauthPOST()`, accept only the two profile fields `name` and `email` in the existing percent-encoded form format. Keep provenance checks before writes and preserve both guest policy flags. Allocate the guest ID and challenge on the server and keep the configured owner ID reserved. Require an acknowledged insert. Return an ID conflict for a duplicate guest ID, including a reservation, and issue credentials only on success. Use existing cookie issuance for `200` with `{ id }`, and plain-text JWT for the explicit token-only response. Retire guest creation through `MongodbService.userPOST()` while preserving its regular registration path.
  - In `src/apiClient.ts` and `createAuthService().loginGuest()` in `src/lib/auth-service.ts`, replace the bootstrap sequence with one guarded `/gauth` request. Retire the old guest client calls. Carry the expected guest ID from the admitted attempt into `verifyCurrentUser()`. Pass the claim to the existing `verifySelf()` callback so it can check ownership and that ID before `getSelf()`. Check the returned profile's ID and usable guest credentials before `completeSignIn()`. Reuse `hasReusableGuestCredentials()` and the existing failure path. Keep the returning-guest credential check and pre-edit identity check. Preserve the draft dismissal, teardown and persistence behavior of the merged service.
  - Update the contract-dependent fixtures in the existing service, handler, auth-service and guest Cypress tests with this cutover. The guest Cypress stubs for `public-comment.cy.js` and `reply.cy.js` should use the now single issuance call.
  - Trace
    - “accepts `name` and `email` using the current registration form encoding” (In Scope / Account creation and session issuance)
    - “It validates and creates the guest before issuing credentials.” (In Scope / Account creation and session issuance)
    - “Use the existing `verifySelf()` callback before the profile request to check current operation ownership and the verified claim's ID.” (Coordination / Authentication operation ownership and guest recovery)
    - “Check the returned profile's ID and usable guest credentials before `completeSignIn()` publishes or persists it.” (Coordination / Authentication operation ownership and guest recovery)

- [x] C05 `[backend]` Require an active account in `MongodbService.verifyGET()` after the signed claim passes validation. Return `401` for a missing or reserved subject, and keep database failures outside the token-error path so the handler returns `5xx`. In `src/functions/verify.ts`, make verification responses non-cacheable and retain existing cookie and Bearer dispatch and status mapping. Validate with T01 and T05.
  - Depends on C01 through C04.
  - Trace
    - “Return `401` from `/verify` and protected operations for a missing or reserved account.” (In Scope / Account authorization)
    - “An account lookup failure returns a `5xx` service error.” (In Scope / Account authorization)

- [x] C06 `[backend]` Use the active actor for profile visibility in `MongodbService.userGET()`. Remove the owner and guest exceptions based solely on a signed ID. Use one record for actor and target on self reads. Preserve public-safe responses under existing policy and require an active self or administrator for private fields. Preserve `userListGET()`'s public summary contract and reuse the list for actor identification. Validate with T01 and T05.
  - Depends on C02 and C03.
  - Trace
    - “Profile GETs become read-only and use the same active-account rules as other reads.” (In Scope / Account creation and session issuance)
    - “A self-profile read uses one account record for both actor and target.” (In Scope / Account authorization)

- [x] C07 `[backend]` Apply the active actor to ordinary registration policy in `MongodbService.userPOST()`. Apply anonymous signup rules for an inactive actor, and use an active actor's existing permissions for guest and administrator allowances. Keep registered-handle validation and duplicate-ID responses on this path. Validate with T01 and T02.
  - Depends on C02 and C04.
  - Trace
    - “`POST /user` handles ordinary registration.” (In Scope / Account creation and session issuance)
    - “public operations apply the same policy and visibility as for an anonymous visitor” (In Scope / Account authorization)

- [x] C08 `[backend]` Require the same active actor for account updates and deletion in `MongodbService.userPUT()` and `userDELETE()`. Reuse the actor for authorization and for a self target. Return `401` for an inactive actor before applying account permissions. Preserve early request rejections and the existing target, role and reservation rules for active actors. Validate with T01.
  - Depends on C02.
  - Trace
    - “Reuse the actor record for role, ownership and visibility decisions.” (In Scope / Account authorization)
    - “A missing account or a committed deletion gives `401` on the next protected request” (Acceptance Criteria)

- [x] C09 `[backend]` Apply the same active-account result to discussion and comment authorization in `MongodbService`. Reuse `findActiveUser()` in `commentPUT()`. Align the missing-actor outcomes in `commentPOST()`, `commentDELETE()` and `topicPOST()`, `topicGET()`, `topicListGET()`, `topicPUT()` and `topicDELETE()` with `401` where authentication is required. Keep public discussion visibility and first-visit creation under their existing rules, including the referrer check. Preserve the existing active-actor checks in `commentGET()`, `commentHOLD()` and `commentAPPROVE()` and the merged edit-length rule. Validate with T01 and T05.
  - Depends on C02.
  - Trace
    - “public operations apply the same policy and visibility as for an anonymous visitor” (In Scope / Account authorization)
    - “Protected operations reuse their existing actor read.” (Acceptance Criteria)

- [x] C10 `[docs]` Document the session and guest API in `src/schema/simple-comment-openapi3.json`, `docs/API.md`, `docs/GUEST_AUTHENTICATION_FLOW.md` and `docs/POLICY.md` wherever the contract changes. Include both `/gauth` response modes, status conventions for verification and protected routes, explicit logout and ordinary registration. Document the two existing flags required for new guest issuance, including the `Policy` field guidance in `src/lib/simple-comment-types.ts`. Preserve the merged edit-length response and existing registered-handle rules. Validate with T02 and T06.
  - Depends on C03 through C09.
  - Trace
    - “Adjust the widget's guest sign-in, the OpenAPI 3 contract and the affected API, policy and maintenance guides together.” (In Scope / Account creation and session issuance)

- [x] C11 `[docs]` Update `docs/CONFIGURATION.md` and `docs/MAINTENANCE.md` for owner creation during `/auth`, guest writes during `/gauth`, and matched API and widget releases. Include both routes in the existing account-write pause and describe the demo's operator-controlled signing-key rotation and guest recovery check. Preserve the existing database and application recovery procedures. Validate with T04 and T06.
  - Depends on C03 and C04.
  - Trace
    - “Document `/gauth` and first-time owner `/auth` as account writes for maintenance.” (In Scope / Account creation and session issuance)
    - “For the demo rollout, deploy matching API and widget builds with a one-time signing-key rotation.” (Demo Upgrade)

## Atomic Validation Items

- [x] T01 `[validation]` Run the existing service and handler suites for inactive-session and authorization evidence. Use fixed disposable records in `src/tests/backend/MongodbService.test.ts` for an active subject, a missing subject, and a deletion that leaves a reservation. Assert active verification success, `401` for inactive sessions on `/verify` and representative protected requests, anonymous-equivalent public results, current-role decisions, and `5xx` for a failed lookup. Preserve missing-target coverage. In `session-cookie-origin.test.ts` and `cookie-write-origin.test.ts`, cover both cookie modes, Bearer, precedence, no-store verification responses, and the existing origin policy. Keep transport fixtures isolated from any default MongoDB endpoint. Use one backend run for T01 and T02.
  - Depends on C01, C02 and C05 through C09.
  - Command
    ```sh
    yarn test:backend --runTestsByPath \
      src/tests/backend/MongodbService.test.ts \
      src/tests/backend/session-cookie-origin.test.ts \
      src/tests/backend/cookie-write-origin.test.ts \
      src/tests/backend/api.test.ts
    ```
  - Evidence — Four focused backend suites passed all 269 tests on runtime revision `3fe1939`, rebased over #418. Disposable fixtures verified active, missing and reserved subjects, anonymous-equivalent public reads, protected `401`, role and target checks, and lookup failures. Handler tests covered Strict and partitioned cookies, Bearer precedence, no-store responses and trusted browser-write origins. Both notification regression suites also passed all 131 tests with the approved inactive-author status and one account read for a self edit.
  - Trace
    - “Use deterministic service and handler tests on disposable data to check active, missing and deleted subjects, public fallback, and service failures.” (Validation Strategy)
    - “Cover both cookie modes and Bearer, existing provenance and precedence, and bootstrap conflicts including concurrent owner initialization.” (Validation Strategy)

- [x] T02 `[validation]` Record bootstrap and HTTP contract evidence using `MongodbService.test.ts`, `session-cookie-origin.test.ts` and `api.test.ts`. Reuse the deterministic owner insert race and reservation fixtures at `authPOST()`. Check that wrong credentials and failed initialization yield no credentials and that successful owner and guest issuance follows persistence of an active record. Check guest input and policy rejection, `409` for an ID collision, `5xx` for an unrelated database failure, and both response modes against OpenAPI. Use the existing disposable MongoDB fixture for storage assertions and the handler suite for HTTP and cookie assertions. Run the focused backend suites with T01 and record the bootstrap and API results separately.
  - Depends on C03, C04, C07 and C10.
  - Evidence — The same 269-test run included 25 API specification cases. It verified that owner and guest creation persist the account before issuance, concurrent owner initialization preserves the active winner and reservations, wrong credentials and failed initialization issue no credentials, and only the user-ID collision produces the guest `409`. Both cookie and token-only guest contracts passed.
  - Trace
    - “First-time guest and owner sign-in issue credentials only after an active account is established.” (Acceptance Criteria)
    - “Check the OpenAPI 3 request and both guest response modes.” (Validation Strategy)

- [x] T03 `[validation]` Run the existing `auth-service.transport.test.ts`, `auth-service.persistence.test.ts`, `auth-service.auth-request.test.ts` and `auth-service.login-guest.test.ts` with `yarn test:frontend:unit --runTestsByPath`. Use the fetch-level table to compare `POST /gauth → GET /verify → GET /user/{id}` with the five-call base. Confirm that the other five #212 request counts stay at 2 for startup, 3 for login, 4 for signup, 4 for returning guest without edits, and 1 for logout. Fresh guest creation must remain a simple POST using the existing form encoding. Reuse controlled responses to exercise the final claim mismatch before the profile request, a mismatched or public-only profile, the teardown guard between calls, and dismissal with successful session settlement. Verify that a failed attempt keeps a saved guest pair and starts no further creation, and keep the startup `401`, transient failure, definitive rejection, switching and logout cases passing.
  - Depends on C04 and C05.
  - Command
    ```sh
    yarn test:frontend:unit --runTestsByPath \
      src/tests/frontend/auth-service.transport.test.ts \
      src/tests/frontend/auth-service.persistence.test.ts \
      src/tests/frontend/auth-service.auth-request.test.ts \
      src/tests/frontend/auth-service.login-guest.test.ts
    ```
  - Evidence — The four named frontend suites passed all 58 tests. First guest sign-in now uses three requests instead of five. Signed-in startup, ordinary login, signup, returning guest without edits and logout still use 2, 3, 4, 4 and 1 requests respectively. The traces verify the simple guest POST, mismatch guards, persistence and teardown. The combined Login suite passed all 18 cases, including #274's registered-handle results.
  - Trace
    - “First guest sign-in goes from five API requests to three with the same preflight behavior.” (Acceptance Criteria)
    - “Reuse #212's transport, persistence and draft regressions and its existing browser scenario.” (Validation Strategy)

- [x] T04 `[validation]` Run the existing `cypress/e2e/generic/auth-draft-dismissal.cy.js` against matching production widget and Functions builds with disposable local data. Confirm new guest posting, recovery of the original guest, successful settlement with the dismissed draft unposted, deliberate posting after settlement, and cookie expiry on logout. Use a fresh disposable owner fixture to observe the real first `POST /auth` and subsequent `/verify` and self-profile, confirming owner sign-in works before any profile read. Record revision, browser, cookie mode and results. Keep this smoke separate from CI parity. [Local smoke setup](authentication-operation-ownership-checklist.md#atomic-validation-items) · [Cypress guide](../CYPRESS.md)
  - Depends on T02, T03 and C11.
  - Command for the browser case
    ```sh
    yarn run test:cypress --spec cypress/e2e/generic/auth-draft-dismissal.cy.js --browser chromium --headless
    ```
  - Evidence — Matching production widget and Functions from runtime revision `3fe1939` ran on loopback with indexed MongoDB 8.2.1 and the default Strict cookie. Headless Chromium 156.0.8078.79 with Cypress 15.21.2 passed all three specs. The draft-dismissal spec used the real API to create and recover the same guest, leave the dismissed draft unposted, post a deliberate comment, and expire the cookie on logout. The public comment and reply specs used their existing HTTP fixtures. The fresh-owner HTTP smoke confirmed wrong credentials leave no record or cookie, then checked that the successful sign-in's active owner already existed before `/verify` and self-profile.
  - Trace
    - “Check startup `401` and service errors, guest and owner creation, returning guests, and that a dismissed draft stays dismissed when sign-in finishes.” (Validation Strategy)
    - “Use disposable browser smoke for the affected demo flows” (Validation Strategy)

- [x] T05 `[performance]` Compare `5bedb24` and the candidate under matched disposable fixtures. Record account reads for `/verify`, self-profile and representative discussion paths, and check indexed execution for the live account query. Expect one indexed read for a usable token, zero for absent or invalid credentials, and one self-profile read that can serve as both actor and target. Confirm the usual signed-in startup avoids redundant account reads and discussion paths stay at their existing actor read count. Use the T03 request traces, matched signed-in browser reload timings and `yarn run perf:assets dist` on both production builds. Record conditions and observed variation with the result. [Performance guide](../PERFORMANCE.md)
  - Depends on T01 and T03.
  - Evidence — Compared `5bedb24` with runtime revision `3fe1939` on the same local indexed MongoDB 8.2.1 fixture with 250 synthetic accounts plus the owner, the same discussion, and the same default cookie mode. MongoDB profiling counts for valid `/verify`, absent credentials, invalid credentials, self-profile, signed-in discussion and public discussion were 0/0/0/2/1/0 → 1/0/0/1/1/0. The active-account query used `id_unique` and examined one key and one document for the matched account. Signed-in startup still uses two account reads across its two requests. Eight warm Chromium 156.0.8078.79 reloads per build put the median from verification start to profile response end at 105.3 → 85.7 ms, with ranges of 64.5–172.0 and 75.1–106.0 ms. The ranges overlap and the observations measure loopback authentication, so they do not establish a hosted latency gain. With Node 22.22.0, Yarn 1.22.22, Vite 6.4.5, the same lockfile and API URL, and gzip level 6, initial CSS and JS totaled 220,339 raw / 70,716 gzip bytes at `5bedb24` and 220,620 raw / 70,853 gzip at `3fe1939`. The current master runtime plus #274 was 220,465 raw / 70,826 gzip bytes, isolating a change of 155 raw / 27 gzip bytes for #293. Initial CSS and the 101,698 raw / 42,163 gzip byte deferred chunk matched in all builds.
  - Trace
    - “Compare the indexed read and request counts on `/verify`, self-profile, discussion and first guest sign-in.” (Validation Strategy)
    - “Use matched signed-in startup timings and the existing embed asset report to assess the cost of the new `/verify` read.” (Validation Strategy)

- [x] T06 `[validation]` Run `yarn run ci:local` on the completed branch and verify the required hosted GitHub checks on the implementation PR. Record the revision, backend and frontend results, local smoke, performance evidence and any concrete limitation. Link the matching-build hosted authentication and demo rollout handoff to the existing #388/#400 rehearsal. [CI parity](../norms/ci-parity.md) · [Shared rehearsal](https://github.com/rendall/simple-comment/issues/400)
  - Depends on C10, C11 and T01 through T05.
  - Evidence — `yarn run ci:local` passed on `c50645f` with 10 environment, 1,097 backend, 282 frontend unit and 68 frontend component tests. All four required hosted gates passed on that implementation revision. T04 records the default Strict Chromium smoke and first-owner persistence check. T05 records the matched asset, account-read and warm authentication measurements. The matching-build hosted browser verification and approved demo rollout remain open in the release rehearsal. [Hosted CI](https://github.com/rendall/simple-comment/actions/runs/47541812246) · [Release rehearsal](https://github.com/rendall/simple-comment/issues/400#end-to-end-installation-and-hosted-rehearsal)
  - Trace
    - “run `yarn run ci:local` plus the required hosted CI checks” (Validation Strategy)
    - “The shared #388/#400 rehearsal covers hosted authentication with matching widget and Functions builds.” (Validation Strategy)

## Shared Verification Handoffs

- The later #316 PR covers the real profile write with a queued name, its private self-profile notice, and the configured terms-load failure behavior. Reuse the guest smoke fixture and the existing self-profile request. #316 owns the packaging and public/private name behavior. [Moderation coordination](account-session-validity.md#display-name-moderation-during-account-creation)
- #388/#400 can use the same hosted rehearsal for the matching-build guest and owner flows, including recovery of the saved guest after the demo's approved key rotation. Implementation acceptance uses the local smoke and required CI gates above. [Demo upgrade](account-session-validity.md#demo-upgrade)

## Behavior Slices

| Goal                                                                    | Items                   | Type       |
| ----------------------------------------------------------------------- | ----------------------- | ---------- |
| Validate session claims and resolve live accounts.                      | C01, C02                | behavior   |
| Establish an account before issuing the guest or owner session.         | C03, C04                | behavior   |
| Apply live-account authorization consistently.                          | C05, C06, C07, C08, C09 | behavior   |
| Explain the revised API and deployment procedure.                       | C10, C11                | mechanical |
| Verify the new contract against the existing auth and draft boundaries. | T01, T02, T03, T04      | behavior   |
| Record resource costs and CI readiness.                                 | T05, T06                | mechanical |

## Conformance QC

- **Missing from plan** — None. Each acceptance criterion has a runtime item and evidence, or an explicit shared verification handoff.
- **Extra beyond plan** — None. The same-ID public-profile case checks the approved requirement for a verified, reusable guest identity. The checklist uses the merged operation and draft boundaries.
- **Atomicity fixes needed** — None. C04 pairs the two sides of the one guest contract cutover. Other behavioral items stand on their stated dependencies.
- **Validation mapping gaps** — None. Each implementation item names its evidence path and T04 records browser evidence separately from CI.
- **Pass/Fail: checklist achieves plan goals** — Pass for conformance. Maintainer approval is the implementation gate.
