# Moderation controls checklist · #539

[Approved plan](moderation-controls.md) · R1–R4 below refer to that plan. The maintainer approved the plan with presentation clarifications. The maintainer [approved the checklist](https://github.com/rendall/simple-comment/issues/539#issuecomment-7816862505) at `ce3c914`. Component and unit paths are under `src/`. Cypress and script paths start at the repository root. One engineer owns #539 then #343, with separate PRs and measurements against the #533 feature branch. Retain #534 routing and diagnostics. No API, storage, policy or session changes.

## 1. Find the right action · behavior · B01, C01–C04, T01–T02

Goal — expose authorized actions in the widget and Home while retaining review safeguards.

- [x] B01 `[baseline]` Record the clean integration revision (reference e834747), tool versions, production build inputs, asset report and representative nested thread interaction before edits. Reuse matching evidence where available. **R1–R4, T06.**
- [x] C01 `[disclosure]` Update `components/CommentDisplay.svelte` (`openActions`, `openMenu`, footer) to show **Moderate** beside Reply for moderators and independently on eligible held rows. Expose expanded state, keyboard operation, close and focus return. Preserve ordinary controls. Verify that routine same-viewer authentication refreshes leave Moderate open. **R1 → T01, T05.**
- [x] C02 `[actions]` Use viewer, author, `canEdit`, `canDelete`, `canHide`, `canApprove` and manual state in that footer. Offer Unpublish on published, Approve on automatically held and Publish on manually unpublished comments. Keep own Edit where permitted, own **Delete**, another author’s **Remove**, and authorized self-moderation. Match accessible names and tooltips to actions. Leave confirmation behavior to #343. **R2 → T01.**
- [x] C03 `[feedback]` Align `CommentDisplay.svelte` (`onApprove`, `onHide`, prompts), `CommentList.svelte` (`errorStateHandler`) and `entry/Conversation.svelte` (`deleted`, `refreshDiscussion`) with these verbs. Keep route hints, exact text checks and fresh review after conflict. Use neutral placeholders where the actor is unknown. **R2 → T01, T04.**
- [x] C04 `[queue]` Align `entry/ReviewComments.svelte` filters, empty states, badges, `approve` action, pending, conflict, error and success text with Approve or Publish. Check `entry/ServiceHome.svelte` Review description. Retain Open in context, selection, return and next-item behavior. Preserve exact reviewed text in both actions. **R2 → T02.**
- [x] T01 `[components]` Extend `DiscussionDisplay.moderation.test.ts` and `Conversation.test.ts` under `tests/frontend/components/`. Check parent and nested action sets for unrelated readers, authors, moderators and owners including own held comments. Reject unauthorized actions and stale review retries. Assert correct action labels, focus, errors and current-text payloads. **R1, R2.**
- [x] T02 `[review]` Extend `ReviewComments.test.ts` in the same suite. Exercise automatic, manual and mixed lists, exact text, 409 refresh before retry, successful removal from queue, context navigation, retained focus and loss of access. **R1, R2.**

## 2. Explain visibility · behavior · C05–C07, T03–T05

Goal — make reversible unpublishing and publication status legible without exposing private details.

- [x] C05 `[reason]` In `CommentDisplay.svelte` hold form, `onHide`, `closeHoldForm` and `changeViewer`, explain loss of public visibility and reversal via Publish. Label **Reason for unpublishing (required)** and name the original author and moderators as its only audience. Reject blank reasons, retain input through recoverable failure for the same authorized target, and clear it on loss of access. Add no extra confirmation. **R3 → T03, T04.**
- [x] C06 `[status]` In `CommentDisplay.svelte` distinguish **Awaiting moderation** and **Unpublished** from supplied state. Keep `role="status"` and give the notice an overridable class with contrasting background or border and readable text in `scss/simple-comment-style.scss`. Leave unrelated statuses unchanged. **R4 → T03, T05.**
- [x] C07 `[layout]` Scope content direction independently of administrative controls in `CommentDisplay.svelte`, stylesheet `.is-rtl` and footer rules, and Home Conversation and Review styles. Allow wrapping and visible focus at narrow widths. **R4 → T05.**
- [x] T03 `[recovery]` Exercise blank, retryable, successful and conflicting unpublish requests in the shared component suites. Check reason retention, clearing on viewer or access changes, stale response handling, status semantics and private redaction. **R3, R4.**
- [x] T04 `[visibility]` Reuse built widget and Home coverage including `cypress/e2e/generic/{manual-hold,review-comments,discussion-browser}.cy.js`. With isolated accounts verify automatic hold → Approve and Unpublish → Publish in context. Reload as author, unrelated reader, moderator and owner. Check reasons and held text stay private, automatic leaves disappear publicly, manual placeholders and visible descendants remain, and unauthorized writes are absent. **R1–R4.**
- [x] T05 `[accessibility]` Check deeply nested comments on narrow screens as well as desktop views with keyboard and mixed Arabic and LTR threads. Check that the author’s menu and delete selectors in the repository’s `scripts/test-widget-csp.ts` still exercise the intended controls. Confirm discoverability, complete labels, independent control direction, contrast, status override and focus recovery in both products. **R1, R4.**

## 3. Verify and integrate · mechanical · T06, V01–V04, R01

Goal — isolate #539 cost and preserve evidence through joint acceptance.

- [x] T06 `[performance]` Repeat B01 on this PR with matched inputs. Record production raw and compressed deltas using `yarn run perf:assets dist --check-budget` and compare the same thread interactions. Preserve all existing budgets. **R1–R4.**
- [x] V01 `[CI]` Run `yarn run ci:local` for the whole diff, record focused browser evidence and check links. **R1–R4.**
- [x] V02 `[integration]` Verify the reviewed PR diff, head, required checks and base `530-umbrella-complete-service-home-for-10`. Keep #533 unmerged. Hand the integrated revision and shared controls to #343. **R1–R4.**
- [x] V03 `[writers]` Give #538 verified labels, reason audiences, hold visibility and navigation. **R1–R4.**
- [x] V04 `[acceptance]` Integrate #539 independently of this joint walkthrough. Link #343 integration results and isolated maintainer and PM walkthrough evidence on #537. Verify both transitions, removal and visible replies after reload. Keep remaining acceptance work open with its owner. **R1–R4.**
- [x] R01 `[governance]` After acceptance archive the plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Verification record

**B01.** Built a clean archive of #533 at `04b76c3` with Node 24.23.0, Yarn 1.22.22, Vite 6.4.5, UTC, CI production mode and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Initial widget assets measured 226,095 raw and 73,013 gzip bytes. With deferred assets they measured 327,793 and 115,176 bytes. All four budgets passed.

Chromium 156.0.8078.79 at 1280 × 900 used HTTPS with synthetic API responses as a moderator. Eight five-level chains contained 40 mixed Arabic and English comments, one automatically held and one manually unpublished. After warm-up, seven fresh contexts per product measured a fifth-level click through the first frame after the requested control appeared. Widget median times were 33.3 ms for actions and 33.4 ms for Reply. Home Discussions took 33.4 and 33.2 ms respectively. Typing succeeded. Opening controls added no requests beyond four widget and three Home startup reads.

**C01–C07 and T01–T03.** Two initial moderation tests failed before implementation. All 101 focused cases in six component suites passed after the changes. Tests cover ownership, current publication state, exact reviewed text, 409 conflicts, review navigation, denied writes, private drafts and same-viewer refresh. Independent review identified a stale retry window and a revision mismatch on access denial. The action now blocks the rejected text until a fresh review, and the widget redacts private rows immediately and checks access again with its existing authentication service. Home continues to use its workspace access handler. Follow-up review found no blocking issues.

**T04.** Two isolated HTTPS runs used local Functions, MongoDB 8.2.1, Chromium and two mixed-language threads. The moderator opened an automatic hold in context and approved it, then unpublished and published from Discussions. The owner exercised all three actions in the widget. Six successful moderation writes per run, no unexpected writes. At each stage the author, an unrelated signed-in reader, moderator, owner and signed-out visitor reloaded. Both topic responses and rendered threads omitted automatic leaves publicly, retained visible replies beneath manual placeholders and restricted private text and reasons to the author and moderators.

**T05.** Tested fifth-level comments at 320, 375 and 1280 px in both products. Arabic names, paragraphs and reasons retained direction independently of controls. Labels wrapped without horizontal overflow. Status contrast was 8.96:1 and a later stylesheet could override the status color. Space, Tab, Escape, Cancel and focus recovery worked. A Home page restoration rechecked the same viewer and left Moderate open with working actions. A simulated denial redacted the private draft, controls and reasons immediately. The CSP harness selectors still opened the author menu and activated Delete. Cypress keyDown alone missed native Enter activation in Review on both baseline and candidate. The spec now verifies focus and uses Space. A separate complete Enter keypress in Chromium opened both types of queue item and Back restored the selected row.

**T06.** Under B01 conditions initial assets measured 224,384 raw and 72,957 gzip bytes. Combined assets measured 326,082 and 115,120 bytes. Both totals decreased by 1,711 raw and 56 gzip bytes. Text controls replace redundant icon components. Home JavaScript decreased by 2,520 raw bytes and grew by 187 gzip bytes. Widget action and Reply medians were 33.4 and 33.5 ms, Home 33.5 and 33.3 ms. No extra reads. One Home action took 130 ms on the shared runner. These small samples support no claim of faster interaction.

**V03.** [Writer handoff for #538](https://github.com/rendall/simple-comment/issues/538#issuecomment-7817170220).

**V01.** Full `yarn run ci:local` passed with 55 build, 10 environment, 1,235 backend, 369 frontend unit and 191 component checks. The five affected Cypress specs passed all 20 tests on the production build. Verified plan links and whitespace. Track V02 on #539 after remote review and integration.

## Acceptance and closeout

**V02 · Integration.** [#539](https://github.com/rendall/simple-comment/issues/539#issuecomment-7817287093) merged first through #544 (`b42c824`). [#343](https://github.com/rendall/simple-comment/issues/343#issuecomment-7817837311) followed through #545 (`e6652af`) and [#546](https://github.com/rendall/simple-comment/issues/343#issuecomment-7819540980) (`602f59f`) with immediate replies. The background session correction [#547](https://github.com/rendall/simple-comment/pull/547) brought the feature branch to `7376320`. All four changes passed their required checks and each merged tree matched its reviewed head.

**V04 · Functional acceptance.** The [maintainer accepted all 31 checks](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876) across moderation controls, publication and visibility, the reply composer, and deletion and removal. The maintainer also independently confirmed that switching browser tabs and returning preserved the expanded Moderate controls and scroll position in a long discussion.

**R01 · Archive.** Both plans and checklists are archived together. See the [companion checklist](reply-composer-checklist.md#acceptance-and-closeout). Escape leaves the Unpublish reason form open. The maintainer and PM will review this separately with the other product refinements. Functional acceptance is complete for #539 and #343. [#533](https://github.com/rendall/simple-comment/pull/533) remains open for separate maintainer acceptance.
