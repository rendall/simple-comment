# Partitioned cookie sessions checklist

**Proposed for approval.** Production implementation starts after this checklist is approved and #299 has merged into `master`.

Source plan: [Partitioned cookie sessions](partitioned-cookie-sessions.md) · [Approved plan revision](https://github.com/rendall/simple-comment/blob/d14a809b9cd4adc41dcba25c87cb2dee48cde793/docs/plans/partitioned-cookie-sessions.md) · [#299 session integrity plan](https://github.com/rendall/simple-comment/issues/299#issuecomment-7409336253)

## Scope Lock

- Base the implementation and matched measurements on `master` after #299. Extend its shared backend cookie policy. Preserve the browser's `POST /gauth`, its token-only API path, the trusted-origin checks on issuance and expiry, and the guest error and retry behavior.
- Keep unpartitioned sessions as the default. Use distinct cookie names and one active name per installation. Keep the existing HTTPS API address and the established widget, permissions and guest recovery policy.
- Rotate the signing key with each authentication-mode change and rollback. Browser and Bearer clients can obtain fresh credentials. Keep #299's protections during recovery.
- Record actual browser and disposable hosted coverage. The default-off implementation PR can be reviewed with hosted coverage deferred and the reason recorded. A passing hosted check and #299's protections are required for broader rollout and installation guidance. [Scope](partitioned-cookie-sessions.md#in-scope) · [Exclusions](partitioned-cookie-sessions.md#out-of-scope) · [Review and handoff](partitioned-cookie-sessions.md#review-and-handoff)

## Atomic Checklist

- [ ] T01 `[setup]` Record the merged #299 implementation base. Pin the `master` revision and the #299 merge, record the shared cookie module and its actual readers, issuers, expiry and provenance entry points, and confirm the browser and token-only `POST /gauth` contracts. Use this same source revision and build settings for the control and candidate. Keep the implementation branch based on that revision.
  - Trace
    - “Begin production implementation from a `master` revision that includes merged #299.” (Implementation Dependency)
    - “Record that revision and identify the shared backend cookie policy and its callers in the merged code.” (Implementation Dependency)
    - “Use the same post-#299 revision as the common starting point for the baseline and candidate comparisons.” (Implementation Dependency)

- [ ] C01 `[backend]` Validate `SESSION_COOKIE_MODE` in `getBackendEnv()` in `src/lib/env.ts`. Default to `unpartitioned`, accept an explicit `unpartitioned`, require `IS_CROSS_SITE=true` for `partitioned` and reject unknown mode values.
  - Depends on T01.
  - Validate with T02.
  - Trace
    - “Add one Functions setting, `SESSION_COOKIE_MODE`, with `unpartitioned` as the default and `partitioned` as the explicit opt-in.” (In Scope)
    - “Reject unknown values and require `IS_CROSS_SITE=true` for `partitioned`.” (In Scope)

- [ ] C02 `[backend]` Apply the active cookie policy. Extend the shared module recorded in T01 so the use of `simple_comment_token` or `__Host-simple_comment_partitioned_token` changes together for browser issuance in `src/functions/auth.ts` and `src/functions/gauth.ts`, logout via `DELETE /auth`, and cookie parsing for `/verify` and authenticated requests. Keep expiry matching the issuing name and scope. Use exact active-name matching and treat duplicate active cookies as unusable while retaining presence for the existing write-origin guards in `src/lib/backend-utilities.ts`. Ignore inactive cookies and retain the active-cookie precedence over Bearer authorization. Retain the #299 provenance rules and its cookie-free token-only branch.
  - Preserve the ordinary cookie's attributes from the merged base. In partitioned mode use `Partitioned`, `Secure`, `HttpOnly`, `SameSite=None`, `Path=/` and no `Domain`. Retain the merged base's token format, lifetime and success responses.
  - Depends on C01. Keep issuance, expiry and selection in one commit so the enabled mode uses the same policy for each operation.
  - Validate with T02, T03 and T04.
  - Trace
    - “Use one backend cookie policy for issuance, selection and expiry.” (In Scope)
    - “Select only the exact active cookie name for `/verify`, other authenticated requests and cookie-write origin checks.” (In Scope)
    - “Treat duplicate instances of the active cookie as unusable.” (In Scope)
    - “Preserve #299's trusted-origin decision on all three cookie operations, the guest error and retry behavior, and token-only `POST /gauth` with no `Set-Cookie`.” (In Scope)

- [ ] C03 `[backend]` Return the signed-out response for unusable active cookies in `src/functions/verify.ts`. Handle duplicate or otherwise unusable cookies, including expired and retired-key tokens, as `401`. Use a supplied Bearer token when the active cookie is absent. Preserve the merged base's Bearer-only outcomes and service errors.
  - Depends on C02.
  - Validate with T02 and T05.
  - Trace
    - “Return the existing signed-out `401` from `/verify` for an unusable active cookie” (In Scope)
    - “With no active cookie, continue to use a supplied Bearer token or return `401` if absent.” (In Scope)
    - “Preserve Bearer-only verification outcomes and service errors.” (In Scope)

- [ ] C04 `[contract]` Document the cookie contract in `src/schema/simple-comment-openapi3.json` and `docs/API.md`. Describe the two deployment-selected schemes, the attributes for browser issuance and expiry, and the cookie-specific signed-out response. Carry forward #299's `POST /gauth` and token-only behavior.
  - Depends on C03.
  - Validate with the API-to-implementation checks in T02.
  - Trace
    - “Update `docs/API.md` and the OpenAPI cookie schemes, issuance and expiry descriptions, and cookie-specific `/verify` responses.” (In Scope)
    - “Describe the schemes as alternatives selected by the deployment.” (In Scope)

- [ ] C05 `[docs]` Document the Functions setting in `example.env` and `docs/CONFIGURATION.md`. Use the default mode in the example and describe the opt-in, its `IS_CROSS_SITE` requirement and the operators' existing HTTPS API address. Keep the current same-site recommendation pending release verification.
  - Depends on C01.
  - Validate against the setting in C01 and the recorded compatible arrangements in T03 and T07.
  - Trace
    - “Document the configuration and authentication rollback in `example.env`, `docs/CONFIGURATION.md` and `docs/MAINTENANCE.md`.” (In Scope)
    - “Retain the current same-site recommendation pending release verification.” (In Scope)

- [ ] C06 `[docs]` Document the authentication cutover and recovery procedure in `docs/MAINTENANCE.md`. Require a fresh `JWT_SECRET` and a new compatible deployment on each mode change or rollback. Include Bearer-token reissuance, the unpartitioned recovery option, paired `POST /gauth` widget assets, and verification that retired keys are out of service on former deploys and aliases. Link the procedure from the mode setting in `docs/CONFIGURATION.md`.
  - Depends on C05.
  - Validate with the transition rehearsal in T05 and hosted coverage in T07.
  - Trace
    - “A mode transition, including a return to a previous mode, uses a newly generated key in the same deployment.” (Mode changes and rollback)
    - “Use a recovery release that retains #299's protections and its matching `POST /gauth` widget.” (Mode changes and rollback)
    - “The deployment procedure explains key rotation, Bearer reissuance, the recovery release and how to verify previous deploys are out of service.” (Acceptance Criteria)

- [ ] T02 `[validation]` Run the backend and API contract checks. Cover invalid settings, issue and expiry attributes for each valid configuration, both cookie orders, similar and duplicate names, signed-out verification, active-cookie precedence and Bearer-only behavior. Check retired-key rejection on `/verify` and an authenticated API operation. Exercise the merged #299 provenance tests in both modes for issuance and expiry with and without incoming cookies. Verify trusted and rejected resource writes, token-only `POST /gauth` with no cookie, and the #299 guest retry behavior. Record the test commands and results, including the OpenAPI parity check.
  - Depends on C04.
  - Trace
    - “Reuse #299's provenance and token-only guest tests with the opt-in enabled.” (Validation Strategy)
    - “Cover names in either order, similar names, duplicate active names, missing and invalid credentials, active-cookie precedence and Bearer-only requests.” (Validation Strategy)
    - “Cover retired signing keys on `/verify` and an authenticated API operation, normal re-authentication after `401`, and unchanged Bearer-only error behavior for malformed and expired tokens.” (Validation Strategy)

- [ ] T03 `[validation]` Verify the Chromium session lifecycle on disposable HTTPS using the [#388 fixtures](https://github.com/rendall/simple-comment/blob/0b4f58e52c46a7b90e00ddf50ca6efdf41bc41d6/docs/archive/cross-site-authentication-reproduction.tar.gz) and the post-#299 widget and API. Run the existing same-origin and different-origin same-site controls with the default mode. With ordinary third-party cookies blocked, compare the unpartitioned control and partitioned candidate on an unrelated site. Check ordinary signup and sign-in, owner sign-in, guest bootstrap, identity after reload, reply, expiry and logout. Include one moderation visibility check and record the browser version, settings and HTTP outcomes without credentials.
  - Depends on T02.
  - Trace
    - “Run the existing same-origin and different-origin same-site controls and Chromium with ordinary third-party cookies blocked.” (Validation Strategy)
    - “Compare fresh ordinary, owner and guest sign-ins, reply after reload, cookie expiry, logout and moderation visibility.” (Validation Strategy)

- [ ] T04 `[validation]` Verify separate sessions across two unrelated top-level sites and the API demonstration page in one Chromium profile. Use distinct test identities and confirm that logging out of one leaves the other two sessions active after reload.
  - Depends on T03.
  - Trace
    - “The two unrelated top-level sites and the demo hold independent browser sessions.” (Acceptance Criteria)
    - “Use two unrelated publisher sites and the demo in one profile.” (Validation Strategy)

- [ ] T05 `[validation]` Rehearse key rotation and rollback on one disposable API hostname. Test unpartitioned → partitioned → unpartitioned → partitioned using a fresh key at every switch. Use a context that accepts the existing unpartitioned cookie and retain old cookies across mode changes. Exercise sign-out with both names present where the browser sends them, and roll back while a separate partitioned session is still active. Check an untouched profile when a former cookie name becomes active again. Confirm signed-out verification and absence of authenticated access with old credentials, then successful fresh sign-in and reply after each switch. Record the recovery build, stages, results and any coverage limits without retaining keys or credential values.
  - Depends on C06 and T03.
  - Trace
    - “On the same API hostname, run unpartitioned → partitioned → unpartitioned → partitioned with fresh keys and a retained browser profile.” (Acceptance Criteria)
    - “Sign-out with both names present leaves the browser signed out after reload.” (Acceptance Criteria)
    - “The same holds for a supported rollback during which a partitioned session was still active.” (Acceptance Criteria)
    - “Keep at least one browser session untouched through the switch to demonstrate that token invalidation works without browser cleanup.” (Validation Strategy)

- [ ] T06 `[validation]` Record target browser coverage. Run the compact sign-in, reload, reply and logout comparison in current Firefox and actual Safari where available. Record exact versions, privacy settings and whether browser storage was partitioned. Include iOS evidence if available and explicit unverified dispositions otherwise. Use actual results to delimit support claims.
  - Depends on T03.
  - Trace
    - “Check current Chromium, Firefox and actual Safari where available.” (Validation Strategy)
    - “Record exact versions, privacy settings and missing coverage, including iOS.” (Validation Strategy)
    - “Treat verified partition behavior as part of each supported browser claim.” (Validation Strategy)

- [ ] T07 `[release]` Record the disposable hosted rehearsal. When an isolated Netlify installation and unrelated HTTPS publisher are available, use the same API hostname through the transition and rollback. Verify the deployed Functions configuration, credentialed CORS, cookie attributes, reply, logout and the retired deploy boundary. State the exact coverage in the PR. If evidence is unavailable or fails, record the reason and keep broader rollout and new installation guidance pending.
  - Depends on T05. A recorded coverage limit allows default-off PR review. Broader rollout requires a passing result and #299's protections.
  - Trace
    - “Rehearse the transition and rollback on a disposable Netlify installation with an unrelated HTTPS publisher.” (Validation Strategy)
    - “Use the same API hostname throughout and confirm the actual Functions configuration, credentialed CORS, cookie attributes, reply, logout and the retired deploy boundary.” (Validation Strategy)
    - “Broader rollout and installation guidance require #299 and a passing disposable hosted smoke test.” (Acceptance Criteria)

- [ ] T08 `[validation]` Compare the shipped cost against T01. Build both revisions with the same frontend API URL and use `perf:assets` and the browser fixture to check equivalence of assets and startup requests. Compare the count and size of session headers, keeping one `Set-Cookie` per successful browser issuance or expiry response and zero for the token-only response. Record overhead from old cookies in requests if observed.
  - Depends on T03.
  - Trace
    - “Use `perf:assets` and the existing browser fixture to confirm equivalent shipped frontend assets and startup requests.” (Validation Strategy)
    - “Check there is still one `Set-Cookie` on a successful issuance or expiry response and report any observed cookie-header overhead when old browser cookies are present.” (Validation Strategy)

- [ ] T09 `[validation]` Record local CI parity for the standalone implementation PR against `master`. Run `yarn run ci:local` and attach the validation evidence and any deferred release coverage. Confirm the default mode and the merged #299 base in the PR.
  - Depends on C06 and T02 through T08, including a recorded disposition for conditional browser and hosted coverage.
  - Trace
    - “Validate the OpenAPI document and run `yarn run ci:local` for the implementation PR.” (Validation Strategy)
    - “The implementation PR can be reviewed with the opt-in disabled by default.” (Review and Handoff)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Pin the merged #299 code and comparison conditions. | T01 | mechanical |
| Use one active cookie policy for browser sessions. | C01, C02, C03, C04, T02 | behavior |
| Verify the browser lifecycle, partition scope and target coverage. | T03, T04, T06 | behavior |
| Document configuration and rehearse cutover and recovery. | C05, C06, T05, T07 | behavior |
| Record shipped cost and PR validation. | T08, T09 | mechanical |
