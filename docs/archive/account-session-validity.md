# Require an active account for session authorization

Status — Design approved in coordinated review · Implementation base `5bedb24`

[#293](https://github.com/rendall/simple-comment/issues/293) · [Approved design at `c8ede38`](https://github.com/rendall/simple-comment/blob/c8ede38fcf3fa80f95f9949395589d89740bc4e1/docs/plans/account-session-validity.md) · [Plan conventions](../norms/plan.md) · [1.0 release readiness](../RELEASE_READINESS.md)

## Goal

A valid session token identifies a signed-in user only while the account exists and is active. The same rule applies to cookies and Bearer tokens.

## Intent

Once an account is deleted, its old session has only the access of a signed-out visitor. A first-time guest or owner has an account by the time sign-in succeeds. Returning guests can still recover their identity, and a temporary service failure leaves their saved credentials available for retry.

## Current Behavior

Protected mutations and restricted discussion reads already check an active account. `/verify` checks the token alone for both transports. First-time guest and owner sign-in currently issue normal tokens before an account exists, so profile reads and guest registration have exceptions that grant access based on the signed ID alone. Account deletion already leaves a permanent ID reservation. [Source assessment at `3240c2f`](https://github.com/rendall/simple-comment/blob/945afd4d1cf5569a52290faa9be822f6dd6dc208/docs/plans/account-session-validity.md#engineering-assessment)

## In Scope

### Account authorization

For session requests, validate the token signature, expiry and nonempty string user ID before looking up the account. Centralize the check in the existing active-account lookup, using the `users.id` index and primary reads. An active result must match the signed ID and exclude deleted-account reservations. Reuse the actor record for role, ownership and visibility decisions. A self-profile read uses one account record for both actor and target. [Active account lookup](../../src/lib/MongodbService.ts#L260-L269) · [Index registry](../../scripts/database-indexes.ts)

Return `401` from `/verify` and protected operations for a missing or reserved account. In that case, public operations apply the same policy and visibility as for an anonymous visitor. Existing provenance checks still apply to writes. An account lookup failure returns a `5xx` service error. Keep verification responses non-cacheable and retain existing handling of malformed and expired credentials. [API contract](../API.md#verify) · [Participation policy](../POLICY.md)

### Account creation and session issuance

- **Guest.** `POST /gauth` accepts `name` and `email` using the current registration form encoding. It validates and creates the guest before issuing credentials. The existing successful path requires both `isGuestAccountAllowed` and `canGuestCreateUser` for a new guest. Allocate the ID and challenge on the server, keep the configured owner ID reserved, and use the unique index to reject collisions. In cookie mode, return `200` with the active cookie and the created account's `id` in the JSON body. The widget checks that same ID against the final `/verify` result and profile. Explicit token-only mode returns the JWT as plain text without setting a cookie. `POST /user` handles ordinary registration. [Current guest flow](../GUEST_AUTHENTICATION_FLOW.md) · [Guest API](../API.md#gauth)
- **Owner.** `POST /auth` checks the configured password before creating a missing owner. Reuse the profile defaults, role initialization and duplicate-key handling. A concurrent active owner insert can satisfy initialization. A reservation or database failure during account creation prevents issuance. Profile GETs become read-only and use the same active-account rules as other reads. [Current sign-in](../../src/lib/MongodbService.ts#L287-L334) · [Owner profile initialization](../../src/lib/MongodbService.ts#L481-L559)

Preserve trusted-origin checks and active cookie selection and precedence in both modes. Explicit logout can expire the active cookie without a lookup. Adjust the widget's guest sign-in, the OpenAPI 3 contract and the affected API, policy and maintenance guides together. Document `/gauth` and first-time owner `/auth` as account writes for maintenance. [Cookie policy](../API.md#session-cookies) · [OpenAPI 3](../../src/schema/simple-comment-openapi3.json)

## Coordination

### Authentication operation ownership and guest recovery

#212 merged in PR #416. Use the existing `runOperation` and `runStep` boundary in `createAuthService()` for the one guest creation request and subsequent verification. Keep the created account ID in that admitted attempt. Use the existing `verifySelf()` callback before the profile request to check current operation ownership and the verified claim's ID. Check the returned profile's ID and usable guest credentials before `completeSignIn()` publishes or persists it. The public profile for the same ID lacks the guest challenge needed for a verified replacement. The normal new-guest flow uses the single creation request and the two existing verification requests. [Merged #212 implementation](https://github.com/rendall/simple-comment/pull/416) · [Merged handoff](https://github.com/rendall/simple-comment/issues/293#issuecomment-7440170647)

An admitted sign-in finishes normally after a visitor dismisses the initiating draft. The dismissed draft stays detached, and a different submission needs its own action. Destroying the auth service invalidates its continuation, including the guard between the token check and the profile read. An HTTP effect already sent can still complete on the browser or server. Operation and draft IDs stay in widget memory. [Ownership and draft regression tests](../../src/tests/frontend/auth-service.auth-request.test.ts) · [Transport regression tests](../../src/tests/frontend/auth-service.transport.test.ts)

Startup `401` uses the existing signed-out transition, and a temporary service failure uses the existing error path. Both preserve a usable saved guest ID and challenge. A verification or profile-read failure, including a guest ID mismatch, ends the attempt and keeps those credentials available. Returning guests still prove the recovered identity before any profile update and settle through final verification. In the widget, fresh guest creation happens only during intentional guest sign-in when the saved pair is unusable or `/auth` definitively rejects it as bad credentials or an unknown user. A verified replacement may update the saved pair, and explicit logout clears it. [Guest recovery](../GUEST_AUTHENTICATION_FLOW.md)

### Display-name moderation during account creation

On the current merge order, #316 applies its profile-write decision and private terms packaging to the account creation in `/gauth`. If #316 lands first, carry the existing decision and packaging into `/gauth` when moving guest creation. Ordinary signup and returning-guest profile edits use their existing `/user` paths. A queued name is a successful profile outcome and the guest can sign in using the public name or placeholder. The existing final self-profile supplies any private review state to the current session. #316 owns keeping that state out of guest persistence and preserving the name decision on email-only edits. The later PR verifies the combined queued-name and terms-load fallback cases. [Name moderation #316](https://github.com/rendall/simple-comment/issues/316) · [Profile-write handoff](https://github.com/rendall/simple-comment/issues/316#issuecomment-7439072132) · [Terms-load decision](https://github.com/rendall/simple-comment/issues/293#issuecomment-7438371980)

## Out of Scope

- Session stores, revocation lists, new identifiers, token format changes, new indexes and migration machinery.
- Widget operation ownership (#212), display-name moderation policy and review workflow (#316), and changes to existing participation or cookie policy.

## Demo Upgrade

For the demo rollout, deploy matching API and widget builds with a one-time signing-key rotation. Use the existing upgrade procedure to retire access to earlier deployments that still accept the old key. Visitors sign in again and Bearer clients obtain fresh tokens. Account records, ID reservations and saved guest challenges carry forward. [Existing rotation procedure](../MAINTENANCE.md#change-or-roll-back-the-cookie-mode)

## Acceptance Criteria

- Active accounts keep their existing privileges. A missing account or a committed deletion gives `401` on the next protected request and on `/verify`, in either cookie mode or with Bearer. Public requests give the anonymous result under existing policy. A database failure gives a service error.
- First-time guest and owner sign-in issue credentials only after an active account is established. Conflicts preserve active accounts and reservations. Returning guest recovery, account switching, and logout keep their supported outcomes. The integrated guest flow succeeds when the submitted name is held for review.
- A well-formed, unexpired and correctly signed token presented to `/verify` costs one indexed lookup. Verification with an absent or invalid token costs zero account reads. Protected operations reuse their existing actor read. First guest sign-in goes from five API requests to three with the same preflight behavior.

## Validation Strategy

- Use deterministic service and handler tests on disposable data to check active, missing and deleted subjects, public fallback, and service failures. Cover both cookie modes and Bearer, existing provenance and precedence, and bootstrap conflicts including concurrent owner initialization. Check the OpenAPI 3 request and both guest response modes.
- Reuse #212's transport, persistence and draft regressions and its existing browser scenario. Check startup `401` and service errors, guest and owner creation, returning guests, and that a dismissed draft stays dismissed when sign-in finishes. Use disposable browser smoke for the affected demo flows and run `yarn run ci:local` plus the required hosted CI checks. The shared #388/#400 rehearsal covers hosted authentication with matching widget and Functions builds. [Merged regression handoff](https://github.com/rendall/simple-comment/issues/293#issuecomment-7440170647) · [CI parity](../norms/ci-parity.md) · [Hosted rehearsal](https://github.com/rendall/simple-comment/issues/400)
- Compare the indexed read and request counts on `/verify`, self-profile, discussion and first guest sign-in. Use matched signed-in startup timings and the existing embed asset report to assess the cost of the new `/verify` read. [Performance policy](../PERFORMANCE_POLICY.md#performance-measurement-and-documentation)
