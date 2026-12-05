# Authentication operation ownership checklist

Status — Approved and completed for implementation review

Source plan: [Approved scope and merge order at `c80d878`](https://github.com/rendall/simple-comment/blob/c80d878679254e0a9cae300200c7f0c1ae0cea6a/docs/plans/authentication-operation-ownership.md) · [Issue #212](https://github.com/rendall/simple-comment/issues/212)

## Scope Lock

- Keep one active authentication operation in the widget. With the existing XState lifecycle, admit only allowed commands and settle only the admitted operation. Keep its identity and any attached draft ID in frontend memory. [In scope](authentication-operation-ownership.md#in-scope)
- Draft cancellation detaches the comment or reply. An admitted sign-in remains responsible for its normal session result. Service destruction invalidates the operation and stops further managed work. [Cancellation decision](authentication-operation-ownership.md#draft-cancellation-and-service-destruction)
- Keep the API, cookie and provenance rules, ordinary request counts, and guest credential handling. The separately reviewed #293 work owns changes to guest and owner initialization. [Plan boundaries](authentication-operation-ownership.md#out-of-scope) · [#293 handoff](https://github.com/rendall/simple-comment/issues/212#issuecomment-7439073704)

## Start State and Merge Order

After checklist approval, fetch `origin/master`, rebase the assigned #212 branch onto it, and record that revision as the comparison base before changing application code. Land #212 before #293. #316 starts dependent work on merged #293 and #274. #274 can land on either side of #212. Backend Correctness and Widget Integration proceed independently under their recorded handoffs. [Agreed sequence](authentication-operation-ownership.md#coordination-with-293)

## Atomic Implementation Items

- [x] C01 `[frontend]` Serialize operation admission and settlement in `createAuthService()` in `src/lib/auth-service.ts`. Cover `init()`, `login()`, `signup()`, `loginGuest()` and `logout()` through one service-owned boundary. Admit a valid startup or machine command and acquire ownership before publishing stores or dispatching an API call. Reject commands in an ineligible state and competing operations through a result to their caller. Keep ownership during final verification and until terminal state, user and persistence updates finish, including when a store subscriber calls back synchronously. Release the slot on settlement. Use `src/lib/login.xstate.ts` for the existing lifecycle and preserve explicit retries, supplied-user startup and failed logout behavior. Keep the existing API steps and guest recovery rules.
  - Evidence — The ordinary base passed 79 focused tests. The concurrent command test detected an unexpected signup call before the change. After admission and settlement were serialized, 81 tests passed, including a reentrant command from a session subscriber. Sequential outcome fixtures use independently signed-out services.
  - Validation — Add focused cases in `src/tests/frontend/auth-service.test.ts` or `auth-service.retry.test.ts` before changing the service. Hold startup or final verification and verify that a competing command sends no API call or store/persistence change. Check one explicitly ineligible command, a valid retry after failure, and the normal success and failure paths already covered by the per-operation suites. T01 checks the matched request sequence and guest persistence.
  - Trace
    - “Use one admission and completion boundary in `auth-service.ts` for startup verification, login, signup, guest sign-in and logout.” (In Scope)
    - “Check the current machine state and claim the operation before any observable store or network effect.” (In Scope)
    - “Preserve supplied-user startup, explicit retries, and logout availability and failure behavior.” (In Scope)

- [x] C02 `[frontend]` Bind each draft outcome to its originating request. Update draft registration, cancellation and completion in `src/lib/auth-service.ts`, the submission and cleanup handlers in `src/components/Login.svelte`, and request handling in `src/components/CommentInput.svelte` where needed. Pass the captured request ID when the draft initiates authentication. Admit it only while that same request is pending. A manual sign-in carries no draft ID. Reject a second draft with a caller-specific busy result while the first draft or its authentication is active. Cancel only the matching draft and let admitted authentication finish through C01. Scope local validation and form cleanup to their captured ID. Consume or detach a request once so later callbacks cannot take it over or post its text.
  - Evidence — The overlapping draft regression failed before the change. The focused run passed 86 unit tests and 23 component tests after it. Deferred verification covered cancelled login, signup and guest sign-in with both success and failure. The invalid signup and corrected retry each used their own draft ID under the current handle validator.
  - Depends on C01.
  - Validation — Add deterministic cases in `src/tests/frontend/auth-service.auth-request.test.ts`. Cancel the draft with final verification pending in login, signup and guest sign-in. Cover success and failure, ordinary session settlement, a busy second submission, and a fresh action after settlement. Check a stale ID before admission and manual sign-in without a draft outcome. Use `src/tests/frontend/components/CommentInput.auth-service.test.ts` and `Login.auth-service.test.ts` to cover the draft that can post, the busy caller, and cleanup, reusing existing cases where they provide the evidence. T02 checks the browser effect.
  - Shared signup evidence — Keep one delegation path and one combined case in `Login.auth-service.test.ts`. A locally invalid signup handle ends its own draft request without calling signup. A deliberate retry submits a corrected handle with its new request ID. If #274 has merged, use its validator and assert that a valid manually typed underscore reaches signup unchanged. Otherwise cover attribution under the current validator and pass the case to #274 for the handle assertion. [#274 handoff](https://github.com/rendall/simple-comment/issues/212#issuecomment-7439043147)
  - Trace
    - “Give each admitted operation a unique identity and an optional immutable comment-auth request ID.” (In Scope)
    - “Refuse a command carrying a stale request ID before any effect.” (In Scope)
    - “The cancelled draft receives no later success or remote-error outcome and never proceeds to posting.” (Draft Cancellation and Service Destruction)
    - “The later of #212 and #274 rebases and verifies the combined signup case.” (Coordination with #293)

- [x] C03 `[frontend]` Invalidate the admitted operation in `destroy()` in `src/lib/auth-service.ts` before stopping its interpreter. Use C01's shared boundary for checks before later managed steps and before publishing either success or failure. Keep the existing teardown call from `src/components/SimpleComment.svelte`. An already issued request may finish, and its result is discarded by the destroyed service.
  - Evidence — Four teardown regressions failed before the change. The transport regression separately observed a second HTTP call after destruction during token verification. All pass with ownership checked at each managed request, including between token verification and the profile read. The focused run passed 97 unit tests.
  - Depends on C01 and C02.
  - Validation — Use controlled promises in `src/tests/frontend/auth-service.test.ts` and, where useful, the existing init, logout and persistence suites. Check that destroying during an intermediate signup or guest step prevents the next call. Cover a late success and failure and exercise startup, final verification and logout through the common guard. Assert no later request, store publication, or persistence write. Use one case per shared boundary where the behavior is identical.
  - Trace
    - “Destroying the auth service invalidates the operation before stopping the interpreter.” (In Scope)
    - “A destroyed service cannot start a later step or publish user, persistence, lifecycle success or failure, or a request outcome.” (In Scope)

## Atomic Validation Items

- [x] T01 `[validation]` Run the existing auth and persistence unit suites and the relevant component suites. Match the baseline and candidate API traces for startup, login, signup, fresh and returning guest sign-in, and logout. Confirm ordinary call counts, zero added requests on draft cancellation, and zero requests for rejected commands. Verify that startup `401`, transient failures, and identity mismatches keep the reusable guest record and that definitive saved-credential rejection retains the existing fallback. Verify account switching and explicit logout with the current cookie contract. Record exact revisions and fail-first and passing results.
  - Evidence — The six fetch-level cases in `src/tests/frontend/auth-service.transport.test.ts` matched current master `5e2db24` and implementation `c2aec79`. Request counts were startup with an active session 2, login 3, signup 4, fresh guest 5, returning guest without a profile edit 4, and logout 1. Counts exclude discussion and form validation requests. The focused run passed 97 unit tests and 56 component tests, including no extra calls on draft cancellation or command rejection and the existing persistence and recovery cases.
  - Depends on C01 through C03. Record the baseline from the implementation base on `master` before applying changes.
  - Trace
    - “Compare ordinary request sequences before and after the change.” (Validation Strategy)
    - “Verify that a draft cancellation adds zero requests and that a rejected command sends none.” (Validation Strategy)
    - “A verified replacement may replace it and successful explicit logout clears it.” (In Scope)

- [x] T02 `[validation]` Run focused browser smoke on a disposable local widget and API. Reuse the existing login, signup, auto-login and logout coverage where it demonstrates the scenario. Use one guest recovery case and one dismissal case, extending existing fixtures only where coverage is missing. Dismiss a reply or comment during sign-in, then verify the browser's session and confirm that the dismissed draft stays unposted. Verify that a later deliberate action can use the established session. Record the browser, cookie mode, revision, fixture and results without cookies or credentials. Keep this evidence separate from CI parity. [Cypress guide](../CYPRESS.md)
  - Evidence — Production runtime `c2aec79` passed 17 tests across the dismissal, login, signup, auto-login, logout, public-comment, authenticated-reply and error-recovery specs. A fresh run of the dismissal spec also verified actual cookie removal and an unauthenticated response after logout. The disposable same-origin setup used Node 22.22.0, Cypress 15.21.2, headless Chromium 156, Vite preview at `http://localhost:5000`, offline Netlify Functions and MongoDB 8.2.1. `PARTITIONED_COOKIES=false` and `ALLOW_ORIGIN=http://localhost:5000` were used.
  - Reproduce — Configure a fresh local database and the API as in the [development guide](../DEVELOPMENT.md). Build with `SIMPLE_COMMENT_API_URL=./.netlify/functions yarn run build`, start the local preview and Functions, then run `yarn run test:cypress --spec cypress/e2e/generic/auth-draft-dismissal.cy.js --browser chromium --headless`. The spec holds a real profile request, dismisses its reply, verifies recovery of the original guest through `GET /verify`, and posts only the deliberate replacement comment before logging out.
  - Depends on T01.
  - Trace
    - “Use disposable browser smoke for ordinary sign-in, signup, guest recovery, logout and the agreed cancellation behavior.” (Validation Strategy)
    - “Check the actual cookie outcome independently of the visible form.” (Validation Strategy)
    - “Use the shared #388/#400 release rehearsal for hosted verification with matching widget and Functions builds.” (Coordination with #293)

- [x] T03 `[validation]` Run `yarn run ci:local` and attach the deterministic results, matched request counts, local browser smoke, reusable test paths and integration handoff to the #212 implementation PR. [CI parity](../norms/ci-parity.md)
  - Evidence — `yarn run ci:local` passed on `3340ea2` with Node 22.22.0, Yarn 1.22.22 and disposable MongoDB 8.2.1. The frozen install, lint, formatting, typecheck, production build and 1,411 tests passed. Cypress evidence is recorded separately under T02. Hosted verification remains in #388/#400.
  - Depends on T01 and T02.
  - Trace
    - “Run `yarn run ci:local` for implementation review and carry the combined #293 checks into release readiness.” (Validation Strategy)

## Shared Verification Handoffs

- **#293** — Share the #212 PR, test paths and merged revision. #293 reuses the service and dismissal cases on its rebased implementation. It records the combined inactive-session and temporary-failure startup, first guest and owner sign-in, returning guest recovery, and dismissed draft with successful sign-in on the new contract. Verify the issued guest ID in the final claim and profile through the existing calls. Attribute the planned guest request reduction to #293. [Account session plan](https://github.com/rendall/simple-comment/blob/c8ede38fcf3fa80f95f9949395589d89740bc4e1/docs/plans/account-session-validity.md)
- **#316** — Reuse the #293 guest fixture on the final `POST /gauth` path for a queued name, its private notice from the existing self-profile response, and returning without a name edit. Include an email-only edit where applicable. #316 owns the checks that keep private name fields out of guest persistence, preserve the reusable ID and challenge, and prevent the neutral public label from being submitted as a name. #274's existing handle checks supply the signup validation evidence. [Name moderation handoff](https://github.com/rendall/simple-comment/issues/316#issuecomment-7439072132)
- **Hosted release** — Reuse the #388/#400 rehearsal with matching widget and Functions revisions. Use that run for #385's embed and redeploy evidence and the fresh-guest, returning-guest and owner checks after the release upgrade. #212's PR evidence comes from T01 through T03. [Hosted rehearsal handoff](https://github.com/rendall/simple-comment/issues/400#issuecomment-7439122394)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Authenticate through one admitted operation. | C01 | behavior |
| Deliver each draft's outcome once and stop destroyed services from acting. | C02, C03 | behavior |
| Verify request counts, existing auth behavior and implementation readiness. | T01, T02, T03 | mechanical |

## Conformance QC

- **Missing from plan** — None. Each acceptance criterion has deterministic or browser evidence.
- **Extra beyond plan** — None. The #293 work remains a separate decision and implementation.
- **Atomicity fixes needed** — None. Operation admission, draft attribution, and destruction have separate commit boundaries.
- **Validation mapping gaps** — None. The checklist names the focused suites and records the merge-order handoff.
- **Pass/Fail: checklist achieves plan goals** — Pass. The completed evidence is ready for implementation review.
