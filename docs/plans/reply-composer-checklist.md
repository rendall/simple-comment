# Reply composer and confirmation checklist · #343

[Approved plan](reply-composer.md) · R1–R4 below refer to that plan. The maintainer approved the plan with presentation clarifications. The maintainer [approved the checklist with an Escape clarification](https://github.com/rendall/simple-comment/issues/343#issuecomment-7816863335) at `86c0c0b`. Component and unit paths are under `src/`. Cypress and script paths start at the repository root. The #539 engineer owns these shared edits in a second focused PR against #533. Reuse integrated #539 labels and controls and preserve #534 diagnostics. Keep API, permissions, moderation policy and draft storage unchanged.

## 1. Reply immediately · behavior · B01, C01–C03, T01–T02

Goal — make replying and cancelling predictable without blocking account-only actions.

- [x] B01 `[baseline]` Record the clean #533 integration revision after #539, build inputs, tool versions, production asset report and representative nested reply and removal interactions. Inspect the existing post and delete machines before changing handlers. Use this base for #343’s own comparison. **R1–R4, T07.**
- [ ] C01 `[labels]` In `components/CommentInput.svelte` (`getButtonCopy`, button row) show Cancel and the action immediately for replies, including after erasure. Label submissions **Reply** or **Add comment** by context. In `components/CommentEdit.svelte` label edits **Save changes**. Align the identical-text hint in `lib/public-error.ts` and its assertion in `tests/frontend/public-error.test.ts` with that label. **R1 → T01.**
- [ ] C02 `[submission]` Align the Reply disabled state with `onSubmit`, `validatingStateHandler` and `validatedStateHandler` in `CommentInput.svelte`. Block blank and whitespace-only replies, enable valid ones subject to existing guards and retain empty-draft Log in and Sign up without posting. Keep empty-draft Cancel enabled. **R1 → T01.**
- [ ] C03 `[focus]` Update `CommentDisplay.svelte` reply trigger and `onCloseCommentInput`, `CommentInput.svelte` textarea and existing `CommentList.svelte` reply dispatch. Focus the textarea immediately at any depth. Cancel restores the invoking Reply. Only handle Escape on the focused reply textarea outside IME composition and active dialogs. Respect pending guards. Close an empty reply and restore focus. Leave a populated reply and its editor intact. **R1 → T02, T03.**
- [ ] T01 `[input]` Extend `tests/frontend/components/CommentInput.auth-service.test.ts` and existing edit and reply coverage. Check labels, whitespace, erasure, validation, pending guards, signed-in, guest and signed-out posting. Verify valid submissions post once and account-only actions send no comment. **R1.**
- [ ] T02 `[switching]` Exercise parents, nested replies, erasure, Cancel, Escape and switching drafts in `DiscussionDisplay` and `Conversation` tests. Verify active target and focus. Cover Escape with populated text, focus elsewhere, an active dialog and IME composition. Report draft loss separately before considering a redesign. **R1.**

## 2. Keep the reader’s place · behavior · C04–C05, T03

Goal — make movement easy to follow without delaying input or navigation.

- [ ] C04 `[motion]` Update the reply branch of `CommentDisplay.svelte` with the existing `showReply` flow in `DiscussionDisplay.svelte` (`onReply`) and `entry/Conversation.svelte`. Animate occupied height both ways and honor reduced motion immediately. Start around 160–200 ms and tune in a long thread. Preserve reader position and immediate typing, cancellation and opening another reply throughout transitions. Superseded forms must not intercept input or reclaim focus. **R2 → T03.**
- [ ] C05 `[style]` Align footer and composer typography, spacing, shape and visible focus in `scss/simple-comment-style.scss`. Check Home overrides and the demo’s fixed button width in `static/css/index.css`. Emphasize submission, distinguish disabled controls, quiet the Reply trigger and Cancel, and reserve strongest destructive emphasis for final confirmation. **R2 → T03, T06.**
- [ ] T03 `[browser]` Extend or reuse `cypress/e2e/generic/{reply,authenticated-reply,auth-draft-dismissal}.cy.js`. In built widget, scrollable demo and Home at desktop and narrow widths, type immediately, cancel, reopen the same reply during exit and switch targets mid-transition with pointer and keyboard. Test the same Escape boundaries as T02. Confirm the first keystroke is retained before animation ends. Verify surrounding rows move both ways, one active reply, immediate focus and input, no unexpected scroll jump or stale focus, and instant layout under reduced motion. Prioritize responsiveness and reader position over duration. **R1, R2.**

## 3. Confirm deletion or removal · behavior · C06–C09, T04–T06

Goal — require informed confirmation without changing who may act or see the reason.

- [ ] C06 `[confirmation]` In `CommentDisplay.svelte` replace immediate deletion in `onDeleteClick` and the inline removal form with a shared named dialog. **Delete** opens **Delete comment** for the author, including a moderator’s own post. **Remove** opens **Remove comment** for another author. Match headings and final buttons, allow descriptive accessible names and explain that text is removed and visible replies remain. Leave Unpublish, Approve and Publish separate. **R3 → T04, T06.**
- [ ] C07 `[reason]` In `CommentDisplay.svelte` (`onRemove`, `changeViewer`) require a nonblank **Reason for removal (required)** only for another author. Explain visibility to the original author and moderators only. Retain the reason on recoverable errors for the same authorized target and clear private state on loss of access. **R3 → T04, T05.**
- [ ] C08 `[request]` Invoke `deleteCurrentComment` only on confirmation. Reuse `CommentList.svelte` (`onDeleteCommentClick`, `deletingStateHandler`, `errorStateHandler`) and existing machine guards. Prevent duplicate writes and stale responses. Keep failures accessible with safe retry feedback. **R3, R4 → T04.**
- [ ] C09 `[keyboard]` Initially focus Cancel, contain keyboard focus and support Escape in the dialog. Restore the invoking control on dismissal. After successful deletion use the surviving thread position or next logical control, checking `DiscussionDisplay.onCommentDeleted` and `Conversation.deleted`. Keep controls in interface direction and fit full labels in the shared stylesheet. **R4 → T04, T06.**
- [ ] T04 `[components]` Extend `DiscussionDisplay.moderation.test.ts` and `Conversation.test.ts` for both dialog paths. Assert no request on opening, dismissal or invalid reason, one authorized request on confirmation, correct target and reason, pending protection, retry, stale responses, role changes and focus. **R3, R4.**
- [ ] T05 `[visibility]` Reuse `cypress/e2e/generic/delete.cy.js` with disposable comments and visible descendants. Reload as author, moderator and unrelated visitor after each flow. Confirm text is unavailable, published replies remain, and the removal reason is private to the original author and moderators. **R3.**
- [ ] T06 `[accessibility]` Test keyboard and pointer in built widget and Home, including narrow RTL-content threads. In the repository’s `scripts/test-widget-csp.ts` explicitly confirm the author’s deletion before checking pending deletion geometry. Rerun the CSP matrix. Check complete **Remove comment** text, focus order and containment, Escape, cancellation, failure, success and retained #539 controls. **R2–R4.**

## 4. Verify and integrate · mechanical · T07, V01–V04, R01

Goal — isolate #343 cost and complete the combined walkthrough.

- [ ] T07 `[performance]` Repeat B01 under matched conditions. Record raw and compressed deltas with `yarn run perf:assets dist --check-budget` and compare the same interactions. Preserve all widget budgets. **R1–R4.**
- [ ] V01 `[CI]` Run `yarn run ci:local` on this entire diff, record focused browser evidence and check links. **R1–R4.**
- [ ] V02 `[integration]` Verify reviewed PR diff, head, required checks and base `530-umbrella-complete-service-home-for-10`. Keep #533 unmerged. **R1–R4.**
- [ ] V03 `[writers]` Give #538 the verified trigger, dialog and final action labels, reason audience and retained-reply behavior. **R3, R4.**
- [ ] V04 `[acceptance]` Link integrated #539 results and isolated maintainer and PM walkthrough evidence on #537. Record outstanding acceptance and its owner. **R1–R4.**
- [ ] R01 `[governance]` After acceptance archive the plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Verification record

**B01.** [#544](https://github.com/rendall/simple-comment/pull/544) integrated #539 into #533 at `b42c824`. Its Git tree matched the final measured #539 tree exactly. Reused the [matched build and browser fixture](moderation-controls-checklist.md#verification-record) with Node 24.23.0, Yarn 1.22.22 and Chromium 156.0.8078.79. Initial raw/gzip bytes were 224,384/72,957 and combined bytes 326,082/115,120. In seven runs after warm-up the fifth-level Reply median was 33.5 ms in the widget and 33.3 ms in Home. The fourth-level Remove trigger to inline reason form took 33.4 ms in each. Four and three startup reads respectively, no extra requests.

Reviewed the post machine’s validation, account-only and submission paths and the deletion machine’s idle-only DELETE transition, error reset and viewer guards. [Switching targets already loses the local draft](https://github.com/rendall/simple-comment/issues/343#issuecomment-7817049636). Populated Escape and draft storage stay unchanged.

**B01 and T06 geometry.** Replayed the complete CSP suite against the unmodified integrated build. All eight write profiles including no CSP measured a 78 px rendered comment and a 44 px pending placeholder with a 44 px maximum. The earlier 32 px assertion predated #539’s 44 px footer targets. Updating the fixed expectation alone restored the baseline of ten passing profiles and five documented compatibility gaps. No policy exemptions or tolerance changes.
