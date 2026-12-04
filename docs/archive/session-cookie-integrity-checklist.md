# Session cookie integrity checklist

Status — Implementation complete. T05 deferred for #299.

Source plan: [Approved #299 assessment and plan](https://github.com/rendall/simple-comment/issues/299#issuecomment-7409336253)

## Scope and sequence

Require trusted provenance for session cookie issuance, replacement, and expiry. Preserve explicit guest token access, ordinary and owner sign-in, guest participation, and deliberate switching. The `POST /gauth` contract ships with its matching widget. Execute only after checklist approval.

#299 owns the shared backend cookie policy and merges first. #388 can plan in parallel and will implement its distinct cookie name, active-cookie selection, and signing-key rotation on top of the merged #299 code. Pass the merged revision and the shared policy's file path to #388 at that point. This phase uses the current cookie defaults and signing key. Guest credential recovery and account-status verification stay with #213 and #293. [#388 production plan](https://github.com/rendall/simple-comment/blob/d14a809b9cd4adc41dcba25c87cb2dee48cde793/docs/plans/partitioned-cookie-sessions.md) · [Coordination](https://github.com/rendall/simple-comment/issues/388#issuecomment-7409345828) · [#213](https://github.com/rendall/simple-comment/issues/213) · [#293](https://github.com/rendall/simple-comment/issues/293)

## Baseline evidence and limitation

The audit at `85b46dc` establishes three session cookie writers and the missing provenance checks. Browser reproduction of the reported vulnerability remains unverified. T00 records ordinary browser behavior before code changes. T02 and T04 cover the fixed build through handler tests and local browser checks. Hosted Netlify verification is deferred under T05. [Audited revision](https://github.com/rendall/simple-comment/commit/85b46dcc370ee3a1c53b3c4e381e183d1e71970e)

## Implementation items

- [x] C01 `[backend]` Extract the shared provenance decision in `src/lib/backend-utilities.ts` and have `getCookieWriteError` use it after the existing method and cookie checks. Distinguish trusted, absent, and untrusted evidence. Reject opaque, malformed, or ambiguous `Origin` values before using other signals. Honor the API's origin from Netlify's `rawUrl` and, in cross-site mode, exact configured embed origins. Keep `Sec-Fetch-Site: same-origin` for the supported proxy. Use the origin of a valid HTTP(S) `Referer` only when `Origin` is absent.
  - Depends on T00.
  - Validation — T02.
  - Trace
    - “Extract the trusted-source decision from `backend-utilities.ts`” (In Scope)
    - “Keep the existing rules for ordinary comment, topic, and user writes.” (In Scope)
    - “Reject opaque, malformed, or ambiguous origins up front.” (In Scope)

- [x] C02 `[backend]` Consolidate the current session cookie policy in `src/lib/session-cookie.ts`. Use its name for `hasTokenCookie` and `getCookieToken` in `src/lib/backend-utilities.ts`, and use the policy for the two issuers in `src/functions/auth.ts` and `src/functions/gauth.ts` and for `MongodbService.authDELETE`. Keep the current cookie selection, name, host-only scope, `Path=/`, HttpOnly, lifetimes, and mode-dependent attributes.
  - Depends on T00.
  - Validation — T01 and T02.
  - Trace
    - “Share the name, path and attributes used by guest issuance, Basic issuance and expiry.” (In Scope)
    - “Give #388 one policy to extend for a distinct partitioned cookie name.” (In Scope)

- [x] C03 `[backend]` Apply the session cookie provenance decision in `handleAuth` in `src/functions/auth.ts` before credential handling or calling `authPOST`. Return a clear 403 when provenance is rejected. Preserve the trusted Basic challenge, credential failures, and explicit sign-in over an existing session. Add `Cache-Control: no-store` to successful issuance and reflect the origin requirement and 403 in the `POST /auth` OpenAPI operation.
  - Depends on C01 and C02.
  - Validation — T02, T04, and T05.
  - Trace
    - “before invoking the relevant service or returning a session header.” (In Scope)
    - “Keep successful trusted Basic sign-in able to replace a session.” (In Scope)
    - “prevent caching credential-bearing responses.” (In Scope)

- [x] C04 `[backend]` Apply the same decision to `DELETE /auth` in `src/functions/auth.ts` before calling `authDELETE`, regardless of incoming credentials. Preserve idempotent 202 and the expiry header for trusted requests, including when a cookie is stale or absent. Update the `DELETE /auth` 403 description in OpenAPI.
  - Depends on C01 and C02.
  - Validation — T02, T04, and T05.
  - Trace
    - “Preserve trusted logout's idempotent 202 and its ability to expire a stale cookie.” (In Scope)
    - “Every session-setting or expiry response follows the same trusted-source decision” (Acceptance Criteria)

- [x] C05 `[contract]` Switch guest issuance to a provenance-checked `POST /gauth` in `src/functions/gauth.ts`. Make GET and HEAD return 405. Keep OPTIONS side-effect free and advertise POST and OPTIONS. Carry the method change in the same commit through `getGuestToken` in `src/apiClient.ts`, `gauthGET` in `src/lib/AbstractDbService.ts` and `src/lib/MongodbService.ts`, `src/schema/simple-comment-openapi3.json`, the test service and route mapping in `src/tests/backend/api.test.ts`, and the `/gauth` intercepts in `cypress/e2e/generic/public-comment.cy.js` and `cypress/e2e/generic/reply.cy.js`. Keep the widget request bodyless and credentialed with its existing headers. Use `Cache-Control: no-store` on guest credential responses.
  - Depends on C01 and C02.
  - Validation — T02, T04, T05, and T06.
  - Trace
    - “Make `POST /gauth` the guest entry point.” (In Scope)
    - “Update the service method and API mapping, API client, OpenAPI spec, and guest and operator documentation.” (In Scope)
    - “prevent caching credential-bearing responses.” (In Scope)

- [x] C06 `[contract]` Make a nonempty `token` query in `handleGauth` an explicit token-only response. Return the new guest JWT as plain text with `Cache-Control: no-store` and no `Set-Cookie`. Permit this response with absent provenance. Require trusted evidence if `Origin`, `Referer`, or `Sec-Fetch-Site` is supplied. Continue to apply the guest policy to both forms. Describe the response branches and required provenance in the `/gauth` OpenAPI operation.
  - Depends on C05.
  - Validation — T02 and T05.
  - Trace
    - “Keep the documented nonempty `token` query option as an explicit token-only POST response.” (In Scope)
    - “It can serve a caller that supplies no provenance headers, and a request that does supply provenance must meet the same trusted-source rules.” (In Scope)

- [x] C07 `[frontend]` Narrow fallback in `reuseStoredGuest` within `src/lib/auth-service.ts`. Create a new guest only for missing saved credentials or the existing bad-credential or unknown-user response from `postAuth`. Route other failures, including failed verification after successful Basic sign-in, through the existing auth error and retry path. Preserve the returning-guest profile update.
  - Depends on T00.
  - Validation — T03 and T04.
  - Trace
    - “Allow guest bootstrap when saved credentials are missing or Basic sign-in definitively rejects them with the existing bad-credential or unknown-user response.” (In Scope)
    - “Use the existing auth error and retry path for other login errors and for verification failure after a successful sign-in.” (In Scope)

- [x] C08 `[docs]` Document the updated API in `docs/API.md` and `docs/GUEST_AUTHENTICATION_FLOW.md`. Cover the guest POST, cookie-free token mode and Bearer use, Basic sign-in and cookie-jar logout with a trusted origin, and the 403 provenance response. Cross-check the wording against OpenAPI.
  - Depends on C03, C04, and C06.
  - Validation — T02 and T05.
  - Trace
    - “Document the required client updates.” (In Scope)
    - “The OpenAPI contract and shipped widget agree.” (Acceptance Criteria)

- [x] C09 `[docs]` Document matching API and widget deployments in `docs/MAINTENANCE.md` and the session provenance rules in `docs/CONFIGURATION.md`. Explain the older widget's 405 on guest sign-in and the recovery through updating the generated assets. Cover the supported local proxy and exact embed origin configuration.
  - Depends on C05 and C06.
  - Validation — T04 and T05.
  - Trace
    - “Publish the backend and matching widget together, including refreshed copies of separately hosted assets.” (In Scope)
    - “Prefer rolling forward with matched fixed assets if an operator encounters a version mismatch.” (In Scope)

## Validation items

- [x] T00 `[validation]` Record the source audit and the normal browser baseline on the current implementation base before editing runtime code. Use a disposable deployment and separate test profiles for ordinary and guest sign-in, reload, and logout through the stock widget. Record revision, browser version, topology, statuses, signed-in or signed-out outcomes, and startup and guest request counts. Keep sensitive response values out of the evidence. Record any unavailable browser or deployment coverage and keep the vulnerability reproduction status unverified.
  - Trace
    - “Browser reproduction and browser-specific reachability remain unverified.” (Independent assessment)
    - “Record actual browser and deployment coverage.” (Validation Strategy)
    - “Check the browser request trace for passive startup and the guest flow” (Validation Strategy)

- [x] T01 `[tests]` Add cookie policy coverage in `src/tests/backend/session-cookie.test.ts`. Verify identical issuance scope and lifetime for the two sign-in paths and matching expiry name and scope for logout. Assert host-only, HttpOnly, and the current Strict or Secure/None attributes in the applicable modes.
  - Depends on C02.
  - Trace
    - “Verify both issue and expiry attributes” (Validation Strategy)
    - “Keep `simple_comment_token`, the current lifetimes, and the current Strict or Secure/None modes for #299.” (In Scope)

- [x] T02 `[tests]` Validate the fixed auth handlers with a service-spy matrix in `src/tests/backend/session-cookie-origin.test.ts` and keep `src/tests/backend/cookie-write-origin.test.ts` and `src/tests/backend/api.test.ts` passing. Cover trusted same-origin, proxy, and configured embeds, both mode settings, explicit Origin versus Referer, opaque, duplicate and malformed origins, untrusted siblings, and wildcard or pattern-only configurations. Exercise absent, present, and stale cookies, Basic and Bearer inputs, the trusted Basic challenge, guest policy rejection, and both guest response modes. Assert 403 and no session header or auth service call on provenance rejection, side-effect-free unsupported methods and preflight, and unchanged resource cookie/Bearer precedence. Verify the no-store headers and the guest JWT body only in token mode.
  - Depends on C03, C04, C05, C06, and T01.
  - Command
    ```sh
    yarn test:backend --runTestsByPath \
      src/tests/backend/session-cookie.test.ts \
      src/tests/backend/session-cookie-origin.test.ts \
      src/tests/backend/cookie-write-origin.test.ts \
      src/tests/backend/api.test.ts
    ```
  - Trace
    - “Extend the existing handler tests with an origin/method/credential matrix.” (Validation Strategy)
    - “Assert response status, presence or absence of session headers, and service call counts.” (Validation Strategy)

- [x] T03 `[tests]` Exercise the bounded fallback in `src/tests/frontend/auth-service.login-guest.test.ts`. Assert that missing or definitively rejected saved credentials can still lead to new guest issuance. Assert that transport, provenance, service, and post-login verification failures use the retry path without a new guest request. Keep successful reuse and profile update covered. Run `yarn test:frontend:unit --runTestsByPath src/tests/frontend/auth-service.login-guest.test.ts`.
  - Depends on C07.
  - Trace
    - “assert that rejected saved credentials can still enter the new-guest flow while a transient error or failed verification cannot.” (Validation Strategy)

- [x] T04 `[validation]` Smoke-test the fixed widget through the supported local preview and development routes. Check guest registration and posting, returning guest with a saved challenge, ordinary signup and Basic sign-in, owner sign-in, deliberate switching, reload, and logout. Verify the identity through `/verify` and an authenticated action. Run the affected Cypress specs with the local preview serving the fixed build and record results. [Cypress guide](../CYPRESS.md)
  - Depends on C03, C04, C05, C06, and C07.
  - Command
    ```sh
    yarn run test:cypress --spec 'cypress/e2e/generic/public-comment.cy.js,cypress/e2e/generic/reply.cy.js,cypress/e2e/generic/signup.cy.js,cypress/e2e/generic/login.cy.js,cypress/e2e/generic/logout.cy.js'
    ```
  - Evidence — Chromium 156.0.8078.79 passed the isolated Vite preview and Netlify Dev smoke checks. The five Cypress specs passed all 13 tests.
  - Trace
    - “Smoke-test the fixed build on the local proxy” (Validation Strategy)
    - “Verify the signed-in identity through `/verify` and an ordinary authenticated action.” (Validation Strategy)
    - “Run `yarn run ci:local` and the affected Cypress specs” (Validation Strategy)

- [ ] T05 `[validation]` Check the fixed release on a disposable Netlify deployment of the candidate with throwaway accounts and its own database. Cover same-origin and an exactly configured cross-origin embed where the browser accepts the current cookies. Check session creation, persistence, logout, and that rejected requests leave signed-in and fresh clients in their original state. Confirm guest Bearer access and trusted Basic sign-in and logout with an API client's cookie jar. Record the observed identity, status, and cookie attributes without cookie or token values. Document browser and hosting coverage limits.
  - Disposition — Deferred. The maintainer waived this merge requirement for #299 on proportionality grounds. The existing local browser, API, and CI evidence is sufficient for final PR review. Hosted Netlify behavior remains unverified. [PR #398](https://github.com/rendall/simple-comment/pull/398)
  - Depends on T02 and T04.
  - Trace
    - “and a disposable Netlify preview using throwaway data.” (Validation Strategy)
    - “Check that the fixed application preserves the identity of signed-in clients and leaves fresh clients signed out after denied requests.” (Validation Strategy)
    - “A tool can use that JWT as Bearer, or sign in and log out with a cookie jar and the documented origin.” (Acceptance Criteria)

- [x] T06 `[validation]` Compare base and candidate `perf:assets` reports with identical production build settings. Check the dependency manifests and compare ordinary startup and guest request traces using the baseline conditions. Confirm the guest POST introduces no preflight or extra application request in a successful flow. Record asset deltas and investigate unexpected growth. [Asset procedure](../PERFORMANCE.md#compare-builds)
  - Depends on C05, C07, T00, and T04.
  - Evidence — Matched production builds add 278 raw bytes and 70 gzip bytes to initial assets. Deferred assets and dependencies are unchanged. Warm startup used two requests in both builds. Guest participation used seven requests with zero guest preflights in the local HTTPS cross-origin smoke.
  - Trace
    - “Compare production `perf:assets` reports with the same build settings.” (Validation Strategy)
    - “The change adds no runtime dependency, startup call, guest preflight, or extra application request in a successful auth flow.” (Acceptance Criteria)

- [x] T07 `[validation]` Run `yarn run ci:local` on the implementation branch. Attach the local gate, browser, API, and cost evidence to the standalone PR against `master`. Include the baseline limitation and any coverage gaps.
  - Depends on C08, C09, and T01–T06.
  - Evidence — `yarn run ci:local` passed all 1,326 tests on implementation revision `5ee1548`. The maintainer deferred hosted Netlify verification under T05. [PR #398](https://github.com/rendall/simple-comment/pull/398)
  - Trace
    - “Run `yarn run ci:local`” (Validation Strategy)
    - “Record actual browser and deployment coverage.” (Validation Strategy)

- [x] T08 `[validation]` Verify the required hosted gates on the final implementation PR revision and record their results in the PR before merge.
  - Depends on T07.
  - Evidence — All four required hosted gates passed on implementation revision `5ee1548`. [GitHub Actions run](https://github.com/rendall/simple-comment/actions/runs/47343832205)
  - Trace
    - “then verify the hosted gates.” (Validation Strategy)

## Behavior Slices

| Goal                                                                       | Items                   | Type       |
| -------------------------------------------------------------------------- | ----------------------- | ---------- |
| Record the source and ordinary browser baseline.                           | T00                     | mechanical |
| Share the existing cookie policy and trust decision.                       | C01, C02, T01           | mechanical |
| Require trusted provenance for Basic sign-in and logout.                   | C03, C04                | behavior   |
| Issue guest credentials through POST with explicit cookie and token modes. | C05, C06, T02           | behavior   |
| Keep transient failures on the existing guest retry path.                  | C07, T03                | behavior   |
| Explain the API and matching widget upgrade.                               | C08, C09                | mechanical |
| Verify local and hosted behavior, cost, and merge readiness.               | T04, T05, T06, T07, T08 | mechanical |

## Conformance QC

- **Missing from plan** — Implementation and post-fix validation are mapped. The separately requested vulnerable browser baseline remains unverified as recorded above.
- **Extra beyond plan** — T00 records normal pre-change browser behavior as the available baseline.
- **Atomicity fixes needed** — None. The guest method change groups its inseparable client, service, contract, and fixture edits in C05. Token-only delivery and retry behavior have their own items.
- **Validation mapping gaps** — None for the approved plan. Each change has a test, smoke check, or contract review.
- **Pass/Fail: checklist achieves plan goals** — Pass against the approved plan. Checklist approval includes review of the baseline limitation.
