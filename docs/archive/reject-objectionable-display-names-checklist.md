# Display name rejection checklist

Status — Implemented under checklist approval `608d94b` · Master base `52a873f`. The maintainer approved the plan at `8b21bd8`, including the trimming comparison and existing runtime terms-file failure behavior.

Source plan: [Approved plan at `8b21bd8`](https://github.com/rendall/simple-comment/blob/8b21bd816cb4026495af30b97fe22299f3d54fec/docs/plans/reject-objectionable-display-names.md) · [Issue #423](https://github.com/rendall/simple-comment/issues/423)

## Scope Lock

- Screen submitted names on registered signup, first guest signup and intentional renames with the existing server-side substring matcher. Every match uses the same plain-text `400` and the existing form error, including legitimate names caught by a substring. [Name checks](reject-objectionable-display-names.md#check-names-before-writing-accounts)
- Preserve existing profile names, guest recovery and email-only updates. Reuse the current terms file, account and session boundaries, and optional-file behavior. The broader profile-management and review design stays with #316. [Guest recovery](reject-objectionable-display-names.md#reuse-existing-errors-and-guest-recovery) · [Scope boundaries](reject-objectionable-display-names.md#out-of-scope)
- The pre-implementation roadmap edit replaces #316 with #423 for 1.0 and links to #316 as future exploration. [Release roadmap](../RELEASE_READINESS.md)

## Start State

After checklist approval, confirm the assigned branch contains the current `master` runtime and record the base for T05. Use the existing disposable database and test fixtures. Commit any new regression assertions with their implementation slice. T01 through T06 record the combined evidence. [Implementation conventions](../norms/implementation.md)

## Atomic Implementation Items

- [x] C01 `[backend]` Reject a matching first-time guest name in `MongodbService.gauthPOST()`. Export `containsModerationTerm()` from `src/lib/comment-publication.ts` with its existing cache, literal matching and generic file-load diagnostic. Call it with the already validated `trimmedName` in `src/lib/MongodbService.ts`, before ID allocation, account insert or session issuance. Define the shared `400` response with body `Please choose another display name.` in `src/lib/messages.ts`. Keep the existing session behavior for allowed names in both response modes. Validate with T01 and T03.
  - Trace
    - “Expose the existing `containsModerationTerm()` check for reuse by the account service” (In Scope / Check names before writing accounts)
    - “before inserting an account or issuing credentials in either guest response mode” (In Scope / Check names before writing accounts)

- [x] C02 `[backend]` Apply the same rejection in `MongodbService.userPOST()` to the trimmed name that the account would store. Keep the existing field validation, signup permissions, handles and ID-conflict responses. Check the name before hashing the password or inserting the account. Validate with T01 and T03.
  - Depends on C01.
  - Trace
    - “Apply the check to the trimmed name in `userPOST()`” (In Scope / Check names before writing accounts)
    - “Keep the existing request, authorization and field-validation rules.” (In Scope / Check names before writing accounts)

- [x] C03 `[backend]` Screen an intentional rename in `MongodbService.userPUT()` after the existing actor, target and field checks. Compare submitted and stored names after trimming both. Omit an absent or equivalent name from the permitted fields passed to the existing guarded `findOneAndUpdate()`. Check a distinct name as it would be saved and return the shared `400` before writing any field on a match. Keep the existing success contract and use the same lookup and update operations. Validate with T01 and T03.
  - Depends on C01.
  - Trace
    - “compare a supplied name with the stored name after trimming both for comparison” (In Scope / Check names before writing accounts)
    - “Reject the whole update on a match so the prior name and any other profile fields stay intact.” (In Scope / Check names before writing accounts)
    - “an email-only write cannot restore an older name after a concurrent rename” (In Scope / Check names before writing accounts)

- [x] C04 `[frontend]` Send only changed fields from `createAuthService().loginGuest()` in `src/lib/auth-service.ts` using the existing partial `updateUser()` call. Compare names after trimming for update intent. Keep the existing operation guard, verification, saved guest identity and error and draft settlement. Keep using the current form error for a `400`; a rejected edit keeps the saved credentials available for retry. Validate with T02 and T04.
  - Depends on C03.
  - Trace
    - “send just the fields the visitor changed using the existing partial update call” (In Scope / Reuse existing errors and guest recovery)
    - “Keep the current authentication operation, verification, saved guest credentials and draft handling.” (In Scope / Reuse existing errors and guest recovery)

- [x] C05 `[build]` Add the existing `moderation-terms.txt` include to the `user` and `gauth` Function entries in `netlify.toml`. Reuse the private file fetch, build validator and existing `comment` include. Validate with T03.
  - Depends on C01 through C03.
  - Trace
    - “Include `moderation-terms.txt` in the `user` and `gauth` Functions alongside `comment`.” (In Scope / Package and document the existing private list)

- [x] C06 `[docs]` Document the existing `400` response with the neutral name message in `src/schema/simple-comment-openapi3.json` and `docs/API.md` for `POST /user`, `POST /gauth` and `PUT /user/{userId}`. Keep both successful guest response modes and the current signup and update contracts. Validate with T01.
  - Depends on C01 through C03.
  - Trace
    - “Document the existing `400` shape and neutral message for the three operations in OpenAPI 3 and the API guide.” (In Scope / Package and document the existing private list)

- [x] C07 `[docs]` Update `docs/MODERATION.md` and `docs/CONFIGURATION.md` for the additional private Function packages and display-name use. Describe substring false positives, the optional empty or missing list, and the approved generic runtime fallback for an unreadable or invalid file. Keep the existing file upload and build validation instructions. Validate against T03.
  - Depends on C05.
  - Trace
    - “Update moderation and configuration guidance for the additional Functions.” (In Scope / Package and document the existing private list)
    - “An unreadable or invalid packaged file uses the existing generic runtime diagnostic and continues without term screening.” (In Scope / Package and document the existing private list)

## Atomic Validation Items

- [x] T01 `[validation]` Run the existing backend suites with harmless fixture terms. Check literal substring, case and Unicode normalization, permitted names, the exact `400` body on all three writes, and no inserts or profile changes on rejection. Include a permitted administrator edit that matches and is rejected. In the guest handler cases verify that neither response mode issues credentials for a rejected name. Seed an already matching name and a padded equivalent name. Pause an email-only update after its account lookup, complete an allowed rename, then resume the email update and confirm both changes survive. Check that missing and empty lists add no term restriction, and that an unreadable or invalid runtime file uses the generic diagnostic and allows an otherwise valid write. Keep the comment moderation and existing auth checks passing. Verify all three OpenAPI `400` responses against the documented plain-text body.
  - Depends on C01 through C03 and C06.
  - Command
    ```sh
    yarn test:backend --runTestsByPath \
      src/tests/backend/MongodbService.test.ts \
      src/tests/backend/session-cookie-origin.test.ts \
      src/tests/backend/cookie-write-origin.test.ts \
      src/tests/backend/api.test.ts \
      src/tests/backend/moderation-terms.test.ts \
      src/tests/backend/comment-publication.test.ts \
      src/tests/backend/comment.moderation.test.ts
    ```
  - Evidence — All 365 tests passed across the seven backend suites. The database fixtures cover no account write on a rejected signup, whole-profile preservation on rejected guest, registered and administrator edits, padded existing names and an email-only write overlapping an accepted rename. Both guest response modes returned the exact plain-text `400` without credentials. The existing matcher and authorization regressions and all three OpenAPI examples passed.
  - Trace
    - “Cover all three writes, a match inside a longer name, case and Unicode normalization, an allowed name, no write on failure, and both guest response modes with no credentials on rejection.” (Validation Strategy)
    - “Exercise unchanged and padded saved names, an email-only edit, a rejected rename with another field, and an email-only write overlapping an accepted rename.” (Validation Strategy)
    - “Keep the comment-moderation, terms-load, origin and authorization regressions passing.” (Validation Strategy)

- [x] T02 `[validation]` Use the existing widget tests to verify that signup and guest sign-in display the neutral `400` through the current error state and can retry. Verify that a rejected guest rename preserves the saved ID and challenge and settles the failed draft without submitting. In a saved-name matching case, confirm recovery of the original guest without a profile write. Confirm an email-only edit sends one `PUT` with only the email. Record the request sequences for successful signup, guest sign-in and startup against the existing traces.
  - Depends on C04.
  - Commands
    ```sh
    yarn test:frontend:unit --runTestsByPath \
      src/tests/frontend/auth-service.login-guest.test.ts \
      src/tests/frontend/auth-service.persistence.test.ts \
      src/tests/frontend/auth-service.transport.test.ts \
      src/tests/frontend/auth-service.auth-request.test.ts
    yarn test:frontend:components \
      src/tests/frontend/components/Login.auth-service.test.ts \
      src/tests/frontend/components/CommentInput.auth-service.test.ts
    ```
  - Evidence — The four auth-service suites passed all 60 tests and the two component suites passed all 30 tests. The fetch traces show two startup calls, four regular signup calls, three fresh guest calls and four unchanged recovery calls, including a trim-equivalent saved name. An email edit adds one `PUT` carrying only the email. The rejected rename preserved the saved guest and finished the draft with the existing error outcome. Both forms displayed the neutral response and accepted a corrected retry.
  - Trace
    - “Reuse the existing widget and browser fixtures to show the neutral error, retry with a permitted name and protect a pending draft from submission on rejection.” (Validation Strategy)
    - “recovery without edits sends no profile write and an email-only write contains just the email” (Validation Strategy)

- [x] T03 `[validation]` Build in a disposable, unlinked checkout with a harmless unique fixture in `moderation-terms.txt` and the Netlify Blob fetch disabled. Run `yarn netlify build --offline` and inspect the resulting Function archives. Require the fixture in `comment`, `user` and `gauth` only and check that its file and text are absent from `dist`. Exercise the packaged handlers from their extracted working directories against disposable data. Verify a comment hold for an ordinary author, a registered signup rejection, an intentional rename rejection and the same guest rejection in both response modes. Check that rejection responses omit the submitted name and fixture term. Use `yarn run validate:moderation-terms` to confirm that a malformed build fixture fails.
  - Depends on C05 and T01.
  - Evidence — `yarn netlify build --offline` packaged runtime revision `471e4c8` with the Blob fetch disabled. The fixture was present in the `comment`, `user` and `gauth` archives and absent from the other Functions and public `dist`. Extracted handlers on disposable MongoDB verified the comment hold, both guest response modes, registered signup and rejected rename without disclosing the name or term. The malformed build fixture failed validation. An invalid runtime copy emitted only the generic diagnostic and allowed the guest write.
  - Trace
    - “Verify that the packaged `comment`, `user` and `gauth` Functions apply it and that the file and fixture term are absent from public `dist` assets.” (Validation Strategy)
    - “An invalid file supplied to the build fails validation.” (In Scope / Package and document the existing private list)

- [x] T04 `[validation]` Extend `cypress/e2e/generic/auth-draft-dismissal.cy.js` with a rejection and retry case on matching local widget and Functions builds with the harmless terms fixture and disposable MongoDB. Submit a guest draft with a matching display name, observe the existing error, and verify that the draft stays unposted. Choose a permitted name and verify a deliberate retry succeeds. Run the existing recovery and dismissal scenario alongside it. Record the browser, cookie mode and build revision. [Cypress guide](../CYPRESS.md)
  - Depends on T02 and T03.
  - Command
    ```sh
    yarn run test:cypress --spec cypress/e2e/generic/auth-draft-dismissal.cy.js --browser chromium --headless
    ```
  - Evidence — Headless Chromium 156.0.8078.79 and Cypress 15.21.2 passed both cases with zero skips on matching builds from runtime revision `471e4c8`, the default Strict cookie and disposable MongoDB. Ran with `--env displayNameTerm=orchid-ember-423`. The neutral error left the draft on screen with no post or cookie, a permitted retry posted, and the original guest recovery and dismissal case still passed.
  - Trace
    - “A permitted replacement name can be submitted through the same form or API.” (Acceptance Criteria)
    - “Reuse the existing widget and browser fixtures” (Validation Strategy)

- [x] T05 `[performance]` Compare the widget production assets on the recorded master base and final candidate with the same lockfile, toolchain and `ci:build` settings. Run `yarn run ci:build` on the base and `yarn run ci:local` once on the candidate. Save the local CI result for T06. Run `yarn --silent run perf:assets dist` on both outputs. Record raw and gzip bytes for initial and combined assets and confirm the candidate meets all four existing budgets. Check that the account service calls the matcher only on the specified writes and reuses the loaded account for edits. Cite the T02 startup request evidence. [Asset procedure](../PERFORMANCE.md#production-asset-report) · [Current budgets](../../scripts/embed-asset-budgets.json)
  - Depends on C07 and T01 through T04.
  - Evidence — Matched `52a873f` and `e579873` with the same frozen lockfile and production CI settings, Node 22.22.0, Yarn 1.22.22 and gzip level 6 with zlib 1.3.1-470d3a2. Initial raw/gzip bytes moved from 220,619/70,852 to 220,661/70,890. Combined raw/gzip bytes moved from 322,317/113,015 to 322,359/113,053. The candidate stays below the four limits of 228,000/74,000 initial and 332,000/117,000 combined bytes. The entire increase is 42 raw and 38 gzip bytes of initial JavaScript. Deferred assets match. Startup uses two requests in T02. Name screening uses the existing write paths and the profile update reuses the loaded account.
  - Trace
    - “Report matched before-and-after asset sizes for the widget payload change and check the existing startup request count.” (Validation Strategy)
    - “The normal read paths and successful authentication request sequences require no extra reads or requests.” (Acceptance Criteria)

- [x] T06 `[validation]` Record the `yarn run ci:local` result and verify `quality-gate`, `build-gate`, `test-gate` and `test-netlify-functions` on the implementation PR. Link the backend, widget, package, browser and asset evidence in the PR. Link any hosted verification to the existing #400 rehearsal. [CI parity](../norms/ci-parity.md) · [Release rehearsal](https://github.com/rendall/simple-comment/issues/400)
  - Depends on C07 and T01 through T05.
  - Evidence — `yarn run ci:local` passed on `e579873` with 1,477 application tests and ten asset-budget tests. The four required hosted gates passed on implementation PR revision `55ae5e7`. T01 through T05 record the backend, widget, offline packaging, browser and matched asset results. [Implementation CI](https://github.com/rendall/simple-comment/actions/runs/47567346742) · [Hosted release rehearsal](https://github.com/rendall/simple-comment/issues/400)
  - Trace
    - “Run `yarn run ci:local` and the required GitHub checks, including the production asset budgets.” (Validation Strategy)
    - “Reuse the existing release rehearsal for any hosted check.” (Validation Strategy)

## Behavior Slices

| Goal                                                                | Items              | Type       |
| ------------------------------------------------------------------- | ------------------ | ---------- |
| Reject matched names before account writes and credential issuance. | C01, C02, C03, T01 | behavior   |
| Preserve returning guest edits, authentication and draft handling.  | C04, T02, T04      | behavior   |
| Package the existing private list and document the contract.        | C05, C06, C07, T03 | mechanical |
| Verify asset costs and the required CI gates.                       | T05, T06           | mechanical |

## Conformance QC

- **Missing from plan** — None. The roadmap swap is recorded with the checklist. Each remaining outcome has an implementation item and validation evidence.
- **Extra beyond plan** — None. The overlap test checks the approved email-only write behavior.
- **Atomicity fixes needed** — None. Each write, guest payload change and documentation surface has its own item.
- **Validation mapping gaps** — None. Each implementation item names its evidence path, and T06 collects the results for review.
- **Checklist achieves plan goals** — Pass on conformance. Implementation requires explicit checklist approval.
