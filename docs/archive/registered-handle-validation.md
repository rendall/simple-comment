# Align registered account handle validation

Status — Design approved for coordinated review

[#274](https://github.com/rendall/simple-comment/issues/274) · [Plan conventions](../norms/plan.md)

## Goal

Make the signup widget and the API agree on which handles can be used to register an account.

## Intent

People can see the handle rules before submitting signup. Signup checks the handle shown in the field and explains any problem before sending the request. The API applies the same rules and gives the same explanation for an invalid handle.

## Current Behavior

On `3240c2f`, the widget accepts four characters, rejects more than 30, and applies the display-name formatter to manual edits. The API rejects `abcd`, accepts handles through 36 characters and allows underscores, which the widget currently rewrites to hyphens. The widget also accepts the generated guest-ID format, which the API reserves. The existing shared-validator and login-component suites passed 24 tests on that revision. [Signup form](../../src/components/Login.svelte) · [Shared utilities](../../src/lib/shared-utilities.ts) · [Registration service](../../src/lib/MongodbService.ts)

## In Scope

- Use one shared registered-handle validation function in the widget and backend. Keep the existing API rules of 5–36 characters using lowercase ASCII letters, digits, hyphens, and underscores. Reserve the exact generated guest-ID format. Use the same error messages in both places, including for the reserved format. Keep database-dependent checks such as availability outside the shared validator.
- Retain the automatic suggestion derived from the display name. Run the suggestion and manual edits through the same validator before checking availability or submitting signup. Preserve manually entered handles as typed. Show signup guidance derived from the shared rules.
- Update the OpenAPI description of registered account creation to match the accepted rules. Reuse existing shared code without adding frontend dependencies or materially increasing the startup bundle.

## Out of Scope

Sign-in and session behavior, guest account creation, changes to existing IDs, display-name moderation and publication, and the separately reviewed frontend API URL assignment in #400.

## Acceptance Criteria

- Signup and the API reject lengths 3, 4, and 37 and accept lengths 5 and 36 with permitted characters. Lowercase ASCII letters, digits, hyphens, and underscores are valid characters. Uppercase, whitespace, and other characters are invalid. The exact guest-ID format is reserved for guests.
- Before submission, the form explains an invalid handle using the shared error message. The form blocks invalid submissions and sends a valid handle unchanged, including a manually typed underscore. Signup still suggests a handle derived from the display name, and an invalid suggestion gets the same feedback as an invalid manual entry.
- The production widget adds no frontend dependency and shows no significant bundle growth under matched build conditions.

## Validation Strategy

- Extend the shared-validator unit tests to cover length boundaries, the character set, the reserved guest format, and the corresponding messages. Verify registered account creation through the backend service using its existing test harness, including unchanged status behavior for the reserved guest format.
- Exercise signup in the existing Login component suite. Check the displayed guidance, verify an invalid handle is explained before submission and never reaches the signup command, and verify a valid corrected handle reaches it unchanged. Cover the derived suggestion and check that availability feedback cannot replace an error for the current handle.
- Compare production frontend assets with the immediate base under the same toolchain and settings, using the existing asset measurement procedure. Report startup JavaScript sizes, including gzip, and check the dependency graph for new frontend dependencies. [Performance policy](../PERFORMANCE_POLICY.md) · [Asset measurements](../PERFORMANCE.md)

## Coordination

- #212 owns signup command admission, draft attribution, and settlement. #274 owns local handle feedback and the validity check before the signup command. Both plans touch the Login signup handler and its component tests. Keep the two behaviors separate and run the combined component suite on the second merge.
- #293 owns guest and owner bootstrap and active-session checks. #274 applies to registered handle input on `POST /user`. If #293 changes this operation's OpenAPI text while moving guest creation to `POST /gauth`, retain the registered-handle rules and remove only the retired guest behavior.
- #316 owns the display-name publication decision. The agreed suggestion remains in signup and can be recognizable in a public handle even if the display name is held. #274 owns validation of that suggestion. [Recorded product decision](https://github.com/rendall/simple-comment/issues/274#issuecomment-7438372556)

Checklist authoring and implementation await separate authorization after coordinated review.
