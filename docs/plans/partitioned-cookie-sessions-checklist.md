# Partitioned cookie sessions checklist

**Revised for approval.** Production implementation starts after this checklist is approved, on a `master` revision containing #299 and its shared cookie policy.

Source plan: [Partitioned cookie sessions](partitioned-cookie-sessions.md) · [Merged #299 implementation](https://github.com/rendall/simple-comment/pull/398)

## Scope Lock

- Retire `IS_CROSS_SITE` in the same #388 change that makes exact `ALLOW_ORIGIN` trust independent of cookie policy. Default `PARTITIONED_COOKIES` to false and use one active cookie per installation. Keep the existing API address and topic referrer patterns.
- Build on #299's shared backend policy, three session-operation provenance checks, browser `POST /gauth`, cookie-free token-only path and guest retry behavior. Preserve account permissions and moderation.
- Rotate the signing key on a cookie-policy change or authentication rollback, including an upgrade from the old unpartitioned `SameSite=None` cookie to Strict. Use fresh browser and Bearer credentials after rotation.
- Record actual browser and hosted evidence. A default-off PR can be reviewed with a recorded hosted coverage limit. A passing disposable hosted check governs new cross-site installation guidance. [Scope](partitioned-cookie-sessions.md#in-scope) · [Exclusions](partitioned-cookie-sessions.md#out-of-scope) · [Evidence boundary](partitioned-cookie-sessions.md#evidence-boundary)

## Atomic Checklist

- [ ] T01 `[setup]` Record the common source and build conditions. Confirm the implementation branch includes #299 merge `e47c534`, pin the chosen `master` revision and record the cookie-policy and provenance entry points. Use matched API URLs and the post-#299 widget in both builds. Keep the earlier Chromium experiment identified by its own revision and fixture.
  - Trace
    - “Build on `master` with #299 merged at `e47c534`.” (Implementation Base)
    - “Pin the common post-#299 source revision and build settings for the control and candidate comparisons.” (Implementation Base)

- [ ] C01 `[backend]` Read the exact session cookie name in `hasTokenCookie()` and `getCookieToken()` in `src/lib/backend-utilities.ts`, using the name exported by `src/lib/session-cookie.ts`. Treat duplicate active values as unusable while retaining presence for the existing origin guards and active-cookie precedence. Ignore cookies with other names.
  - Depends on T01.
  - Validate with T02 and T05.
  - Trace
    - “Select only the exact active cookie name for `/verify`, other authenticated requests and cookie-write origin checks.” (In Scope)
    - “Treat duplicate instances of the active cookie as unusable.” (In Scope)
    - “Its presence still triggers the existing write-origin checks.” (In Scope)

- [ ] C02 `[backend]` Cut over to the independent trust and cookie settings. Replace the old setting in `getBackendEnv()` in `src/lib/env.ts` with `PARTITIONED_COOKIES`, accepting unset, `false` or `true` and rejecting other values. Remove the flag condition in `getRequestProvenance()` in `src/lib/backend-utilities.ts` so existing exact origin matching applies in either mode. Retain the #299 provenance checks and current credentialed CORS behavior.
  - Update `issueSessionCookie()`, `expireSessionCookie()` and `SESSION_COOKIE_NAME` in `src/lib/session-cookie.ts` together. Use host-only `simple_comment_token` with `SameSite=Strict`, `HttpOnly`, and `Path=/` by default. Use `__Host-simple_comment_partitioned_token` with `SameSite=None`, `HttpOnly`, `Path=/`, `Secure`, and `Partitioned` when enabled. Use `Secure` on HTTPS and preserve HTTP loopback development. Pass the platform request URL through browser issuance in `src/functions/auth.ts` and `src/functions/gauth.ts` and the `DELETE /auth` expiry path (`MongodbService.authDELETE()` in the merged base). Preserve matching expiry, token lifetimes, the guest retry behavior and the cookie-free token-only branch.
  - Depends on C01. Keep the removal, independent trust decision and cookie mode activation in one commit so the released configuration is coherent.
  - Validate with T02, T03, T04 and T05.
  - Trace
    - “Replace `IS_CROSS_SITE` with the single Functions setting `PARTITIONED_COOKIES` in #388.” (In Scope)
    - “Remove the old flag condition from `getRequestProvenance()`.” (In Scope)
    - “Extend the shared policy for issuance, selection and expiry.” (In Scope)
    - “Use `Secure` on HTTPS for both modes and retain the HTTP loopback development flow.” (In Scope)

- [ ] C03 `[backend]` Return the signed-out response from `src/functions/verify.ts` for an unusable active cookie. Return `401` for expired or retired-key cookie tokens and ambiguous values. Use the existing Bearer path in the absence of the active cookie, including when the inactive cookie is present. Preserve Bearer-only verification outcomes and service errors.
  - Depends on C02.
  - Validate with T02 and T05.
  - Trace
    - “Return the existing signed-out `401` from `/verify` for an unusable active cookie, including a rejected signature, expiry or ambiguous values.” (In Scope)
    - “Keep active-cookie precedence over Bearer authorization and accept a supplied Bearer token when the active cookie is absent.” (In Scope)

- [ ] C04 `[contract]` Document the cookie contract in `src/schema/simple-comment-openapi3.json` and `docs/API.md`. Describe exact trusted origins independently of cookie mode, the active cookie schemes, issue and expiry attributes, and the cookie-specific signed-out response. Carry forward #299's `POST /gauth` and token-only contract.
  - Depends on C03.
  - Validate with the API-to-implementation checks in T02.
  - Trace
    - “Update `docs/API.md` and the OpenAPI cookie schemes, issuance and expiry descriptions, and cookie-specific `/verify` responses.” (In Scope)
    - “Describe the schemes as alternatives selected by the deployment.” (In Scope)

- [ ] C05 `[docs]` Update `example.env`, `docs/CONFIGURATION.md`, `docs/INSTALLATION.md` and `docs/TROUBLESHOOTING.md` for the one-setting design. Give both same-site arrangements the default Strict mode. Explain that an exact `ALLOW_ORIGIN` entry conveys cookie and signed-in-write trust independently of the flag. Keep scoped topic referrer examples and restrict new cross-site installation guidance to verified arrangements.
  - Depends on C02.
  - Validate against the setting in C02 and the observed behavior in T03 and T07.
  - Trace
    - “Update active installation, configuration and troubleshooting instructions and `example.env` in the same PR as the configuration change.” (In Scope)
    - “Describe exact origin trust and the default same-site setup.” (In Scope)
    - “Public cross-site guidance requires a passing disposable hosted smoke test with #299's protections in place.” (Acceptance Criteria)

- [ ] C06 `[docs]` Document the upgrade and authentication rollback in `docs/MAINTENANCE.md` and link it from the configuration reference. Explain exact origin review, removal of the retired setting, when the old `SameSite=None` cookie requires rotation, Bearer reissuance and recovery with a fresh signing key. Require a release that retains #299, matching POST-capable widget assets and verification that former deployments are out of service.
  - Depends on C05.
  - Validate with the transition rehearsal in T05 and hosted coverage in T07.
  - Trace
    - “Each exact origin entry now grants trusted embed access independently of cookie policy.” (Cutover and rollback)
    - “Include the first upgrade from the old `SameSite=None` cookie to Strict.” (Cutover and rollback)
    - “Use a recovery release that retains #299's protections and its matching `POST /gauth` widget.” (Cutover and rollback)

- [ ] T02 `[validation]` Run the backend and OpenAPI checks. Start with `session-cookie.test.ts`, `session-cookie-origin.test.ts`, `cookie-write-origin.test.ts` and `api.test.ts` under `src/tests/backend`. Check valid and invalid settings, issue and expiry attributes for both modes, exact cookie names, malformed or duplicate values, and retained authorization and Bearer behavior. Compare trusted own or explicitly listed origins with unlisted siblings, wildcard and path-only entries in both modes. Keep #299's assertions for rejected provenance on all three session operations with and without incoming cookies, the token-only path and guest retry. Record commands and results.
  - Depends on C04.
  - Trace
    - “Extend the merged env, session-cookie, provenance, resource-write and API tests.” (Validation Strategy)
    - “Reuse #299's trusted and untrusted provenance cases, including exact origins in both modes and wildcard, path-only and unlisted sibling origins.” (Validation Strategy)
    - “Check the cookie-free token-only response and existing guest retry.” (Validation Strategy)

- [ ] T03 `[validation]` Verify the Chromium session lifecycle on disposable HTTPS using the [#388 fixtures](https://github.com/rendall/simple-comment/blob/0b4f58e52c46a7b90e00ddf50ca6efdf41bc41d6/docs/archive/cross-site-authentication-reproduction.tar.gz), with the post-#299 widget and API and the candidate's actual response headers. Verify Strict on the API's own page and a trusted sibling site with partitioning off. Check an existing Strict session across an upgrade with the key retained. Compare the unrelated control and partitioned candidate with ordinary third-party cookies blocked. Check ordinary signup and sign-in, owner, guest, reply after reload, expiry, logout and one moderation visibility control. Include a smoke check for HTTP loopback development. Record actual browser version, settings and outcome without credentials.
  - Depends on T02.
  - Trace
    - “Verify the default Strict cookie on same-origin and trusted sibling origins and the partitioned flow on an unrelated origin with ordinary third-party cookies blocked in Chromium.” (Validation Strategy)
    - “Exercise ordinary, owner and guest sign-in, reply after reload, cookie expiry, logout and one moderation visibility control.” (Validation Strategy)
    - “Verify the default and opt-in attributes, matching expiry, `Secure` on HTTPS and the working HTTP loopback path.” (Validation Strategy)

- [ ] T04 `[validation]` Verify separate sessions across two unrelated top-level sites and the API demonstration page in one Chromium profile. Use distinct test identities and confirm that logging out of one leaves the other two sessions active after reload.
  - Depends on T03.
  - Trace
    - “The two unrelated top-level sites and the demo hold independent browser sessions.” (Acceptance Criteria)
    - “Check isolation across two unrelated publisher sites and the demo.” (Validation Strategy)

- [ ] T05 `[validation]` Rehearse key rotation and rollback on one disposable API hostname. Start with a retained `SameSite=None` cookie issued by post-#299 master. Rotate on the switch to Strict and check signed-out verification with the old cookie still present. Rehearse Strict → partitioned → Strict → partitioned, rotating the key on each switch. Check an untouched session when its cookie name becomes active again. Confirm logout with both names present, rollback while a partitioned session is active, access denied by retired credentials and successful fresh sign-in and reply after each switch. Record results without retaining keys or credential values.
  - Depends on C06 and T03.
  - Trace
    - “On the same API hostname, reject a pre-upgrade `SameSite=None` session after changing to Strict with a fresh key.” (Acceptance Criteria)
    - “Rehearse Strict → partitioned → Strict → partitioned with fresh keys and retained browser cookies.” (Acceptance Criteria)
    - “Rehearse the policy changes and rollback with at least one browser session untouched through the switch to prove that key rotation works without browser cleanup.” (Validation Strategy)

- [ ] T06 `[validation]` Record target browser coverage for the cross-site configuration. Run a compact sign-in, reload, reply and logout comparison in current Firefox and actual Safari where available. Record exact versions, privacy settings and whether browser storage was partitioned. Include iOS if available and state which platforms remain unverified.
  - Depends on T03.
  - Trace
    - “Check current Chromium, Firefox and actual Safari where available.” (Validation Strategy)
    - “Record exact versions, privacy settings and missing coverage, including iOS.” (Validation Strategy)

- [ ] T07 `[release]` Record the disposable hosted rehearsal. When an isolated Netlify installation and unrelated HTTPS publisher are available, use the same API hostname through the transition and rollback. Verify the deployed Functions configuration, credentialed CORS, cookie attributes, reply, logout and the retired deploy boundary. Attach results to the PR. Record any missing or failing coverage and keep broader rollout and new cross-site installation guidance pending.
  - Depends on T05. A recorded coverage limit allows default-off PR review.
  - Trace
    - “Rehearse the transition and rollback on a disposable Netlify installation with an unrelated HTTPS publisher.” (Validation Strategy)
    - “Public cross-site guidance requires a passing disposable hosted smoke test with #299's protections in place.” (Acceptance Criteria)

- [ ] T08 `[validation]` Compare shipped cost against T01. Use `perf:assets` and the browser fixture with matching frontend API URLs to compare the frontend assets and startup requests. Check one `Set-Cookie` per successful browser issuance or expiry response and zero for the token-only response. Record overhead from old cookies in requests if observed.
  - Depends on T03.
  - Trace
    - “Use `perf:assets` and the browser fixture to compare shipped frontend assets and startup requests.” (Validation Strategy)
    - “Check there is one `Set-Cookie` on a successful browser issuance or expiry response and report any observed overhead from old cookies in requests.” (Validation Strategy)

- [ ] T09 `[validation]` Record implementation PR readiness against `master`. Confirm the merged #299 base, the new default, removal of the old runtime setting and alignment of active examples. Run `yarn run ci:local` and attach validation evidence and any deferred release coverage to the PR.
  - Depends on C06 and T02 through T08, including recorded dispositions for target browsers and hosted coverage.
  - Trace
    - “Runtime configuration and active examples use `PARTITIONED_COOKIES` as the sole cookie switch.” (Acceptance Criteria)
    - “Validate the OpenAPI contract and run `yarn run ci:local` for the implementation PR.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Pin the merged #299 base and comparison conditions. | T01 | mechanical |
| Authorize exact origins independently and use the selected cookie. | C01, C02, C03, C04, T02 | behavior |
| Verify the browser lifecycle, partition scope and target coverage. | T03, T04, T06 | behavior |
| Document configuration and rehearse cutover and recovery. | C05, C06, T05, T07 | behavior |
| Record shipped cost and PR readiness. | T08, T09 | mechanical |
