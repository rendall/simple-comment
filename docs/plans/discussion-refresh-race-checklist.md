# Discussion refresh race implementation checklist

Status — Approved and completed for implementation review

Source plan: [Approved plan at `0da31b5`](https://github.com/rendall/simple-comment/blob/0da31b52d47c9e21da2c5052a75bf2ee1a6cccd9/docs/plans/discussion-refresh-race.md) · [Issue #409](https://github.com/rendall/simple-comment/issues/409)

## Scope Lock

- Apply confirmed POST and PUT results using stable IDs. Supersede an overlapping older full read and keep current-viewer redaction, request ordering, and destroyed-widget guards. A current full response can still replace the list. [In scope](discussion-refresh-race.md#in-scope)
- Compare the pre-fix and candidate request counts using the same fixtures. Control response order in component tests. Use the existing focused Cypress spec for browser smoke and local CI parity for PR readiness. [Validation strategy](discussion-refresh-race.md#validation-strategy)
- The plan approval calls for one bounded case with two successful writes. Incremental refresh, polling, endpoint or storage work, and unrelated state-management changes are outside this phase. [Out of scope](discussion-refresh-race.md#out-of-scope)

## Atomic Implementation Items

- [x] C01 `[frontend]` Insert an acknowledged POST in `onCommentPosted()` in `src/components/DiscussionDisplay.svelte` only when its server-returned ID is absent. Preserve the existing rendering and sort for new entries. Add a fail-first case in `src/tests/frontend/components/DiscussionDisplay.refresh.test.ts` in which a GET displays the new ID before the POST acknowledgement. Verify that the acknowledgement leaves one rendered row and the test completes without a duplicate-key error.
  - Evidence — The base component suite passed 50 tests. The new case then failed on the base with Svelte's `each_key_duplicate`. After the ID check, the component suite passed all 51 tests. The acknowledgement left one row and made no extra GET.
  - Validation — Run the focused case before and after the change. T03 covers the component suite.
  - Trace
    - “Insert a posted comment by its stable ID only when the ID is absent.” (In Scope)
    - “When a GET already contains the new comment before the POST acknowledgement arrives, the widget renders exactly one item for that ID, with no duplicate-key error.” (Acceptance Criteria)

- [x] C02 `[frontend]` Supersede the older active GET when `onCommentPosted()` or `onCommentUpdated()` accepts a successful write in `src/components/DiscussionDisplay.svelte`. Use `loadingStateHandler()` and `refreshDiscussion()` with the existing request and viewer checks. Keep the saved change visible while a read started after that write reconciles the display. Discard success and error from superseded reads. A scheduled read that starts after the write can serve as the replacement. Preserve successful edit application to live records, deletion handling, and current-viewer protections. Add fail-first single-write cases in `src/tests/frontend/components/DiscussionDisplay.refresh.test.ts` with a late GET after POST and after PUT.
  - Evidence — Both new cases reached the saved display on `6d6b550` and lost it when the old GET resolved. After the fix, each saved comment stayed visible and one replacement GET completed the load. All 53 component tests passed.
  - Depends on C01.
  - Validation — Run the new cases against pre-fix code and the candidate. Confirm one replacement GET after the write in each overlap and immediate visibility while it is pending. T01 through T03 cover repeated overlap, completion, and regression controls.
  - Trace
    - “When a successful post or edit overlaps an older full discussion read, supersede that read and start a replacement for the current viewer after the write.” (In Scope)
    - “Reuse the existing refresh path and request-order and viewer guards.” (In Scope)
    - “A superseded response cannot replace the replies, report an error, or complete the current load.” (In Scope)

## Atomic Validation Items

- [x] T01 `[tests]` Add one two-write regression in `src/tests/frontend/components/DiscussionDisplay.refresh.test.ts`. Start with a loaded discussion and hold a refresh containing the pre-write list. Acknowledge a POST, confirm it is visible, and hold the first replacement GET with the new comment and the original text of a different comment. Acknowledge a PUT to that other comment while the first replacement is pending. Confirm both saved changes are visible and a second replacement starts. Release the first replacement before the second and confirm it cannot revert the edit or finish the pending load. Release the second replacement with both changes and a distinct server-supplied result to verify it applies and settles the load. Release the original refresh last. Check that the post appears once, the edit persists, and exactly two replacement GETs started for the two overlaps.
  - Evidence — The focused suite passed all four cases. The chained case observed four GETs including the initial load and sign-in refresh. Neither superseded read changed the saved comments. Only the final replacement applied its distinct comment and ended loading.
  - Depends on C02.
  - Trace
    - “When a successful post or edit overlaps an older full discussion read, supersede that read and start a replacement for the current viewer after the write.” (In Scope)
    - “A superseded response cannot replace the replies, report an error, or complete the current load.” (In Scope)
    - “Add deterministic component regressions using independently released GET and write promises.” (Validation Strategy)

- [x] T02 `[tests]` Cover full-read completion and write outcomes in `src/tests/frontend/components/DiscussionDisplay.refresh.test.ts`, reusing the existing discussion fixtures where they already cover a case. Verify that an obsolete error cannot settle the active load, a current replacement failure keeps the saved reply visible, and a valid current response can omit or redact an old record. Compare GET counts for successful POST and PUT with no active read against the base. Reject a write during an active read and confirm the read can still apply and starts no replacement.
  - Evidence — All nine focused tests passed. The ordinary POST and PUT each used one initial GET and zero additional GETs on both `5c0f283` and the candidate. A rejected write kept the pending read eligible. Only the current failure reached the error path, with the saved comment intact. A successful current response removed an omitted comment.
  - Depends on C02.
  - Trace
    - “A failed write leaves a pending read eligible to apply. A failed replacement preserves the saved replies while the current viewer follows the existing error and retry path.” (In Scope)
    - “A valid current GET can apply a later change, omission, or redaction.” (Acceptance Criteria)
    - “Use matched request counts as the performance evidence.” (Validation Strategy)

- [x] T03 `[validation]` Run `yarn test:frontend:components`. Check that the existing `DiscussionDisplay.moderation.test.ts` cases still pass for viewer switching, logout, redaction, deletion with descendants, hide, and approve. Confirm the focused tests or existing tests cover the late-edit deletion guard and discarded responses after widget destruction. Fill only a remaining gap in those guards. Record the base and candidate revisions, fail-first results, matched request counts, and component results.
  - Evidence — All 61 component tests passed with the runtime changes at `a8c7029`. A delayed edit left the deleted-parent placeholder and its reply intact. An unmounted widget dropped both reads without applying them. The 10 existing moderation cases passed. C01 and C02 record the fail-first results, and T01 and T02 record the GET counts against `5c0f283`.
  - Depends on T01 and T02.
  - Trace
    - “Preserve immediate viewer redaction and the rejection of late responses from a previous viewer or destroyed widget.” (In Scope)
    - “A late edit cannot restore a known deleted record.” (Acceptance Criteria)
    - “Reuse existing moderation and viewer-switch tests where they already demonstrate the corresponding acceptance criteria.” (Validation Strategy)

- [x] T04 `[validation]` Run `yarn run test:cypress --spec cypress/e2e/generic/error-recovery.cy.js` using the existing disposable local services. Record the browser and test result or a concrete environment blocker. [Cypress guide](../CYPRESS.md)
  - Evidence — Both the guest and signup cases passed in Cypress 15.21.2 with headless Chromium 156 and Node 22.22.0. The production build used `SIMPLE_COMMENT_API_URL=./.netlify/functions` and ran on Vite preview with offline Netlify Functions and a disposable MongoDB instance.
  - Depends on T03.
  - Trace
    - “Run the existing Cypress signup error-recovery spec against disposable local services as a browser smoke check. Record the result or a concrete environment blocker.” (Validation Strategy)

- [x] T05 `[validation]` Run `yarn run ci:local` and record the result separately from the Cypress smoke. Include the revision, component evidence, matched request counts, smoke result, and any validation limitation in the implementation PR. [CI parity](../norms/ci-parity.md)
  - Evidence — Local CI parity passed on `2c63e04` with Node 22.22.0 and the installed MongoDB binary. Lint, format, type checking, both production builds, and all 1,389 tests passed, including 61 component tests. T04 records the separate Cypress result.
  - Depends on T03 and the recorded T04 disposition.
  - Trace
    - “Keep the required `yarn run ci:local` check separate.” (Validation Strategy)
    - “Record the one extra read in the overlap case and compare the ordinary path against the base.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| A confirmed post appears once even when the discussion already includes its ID. | C01 | behavior |
| Saved writes stay visible across overlapping reads, with current-viewer results applied normally. | C02, T01, T02, T03 | behavior |
| Verify the browser flow and PR readiness. | T04, T05 | mechanical |

## Conformance QC

- **Missing from plan** — None. All acceptance criteria map to an item or existing regression coverage.
- **Extra beyond plan** — None. T01 bounds the approved supersession rule to one two-write sequence requested at plan approval.
- **Atomicity fixes needed** — None. ID handling, read supersession, and the validation items have distinct commit boundaries.
- **Validation mapping gaps** — None. The focused cases cover both response orders and repeated overlap. The component suite, browser smoke, and local CI cover the remaining validation.
- **Pass/Fail: checklist achieves plan goals** — Pass. The maintainer approved the checklist at `b7b53af`, and all items have recorded evidence.
