# Owner password rotation checklist

Status — Approved for implementation with maintainer refinements

Source plan: [Approved implementation plan](https://github.com/rendall/simple-comment/issues/286#issuecomment-7372421115)

### Scope

Cover owner password sign-in, the owner ID build gate, and installation guidance. Leave existing sessions, account creation rules, client behavior, and stored data outside the change.

### Implementation items

- [x] C01 `[build]` Add the deployment configuration check in `src/tests/environment/owner-id.environment.test.ts`. Check the actual `SIMPLE_COMMENT_MODERATOR_ID` with `validateUserId` and `isGuestId` from `src/lib/shared-utilities.ts`. Use Netlify's `NETLIFY=true` build indicator to require the setting there. Reject any supplied invalid value, including an empty string and a reserved guest ID, with a diagnostic naming the variable and stating the allowed format. Permit an unset value outside deployment for clean local and PR test runs. Use the existing Netlify command.
  - Validation — T01.
  - Trace
    - “Require `SIMPLE_COMMENT_MODERATOR_ID` to meet the ordinary user ID rules in `validateUserId` and reject the reserved guest ID format using `isGuestId`.” (In Scope)
    - “Outside deployment, validate any supplied value and allow the environment suite to run in a clean checkout without deployment configuration.” (In Scope)

- [x] C02 `[backend]` Make `authPOST` in `src/lib/MongodbService.ts` use the current `getBackendEnv().moderatorPassword` for the configured owner on each attempt. Identify the owner by the resolved account ID when a stored profile exists. Use the configured ID for bootstrap after the reservation check. Return the existing 401 on a mismatch before the hash or guest checks and issue the owner token on success. Preserve `userGET` bootstrap and the existing credential checks for other accounts.
  - Validation — T02, T03.
  - Trace
    - “Use the same credential check for first sign-in and for an existing owner.” (In Scope)
    - “Reject a mismatch before reaching the stored-hash or guest checks.” (In Scope)

- [x] C03 `[backend]` Remove the email-shaped owner-ID exception from `MongodbService.authPOST`. Keep the lookup by stored email for email inputs and by user ID for other inputs. Keep the reservation rejection for ID lookups and apply no new format check to submitted login identifiers.
  - Depends on C01.
  - Validation — T02, T03.
  - Trace
    - “Keep the existing ID and stored-email lookup rules.” (In Scope)
    - “Remove the special email-shaped owner-ID lookup in `authPOST`.” (In Scope)

- [x] C04 `[docs]` Document the owner ID requirement in Setup in `docs/INSTALLATION.md`. Specify 5–36 characters using lowercase ASCII letters, digits, hyphens, and underscores. Give `editor-in-chief` as a valid example and explain that email addresses and guest-shaped IDs are invalid as the owner ID. Tell Netlify operators to supply the same owner ID to Builds and Functions and explain that invalid configuration stops the build.
  - Depends on C01.
  - Validation — Compare the guide with `validateUserId` and the diagnostic from T01.
  - Trace
    - “Document the owner ID format requirement and the Netlify build check in `docs/INSTALLATION.md`.” (In Scope)

### Validation items

- [x] T01 `[validation]` Exercise the existing environment gate with a valid ID and email-shaped, guest-shaped, too-short, empty, and missing IDs under `NETLIFY=true`. From a clean checkout without deployment configuration, run the following and record the results. Expect success for the first and last commands and a nonzero exit naming the setting and allowed format for the other five. Verify the gate is first in the existing Netlify build command.
  - Depends on C01.
  - Commands
    ```sh
    NETLIFY=true SIMPLE_COMMENT_MODERATOR_ID=editor-in-chief yarn test:environment
    NETLIFY=true SIMPLE_COMMENT_MODERATOR_ID=owner@example.com yarn test:environment
    NETLIFY=true SIMPLE_COMMENT_MODERATOR_ID=guest-ab123-abc12 yarn test:environment
    NETLIFY=true SIMPLE_COMMENT_MODERATOR_ID=bad yarn test:environment
    NETLIFY=true SIMPLE_COMMENT_MODERATOR_ID='' yarn test:environment
    env -u SIMPLE_COMMENT_MODERATOR_ID NETLIFY=true yarn test:environment
    env -u NETLIFY -u SIMPLE_COMMENT_MODERATOR_ID yarn test:environment
    ```
  - Trace
    - “Run the environment gate with a valid username and with empty, missing, email-shaped, guest-shaped, and otherwise invalid owner IDs.” (Validation Strategy)
    - “Confirm the local/PR test path still works without deployment configuration.” (Validation Strategy)

- [x] T02 `[tests]` Add the rotation regression in `src/tests/backend/MongodbService.test.ts` using disposable MongoDB. Reproduce the failure on baseline before C02. Use the test secret present at module initialization. Verify it signs in, use the authenticated self-profile read to create the account, and verify both sign-in with that secret and that it matches the stored hash before replacing the environment password while keeping the record. Check both ID and stored email with both passwords. Expect the owner token with the current password and 401 with the old password, even though its hash still matches the stored value. Verify the stored hash is unchanged and restore the environment and database fixtures. Run `yarn test:backend --runTestsByPath src/tests/backend/MongodbService.test.ts` to verify the regression and existing ordinary-user and reservation checks.
  - Depends on C02 and C03 for final verification.
  - Trace
    - “Add a fail-first MongoDB regression in `src/tests/backend/MongodbService.test.ts`.” (Validation Strategy)
    - “Assert owner token identity and verify that login leaves the stored hash untouched.” (Validation Strategy)

- [x] T03 `[validation]` Smoke-test HTTP Basic `POST /auth` and the owner self-profile request on a disposable deployment or local backend. Bootstrap the owner with a synthetic secret, then restart with a replacement and the same database. From fresh requests, verify 200 and the usual session cookie with the current password by ID and stored email, 401 with no new session cookie with the old password, and ordinary-user sign-in. Check public build artifacts, responses, and captured logs for absence of the synthetic secret.
  - Depends on C02 and C03.
  - Trace
    - “Confirm 200 and a session cookie for current credentials, 401 with no new session cookie for old credentials, and unchanged ordinary-user sign-in.” (Validation Strategy)
    - “Use a synthetic secret to check public build output, response data, and captured logs for absence of the configured value.” (Validation Strategy)

- [ ] T04 `[validation]` Run `yarn run ci:local` and record the gate, regression, and HTTP smoke evidence in the implementation PR without credential values.
  - Depends on C04 and T01–T03.
  - Trace
    - “Run `yarn run ci:local` for PR readiness and record the results without credential values.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Reject invalid deployment owner IDs and document the setting. | C01, T01, C04 | behavior |
| Authenticate the owner against the current deployment password. | C02, C03, T02, T03 | behavior |
| Record implementation readiness. | T04 | mechanical |

### Conformance QC

- **Missing from plan** — None.
- **Extra beyond plan** — None. The approved plan includes the requested installation-guide update.
- **Atomicity fixes needed** — None. The build check, password source, lookup cleanup, and documentation each have their own item.
- **Validation mapping gaps** — None. Each implementation item maps to a command, regression, smoke check, or documentation check.
- **Pass/Fail: checklist achieves plan goals** — Pass.

The maintainer approved implementation with the refinements above.
