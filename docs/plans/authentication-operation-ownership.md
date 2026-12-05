# Authentication operation ownership and cancellation

Status — Draft for collaborative review · Reference `3240c2f`

[#212](https://github.com/rendall/simple-comment/issues/212) · [#293](https://github.com/rendall/simple-comment/issues/293) · [1.0 release readiness](../RELEASE_READINESS.md)

## Goal

Keep each authentication result tied to the action that started it, and keep the widget consistent when a visitor cancels, retries, or submits twice.

## Intent

A visitor can dismiss a comment or reply while signing in. The dismissed submission should stay dismissed. A late reply from the server should never submit a different draft or replace a newer sign-in. While a session change is still underway, the widget should tell the visitor when they can try again. A returning guest should keep the existing chance to recover their account.

## Engineering Assessment

- `createAuthService()` owns one XState interpreter and separate stores for the user, request, and outcome. Login, signup, guest sign-in and logout send machine events and then perform their API calls regardless of whether the event was accepted. Startup verification and teardown use the same stores. `destroy()` stops the interpreter, but pending service continuations can still write to those stores or persistence. [Service](../../src/lib/auth-service.ts#L155) · [Machine](../../src/lib/login.xstate.ts#L46)
- Completion currently reads whichever request is pending at completion time. `requestAuth()` can replace that request and `cancelAuthRequest()` clears it without invalidating the operation. `Login.svelte` also keeps a mutable request ID and clears it in an unconditional `finally`. `CommentInput.svelte` already checks outcome IDs and cancels its own request on destruction. That protection depends on the producer assigning the correct ID in the first place. [Request and outcome handlers](../../src/lib/auth-service.ts#L209) · [Login handoff](../../src/components/Login.svelte#L209) · [Comment consumer](../../src/components/CommentInput.svelte#L62)
- Login writes a cookie and then verifies it. Signup creates an account, signs in and verifies. Guest sign-in can recover a saved guest, update their profile, or obtain a bootstrap cookie and create a guest account before final verification. Logout expires the active cookie. A browser can process `Set-Cookie` independently of a JavaScript result guard. Registration or a profile update that already reached the server can also commit after the form is dismissed. [API client](../../src/apiClient.ts#L40) · [Guest sign-in and recovery](../GUEST_AUTHENTICATION_FLOW.md)
- The existing authentication and persistence unit suites passed all 79 tests on `3240c2f` with Node 22.22.0 and the matching lockfile. The cancellation/replacement regression shown in #212 is a design input for the implementation suite. The checked-in request suite covers sequential outcomes, and the checked-in retry suite already tests explicit retry transitions through final verification. The issue's older retry feedback does not by itself warrant another machine rewrite. [Request tests](../../src/tests/frontend/auth-service.auth-request.test.ts) · [Retry tests](../../src/tests/frontend/auth-service.retry.test.ts) · [Issue regression proposal](https://github.com/rendall/simple-comment/issues/212#issuecomment-6765515056)

## Recommendation

| Approach | Assessment |
| --- | --- |
| Capture the request ID or stamp completion events with an attempt ID | Necessary for attribution. On its own it leaves ignored commands able to send requests and allows browser cookie changes to overlap. |
| Serialize authentication commands | Prevents overlapping session changes within the owner. It still needs explicit ownership for cancellation, teardown, results and form requests. |
| Combine a service-owned attempt with serialization | Recommended. Use one service boundary for admission, guarded step advancement and terminal effects. Reuse the current XState v4 lifecycle and its explicit retry transitions. |
| Invoke individual steps through XState | Viable if the smaller design cannot keep admission and results consistent. Moving all guest branches and other operations into invocations increases churn and still requires a policy for cookie effects already in flight. |

## In Scope

- Give each admitted operation a unique identity and an optional immutable comment-auth request ID. Pass the initiating ID explicitly from `Login.svelte`. Manual sign-in carries no comment request ID. Publish success, failure or cancellation at most once to the initiating request. Form cleanup and local validation use their own captured ID. A second form gets an immediate busy result through its own call and can retry without replacing the first form or clearing its outcome.
- Use one admission and completion boundary in `auth-service.ts` for startup verification, login, signup, guest sign-in and logout. Check the current machine state and claim the operation before any observable store or network effect. Keep first-submission-wins through final verification and cancellation recovery. Accept a result before changing shared state, persistence or the lifecycle machine. Release ownership once after the operation settles. Keep error and retry states usable. Limit component changes to the authentication handoff and any status required to explain a rejected action.
- Use a shared step boundary for advancement and results. Once cancelled or destroyed, an attempt cannot authorize a later step or publish user, persistence, lifecycle success or failure, or another request's outcome. Keep passwords and guest challenges out of machine snapshots and evidence. Preserve the existing logout availability and failure behavior.
- Preserve trusted-origin checks, the active cookie mode and name, token-only API behavior and the guest recovery contract. Startup `401` preserves a reusable saved guest pair. Temporary errors and verification mismatches preserve it and do not trigger fresh issuance. A verified replacement may replace it and successful explicit logout clears it. [Session integrity #299](https://github.com/rendall/simple-comment/pull/398) · [Cookie modes #388](https://github.com/rendall/simple-comment/pull/399) · [Guest recovery #213](https://github.com/rendall/simple-comment/pull/402)

## Cancellation and Recovery for Review

Recommend cancelling the draft continuation immediately and keeping the operation slot occupied while its issued work settles. Before a cookie-writing step is dispatched, cancellation can finish without cookie recovery. If a cancelled attempt may have set a cookie, keep the widget from treating it as signed in and give the visitor an explicit way to check the session or sign in again after settlement. A session check is a fresh verification with no draft attached. A sign-out is an explicit visitor action. Automatic expiry could clear a different session established elsewhere with the same cookie. Keep saved guest credentials through cancellation and failed recovery. Account creation already committed on the server remains an account, so the visitor may need the normal sign-in form after cancelling signup.

The simpler alternative is to cancel only the draft and let an already submitted sign-in finish normally as a session-level action. It needs less recovery UI and may sign the visitor in after they dismissed the form. Confirm the preferred behavior before authoring the checklist. A timeout can inform the visitor that a request is taking longer. It cannot establish that the cookie is safe to change again. Verify the agreed behavior on a disposable browser session. Escalate a need for broader coordination before expanding the implementation.

## Coordination with #293

#212 owns widget admission, request attribution and settlement. #293 owns whether the API recognizes an active account and what bootstrap credentials can do. Agree on the verification contract before combining the changes. An inactive ordinary session should follow the agreed signed-out response, proposed as `401`. A temporary service failure must stay distinguishable and must preserve saved guest credentials. Keep the existing distinction between rejection of saved credentials by `POST /auth` and a later verification failure. Final success needs the verified profile.

The current guest flow reads a guest identity from `/verify` before calling `POST /user`. The configured owner also has a first-use bootstrap path. If #293 changes either sequence, use its agreed replacement within the same operation owner. Run combined client checks for ordinary account revocation, startup with a returning guest, temporary verification failure, and both bootstrap flows on the merged revisions before closing the release gate. The account check and any rollout decision remain with #293. [Account validity issue](https://github.com/rendall/simple-comment/issues/293) · [JWT verification](../../src/lib/MongodbService.ts#L1867) · [Owner handling](../../src/lib/MongodbService.ts#L287)

## Out of Scope

- XState migration or a general presentation refactor, server-side cancellation or rollback, new session APIs or storage, and changes to cookie scope, provenance or guest eligibility.
- Arbitration across tabs and independently mounted widgets sharing a cookie. The service currently belongs to a mounted widget. Its teardown must discard its own callbacks. A guarantee about browser effects across mounts or tabs would require a separately agreed ownership boundary.

## Acceptance Criteria

- A command that is invalid or busy sends no HTTP request, changes no user or persisted identity, and leaves the first attempt intact. Manual sign-in, comment sign-in and reply sign-in each finish the appropriate action once. Stale cleanup cannot clear a newer request.
- A late success or failure after cancellation or teardown cannot publish a user or outcome, advance the cancelled flow, or trigger a comment. A second accepted submission after settlement uses its own credentials and result. Startup verification, final verification and logout obey the same admission and result rules.
- Recovering a cancelled signed-out attempt follows the agreed cookie policy without racing a newer sign-in. A failed recovery leaves the saved guest record available and gives the visitor an explicit way to recover.
- Existing signup, guest recovery, account switching, logout, and retries keep their supported outcomes. The normal paths issue the same requests, with no new dependency. Comment and reply forms still work with the viewer change and refresh handling from #409.

## Validation Strategy

- Add deterministic service tests with controlled promises. Cover cancellation and late success or failure at final verification for login, signup and guest sign-in. Cover a mid-flow stop, blocked commands, retry, startup, logout and destruction. Assert the observed request ID, lifecycle state, user, persistence and API calls. Keep the matrix bounded by testing early branching and repeated conditions once where they share the same owner. Reuse the existing authentication, persistence and retry suites.
- Add focused component tests for a cancelled comment or reply, an independent manual sign-in, and a busy submission. Verify which draft is allowed to post. Use disposable browser smoke for ordinary sign-in, signup, guest recovery, logout and the agreed cancellation behavior. Check the actual cookie outcome independently of the visible form. Keep browser evidence separate from local CI parity. [CI parity](../norms/ci-parity.md)
- Compare ordinary request sequences before and after the change. Record the request cost of cancellation recovery separately. Run `yarn run ci:local` for implementation review and carry the combined #293 checks into release readiness. [Performance policy](../PERFORMANCE_POLICY.md#performance-measurement-and-documentation)
