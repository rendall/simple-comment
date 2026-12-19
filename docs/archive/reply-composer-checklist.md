# Reply composer and confirmation checklist · #343

[Approved plan](reply-composer.md) · R1–R4 below refer to that plan. The maintainer approved the plan with presentation clarifications. The maintainer [approved the checklist with an Escape clarification](https://github.com/rendall/simple-comment/issues/343#issuecomment-7816863335) at `86c0c0b`. Component and unit paths are under `src/`. Cypress and script paths start at the repository root. The #539 engineer owns these shared edits in a second focused PR against #533. Reuse integrated #539 labels and controls and preserve #534 diagnostics. Keep API, permissions, moderation policy and draft storage unchanged.

## 1. Reply immediately · behavior · B01, C01–C03, T01–T02

Goal — make replying and cancelling predictable without blocking account-only actions.

- [x] B01 `[baseline]` Record the clean #533 integration revision after #539, build inputs, tool versions, production asset report and representative nested reply and removal interactions. Inspect the existing post and delete machines before changing handlers. Use this base for #343’s own comparison. **R1–R4, T07.**
- [x] C01 `[labels]` In `components/CommentInput.svelte` (`getButtonCopy`, button row) show Cancel and the action immediately for replies, including after erasure. Label submissions **Reply** or **Add comment** by context. In `components/CommentEdit.svelte` label edits **Save changes**. Align the identical-text hint in `lib/public-error.ts` and its assertion in `tests/frontend/public-error.test.ts` with that label. **R1 → T01.**
- [x] C02 `[submission]` Align the Reply disabled state with `onSubmit`, `validatingStateHandler` and `validatedStateHandler` in `CommentInput.svelte`. Block blank and whitespace-only replies, enable valid ones subject to existing guards and retain empty-draft Log in and Sign up without posting. Keep empty-draft Cancel enabled. **R1 → T01.**
- [x] C03 `[focus]` Update `CommentDisplay.svelte` reply trigger and `onCloseCommentInput`, `CommentInput.svelte` textarea and existing `CommentList.svelte` reply dispatch. Focus the textarea immediately at any depth. Cancel restores the invoking Reply. Only handle Escape on the focused reply textarea outside IME composition and active dialogs. Respect pending guards. Close an empty reply and restore focus. Leave a populated reply and its editor intact. **R1 → T02, T03.**
- [x] T01 `[input]` Extend `tests/frontend/components/CommentInput.auth-service.test.ts` and existing edit and reply coverage. Check labels, whitespace, erasure, validation, pending guards, signed-in, guest and signed-out posting. Verify valid submissions post once and account-only actions send no comment. **R1.**
- [x] T02 `[switching]` Exercise parents, nested replies, erasure, Cancel, Escape and switching drafts in `DiscussionDisplay` and `Conversation` tests. Verify active target and focus. Cover Escape with populated text, focus elsewhere, an active dialog and IME composition. Report draft loss separately before considering a redesign. **R1.**

## 2. Keep the reader’s place · behavior · C04–C05, T03

Goal — keep the active comment in place without delaying input or navigation.

- [x] C04 `[position]` Use the existing `showReply` flow in the widget and Home. In `CommentDisplay.svelte`, remove animated height, transition tracking and pointer capture. Open and close immediately. Restore focus on cancellation and correct any shift in the document and independently scrolling comment list. **R2 → T03.**
- [x] C05 `[style]` Align footer and composer typography, spacing, shape and visible focus in `scss/simple-comment-style.scss`. Check Home overrides and the demo’s fixed button width in `static/css/index.css`. Emphasize submission, distinguish disabled controls, quiet the Reply trigger and Cancel, and reserve strongest destructive emphasis for final confirmation. **R2 → T03, T06.**
- [x] T03 `[browser]` Check the built widget, scrollable demo and Home at desktop and narrow widths. Type immediately, cancel, reopen and switch targets rapidly with pointer and keyboard. Verify T02 Escape boundaries, one active reply, focus return and stable position including with reduced motion and publisher smooth scrolling. Cover the independently scrolling list in `cypress/e2e/generic/authenticated-reply.cy.js`. **R1, R2.**

## 3. Confirm deletion or removal · behavior · C06–C09, T04–T06

Goal — require informed confirmation without changing who may act or see the reason.

- [x] C06 `[confirmation]` In `CommentDisplay.svelte` replace immediate deletion in `onDeleteClick` and the inline removal form with a shared named dialog. **Delete** opens **Delete comment** for the author, including a moderator’s own post. **Remove** opens **Remove comment** for another author. Match headings and final buttons, allow descriptive accessible names and explain that text is removed and visible replies remain. Leave Unpublish, Approve and Publish separate. **R3 → T04, T06.**
- [x] C07 `[reason]` In `CommentDisplay.svelte` (`onRemove`, `changeViewer`) require a nonblank **Reason for removal (required)** only for another author. Explain visibility to the original author and moderators only. Retain the reason on recoverable errors for the same authorized target and clear private state on loss of access. **R3 → T04, T05.**
- [x] C08 `[request]` Invoke `deleteCurrentComment` only on confirmation. Reuse `CommentList.svelte` (`onDeleteCommentClick`, `deletingStateHandler`, `errorStateHandler`) and existing machine guards. Prevent duplicate writes and stale responses. Keep failures accessible with safe retry feedback. **R3, R4 → T04.**
- [x] C09 `[keyboard]` Initially focus Cancel, contain keyboard focus and support Escape in the dialog. Restore the invoking control on dismissal. After successful deletion use the surviving thread position or next logical control, checking `DiscussionDisplay.onCommentDeleted` and `Conversation.deleted`. Keep controls in interface direction and fit full labels in the shared stylesheet. **R4 → T04, T06.**
- [x] T04 `[components]` Extend `DiscussionDisplay.moderation.test.ts` and `Conversation.test.ts` for both dialog paths. Assert no request on opening, dismissal or invalid reason, one authorized request on confirmation, correct target and reason, pending protection, retry, stale responses, role changes and focus. **R3, R4.**
- [x] T05 `[visibility]` Reuse `cypress/e2e/generic/delete.cy.js` with disposable comments and visible descendants. Reload as author, moderator and unrelated visitor after each flow. Confirm text is unavailable, published replies remain, and the removal reason is private to the original author and moderators. **R3.**
- [x] T06 `[accessibility]` Test keyboard and pointer in built widget and Home, including narrow RTL-content threads. In the repository’s `scripts/test-widget-csp.ts` explicitly confirm the author’s deletion before checking pending deletion geometry. Rerun the CSP matrix. Check complete **Remove comment** text, focus order and containment, Escape, cancellation, failure, success and retained #539 controls. **R2–R4.**

## 4. Verify and integrate · mechanical · T07, V01–V04, R01

Goal — isolate #343 cost and complete the combined walkthrough.

- [x] T07 `[performance]` Repeat B01 under matched conditions. Record raw and compressed deltas with `yarn run perf:assets dist --check-budget` and compare the same interactions. Preserve all widget budgets. **R1–R4.**
- [x] V01 `[CI]` Run `yarn run ci:local` on this entire diff, record focused browser evidence and check links. **R1–R4.**
- [x] V02 `[integration]` Verify reviewed PR diff, head, required checks and base `530-umbrella-complete-service-home-for-10`. Keep #533 unmerged. **R1–R4.**
- [x] V03 `[writers]` Give #538 the verified trigger, dialog and final action labels, reason audience and retained-reply behavior. **R3, R4.**
- [x] V04 `[acceptance]` Link integrated #539 results and isolated maintainer and PM walkthrough evidence on #537. Record outstanding acceptance and its owner. **R1–R4.**
- [x] R01 `[governance]` After acceptance archive the plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Verification record

The original #545 evidence below describes the animated implementation. The [approved follow-up](#immediate-replies) supersedes its motion requirement and records the new measurements.

**B01.** [#544](https://github.com/rendall/simple-comment/pull/544) integrated #539 into #533 at `b42c824`. Its Git tree matched the final measured #539 tree exactly. Reused the [matched build and browser fixture](moderation-controls-checklist.md#verification-record) with Node 24.23.0, Yarn 1.22.22 and Chromium 156.0.8078.79. Initial raw/gzip bytes were 224,384/72,957 and combined bytes 326,082/115,120. In seven runs after warm-up the fifth-level Reply median was 33.5 ms in the widget and 33.3 ms in Home. The fourth-level Remove trigger to inline reason form took 33.4 ms in each. Four and three startup reads respectively, no extra requests.

Reviewed the post machine’s validation, account-only and submission paths and the deletion machine’s idle-only DELETE transition, error reset and viewer guards. [Switching targets already loses the local draft](https://github.com/rendall/simple-comment/issues/343#issuecomment-7817049636). Populated Escape and draft storage stay unchanged.

**B01 and T06 geometry.** Replayed the complete CSP suite against the unmodified integrated build. All eight write profiles including no CSP measured a 78 px rendered comment and a 44 px pending placeholder with a 44 px maximum. The earlier 32 px assertion predated #539’s 44 px footer targets. Updating the fixed expectation alone restored the baseline of ten passing profiles and five documented compatibility gaps. No policy exemptions or tolerance changes.

**T05.** With local HTTPS, real offline Functions and isolated MongoDB, the author deleted a comment in the widget and the moderator removed another in Home Discussions. Cancel sent no request. A whitespace-only reason was rejected. Each confirmation sent one DELETE and received 202. On reload, DOM and topic responses for the author, an unrelated signed-in reader, moderator, owner and signed-out visitor omitted both deleted texts and retained both published descendants. Only the author, moderator and owner saw the removal reason. The #539 publication and privacy checks also passed.

**V03.** [Sent confirmed labels, visibility and retained-reply findings to the #538 writers](https://github.com/rendall/simple-comment/issues/538#issuecomment-7817465867).

**C01–C09 and T01, T02, T04.** All 120 focused cases across seven suites passed. Coverage includes erasure, whitespace, exact submitted text, guest and signed-in paths, account-only actions, nested focus, immediate cancellation, populated Escape, IME composition, focus outside the field and dialog precedence. The shared input uses Reply, Add comment and Save changes by context. Parent and nested targets switch immediately. The earlier draft-loss finding was reproduced and stays separate.

Native confirmation dialogs require an explicit action. Author deletion takes no reason. Removal requires nonblank text and retains it on recoverable failure. Tests cover no writes on dismissal, pending guards, retry, permissions and late responses. Independent review caught the outgoing animation continuing after a switch and focus landing too far from a removed leaf. The fix cancels superseded animation and selects a surviving row, sibling, ancestor or discussion. The containing thread remains available if a deleted parent disappears with its last child.

**T03.** Chromium tested the built widget, Home and a demo with the documented 65dvh scrolling list. All 18 layout and motion combinations passed at 320, 375 and 1280 px with normal and reduced motion. Height changed both ways over 180 ms and immediately under reduced motion. Same-target reopening and switching gave one active editor. Typing worked during entry. Cancel and focused empty Escape returned focus. A separate six-case rapid test covered populated text, composition, other focus and active dialogs.

Initial switching tests exposed a scroll jump and a moving Reply button losing a click between press and release. The fix accounts for the top-level composer changing height, prevents competing list anchoring and captures the pointer only during reply resizing. Repeated both directions using pointer and keyboard at 375 and 1280 px across all three surfaces. Twelve rapid cases and six deliberate 160 ms holds retained the first character. Dragging off Reply during an unrelated animation left it closed on all three surfaces.

**T07.** Matched B01 production inputs and seven measured runs per surface. Initial widget assets were 227,180 raw and 73,977 gzip bytes. With deferred Markdown they were 328,878 and 116,140 bytes. Both totals grew by 2,796 raw and 1,020 gzip bytes for the confirmation, focus, motion and style changes. Home JavaScript grew by 2,550 raw and 917 gzip bytes. All budgets passed unchanged, with 23 bytes remaining for initial gzip.

Reply medians were 33.4 ms in the widget and Home. Remove to an enabled reason field took 33.3 and 33.4 ms respectively. Opening both controls introduced no requests beyond the four widget and three Home startup reads. Widget Reply reached 117.4 ms and Home Remove 81.8 ms in individual samples. The small sample with variable frame times does not establish a latency improvement.

**T06.** All 18 dialog runs passed across the widget, Home and demo at 320, 375 and 1280 px. Checked full labels with Arabic content, keyboard containment in both directions, Cancel and Escape, reason validation and retention on a simulated 500, retry and success focus. Reran the CSP suite with explicit confirmation. The eight write profiles retained the 44 px placeholder and maximum. Ten profiles passed and the same five documented style and image compatibility gaps remained. Chromium used the isolated container’s no-sandbox launcher.

**V01.** Full `yarn run ci:local` passed with 55 build, 10 environment, 1,235 backend, 369 frontend unit and 200 component checks. Chromium passed 29 Cypress cases across ten specs plus both authentication lifecycle cases with disposable local Functions, test terms and MongoDB. Confirmed that the measured build and CI assets matched byte for byte. Verified links and whitespace.

## Immediate replies

The maintainer [approved immediate expansion and contraction](https://github.com/rendall/simple-comment/issues/343#issuecomment-7819355483) in the project conversation after comparing [#545](https://github.com/rendall/simple-comment/pull/545) with framework and CSS alternatives. This replaces the original R2, C04 and T03 motion requirement. Confirmation dialogs, draft handling, Escape boundaries, styling and performance budgets remain in force.

Matched production builds from `e6652af` used Node 24.23.0, Yarn 1.22.22, Svelte 5.55.7, UTC, CI production mode and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Figures are bytes from `yarn run perf:assets dist --check-budget`. Combined includes deferred Markdown.

| Version | Initial raw | Initial gzip | Combined raw | Combined gzip |
| --- | ---: | ---: | ---: | ---: |
| #545 | 227,180 | 73,977 | 328,878 | 116,140 |
| Svelte slide both ways | 227,348 | 74,019 | 329,046 | 116,182 |
| Svelte slide on entry | 227,348 | 74,022 | 329,046 | 116,185 |
| CSS height on entry | 226,776 | 73,869 | 328,474 | 116,032 |
| CSS opacity on entry | 226,665 | 73,820 | 328,363 | 115,983 |
| Immediate without correction | 226,324 | 73,701 | 328,022 | 115,864 |
| Immediate with document correction | 226,452 | 73,755 | 328,150 | 115,918 |
| Immediate with document and list correction | 226,577 | 73,772 | 328,275 | 115,935 |
| Final with explicit instant scrolling | 226,623 | 73,790 | 328,321 | 115,953 |

Both slide experiments exceeded the initial gzip limit. Two-way slide briefly retained two editors during switching. CSS height clipped Cancel during entry. Opacity worked but added a transition without addressing scroll position. Removing all correction moved a widget row by 116 px. Document correction alone left a 129 px shift in the independently scrolling demo.

Independent review identified a further case where publisher smooth scrolling delayed the first adjustment. The final implementation explicitly scrolls instantly, then applies only the residual displacement to the root list. This adds 18 gzip bytes over the approved prototype and saves 187 against #545, leaving 210 under the initial gzip limit.

**Follow-up verification.** The new Cypress regression reproduced a 21 px displacement on #545. With smooth scrolling enabled the intermediate fix still moved the row. Explicit instant scrolling passed. In Chromium 156, all 12 normal and smooth-scroll probes across widget, demo and Home recorded zero displacement on open and close, including reduced motion. Immediate typing, Escape, cancellation, reopening and switching retained one editor and predictable focus. Six rapid-switch and six held-pointer cases passed. All 18 dialog checks passed across three surfaces at 320, 375 and 1280 px.

All 32 Cypress checks passed across 11 specs, including both authentication cases with isolated Functions and MongoDB. The CSP matrix retained ten passing profiles and the same five known gaps. Independent review confirmed the correction and scope. No new dependencies, configuration or budget changes.

**Follow-up CI.** The first local run overlapped browser suites. An owner sign-in test timed out and the following owner fixture assertion failed. Repeating the entire gate in isolation without changing any limits or backend code passed 55 build, 10 environment, 1,235 backend, 369 frontend unit and 200 component checks. CI assets matched the measured build byte for byte. Integration evidence remains on #343.

## Acceptance and closeout

**V02 · Integration.** [#539](https://github.com/rendall/simple-comment/issues/539#issuecomment-7817287093) merged first through #544 (`b42c824`). [#343](https://github.com/rendall/simple-comment/issues/343#issuecomment-7817837311) followed through #545 (`e6652af`) and [#546](https://github.com/rendall/simple-comment/issues/343#issuecomment-7819540980) (`602f59f`) with immediate replies. The background session correction [#547](https://github.com/rendall/simple-comment/pull/547) brought the feature branch to `7376320`. All four changes passed their required checks and each merged tree matched its reviewed head.

**V04 · Functional acceptance.** The [maintainer accepted all 31 checks](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876) across moderation controls, publication and visibility, the reply composer, and deletion and removal. The maintainer also independently confirmed that switching browser tabs and returning preserved the expanded Moderate controls and scroll position in a long discussion.

**R01 · Archive.** Both plans and checklists are archived together. See the [companion checklist](moderation-controls-checklist.md#acceptance-and-closeout). Escape leaves the Unpublish reason form open. The maintainer and PM will review this separately with the other product refinements. Functional acceptance is complete for #539 and #343. [#533](https://github.com/rendall/simple-comment/pull/533) remains open for separate maintainer acceptance.
