# Moderation controls checklist · #539

[Approved plan](moderation-controls.md) · R1–R4 below refer to that plan. The maintainer approved the plan with presentation clarifications. The maintainer [approved the checklist](https://github.com/rendall/simple-comment/issues/539#issuecomment-7816862505) at `ce3c914`. Component and unit paths are under `src/`. Cypress and script paths start at the repository root. One engineer owns #539 then #343, with separate PRs and measurements against the #533 feature branch. Retain #534 routing and diagnostics. No API, storage, policy or session changes.

## 1. Find the right action · behavior · B01, C01–C04, T01–T02

Goal — expose authorized actions in the widget and Home while retaining review safeguards.

- [x] B01 `[baseline]` Record the clean integration revision (reference e834747), tool versions, production build inputs, asset report and representative nested thread interaction before edits. Reuse matching evidence where available. **R1–R4, T06.**
- [ ] C01 `[disclosure]` Update `components/CommentDisplay.svelte` (`openActions`, `openMenu`, footer) to show **Moderate** beside Reply for moderators and independently on eligible held rows. Expose expanded state, keyboard operation, close and focus return. Preserve ordinary controls. Verify that routine same-viewer authentication refreshes leave Moderate open. **R1 → T01, T05.**
- [ ] C02 `[actions]` Use viewer, author, `canEdit`, `canDelete`, `canHide`, `canApprove` and manual state in that footer. Offer Unpublish on published, Approve on automatically held and Publish on manually unpublished comments. Keep own Edit where permitted, own **Delete**, another author’s **Remove**, and authorized self-moderation. Match accessible names and tooltips to actions. Leave confirmation behavior to #343. **R2 → T01.**
- [ ] C03 `[feedback]` Align `CommentDisplay.svelte` (`onApprove`, `onHide`, prompts), `CommentList.svelte` (`errorStateHandler`) and `entry/Conversation.svelte` (`deleted`, `refreshDiscussion`) with these verbs. Keep route hints, exact text checks and fresh review after conflict. Use neutral placeholders where the actor is unknown. **R2 → T01, T04.**
- [ ] C04 `[queue]` Align `entry/ReviewComments.svelte` filters, empty states, badges, `approve` action, pending, conflict, error and success text with Approve or Publish. Check `entry/ServiceHome.svelte` Review description. Retain Open in context, selection, return and next-item behavior. Preserve exact reviewed text in both actions. **R2 → T02.**
- [ ] T01 `[components]` Extend `DiscussionDisplay.moderation.test.ts` and `Conversation.test.ts` under `tests/frontend/components/`. Check parent and nested action sets for unrelated readers, authors, moderators and owners including own held comments. Reject unauthorized actions and stale review retries. Assert correct action labels, focus, errors and current-text payloads. **R1, R2.**
- [ ] T02 `[review]` Extend `ReviewComments.test.ts` in the same suite. Exercise automatic, manual and mixed lists, exact text, 409 refresh before retry, successful removal from queue, context navigation, retained focus and loss of access. **R1, R2.**

## 2. Explain visibility · behavior · C05–C07, T03–T05

Goal — make reversible unpublishing and publication status legible without exposing private details.

- [ ] C05 `[reason]` In `CommentDisplay.svelte` hold form, `onHide`, `closeHoldForm` and `changeViewer`, explain loss of public visibility and reversal via Publish. Label **Reason for unpublishing (required)** and name the original author and moderators as its only audience. Reject blank reasons, retain input through recoverable failure for the same authorized target, and clear it on loss of access. Add no extra confirmation. **R3 → T03, T04.**
- [ ] C06 `[status]` In `CommentDisplay.svelte` distinguish **Awaiting moderation** and **Unpublished** from supplied state. Keep `role="status"` and give the notice an overridable class with contrasting background or border and readable text in `scss/simple-comment-style.scss`. Leave unrelated statuses unchanged. **R4 → T03, T05.**
- [ ] C07 `[layout]` Scope content direction independently of administrative controls in `CommentDisplay.svelte`, stylesheet `.is-rtl` and footer rules, and Home Conversation and Review styles. Allow wrapping and visible focus at narrow widths. **R4 → T05.**
- [ ] T03 `[recovery]` Exercise blank, retryable, successful and conflicting unpublish requests in the shared component suites. Check reason retention, clearing on viewer or access changes, stale response handling, status semantics and private redaction. **R3, R4.**
- [ ] T04 `[visibility]` Reuse built widget and Home coverage including `cypress/e2e/generic/{manual-hold,review-comments,discussion-browser}.cy.js`. With isolated accounts verify automatic hold → Approve and Unpublish → Publish in context. Reload as author, unrelated reader, moderator and owner. Check reasons and held text stay private, automatic leaves disappear publicly, manual placeholders and visible descendants remain, and unauthorized writes are absent. **R1–R4.**
- [ ] T05 `[accessibility]` Check deeply nested comments on narrow screens as well as desktop views with keyboard and mixed Arabic and LTR threads. Check that the author’s menu and delete selectors in the repository’s `scripts/test-widget-csp.ts` still exercise the intended controls. Confirm discoverability, complete labels, independent control direction, contrast, status override and focus recovery in both products. **R1, R4.**

## 3. Verify and integrate · mechanical · T06, V01–V04, R01

Goal — isolate #539 cost and preserve evidence through joint acceptance.

- [ ] T06 `[performance]` Repeat B01 on this PR with matched inputs. Record production raw and compressed deltas using `yarn run perf:assets dist --check-budget` and compare the same thread interactions. Preserve all existing budgets. **R1–R4.**
- [ ] V01 `[CI]` Run `yarn run ci:local` for the whole diff, record focused browser evidence and check links. **R1–R4.**
- [ ] V02 `[integration]` Verify the reviewed PR diff, head, required checks and base `530-umbrella-complete-service-home-for-10`. Keep #533 unmerged. Hand the integrated revision and shared controls to #343. **R1–R4.**
- [ ] V03 `[writers]` Give #538 verified labels, reason audiences, hold visibility and navigation. **R1–R4.**
- [ ] V04 `[acceptance]` Integrate #539 independently of this joint walkthrough. Link #343 integration results and isolated maintainer and PM walkthrough evidence on #537. Verify both transitions, removal and visible replies after reload. Keep remaining acceptance work open with its owner. **R1–R4.**
- [ ] R01 `[governance]` After acceptance archive the plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Verification record

**B01.** Built a clean archive of #533 at `04b76c3` with Node 24.23.0, Yarn 1.22.22, Vite 6.4.5, UTC, CI production mode and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. Initial widget assets measured 226,095 raw and 73,013 gzip bytes. With deferred assets they measured 327,793 and 115,176 bytes. All four budgets passed.

Chromium 156.0.8078.79 at 1280 × 900 used HTTPS with synthetic API responses as a moderator. Eight five-level chains contained 40 mixed Arabic and English comments, one automatically held and one manually unpublished. After warm-up, seven fresh contexts per product measured a fifth-level click through the first frame after the requested control appeared. Widget median times were 33.3 ms for actions and 33.4 ms for Reply. Home Discussions took 33.4 and 33.2 ms respectively. Typing succeeded. Opening controls added no requests beyond four widget and three Home startup reads.
