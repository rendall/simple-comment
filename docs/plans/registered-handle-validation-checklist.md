# Registered account handle validation checklist

Status — Approved for implementation at `9974b57`

Source plan: [Approved #274 plan at `4a2db09`](https://github.com/rendall/simple-comment/blob/4a2db09ddb53976d2030b090d2b5e1953b9bad9a/docs/plans/registered-handle-validation.md) · [Issue #274](https://github.com/rendall/simple-comment/issues/274)

## Scope and Base

Authored against `origin/master` at `3240c2fc58f72529a158978a6d7f92ce66f09aa4`. After checklist approval, refresh the base and record it for the tests and the production asset comparison. Follow the [implementation conventions](../norms/implementation.md) for fail-first evidence, atomic commits, and local CI parity before PR review.

The approved scope covers registered handle validation and signup feedback, the existing name-derived suggestion, verbatim manual input, and the registration API description. Account availability and authorization remain service decisions. Sign-in, guest account creation, existing IDs, display-name moderation, and the later #400 API URL assignment remain outside this checklist.

## Atomic Implementation Items

- [x] C01 `[validation]` Implement `validateRegisteredHandle` in `src/lib/shared-utilities.ts` by reusing the existing ID syntax checks and exact `isGuestId` predicate. Enforce 5–36 characters from lowercase ASCII letters, digits, hyphens, and underscores. Use the same error text wherever registered-handle validation rejects an input. Wire `validateUser` in `src/lib/backend-utilities.ts` to it. In `MongodbService.userPOST`, use the shared reserved-format rejection message for a guest-format ID submitted as a registered handle and preserve HTTP 403. Preserve HTTP 400 for invalid ordinary syntax, legitimate guest creation with matching credentials, and the configured owner, authorization, and availability checks.
  - Validation — Add focused cases in `src/tests/frontend/shared-utilities.test.ts` for lengths 3, 4, 5, 36, and 37, each allowed character class, uppercase, whitespace, other invalid characters, the exact reserved format, and an allowed handle that merely starts with `guest-`. Extend the registration cases in `src/tests/backend/MongodbService.test.ts` using its disposable MongoDB harness. Verify boundary inputs and matching rejection messages, confirm accepted IDs are saved unchanged, and run the existing legitimate guest creation and sign-in controls.
  - Trace
    - “Use one shared registered-handle validation function in the widget and backend.” (In Scope)
    - “Verify registered account creation through the backend service using its existing test harness, including unchanged status behavior for the reserved guest format.” (Validation Strategy)

- [x] C02 `[frontend]` Use `validateRegisteredHandle` in `src/components/Login.svelte` for the signup field's input and blur validation, availability lookup, and submit gate. Remove the duplicate validator from `src/frontend-utilities.ts`. Present initial guidance from the shared rules and display the validator's error for the current handle. Ignore availability results for a superseded input, including a delayed result arriving after the field has become invalid. Apply the same gate to generated suggestions from both `onSignupDisplayNameInput` and the signup-tab branch of `onTabClick`. Keep the auth command and request handoff owned by #212.
  - Depends on C01.
  - Validation — In `src/tests/frontend/components/Login.auth-service.test.ts`, verify initial guidance and the shared explanation before submitting a four-character or reserved-format handle. Verify the invalid handle produces neither a lookup for that value nor a signup call. Cover suggestion prefill from display-name input and tab entry, an invalid suggestion, and a delayed availability result that cannot clear the current error.
  - Trace
    - “Run the suggestion and manual edits through the same validator before checking availability or submitting signup.” (In Scope)
    - “Cover the derived suggestion and check that availability feedback cannot replace an error for the current handle.” (Validation Strategy)

- [x] C03 `[frontend]` Preserve raw manual edits in `onUserIdInput` in `src/components/Login.svelte`. Keep `formatUserId` for the derived suggestion. Keep manual input under the visitor's control when the display name changes, including while the handle is short or invalid.
  - Depends on C02.
  - Validation — Extend `Login.auth-service.test.ts` to verify invalid characters remain visible and get explained. Check that the component passes a corrected handle with an underscore unchanged to signup. Verify a later display-name edit preserves a manually edited handle.
  - Trace
    - “Preserve manually entered handles as typed.” (In Scope)
    - “The form blocks invalid submissions and sends a valid handle unchanged, including a manually typed underscore.” (Acceptance Criteria)

- [x] C04 `[docs]` Document the registered-handle rules and reserved guest format in the `POST /user` request description in `src/schema/simple-comment-openapi3.json`.
  - Depends on C01.
  - Validation — Parse the OpenAPI JSON and compare the description with the shared validator and backend status tests. Preserve the guest documentation applicable to the merged API.
  - Trace
    - “Update the OpenAPI description of registered account creation to match the accepted rules.” (In Scope)

## Atomic Validation Items

- [x] T01 `[validation]` Run the agreed signup regression on the merged behavior of #274 and #212 if #274 is the second implementation to land. Use `Login.auth-service.test.ts` to verify that an invalid handle shows its field error and makes no signup call, and that a corrected handle with an underscore reaches signup unchanged with the proper initiating request attribution. Verify manual signup has no draft attribution under the #212 contract. If #274 lands first, give #212 the reusable tests and record the handoff so its second PR runs the same check.
  - Evidence — #212 merged first in PR #416 at `5bedb24`. After rebasing #274, all 28 Login and CommentInput component tests passed. A four-character handle showed the shared error, reported it to its initiating draft, and made no signup call. The corrected `alice_user` reached signup unchanged with the new draft ID. Manual signup sent `alice_user` with no draft ID.
  - Depends on C02 and C03.
  - Trace
    - “Keep the two behaviors separate and run the combined component suite on the second merge.” (Coordination)

- [x] T02 `[validation]` Compare matched production embed builds of the immediate base and candidate using the [production asset report](../PERFORMANCE.md#production-asset-report). Use the repository toolchain, each revision's lockfile, and identical production options and API URL. Record the revisions, startup JavaScript raw and gzip bytes, and the size delta. Inspect dependency changes and emitted assets for an added frontend dependency or unexpected module growth. Resolve material growth before submitting the implementation for review.
  - Evidence — From `5e2db24` to `58b101c`, startup JavaScript went from 204,787 to 204,915 raw bytes (+128) and 67,607 to 67,723 gzip bytes (+116). Both production builds used Node 22.22.0, Yarn 1.22.22, Vite 6.4.5, and the same relative API URL. Styles, deferred assets, and the 98 dependency sources in the startup JavaScript source map matched. Package manifests and the lockfile matched.
  - Depends on C01, C02, and C03.
  - Trace
    - “Compare production frontend assets with the immediate base under the same toolchain and settings, using the existing asset measurement procedure.” (Validation Strategy)
    - “Report startup JavaScript sizes, including gzip, and check the dependency graph for new frontend dependencies.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
|---|---|---|
| Share the registered-handle rules and use them for API registration. | C01 | behavior |
| Use the same rules in signup and carry manual input unchanged. | C02, C03 | behavior |
| Document the registration contract. | C04 | mechanical |
| Verify the auth handoff and embed cost. | T01, T02 | mechanical |

## Coordination

- **#212** — Share `submitSignup` and the component test file. #274 owns field validation and feedback. #212 owns command admission, draft attribution, and reporting validation to the initiating draft. The later implementation replays T01 after incorporating the earlier one.
- **#293** — Share the final rules, API description, and registration tests when #274 merges. Carry the registered contract forward as guest bootstrap moves to `POST /gauth`.
- **#316** — Share the merged revision and signup evidence for both derived suggestions and manual handles. Reuse that foundation for the held-display-name signup check.

## Conformance QC

- **Missing from plan** — Every acceptance criterion maps to an implementation and verification item.
- **Extra beyond plan** — Items stay within registered-handle validation, documentation, and the agreed verification and handoffs.
- **Atomicity fixes needed** — The backend contract, widget validation, verbatim input, and API description each have their own commit boundary.
- **Validation mapping gaps** — C01–C04 each name their validation path. T01 covers the combined signup behavior and T02 covers asset and dependency evidence.
- **Pass/Fail: checklist achieves plan goals** — Pass for checklist review. Implementation awaits approval.
