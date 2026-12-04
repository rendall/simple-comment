# Guest identity recovery checklist

Status — Approved for implementation

Source plan: [Approved #213 plan](https://github.com/rendall/simple-comment/issues/213#issuecomment-7411115190)

### Scope

Base the implementation on current `master`. At review it was [`0ff9ca6`](https://github.com/rendall/simple-comment/commit/0ff9ca6de0240b7469bde115d972f31cf58dc422), which includes #299 and #399. Guest recovery is best effort. Use the existing browser record and guest sign-in flow. The approved scope excludes new storage, background sign-in, additional startup requests, and changes to cookie handling, provenance, or the shipped fallback.

### Implementation items

- [x] C01 `[frontend]` Apply one reusable-pair check to `loadStoredGuestIdentity()` in `src/lib/auth-persistence.ts` and to the chosen candidate in `loginGuest()` in `src/lib/auth-service.ts`. Use `isGuestId` from `src/lib/shared-utilities.ts` and require a nonempty challenge that the existing Basic client can send. Leave name and email optional. Keep explicit-input precedence. Let an unusable chosen candidate enter the existing missing-credentials flow.
  - Validation — T01 and T03.
  - Trace
    - “Use the same eligibility for injected guest command input and persisted input, preserving existing precedence.” (In Scope)

- [x] C02 `[frontend]` Preserve the existing `simple_comment_user` record in `createAuthService().init()` when `verifySelf()` returns 401 and the reusable guest loader finds a pair. Keep the existing cleanup for other records, the signed-out transition and the unset current user. Preserve non-401 handling.
  - Depends on C01.
  - Validation — T02 and T04.
  - Trace
    - “Keep `currentUser` unset and keep the signed-out transition.” (In Scope)
    - “Reuse the current storage key and format.” (In Scope)

- [x] C03 `[frontend]` Require a matching ID at both existing verification steps on the recovered-guest path in `createAuthService().loginGuest()`. Require `verifyUser().body.user` to match the requested ID before any profile update, and the final `verifySelf().id` to match before saving or publishing success. Route mismatch through the existing error path without invoking fresh guest issuance. Preserve #299's rejection classifier and #399's request and cookie behavior.
  - Validation — T03 and T04.
  - Trace
    - “When reusing credentials, check that the existing verification response identifies the requested guest before updating the profile.” (In Scope)
    - “Publish and save the recovered identity only after its matching self profile is verified.” (In Scope)

### Validation items

- [x] T01 `[tests]` Exercise candidate eligibility in `src/tests/frontend/auth-persistence.test.ts` and the selected candidate boundary in `src/tests/frontend/auth-service.login-guest.test.ts`. Use a server-shaped guest ID. Cover a complete pair without profile metadata, missing or malformed data, an ordinary ID, a challenge the Basic client cannot send, and explicit-input precedence. Confirm an unusable candidate is never sent as credentials.
  - Depends on C01 for final verification.
  - Trace
    - “A missing or unusable pair can create a guest under the current policy.” (Acceptance Criteria)

- [x] T02 `[tests]` Add a fail-first startup-to-recovery regression with stateful storage in `src/tests/frontend/auth-service.persistence.test.ts`. On startup 401, assert the pair stays saved, the widget stays signed out and only its existing verification runs. Then submit as Guest and assert the same ID is verified and saved without fresh issuance. Cover cleanup of ordinary and incomplete records and retention on a non-401 failure.
  - Depends on C02 for final verification.
  - Trace
    - “Use server-shaped guest IDs and a stateful storage fixture for the startup-to-guest-action regression.” (Validation Strategy)
    - “Startup 401, including an expired active cookie, leaves the user signed out with a usable guest pair saved and sends no sign-in or fresh-guest request.” (Acceptance Criteria)

- [x] T03 `[tests]` Extend `src/tests/frontend/auth-service.login-guest.test.ts` and the existing persistence or logout tests only where lifecycle assertions are missing. Cover a mismatched claim before profile update and a mismatched self profile before publication or persistence. Reuse #299's fallback and retry cases. Assert storage remains intact on transient failure or failed replacement, and changes only after verified replacement, successful account switch, or successful logout. Check that failed logout and failed switching preserve the pair.
  - Depends on C01 and C03 for final verification.
  - Trace
    - “Add any missing assertions about retained storage, unexpected identity, and successful or failed logout and switching.” (Validation Strategy)
    - “If replacement fails, leave the original record for a later explicit retry.” (In Scope)

- [ ] T04 `[validation]` Smoke-test the real widget with a disposable backend and database in a supported browser setup. Post as a guest. Reproduce missing-cookie and expired-active-cookie startup separately, confirm 401 and no additional startup requests, then continue as Guest and verify edit access to the original comment. Confirm logout followed by reload clears recovery. Withhold the replacement cookie after an accepted sign-in and confirm no fresh issuance. Record the browser and setup without credential values.
  - Depends on C02 and C03.
  - Trace
    - “Exercise an expired active cookie as a second way into the same signed-out 401 path.” (Validation Strategy)
    - “Use a blocked or withheld cookie fixture after accepted credentials to assert no fresh issuance.” (Validation Strategy)

- [ ] T05 `[validation]` Run the focused frontend tests and `yarn run ci:local`. Record the original failing assertions, the passing results, the browser checks, and startup request counts in the implementation PR. Use redacted evidence.
  - Depends on T01–T04.
  - Focused command — `yarn test:frontend:unit --runTestsByPath src/tests/frontend/auth-persistence.test.ts src/tests/frontend/auth-service.init.test.ts src/tests/frontend/auth-service.persistence.test.ts src/tests/frontend/auth-service.login-guest.test.ts src/tests/frontend/auth-service.logout.test.ts src/tests/frontend/auth-service.retry.test.ts`.
  - Trace
    - “Run the focused frontend suites and `yarn run ci:local`.” (Validation Strategy)
    - “A new startup request fails the plan.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Keep usable guest credentials through session loss. | C01, C02, T01, T02 | behavior |
| Verify the recovered identity and preserve logout, switching, and fallback semantics. | C03, T03, T04 | behavior |
| Record implementation readiness. | T05 | mechanical |

### Conformance QC

- **Missing from plan** — None.
- **Extra beyond plan** — None.
- **Atomicity fixes needed** — None. Each implementation item covers one behavior and has its own commit boundary.
- **Validation mapping gaps** — None. Each implementation item has a focused validation path and the lifecycle is covered in the browser smoke.
- **Pass/Fail: checklist achieves plan goals** — Pass. The maintainer approved the checklist without changes. Browser verification uses the existing local disposable setup.
