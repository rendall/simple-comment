# Partitioned cookie sessions checklist

**Approved for implementation.** Use a `master` revision containing #299 and its shared cookie policy. [Approved revision](https://github.com/rendall/simple-comment/blob/fedbab873158d37d378db25fcfd9118502a84760/docs/plans/partitioned-cookie-sessions-checklist.md)

Source plan: [Partitioned cookie sessions](partitioned-cookie-sessions.md) · [Merged #299 implementation](https://github.com/rendall/simple-comment/pull/398)

## Scope Lock

- Retire `IS_CROSS_SITE` in the same #388 change that makes exact `ALLOW_ORIGIN` trust independent of cookie policy. Default `PARTITIONED_COOKIES` to false and use one active cookie per installation. Keep the existing API address and topic referrer patterns.
- Build on #299's shared backend policy, three session-operation provenance checks, browser `POST /gauth`, cookie-free token-only path and guest retry behavior. Preserve account permissions and moderation.
- Treat pre-1.0 installations as greenfield. Exercise a single local switch and rollback between the two new modes with fresh signing keys. Project demos can start with fresh sessions.
- Record actual browser coverage and defer hosted verification to the release-readiness rehearsal. Finish with a documentation pass and update the README roadmap to distinguish implementation from release readiness. [Scope](partitioned-cookie-sessions.md#in-scope) · [Exclusions](partitioned-cookie-sessions.md#out-of-scope) · [Evidence boundary](partitioned-cookie-sessions.md#evidence-boundary)

## Atomic Checklist

- [x] T01 `[setup]` Record the common source and build conditions. Confirm the implementation branch includes #299 merge `e47c534`, pin the chosen `master` revision and record the cookie-policy and provenance entry points. Use matched API URLs and the post-#299 widget in both builds. Keep the earlier Chromium experiment identified by its own revision and fixture.
  - Evidence — Pinned the `e47c534` post-#299 baseline and the shared `session-cookie.ts` and `getRequestProvenance()` entry points. The existing cookie, provenance, resource-write, contract and utility suites passed all 185 tests. Browser builds use the same local HTTPS API URL.
  - Trace
    - “Build on `master` with #299 merged at `e47c534`.” (Implementation Base)
    - “Pin the common post-#299 source revision and build settings for the control and candidate comparisons.” (Implementation Base)

- [x] C01 `[backend]` Read the exact session cookie name in `hasTokenCookie()` and `getCookieToken()` in `src/lib/backend-utilities.ts`, using the name exported by `src/lib/session-cookie.ts`. Treat duplicate active values as unusable while retaining presence for the existing origin guards and active-cookie precedence. Ignore cookies with other names.
  - Evidence — Nine focused cookie selection cases cover absent, exact, similar, empty, malformed and duplicate cookies. The new cases exposed the old parser behavior. The updated utility and cookie-write suites passed all 96 tests.
  - Review follow-up — Use the Cookie values from `multiValueHeaders` when present and fall back to `headers`. Verification, resource authorization and the write-origin guard share that selection. Five new cases failed on the previous revision. The five focused backend suites passed all 216 tests after the fix.
  - Depends on T01.
  - Validate with T02 and T05.
  - Trace
    - “Select only the exact active cookie name for `/verify`, other authenticated requests and cookie-write origin checks.” (In Scope)
    - “Treat duplicate instances of the active cookie as unusable.” (In Scope)
    - “Its presence still triggers the existing write-origin checks.” (In Scope)

- [x] C02 `[backend]` Cut over to the independent trust and cookie settings. Replace the old setting in `getBackendEnv()` in `src/lib/env.ts` with `PARTITIONED_COOKIES`, accepting unset, `false` or `true` and rejecting other values. Remove the flag condition in `getRequestProvenance()` in `src/lib/backend-utilities.ts` so existing exact origin matching applies in either mode. Retain the #299 provenance checks and current credentialed CORS behavior.
  - Evidence — Switched the shared backend policy and exact-origin decision together. Confirmed both modes preserve #299 provenance and guest token handling. The focused cookie, issuance, resource-write and utility suites passed 179 tests, and both TypeScript projects passed.
  - Update `issueSessionCookie()`, `expireSessionCookie()` and `SESSION_COOKIE_NAME` in `src/lib/session-cookie.ts` together. Use host-only `simple_comment_token` with `SameSite=Strict`, `HttpOnly`, and `Path=/` by default. Use `__Host-simple_comment_partitioned_token` with `SameSite=None`, `HttpOnly`, `Path=/`, `Secure`, and `Partitioned` when enabled. Use `Secure` on HTTPS and preserve HTTP loopback development. Pass the platform request URL through browser issuance in `src/functions/auth.ts` and `src/functions/gauth.ts` and the `DELETE /auth` expiry path (`MongodbService.authDELETE()` in the merged base). Preserve matching expiry, token lifetimes, the guest retry behavior and the cookie-free token-only branch.
  - Depends on C01. Keep the removal, independent trust decision and cookie mode activation in one commit so the released configuration is coherent.
  - Validate with T02, T03, T04 and T05.
  - Trace
    - “Replace `IS_CROSS_SITE` with the single Functions setting `PARTITIONED_COOKIES` in #388.” (In Scope)
    - “Remove the old flag condition from `getRequestProvenance()`.” (In Scope)
    - “Extend the shared policy for issuance, selection and expiry.” (In Scope)
    - “Use `Secure` on HTTPS for both modes and retain the HTTP loopback development flow.” (In Scope)

- [x] C03 `[backend]` Return the signed-out response from `src/functions/verify.ts` for an unusable active cookie. Return `401` for expired or retired-key cookie tokens and ambiguous values. Use the existing Bearer path in the absence of the active cookie, including when the inactive cookie is present. Preserve Bearer-only verification outcomes and service errors.
  - Evidence — The verification suite passed all 83 tests. Unusable cookies enter the existing signed-out response, including expired and retired-key tokens. Tests covered both cookie orders, Bearer behavior and preserved service errors in both modes.
  - Depends on C02.
  - Validate with T02 and T05.
  - Trace
    - “Return the existing signed-out `401` from `/verify` for an unusable active cookie, including a rejected signature, expiry or ambiguous values.” (In Scope)
    - “Keep active-cookie precedence over Bearer authorization and accept a supplied Bearer token when the active cookie is absent.” (In Scope)

- [x] C04 `[contract]` Document the cookie contract in `src/schema/simple-comment-openapi3.json` and `docs/API.md`. Describe exact trusted origins independently of cookie mode, the active cookie schemes, issue and expiry attributes, and the cookie-specific signed-out response. Carry forward #299's `POST /gauth` and token-only contract.
  - Evidence — OpenAPI names both cookie schemes as alternatives on 17 operations. The 24 API contract tests passed. The API guide records trusted provenance, verification outcomes and partitioned logout scope.
  - Depends on C03.
  - Validate with the API-to-implementation checks in T02.
  - Trace
    - “Update `docs/API.md` and the OpenAPI cookie schemes, issuance and expiry descriptions, and cookie-specific `/verify` responses.” (In Scope)
    - “Describe the schemes as alternatives selected by the deployment.” (In Scope)

- [x] C05 `[docs]` Update `example.env`, `docs/CONFIGURATION.md`, `docs/INSTALLATION.md` and `docs/TROUBLESHOOTING.md` for the one-setting design. Give both same-site arrangements the default Strict mode. Explain that an exact `ALLOW_ORIGIN` entry conveys cookie and signed-in-write trust independently of the flag. Keep scoped topic referrer examples and restrict new cross-site installation guidance to verified arrangements.
  - Evidence — Updated the environment template, both same-site installation examples, the configuration reference and troubleshooting. Exact-origin trust is separate from the cookie setting. The supported installation instructions still use same-site hosting pending hosted verification.
  - Depends on C02.
  - Validate against the setting in C02 and the observed behavior in T03 and T07.
  - Trace
    - “Update active installation, configuration and troubleshooting instructions and `example.env` in the same PR as the configuration change.” (In Scope)
    - “Describe exact origin trust and the default same-site setup.” (In Scope)
    - “Public cross-site guidance requires a passing disposable hosted smoke test with #299's protections in place.” (Acceptance Criteria)

- [x] C06 `[docs]` Document future mode changes and authentication rollback in `docs/MAINTENANCE.md` and link it from the configuration reference. Explain fresh signing keys, browser and Bearer re-authentication, and using a recovery release that retains #299 with matching widget assets. Keep the demo setup greenfield.
  - Evidence — Documented future mode changes and recovery, including a fresh signing key, browser and Bearer re-authentication, and retiring old deploys. The local mode-change fixture verified the selected recovery procedure.
  - Depends on C05.
  - Validate with the transition rehearsal in T05 and hosted coverage in T07.
  - Trace
    - “The project demos can start with fresh sessions under the new configuration.” (Mode changes and rollback)
    - “For a future change between supported modes or an authentication rollback, deploy the chosen configuration with a fresh `JWT_SECRET`.” (Mode changes and rollback)
    - “Recover by deploying compatible source with a fresh key and #299's protections.” (Mode changes and rollback)

- [x] T02 `[validation]` Run the backend and OpenAPI checks. Start with `session-cookie.test.ts`, `session-cookie-origin.test.ts`, `cookie-write-origin.test.ts` and `api.test.ts` under `src/tests/backend`. Check valid and invalid settings, issue and expiry attributes for both modes, exact cookie names, malformed or duplicate values, and retained authorization and Bearer behavior. Compare trusted own or explicitly listed origins with unlisted siblings, wildcard and path-only entries in both modes. Keep #299's assertions for rejected provenance on all three session operations with and without incoming cookies, the token-only path and guest retry. Record commands and results.
  - Evidence — Ran `test:backend --runInBand --runTestsByPath` on `session-cookie.test.ts`, `session-cookie-origin.test.ts`, `cookie-write-origin.test.ts`, `api.test.ts` and `utilities.test.ts` under `src/tests/backend` (209 passed), plus `test:frontend:unit --runInBand --runTestsByPath src/tests/frontend/auth-service.login-guest.test.ts` (11 passed).
  - Depends on C04.
  - Trace
    - “Extend the merged env, session-cookie, provenance, resource-write and API tests.” (Validation Strategy)
    - “Reuse #299's trusted and untrusted provenance cases, including exact origins in both modes and wildcard, path-only and unlisted sibling origins.” (Validation Strategy)
    - “Check the cookie-free token-only response and existing guest retry.” (Validation Strategy)

- [x] T03 `[validation]` Verify the Chromium session lifecycle on disposable HTTPS using the [#388 fixtures](https://github.com/rendall/simple-comment/blob/0b4f58e52c46a7b90e00ddf50ca6efdf41bc41d6/docs/archive/cross-site-authentication-reproduction.tar.gz), with the post-#299 widget and API and the candidate's actual response headers. Verify Strict on the API's own page and a trusted sibling site with partitioning off. Compare the unrelated control and partitioned candidate with ordinary third-party cookies blocked. Check ordinary signup and sign-in, owner, guest, reply after reload, expiry, logout and one moderation visibility control. Include a smoke check for HTTP loopback development. Record actual browser version, settings and outcome without credentials.
  - Evidence — Chromium 156 on disposable HTTPS verified Strict on the API page and its sibling embed. With ordinary third-party cookies blocked, the unpartitioned control returned verification 401 after issuance. The opt-in passed ordinary signup and sign-in, owner, guest POST, reply after reload, expiry, logout and moderation visibility. The HTTP loopback control returned 200 → 200 → 202 → 401. [Reproduction archive](../archive/partitioned-cookie-reproduction.tar.gz)
  - Depends on T02.
  - Trace
    - “Verify the default Strict cookie on same-origin and trusted sibling origins and the partitioned flow on an unrelated origin with ordinary third-party cookies blocked in Chromium.” (Validation Strategy)
    - “Exercise ordinary, owner and guest sign-in, reply after reload, cookie expiry, logout and one moderation visibility control.” (Validation Strategy)
    - “Verify the default and opt-in attributes, matching expiry, `Secure` on HTTPS and the working HTTP loopback path.” (Validation Strategy)

- [x] T04 `[validation]` Verify separate sessions across two unrelated top-level sites and the API demonstration page in one Chromium profile. Use distinct test identities and confirm that logging out of one leaves the other two sessions active after reload.
  - Evidence — One Chromium profile held different identities for two unrelated sites and the API demo. Signing out of the first publisher resulted in 401 there and preserved 200 with the expected identities in the other two contexts.
  - Depends on T03.
  - Trace
    - “The two unrelated top-level sites and the demo hold independent browser sessions.” (Acceptance Criteria)
    - “Check isolation across two unrelated publisher sites and the demo.” (Validation Strategy)

- [x] T05 `[validation]` Rehearse one local Strict → partitioned → Strict round trip on the same disposable API hostname. Use fresh keys on the switch and rollback. Keep the issued cookies in the browser. Confirm that the earlier Strict session stays signed out when its name becomes active again, including while a partitioned cookie remains present. Sign in again and verify an authorized reply. Record the results without keys or cookie values.
  - Evidence — One Strict → partitioned → Strict round trip on the same HTTPS API used fresh keys. The first mode switch and logout with both cookie names present left verification at 401. Rollback with both cookies retained returned 401 from verification and a protected moderation call. Fresh sign-in and reply returned 200 and 201. The fixture used the normal text request format for the protected write after correcting its initial CORS setup.
  - Depends on C06 and T03.
  - Trace
    - “Rehearse one Strict → partitioned → Strict transition on the same disposable API hostname with fresh keys and retained cookies.” (Acceptance Criteria)
    - “Tokens from earlier deployments remain unusable even when their cookie name becomes active.” (Acceptance Criteria)

- [x] T06 `[validation]` Record target browser coverage for the cross-site configuration. Run a compact sign-in, reload, reply and logout comparison in current Firefox and actual Safari where available. Record exact versions, privacy settings and whether browser storage was partitioned. Include iOS if available and state which platforms remain unverified.
  - Evidence — Verified Chromium 156.0.8078.79 on Debian 13. The available Firefox ESR 153.8.0 could not expose a WebDriver endpoint in this environment. Firefox, Safari and iOS are unverified and remain part of the compatibility rehearsal.
  - Depends on T03.
  - Trace
    - “Check current Chromium, Firefox and actual Safari where available.” (Validation Strategy)
    - “Record exact versions, privacy settings and missing coverage, including iOS.” (Validation Strategy)

- [x] T07 `[release]` Record the hosted verification handoff. Carry the disposable Netlify cross-site check into the release-readiness rehearsal. Confirm the handoff in the PR and keep installation claims limited to verified coverage.
  - Evidence — Hosted verification is deferred, as approved, to the release-readiness installation rehearsal. That rehearsal owns the HTTPS deployment, unrelated publisher and browser compatibility checks before broader support is advertised.
  - Depends on T06. The hosted rehearsal occurs before broader rollout.
  - Trace
    - “Consolidate hosted verification into the pre-release installation rehearsal on a disposable Netlify installation with an unrelated HTTPS publisher.” (Validation Strategy)
    - “Public cross-site guidance requires a passing disposable hosted smoke test with #299's protections in place.” (Acceptance Criteria)

- [x] T08 `[validation]` Compare shipped cost against T01. Use `perf:assets` and the browser fixture with matching frontend API URLs to compare the frontend assets and startup requests. Check one `Set-Cookie` per successful browser issuance or expiry response and zero for the token-only response. Record overhead from old cookies in requests if observed.
  - Evidence — Matched builds from `e47c534` and `90f9635` had identical dist trees and dependency manifests. Initial JS/CSS was 70,184 bytes gzipped and deferred Markdown 42,163 bytes. Fresh startup made the same topic and verify GETs. The guest POST caused no preflight. The fixture observed 176 session-cookie bytes with one Strict cookie and 373 with both names retained on rollback. One Set-Cookie is issued or expired per browser operation. Token-only guest issuance stays cookie-free.
  - Depends on T03.
  - Trace
    - “Use `perf:assets` and the browser fixture to compare shipped frontend assets and startup requests.” (Validation Strategy)
    - “Check there is one `Set-Cookie` on a successful browser issuance or expiry response and report any observed overhead from old cookies in requests.” (Validation Strategy)

- [x] T09 `[validation]` Record implementation PR readiness against `master`. Confirm the merged #299 base, the new default, removal of the old runtime setting and alignment of active examples. Run `yarn run ci:local` and attach validation evidence and any deferred release coverage to the PR.
  - Evidence — `yarn run ci:local` passed lint, format, type checking, production build and all 1357 tests, including the review follow-up. The local environment used the installed MongoDB binary and skipped the Cypress binary download. The separate browser runs used Chromium. The branch includes #299 and defaults partitioning off.
  - Depends on C06 and T02 through T08, including recorded dispositions for target browsers and hosted coverage.
  - Trace
    - “Runtime configuration and active examples use `PARTITIONED_COOKIES` as the sole cookie switch.” (Acceptance Criteria)
    - “Validate the OpenAPI contract and run `yarn run ci:local` for the implementation PR.” (Validation Strategy)

- [x] T10 `[docs]` Review the active documentation and README. Check that the README roadmap records #388 implementation and the pending hosted rehearsal, and that the installation, configuration, troubleshooting, API and operator guides agree on settings, authorization and verified coverage. Check the same-site examples and the greenfield operating principle.
  - Evidence — Reviewed the README, installation, configuration, troubleshooting, guest-authentication, API and operator guides. Updated the #388 roadmap checkbox to implemented with the hosted rehearsal pending. Corrected the setup checkpoints and guest cookie wording, and verified the current examples and links. The pre-1.0 principle is recorded in AGENTS.md.
  - Depends on T09.
  - Trace
    - “Finish with a documentation pass across the active guides and README.” (In Scope)
    - “Record implementation and hosted release readiness separately in the Road to 1.0 checklist.” (In Scope)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Pin the merged #299 base and comparison conditions. | T01 | mechanical |
| Authorize exact origins independently and use the selected cookie. | C01, C02, C03, C04, T02 | behavior |
| Verify the browser lifecycle, partition scope and target coverage. | T03, T04, T06 | behavior |
| Document configuration and rehearse cutover and recovery. | C05, C06, T05, T07 | behavior |
| Record shipped cost and PR readiness. | T08, T09, T10 | mechanical |
