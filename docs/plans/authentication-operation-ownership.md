# Authentication operation ownership and cancellation

Status — Approved for checklist authoring after coordinated review · Reference `3240c2f`

[#212](https://github.com/rendall/simple-comment/issues/212) · [#293](https://github.com/rendall/simple-comment/issues/293) · [1.0 release readiness](../RELEASE_READINESS.md)

## Goal

Keep each authentication result tied to the action that started it, and keep the widget consistent when a visitor cancels, retries, or submits twice.

## Intent

A visitor can dismiss a comment or reply while signing in. A sign-in already underway can finish normally, and the dismissed draft stays dismissed. Any later draft needs its own submission. While authentication is underway, a competing action should get an immediate indication that it can be tried again once the current action finishes. A returning guest should keep the existing chance to recover their account.

## Engineering Assessment

- `createAuthService()` owns one XState interpreter and separate stores for the user, request, and outcome. Login, signup, guest sign-in and logout send machine events and then perform their API calls regardless of whether the event was accepted. Startup verification and teardown use the same stores. `destroy()` stops the interpreter, but pending service continuations can still write to those stores or persistence. [Service](../../src/lib/auth-service.ts#L155) · [Machine](../../src/lib/login.xstate.ts#L46)
- Completion currently reads whichever request is pending at completion time. `requestAuth()` can replace that request, and the existing draft cancellation clears the request while leaving the operation running. `Login.svelte` also keeps a mutable request ID and clears it in an unconditional `finally`. `CommentInput.svelte` already checks outcome IDs and cancels its own request on destruction. That protection depends on the producer assigning the correct ID in the first place. [Request and outcome handlers](../../src/lib/auth-service.ts#L209) · [Login handoff](../../src/components/Login.svelte#L209) · [Comment consumer](../../src/components/CommentInput.svelte#L62)
- Login writes a cookie and then verifies it. Signup creates an account, signs in and verifies. Guest sign-in can recover a saved guest, update their profile, or obtain a bootstrap cookie and create a guest account before final verification. Logout expires the active cookie. A browser can process `Set-Cookie` independently of a JavaScript result guard. Registration or a profile update that already reached the server can also commit after the form is dismissed. [API client](../../src/apiClient.ts#L40) · [Guest sign-in and recovery](../GUEST_AUTHENTICATION_FLOW.md)
- The existing authentication and persistence unit suites passed all 79 tests on `3240c2f` with Node 22.22.0 and the matching lockfile. The cancellation/replacement example in #212 motivates the regression. The approved behavior allows its verified session effect to finish and requires the cancelled draft to stay cancelled. The checked-in request suite covers sequential outcomes, and the checked-in retry suite already tests explicit retry transitions through final verification. [Request tests](../../src/tests/frontend/auth-service.auth-request.test.ts) · [Retry tests](../../src/tests/frontend/auth-service.retry.test.ts) · [Issue regression proposal](https://github.com/rendall/simple-comment/issues/212#issuecomment-6765515056)

## Recommendation

| Approach | Assessment |
| --- | --- |
| Capture the request ID or stamp completion events with an attempt ID | Necessary for attribution. On its own it leaves ignored commands able to send requests and allows browser cookie changes to overlap. |
| Serialize authentication commands | Prevents overlapping session changes within the owner. It still needs explicit ownership for cancellation, teardown, results and form requests. |
| Combine a service-owned attempt with serialization | Recommended. Use one service boundary for admission, guarded step advancement and terminal effects. Reuse the current XState v4 lifecycle and its explicit retry transitions. |
| Invoke individual steps through XState | Viable if the smaller design cannot keep admission and results consistent. Moving all guest branches and other operations into invocations increases churn and still requires a policy for cookie effects already in flight. |

## In Scope

- Give each admitted operation a unique identity and an optional immutable comment-auth request ID. Keep both identities in ephemeral frontend state. Pass the initiating ID explicitly from `Login.svelte`. Manual sign-in carries no comment request ID. Publish at most one terminal outcome to its original draft. Form cleanup and local validation use their own captured ID. Refuse a command carrying a stale request ID before any effect. Give a competing form a busy result through its own call without replacing the first form or clearing its outcome.
- Use one admission and completion boundary in `auth-service.ts` for startup verification, login, signup, guest sign-in and logout. Check the current machine state and claim the operation before any observable store or network effect. Keep first-submission-wins from the first request through final verification and settlement, including when a draft has been cancelled. Only the admitted operation can advance the machine or update the user and persistence. Release ownership once after settlement. Preserve supplied-user startup, explicit retries, and logout availability and failure behavior. Limit component changes to the authentication handoff and feedback needed for a busy result.
- Use a shared step boundary for advancement and results. Destroying the auth service invalidates the operation before stopping the interpreter. A destroyed service cannot start a later step or publish user, persistence, lifecycle success or failure, or a request outcome. Keep passwords and guest challenges out of machine snapshots and evidence.
- Preserve trusted-origin checks, the active cookie mode and name, token-only API behavior and the guest recovery contract. Startup `401` preserves a reusable saved guest pair. Temporary errors and verification mismatches preserve it and do not trigger fresh issuance. A verified replacement may replace it and successful explicit logout clears it. [Session integrity #299](https://github.com/rendall/simple-comment/pull/398) · [Cookie modes #388](https://github.com/rendall/simple-comment/pull/399) · [Guest recovery #213](https://github.com/rendall/simple-comment/pull/402)

## Draft Cancellation and Service Destruction

Cancelling a comment or reply ends only that draft's continuation. If authentication has already been admitted, it finishes normally as a session-level action, including final verification, ordinary session failure, and saving a verified user. The cancelled draft receives no later success or remote-error outcome and never proceeds to posting. A busy second submission also requires a fresh visitor action. A draft cancelled before admission cannot start authentication through a stale callback.

Destroying the widget also destroys its auth service and invalidates its operation. An issued HTTP request can still settle at the browser or server. The destroyed service ignores the response and starts no further managed step. Draft cancellation and service destruction add no HTTP requests. Cookie expiry remains part of explicit logout.

## Coordination with #293

#212 owns widget admission, request attribution and settlement. #293 owns whether the API recognizes an active account and what bootstrap credentials can do. Agree on the verification contract before combining the changes. An inactive ordinary session should follow the agreed signed-out response, proposed as `401`. A temporary service failure must stay distinguishable and must preserve saved guest credentials. Keep the existing distinction between rejection of saved credentials by `POST /auth` and a later verification failure. Final success needs the verified profile.

The current guest flow reads a guest identity from `/verify` before calling `POST /user`. The configured owner also has a first-use bootstrap path. The separate #293 plan moves guest creation to `POST /gauth` and owner creation to `POST /auth`, before either issues a cookie. The #293 widget change checks the created guest ID in the existing final verification and profile requests. On a mismatch, preserve the saved guest pair and report verification failure. [Account session plan](https://github.com/rendall/simple-comment/blob/c8ede38fcf3fa80f95f9949395589d89740bc4e1/docs/plans/account-session-validity.md) · [Engineer handoff](https://github.com/rendall/simple-comment/issues/212#issuecomment-7439073704)

Land #212, then #293, then #316. Use the contract on `master` when implementing #212. Rebase each dependent implementation onto its merged prerequisites before beginning that work. #293 reuses the #212 tests and records combined verification for inactive-session and temporary-failure startup, first guest and owner sign-in, returning guest recovery, and a dismissed draft whose sign-in succeeds. #316 reuses that evidence and adds the queued-name and recovery checks on the final guest path. It owns keeping private name-review fields out of persisted guest data while retaining the reusable ID and challenge. [Account handoff](https://github.com/rendall/simple-comment/issues/293#issuecomment-7439108058) · [Name moderation handoff](https://github.com/rendall/simple-comment/issues/316#issuecomment-7439072132)

#274 proceeds independently and lands before #316. Keep one signup delegation path and reuse the Login component suite. The later of #212 and #274 rebases and verifies the combined signup case. #274 owns handle validity and feedback. #212 owns command admission and the draft outcome, including a local validation failure. Backend Correctness and Widget Integration proceed independently under their recorded handoffs. Use the shared #388/#400 release rehearsal for hosted verification with matching widget and Functions builds. [Signup handoff](https://github.com/rendall/simple-comment/issues/212#issuecomment-7439043147) · [Shared rehearsal](https://github.com/rendall/simple-comment/issues/400#issuecomment-7439122394)

## Out of Scope

- XState migration or a general presentation refactor, a session-recovery interface for cancelled drafts, server-side cancellation or rollback, and changes to cookie scope, provenance or guest eligibility. Request attribution requires no persisted IDs, HTTP headers, API contract changes or additional requests.
- Arbitration across tabs and independently mounted widgets sharing a cookie. The service currently belongs to a mounted widget. Its teardown must discard its own callbacks. A guarantee about browser effects across mounts or tabs would require a separately agreed ownership boundary.

## Acceptance Criteria

- A command that is invalid or busy sends no HTTP request, changes no user or persisted identity, and leaves the first attempt intact. Manual sign-in, comment sign-in and reply sign-in each finish the appropriate action once. Stale cleanup cannot clear a newer request.
- If a draft is cancelled during sign-in, authentication settles normally, updating the verified session on success or reporting the ordinary session error on failure. The cancelled draft stays cancelled, and the result cannot complete a different submission. A new accepted submission after settlement requires a new visitor action.
- After service destruction, no late result from startup verification, login, signup, guest sign-in or logout can publish state, write persistence or start another managed step. Startup verification, final verification and logout obey the same admission and result rules.
- Existing signup, guest recovery, account switching, logout, and retries keep their supported outcomes. The normal paths issue the same requests, with no new dependency. Comment and reply forms still work with the viewer change and refresh handling from #409.

## Validation Strategy

- Add deterministic service tests with controlled promises. Cover detached draft outcomes on success and failure at final verification for login, signup and guest sign-in. Cover first-submission-wins, retry, startup, logout and destruction before an intermediate step settles and during final verification. Assert the observed request ID, lifecycle state, user, persistence and API calls. Keep the matrix bounded by testing early branching and repeated conditions once where they share the same owner. Reuse the existing authentication, persistence and retry suites.
- Add focused component tests for a cancelled comment or reply, an independent manual sign-in, and a busy submission. Verify which draft is allowed to post. Use disposable browser smoke for ordinary sign-in, signup, guest recovery, logout and the agreed cancellation behavior. Check the actual cookie outcome independently of the visible form. Keep browser evidence separate from local CI parity. [CI parity](../norms/ci-parity.md)
- Compare ordinary request sequences before and after the change. Verify that a draft cancellation adds zero requests and that a rejected command sends none. Run `yarn run ci:local` for implementation review and carry the combined #293 checks into release readiness. [Performance policy](../PERFORMANCE_POLICY.md#performance-measurement-and-documentation)
