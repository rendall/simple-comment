# Partitioned cookie sessions

**Status — Approved for implementation.** [Approved revision](https://github.com/rendall/simple-comment/blob/fedbab873158d37d378db25fcfd9118502a84760/docs/plans/partitioned-cookie-sessions.md) · [#388 investigation](https://github.com/rendall/simple-comment/issues/388#issuecomment-7397280497) · [Investigation evidence](https://github.com/rendall/simple-comment/pull/397) · [Plan conventions](../norms/plan.md)

## Goal

Let installation owners grant access to specific websites and enable partitioned sessions for unrelated sites when needed. Support changes on the current API address without bringing old sessions back.

## Intent

An owner lists the addresses they trust to host the widget. Visitors on the same site can sign in, reply and sign out with the default cookie. An installation that also serves an unrelated site uses one cookie opt-in. When cookie policy changes, visitors sign in again and their accounts and comments remain available. A guest may return as a new identity.

## Implementation Base

Build on `master` with #299 merged at `e47c534`. Extend `src/lib/session-cookie.ts` and reuse `getRequestProvenance()` from `src/lib/backend-utilities.ts`. Pin the common post-#299 source revision and build settings for the control and candidate comparisons. [Merged PR #398](https://github.com/rendall/simple-comment/pull/398) · [Shared cookie policy](../../src/lib/session-cookie.ts) · [Provenance](../../src/lib/backend-utilities.ts#L493)

## In Scope

Use the project’s pre-1.0 greenfield assumption. Work with fresh sessions on the project demos and in test fixtures. No legacy install or cookie migration is required. [Contributor norms](../../AGENTS.md#pre-10-development)

- Replace `IS_CROSS_SITE` with the single Functions setting `PARTITIONED_COOKIES` in #388. Default to false, accept `true` or `false` when configured and reject other values. Remove the old runtime setting without a compatibility alias. Apply one cookie mode to the installation, including its demonstration page.
- Trust the API's own origin and canonical origins explicitly listed in `ALLOW_ORIGIN` independently of cookie mode. Remove the old flag condition from `getRequestProvenance()`. Keep #299's checks for valid provenance, its same-origin proxy handling, its `Referer` fallback and the exact credentialed CORS behavior. Use existing referrer patterns for topic creation. Wildcard and path-only entries confer no cookie or write trust. The trusted-source decision is separate from account permissions and moderation. [Current configuration](../CONFIGURATION.md#allowed-origins-and-new-discussions)
- Extend the shared policy for issuance, selection and expiry. `POST /auth` covers ordinary sign-in after signup, existing members, the owner and returning guests. Browser `POST /gauth` covers new guest bootstrap. `DELETE /auth` expires the active cookie on the same host and path, in the current partition when enabled. Use `Secure` on HTTPS for both modes and retain the HTTP loopback development flow. Obtain the request scheme from the platform's request URL. Preserve #299's provenance checks on all three operations even when no cookie arrives, the guest error and retry behavior, the cookie-free token-only `POST /gauth` and the merged token format, lifetime and success responses. [Sign-in and logout route](../../src/functions/auth.ts) · [Guest route](../../src/functions/gauth.ts)
- Select only the exact active cookie name for `/verify`, other authenticated requests and cookie-write origin checks. Ignore the inactive cookie even when both names are sent. Treat duplicate instances of the active cookie as unusable. Its presence still triggers the existing write-origin checks. Keep active-cookie precedence over Bearer authorization and accept a supplied Bearer token when the active cookie is absent. [Cookie readers](../../src/lib/backend-utilities.ts#L357) · [Verification handler](../../src/functions/verify.ts#L53)
- Return the existing signed-out `401` from `/verify` for an unusable active cookie, including a rejected signature, expiry or ambiguous values. Preserve Bearer-only verification outcomes and service errors. Other endpoints continue to apply their permissions. The widget already treats a verification `401` as signed out, including clearing its saved user record under the current guest policy. [Widget startup](../../src/lib/auth-service.ts#L300) · [Guest recovery issue #213](https://github.com/rendall/simple-comment/issues/213)
- Update active installation, configuration and troubleshooting instructions and `example.env` in the same PR as the configuration change. Describe exact origin trust and the default same-site setup. Document the cutover and authentication rollback in `docs/MAINTENANCE.md`. Update `docs/API.md` and the OpenAPI cookie schemes, issuance and expiry descriptions, and cookie-specific `/verify` responses. Describe the schemes as alternatives selected by the deployment. Keep historical records tied to their measured revisions. Finish with a documentation pass across the active guides and README. Record implementation and hosted release readiness separately in the Road to 1.0 checklist. [Installation guide](../INSTALLATION.md#4-add-comments-to-your-website) · [API](../API.md) · [OpenAPI document](../../src/schema/simple-comment-openapi3.json)

| Website and API | Setting | Cookie |
| --- | --- | --- |
| Same origin or distinct origins on the same HTTPS site | `PARTITIONED_COOKIES` unset or false | Host-only `simple_comment_token` with `Path=/`, `HttpOnly`, `SameSite=Strict`, and `Secure` on HTTPS |
| Installation serves an unrelated HTTPS site | `PARTITIONED_COOKIES=true` | Host-only `__Host-simple_comment_partitioned_token` with `Path=/`, `HttpOnly`, `SameSite=None`, `Secure`, and `Partitioned` |

## Mode changes and rollback

Installation owners select the trusted origins and cookie mode when setting up a deployment. The project demos can start with fresh sessions under the new configuration.

For a future change between supported modes or an authentication rollback, deploy the chosen configuration with a fresh `JWT_SECRET`. This keeps a former session from becoming valid when its cookie name becomes active again. Browser and Bearer clients get fresh credentials after that deployment. Routine updates in the same mode can keep the current key. [Signing-key rotation](../CONFIGURATION.md#owner-sign-in-and-password-changes)

Recover by deploying compatible source with a fresh key and #299's protections. On Netlify, republishing a previous deploy can restore its original key. Retire affected earlier deployments that still serve the same data and check reply after signing in again. Logout expires the active cookie on the current site and preserves independent sessions on other top-level sites. [Netlify Functions environment](https://docs.netlify.com/build/functions/environment-variables/#overrides-and-limitations)

## Out of Scope

- Read-only cross-origin configuration, wildcard origin trust, browser or request-based mode selection, and a dedicated API hostname to separate old cookies. Same-site hosting is the alternative when cross-site support is unverified or unavailable.
- Guest recovery, account-status revocation, per-session revocation and session stores. Guest recovery stays best-effort. [#213](https://github.com/rendall/simple-comment/issues/213) · [#293](https://github.com/rendall/simple-comment/issues/293)
- Changes to topic identity or creation policy, asset distribution, public diagnostics, new credential transports, runtime dependencies or database reads on the authentication path. Implementation and disposable validation precede any live activation.

## Evidence Boundary

The side investigation used the real widget and compiled pre-#299 handlers at `85b46dc` in Chromium 156 on disposable HTTPS. On sibling origins, `SameSite=Strict` worked for sign-in, reply and logout once the existing exact-origin permission was enabled and the fixture changed the cookie attribute. On unrelated sites, the partitioned candidate passed the same flow with ordinary third-party cookies blocked. This was an experiment with a response adapter and a scratch candidate. #299 separately verified its session flows on local HTTPS with the previous cookie settings. The revised production configuration, Firefox, Safari, iOS and representative hosted deployment still need their own evidence. [Investigation report](https://github.com/rendall/simple-comment/blob/0b4f58e52c46a7b90e00ddf50ca6efdf41bc41d6/docs/archive/cross-site-authentication-investigation.md) · [#299 validation](https://github.com/rendall/simple-comment/pull/398)

## Acceptance Criteria

- With partitioning off, both same-origin and explicitly trusted same-site cross-origin installations use Strict cookies and support sign-in, reply after reload and logout. Exact trust works in either cookie mode. All three #299 cookie operations reject untrusted provenance, the ordinary write guard still checks origin, and the token-only guest response stays cookie-free.
- In a verified cross-site browser, ordinary signup and sign-in, owner sign-in and guest bootstrap persist through reload, allow an authenticated reply and clear on logout. The two unrelated top-level sites and the demo hold independent browser sessions. An inactive cookie never supplies an identity or prevents use of the active cookie.
- Rehearse one Strict → partitioned → Strict transition on the same disposable API hostname with fresh keys and retained cookies. Tokens from earlier deployments remain unusable even when their cookie name becomes active. Sign-out with both names present leaves the browser signed out. Fresh sign-in works after every transition.
- Runtime configuration and active examples use `PARTITIONED_COOKIES` as the sole cookie switch. The operator guide explains default setup and how to change or roll back a supported mode. Public cross-site guidance requires a passing disposable hosted smoke test with #299's protections in place. Published compatibility follows verified browser and hosting combinations.

## Validation Strategy

1. **Backend and contract.** Extend the merged env, session-cookie, provenance, resource-write and API tests. Verify the default and opt-in attributes, matching expiry, `Secure` on HTTPS and the working HTTP loopback path. Reuse #299's trusted and untrusted provenance cases, including exact origins in both modes and wildcard, path-only and unlisted sibling origins. Check the cookie-free token-only response and existing guest retry. Cover both cookie orders, similar and duplicate names, active-cookie precedence, Bearer-only outcomes, and retired-key rejection on `/verify` and an authenticated API operation. Validate the OpenAPI contract and run `yarn run ci:local` for the implementation PR. [CI parity](../norms/ci-parity.md)
2. **Browser lifecycle.** Reuse the #388 HTTPS fixtures with the post-#299 widget and API. Verify the default Strict cookie on same-origin and trusted sibling origins and the partitioned flow on an unrelated origin with ordinary third-party cookies blocked in Chromium. Exercise ordinary, owner and guest sign-in, reply after reload, cookie expiry, logout and one moderation visibility control. Check isolation across two unrelated publisher sites and the demo. Rehearse the policy changes and rollback with at least one browser session untouched through the switch to prove that key rotation works without browser cleanup.
3. **Hosted release evidence.** Consolidate hosted verification into the pre-release installation rehearsal on a disposable Netlify installation with an unrelated HTTPS publisher. Verify the actual Functions configuration, credentialed CORS, cookie attributes, reply after reload and logout in that rehearsal. Check current Chromium, Firefox and actual Safari where available. Record exact versions, privacy settings and missing coverage, including iOS. The server does not receive partition metadata in `Cookie`. Treat verified partition behavior as part of each supported browser claim. [How partitioning works](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies/Partitioned_cookies)
4. **Shipped cost.** Build from the same post-#299 source with matching frontend API URLs. Use `perf:assets` and the browser fixture to compare shipped frontend assets and startup requests. Check there is one `Set-Cookie` on a successful browser issuance or expiry response and report any observed overhead from old cookies in requests. Runtime timing baselines are outside this comparison. [Performance policy](../PERFORMANCE_POLICY.md)

## Review and Handoff

Remove the old switch in the same PR that separates exact origin trust from cookie policy. The approved configuration extends the merged #299 base. Exercise new-mode rollback once locally. Hosted verification is deferred to the release-readiness rehearsal and does not block review of the default-off implementation. A passing hosted check and verified browser coverage govern broader rollout. [Checklist conventions](../norms/checklist.md)
