# Display name moderation implementation checklist

Status — Implemented and validated for review

Source plan: [Approved #316 plan at `482fcb6`](https://github.com/rendall/simple-comment/blob/482fcb6102b75b9f929607884ad51424b15f50d5/docs/plans/display-name-moderation.md) · [Issue #316](https://github.com/rendall/simple-comment/issues/316)

Implementation baseline — [`52a873f`](https://github.com/rendall/simple-comment/commit/52a873f). #293 merged in [#421](https://github.com/rendall/simple-comment/pull/421) and #274 in [#415](https://github.com/rendall/simple-comment/pull/415). New guests are created by `POST /gauth` in both cookie and token-only flows. Registered accounts are created by `POST /user`. Returning guests and other profile edits use `PUT /user/:id`. Keep #212's operation guards, #274's handle suggestion and validation, and #278's edit-length check.

## Scope Lock

- Moderate names on account writes. Keep one public name and a private submission, preserve the current name or show a neutral label during review, and give authorized moderators exact-version review and manual hide controls. Keep the existing name public on upgrade. [In scope](display-name-moderation.md#in-scope)
- Use the existing author lookups. Preserve identity, avatars, comment publication, and session behavior. Private profile and review responses alone may carry proposed names. [Acceptance criteria](display-name-moderation.md#acceptance-criteria)
- Exclude retroactive scans, migrations, handle-content moderation, new infrastructure, a full administration dashboard, and live invalidation. Use harmless fixtures, local browser smoke, matched read measurements, and local CI parity. [Out of scope](display-name-moderation.md#out-of-scope) · [Validation strategy](display-name-moderation.md#validation-strategy)

## Atomic Implementation Items

- [x] C01 `[backend]` Share the literal terms check from `src/lib/comment-publication.ts` through `src/lib/moderation-terms.ts` for account writes. Reuse NFC normalization, case-insensitive substring matching, and the generic runtime diagnostic. Leave comment decisions intact. Add `user` and `gauth` to the server-only terms packaging in `netlify.toml`, retaining the existing build validator and `comment` packaging.
  - Validation — Run `yarn test:backend moderation-terms comment-publication`. Verify harmless substring and normalization cases, absent and empty files, and unreadable or invalid runtime files. T03 covers the deployment artifacts and build validation.
  - Trace
    - “existing private term loader and case-insensitive, NFC-normalized literal substring matcher” (Decide what becomes public when the profile changes)
    - “package the file only with server functions that evaluate name writes” (Decide what becomes public when the profile changes)

- [x] C02 `[backend]` Establish the public-name projection before emitting pending submissions. Define the persisted public name and private name state in `src/lib/MongodbService.ts` and the response types in `src/lib/simple-comment-types.ts`. Preserve existing public names. Apply the public value or neutral fallback in `src/lib/backend-utilities.ts` user serializers and the author projections in `userGET`, `userListGET`, `topicGET`, `commentGET`, `commentPOST`, and `commentPUT`. Preserve deleted-author anonymization and keep pending data out of comment notifications. Reuse the current author lookup and use the projected name for `CommentDisplay.svelte` attribution and avatar text.
  - Validation — Run focused cases in `MongodbService.test.ts` and `comment.moderation.test.ts` with preexisting names, a seeded private submission, and missing public names. Inspect detail, list, nested and focused reads, and successful writes across viewer roles. Assert unchanged comment publication and deletion. T02 covers matched read counts.
  - Trace
    - “Treat an existing stored name as public on upgrade.” (Decide what becomes public when the profile changes)
    - “The embedded author object always carries the public name, even in a moderator or author response.” (Keep public and private representations separate)

- [x] C03 `[validation-rules]` Use the same trimmed display-name value for length validation and persistence on registered signup, guest signup, and explicit registered or guest profile name edits. Share the existing display-name rules in `src/lib/shared-utilities.ts` with `MongodbService.userPOST`, `gauthPOST`, and `userPUT` and the name inputs in `src/components/Login.svelte`. Reuse the same input rule for the replacement UI when added. Keep the existing 2–100 character bounds. Validate only a supplied name on edits so email-only saves preserve legacy names and pending decisions. Later moderation items check the trimmed value while using the existing Unicode and case normalization for matching.
  - Validation — Use the shared-validator, account service and Login component tests to reject whitespace-only input and a padded one-character name and accept a valid padded name. Verify the accepted value is stored trimmed on each write path. Check an email-only update of a legacy profile and, once C05 lands, one with a pending name.
  - Trace
    - “Validate a proposed name using the existing display-name rules” (Decide what becomes public when the profile changes)
    - “An unchanged value or unrelated profile edit leaves the name decision intact.” (Decide what becomes public when the profile changes)
  - [#293 normalization follow-up](https://github.com/rendall/simple-comment/issues/316#issuecomment-7441697883)

- [x] C04 `[backend]` Apply one shared initial-name decision in `MongodbService.userPOST` and `MongodbService.gauthPOST` after existing field validation. Store the candidate privately on a match and publish the neutral fallback. Preserve normal registration and guest issuance responses, including the cookie-mode created ID and the token-only contract. Keep the fixed owner bootstrap name.
  - Depends on C01, C02, and C03.
  - Validation — Use `MongodbService.test.ts` and the existing handler tests in `api.test.ts` to verify clean and matching registrations, both guest issuance modes, and known terms-load failure. Assert the guest's ID still verifies and the resulting account is active.
  - Trace
    - “wire the same decision into its proposed guest creation in `POST /gauth`” (Decide what becomes public when the profile changes)
    - “Name review is a successful profile outcome” (Decide what becomes public when the profile changes)

- [x] C05 `[backend]` Apply the name decision to intentional changes in `MongodbService.userPUT` after existing self or administrator authorization and field validation. Use conditional, field-scoped writes on the active account so an email-only save cannot restore stale name data. Track the edited name version for review. Preserve an unchanged name or submission. Publish clean replacements only when no manual hold is in force. Under a manual hold, retain the public fallback and queue the replacement.
  - Depends on C04.
  - Validation — In `MongodbService.test.ts`, exercise matching, clean, unchanged and manual-hold edits, unrelated profile updates, and runtime terms failure. Check that concurrent non-name writes preserve the new name state and that a deleted target cannot be written.
  - Trace
    - “A clean replacement publishes immediately and clears a pending automatic review when no manual hold is in force.” (Decide what becomes public when the profile changes)
    - “A profile edit that changes other fields must never restore stale name data.” (Give visitors and moderators a small review flow)

- [x] C06 `[frontend]` Keep private name review data out of guest recovery in `src/lib/auth-persistence.ts`. Preserve the existing saved credential and public profile fields used for recovery.
  - Depends on C02.
  - Validation — Run `yarn test:frontend:unit auth-persistence auth-service.persistence`. Check the stored record after sign-in and confirm the saved guest pair remains usable.
  - Trace
    - “keep it out of persisted guest recovery data” (Give visitors and moderators a small review flow)

- [x] C07 `[api]` Expose the private submission in the existing authenticated self-profile read in `src/functions/user.ts` and `MongodbService.userGET`. Distinguish the self response from public and generic administrator responses in `src/lib/simple-comment-types.ts`, `src/apiClient.ts`, and `src/schema/simple-comment-openapi3.json`. Mark the private response non-cacheable. Preserve the existing profile update status and guest credential fields.
  - Depends on C05 and C06.
  - Validation — Use `api.test.ts` and `MongodbService.test.ts` to compare complete self, ordinary, and administrator response bodies and cache headers. Verify generic admin reads and lists contain no candidate.
  - Trace
    - “Expose pending names only in the account holder's private profile and authorized review responses.” (Keep public and private representations separate)
    - “Use explicit response fields, non-cacheable private responses, and the existing viewer guards.” (Keep public and private representations separate)

- [x] C08 `[api]` Serve the pending-name list and targeted account lookup for review through `src/functions/user.ts` and `src/lib/MongodbService.ts`. Reuse the active-account check and effective privilege helper. Limit results to strictly lower-privilege accounts, including those with no comments. Project the identifier, public and proposed names, available actions, and the version needed for conditional moderation. Keep private responses non-cacheable and describe the endpoints in `src/schema/simple-comment-openapi3.json`.
  - Depends on C07.
  - Validation — Extend `user.privilege.test.ts` and the API handler coverage for signed-out, ordinary, lower, equal, higher, self, and deleted-account cases. Check complete response bodies for email, challenge and other unrelated data.
  - Trace
    - “It needs to work for accounts that have never commented” (Give visitors and moderators a small review flow)
    - “Require effective moderator privileges and a strictly lower-privilege target to list, inspect, approve, dismiss, or manually hide a name.” (Give visitors and moderators a small review flow)

- [x] C09 `[api]` Resolve a pending submission through one guarded approve-or-dismiss operation in `src/functions/user.ts` and `src/lib/MongodbService.ts`. Reuse C08 authorization and existing write provenance checks. Compare the submitted revision on the active target atomically. Approval publishes that candidate and clears the hold. Dismissal discards it and keeps the public value and any manual hold. Describe the request and outcome in `src/schema/simple-comment-openapi3.json`.
  - Depends on C08.
  - Validation — With disposable MongoDB through the backend suite, assert denied self, peer and higher-target decisions. Reject a stale revision after a rename, change away and back, or deletion. Verify approval and dismissal with and without a manual hold.
  - Trace
    - “Approve publishes the reviewed submission. Dismiss removes that submission and keeps the existing public name or neutral label.” (Give visitors and moderators a small review flow)
    - “Use a submission revision when approving or dismissing so a concurrent edit, even one that changes back to the same spelling, cannot inherit an old decision.” (Give visitors and moderators a small review flow)

- [x] C10 `[api]` Hide an already public name through a guarded action in `src/functions/user.ts` and `src/lib/MongodbService.ts`. Compare the reviewed public version on an active, strictly lower-privilege target atomically. Apply the manual hold and public fallback while keeping any pending submission. Describe the action in `src/schema/simple-comment-openapi3.json`.
  - Depends on C09.
  - Validation — In the backend suite, verify stale, unauthorized and deleted targets are rejected. Verify successful hide, a replacement while held, and dismissal until explicit approval. Check that stored comment publication data is unchanged.
  - Trace
    - “Hide the exact public version the moderator saw.” (Give visitors and moderators a small review flow)
    - “Replace it with the neutral label, preserve any already-pending proposal, and require review for replacements while the manual hold is in force.” (Give visitors and moderators a small review flow)

- [x] C11 `[frontend]` Preserve the returning guest's name decision across sign-in. In `Login.svelte` and `src/lib/auth-service.ts` distinguish an intentional name edit from hydration of a stored name or neutral label, including when only the email changes. Keep the existing operation guards and use the existing final profile read.
  - Depends on C07.
  - Validation — Run `yarn test:frontend:unit auth-service.login-guest` and the Login component suite. Check untouched, email-only, and intentional edits for both recovery and fresh guest creation.
  - Trace
    - “A guest signing back in with no intentional name edit keeps their existing published and pending state.” (Give visitors and moderators a small review flow)

- [x] C12 `[frontend]` Show the self-profile review notice and replacement flow in `src/components/SelfDisplay.svelte` using `src/lib/auth-service.ts` and `src/apiClient.ts`. Reuse C03's name validation. Read private state from the authenticated profile, use the existing update endpoint for both account types, and refresh the self profile after an explicit save. Guard late results on logout, account switch, and destruction. Preserve normal signup and sign-in request counts.
  - Depends on C11 and C06.
  - Validation — Extend `SelfDisplay.auth-service.test.ts` and reuse the auth cleanup component tests. Check a neutral notice, successful replacement, failure handling and delayed old-viewer results.
  - Trace
    - “Show the submitted name and a neutral review notice in the signed-in account view” (Give visitors and moderators a small review flow)
    - “A response from a previous viewer cannot restore private data.” (Acceptance Criteria)

- [x] C13 `[frontend]` Add the on-demand moderation panel to the existing signed-in account UI in `SelfDisplay.svelte`, with calls in `src/apiClient.ts` for list, lookup, approve, dismiss and manual hide. Use C08–C10 responses, refresh on conflicts, and discard private data when the viewer changes. Make the account lookup usable for hiding names even when no review is pending.
  - Depends on C10 and C12.
  - Validation — Use `SelfDisplay.auth-service.test.ts` or its review-panel component fixture to check authorized opening, no startup fetch, never-posted accounts, all actions, and delayed results after logout or switch. Run `yarn test:frontend:components`.
  - Trace
    - “Add a small moderator-only review list to the existing signed-in UI.” (Give visitors and moderators a small review flow)
    - “Only an authorized moderator opening the review list fetches it.” (Acceptance Criteria)

- [x] C14 `[docs]` Document the name review and manual hide workflow, legacy names, and private terms behavior in `docs/MODERATION.md`.
  - Depends on C13.
  - Validation — Compare the instructions against T01 and run Prettier on the edited guide.
  - Trace
    - “Record the approved behavior and configuration” (Give visitors and moderators a small review flow)

## Atomic Validation Items

- [x] T01 `[validation]` Record a disposable local browser smoke run. Exercise registered signup with the #274 handle suggestion, #293 first guest signup and return, self-service replacement, review of a never-posted account, and manual hide in a nested discussion. Use an ordinary viewer to check public attribution and avatar text, and hold a private response across a viewer switch. Verify that held, manually hidden, and deleted comments keep their own publication decisions.
  - Depends on C13.
  - Evidence — Cypress 15.21.2 in headless Electron passed the disposable local Functions and MongoDB smoke. Registered signup used the suggested handle, first guest signup queued the fixture name, and recovery retained the same guest and candidate. The guest replaced the name and posted a nested reply. The owner reviewed a never-posted account and hid a published name. A delayed review response after logout did not restore the pending name, and signed-out attribution and avatar text used the neutral label while both comments stayed visible. The MongoDB regressions cover independent automatic, manual, and deletion states.
  - Trace
    - “Run a disposable local browser smoke test” (Validation Strategy)
    - “Test viewer switching with a delayed private response.” (Validation Strategy)

- [x] T02 `[validation]` Record matched baseline and candidate read evidence. Compare ordinary topic and focused-comment query shape and request counts with the same fixture, and check startup requests against the baseline. Verify the review request is made only when an authorized moderator opens the panel. Run matched `yarn ci:build` asset reports on the baseline and candidate. Record initial raw, initial gzip, combined raw and combined gzip bytes plus remaining headroom against all four existing #417 limits. Bring any overage back for review.
  - Depends on C02 and C13.
  - Evidence — Matched production builds used Node 22.22.0, zlib 1.3.1-470d3a2, Yarn 1.22.22 and the same production CI settings. The baseline was `52a873f`. The table records the asset gate after review at `fb26f01`, in bytes.

    | Widget JS and CSS | Baseline | Candidate | Limit | Remaining |
    | --- | ---: | ---: | ---: | ---: |
    | Initial raw | 220,619 | 224,940 | 228,000 | 3,060 |
    | Initial gzip | 70,852 | 72,487 | 74,000 | 1,513 |
    | Combined raw | 322,317 | 329,521 | 332,000 | 2,479 |
    | Combined gzip | 113,015 | 116,107 | 117,000 | 893 |

  - Read evidence — Matched localhost Chromium runs each issued two initial API requests, one topic read and one session check, with no review request. MongoDB profiling matched one find and one aggregation for a signed-out topic read and one aggregation for the focused comment. Both aggregations retained the two author lookups. The review module loads on demand.
  - Trace
    - “Compare matched ordinary discussion reads against the base using the same fixture and inspect the query shape and request counts.” (Validation Strategy)
    - “No visitor startup request is added.” (Acceptance Criteria)

- [x] T03 `[validation]` Record terms-file deployment evidence. Build with a harmless fixture and verify it is available to the intended deployed function packages and absent from the public build. Run the packaged guest signup with a fixture match and confirm the self-profile shows a pending submission. Run `yarn run validate:moderation-terms` with a malformed fixture and record rejection.
  - Depends on C01 and C07.
  - Evidence — Local Netlify packaging included the harmless terms fixture in the `comment`, `user`, and `gauth` archives. Other function archives and the public build omitted it. Executing the packaged guest function produced the same queued-name outcome for cookie and token-only issuance. The packaged self-profile returned the neutral public name and the private proposal. A malformed UTF-8 fixture failed `yarn run validate:moderation-terms`. Using invalid UTF-8 in the extracted runtime package produced a generic diagnostic, allowed guest creation and a name update, and preserved an existing manual hold.
  - Trace
    - “Verify packaged functions receive the harmless terms fixture and that the public build omits it.” (Validation Strategy)
    - “An invalid terms file fails build validation.” (Acceptance Criteria)

- [x] T04 `[validation]` Run `yarn run ci:local` on the final candidate and record the result, including the production asset budget gate. Record local browser evidence separately from CI parity.
  - Depends on C14 and T01 through T03.
  - Evidence — `yarn ci:local` passed on `8f2ada5`. All 1,463 environment, backend, frontend unit, and frontend component tests passed. The ten asset-budget tests and all four production limits passed. The browser smoke is recorded under T01. Hosted verification remains in [#400](https://github.com/rendall/simple-comment/issues/400).
  - Trace
    - “Run the required `yarn run ci:local` separately from the browser checks.” (Validation Strategy)

## PR #422 review follow-up

- Local Cypress passed both legacy-name recovery cases. An empty saved name recovered without a profile write. A saved name that trimmed to one character recovered with an email-only update and preserved the original name and guest ID. Neither case created a new guest.
- Committed regressions inspect the complete topic and focused-comment responses, including nested replies, and the complete comment create and edit responses. The private candidate and review fields are absent. Approval, dismissal, and hide each return HTTP 403 for self, equal-privilege, and higher-privilege targets without changing the account record.
- `yarn ci:local` passed on `fb26f01` with 1,473 application tests and the ten asset-budget tests. The updated production measurements are recorded under T02. Hosted verification remains in #400.

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Share private term matching and packaging for name writes | C01 | mechanical |
| Publish only the allowed name across account and discussion responses | C02, C03, C04, C05, C06, C07 | behavior |
| Review and manually hide names under the privilege hierarchy | C08, C09, C10 | behavior |
| Show and resolve name decisions in the signed-in UI | C11, C12, C13, C14, T01 | behavior |
| Record performance, packaging and local CI evidence | T02, T03, T04 | mechanical |

## Conformance QC

- Missing from plan — None. The baseline note resolves the landing-order branch in the approved plan. C03 incorporates the #293 follow-up requested for this checklist.
- Extra beyond plan — None.
- Atomicity fixes needed — None. Approval and dismissal share one revision-checked resolution operation. Manual hide is independently committable.
- Validation mapping gaps — None. Each implementation item names its checks and validation evidence.
- Pass — The checklist achieves the approved plan goals and is ready for maintainer review.
