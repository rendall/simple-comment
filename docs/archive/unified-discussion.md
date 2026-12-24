# Part A · Unified discussion experience

[F02–F05 and ownership](https://github.com/rendall/simple-comment/issues/530#issuecomment-7957948751) · [Assessment](https://github.com/rendall/simple-comment/issues/530#issuecomment-7958015075) · [#533](https://github.com/rendall/simple-comment/pull/533) at `1771bb2` including [#552](https://github.com/rendall/simple-comment/pull/552)

**Approved together by the maintainer on 22 December 2026.** [Part A](https://github.com/rendall/simple-comment/issues/530#issuecomment-7960616755) shared one focused staging acceptance with [Part B](https://github.com/rendall/simple-comment/issues/530#issuecomment-7961485111).

## Goal and boundaries

Keep commenting consistent in the widget, Test, Discussions and review context. Retain both hosts. Home supplies navigation and protected reads. A missing management target must never trigger widget topic creation.

Reuse shared components and existing permission checks. Preserve public contracts, private-data cleanup, independent bundles, highlighting and navigation restoration. Exclude Part B, F23 inline draft retention, new dependencies, backend changes and the performance investigation after A and B.

## Acceptance criteria

| ID | Observable result | Checks |
|---|---|---|
| AC2 · F02 | Discussion and queue use the same amber hierarchy and typography. Automatic holds show **Awaiting moderation** with **Approve**. Manual holds show **Unpublished** with **Publish**. Label reasons separately for authorized readers. Redacted held rows reveal status only. | T2, T6a |
| AC3 · F03 | Keep visible action labels. Use a curved arrow for Reply, shield and state chevron for Moderate, circled check for Approve, eye for Publish, crossed-out eye for Unpublish, pencil for Edit and trash can for Remove or Delete. Moderate opens a compact secondary row below ordinary actions. Distinguish destructive actions quietly. | T3, T6a |
| AC4 · F04 | Show the ordinary top-level input without the Home disclosure. Opening, cancelling or submitting a reply preserves the exact interrupted top-level text for that discussion and viewer. Reset on top-level success, departure, reload, logout, account change or loss of access. | T4, T6a, T6b |
| AC5 · F05 | In Reply, Unpublish and Remove, Escape closes only an empty focused form and returns focus to its trigger. Any text, even whitespace, stays intact. Cancel discards that form. Success closes it and updates the thread. Retryable failure preserves text and reports the error while authorized. | T5, T6a |
| AC6 · Continuity | Same-viewer background checks preserve controls, focus, scroll and drafts. Open and close immediately without animation or displacing the reader. Keep Home code out of the widget and enforce every asset limit. | T6a, T7, V1 |

## Decisions and risks

- **Ownership of text.** Keep only top-level text in volatile state above the conditional input. A hidden second composer could compete for authentication. In Review, changing the selected comment remounts the conversation even within one discussion. Scope text to the discussion and viewer. Preserve the existing guest sign-in and post transaction for intentionally submitted text.
- **Dismissal.** Remove currently clears a populated reason on Escape. Apply AC5 to keyboard and native dialog cancellation. Keep explicit Cancel and reason-free Delete behavior distinct. If someone else already unpublished the comment, refresh its state. Never retry a write automatically or retain private text after authorization loss.
- **Size.** [C’s measured tree](https://github.com/rendall/simple-comment/pull/552) matches this base. Initial gzip was 73,886 of 74,000 bytes. Keep the approved controls. No budget increase is authorized by this plan.

## Executable checklist

### Align status and actions · behavior · C2, T2, C3a, C3b, T3

- [x] C2 [frontend] Align status, reason and direction isolation in `CommentDisplay.svelte`, `ReviewComments.svelte` and `simple-comment-style.scss`. Preserve the queue’s missing-reason fallback. AC2 → T2.
- [x] T2 [components] Extend DiscussionDisplay.moderation and ReviewComments tests for both states, correct actions, missing reasons and author, moderator and unrelated visitor visibility. Assert no private reason in unauthorized DOM. AC2.
- [x] C3a [frontend] Use matching decorative icons in CommentDisplay, DiscussionDisplay and ReviewComments. Reuse local assets where practical. Keep text as the accessible name. AC3 → T3.
- [x] C3b [frontend] Update the controls around `CommentDisplay.toggleActions` for the wrapping subordinate row, synchronized chevron and `aria-expanded`. Keep author-only actions, disclosure focus and confirmation safeguards. AC3 → T3.
- [x] T3 [components] Check each icon/label pair, role-specific actions, disclosure states and keyboard order. Verify one authorized request per confirmation and unchanged exact-text approval. AC3.

### Protect the interrupted draft · behavior · C4a, C4b, C4c, T4

- [x] C4a [frontend] In `Conversation.svelte`, remove the disclosure, lazy mount and `saved` auto-close. Use the ordinary `CommentInput` and one active writing area. AC4 → T4.
- [x] C4b [frontend] Bind only top-level text across `DiscussionDisplay` and `Conversation` reply transitions. Keep `CommentInput.postedStateHandler` clearing only the submitted draft. In `ReviewComments`, retain text across keyed views only while its scope matches. AC4 → T4.
- [x] C4c [frontend] In both hosts, use discussion identity, viewer revision, teardown and access-loss paths to invalidate text and ignore late completions. Preserve pending-auth guards. AC4 → T4.
- [x] T4 [components] Extend Conversation, DiscussionDisplay.refresh, ReviewComments and CommentInput.auth-service tests. Exercise nested replies, cancellation, successful and failed posts, guest submission and Next within and across discussions. Check logout, identity changes, denied writes and stale responses. AC4.

### Protect populated forms · behavior · C5a, C5b, T5

- [x] C5a [frontend] Match `CommentInput.dismissEmptyReply` in the Unpublish form. Reuse `cancelHold` and guard pending writes, IME composition and active dialogs. AC5 → T5.
- [x] C5b [frontend] Guard `CommentDisplay.showConfirmation` and native dialog cancel before `dismiss`. Keep modal focus containment, explicit Cancel and blank-reason validation. AC5 → T5.
- [x] T5 [components] Exercise the AC5 matrix for all three forms, including erased text, whitespace, retry, pending submission, focus return and permission loss. Check Escape cannot also close the surrounding disclosure. AC5.

### Verify the candidate and hand it over · mechanical · T6a, T6b, T7, V1–V3, G1

- [x] T6a [browser] Use built Home and widget fixtures at 375 and 1280 px. Check deep RTL and LTR threads, wrapping, keyboard focus, native dialog Escape, highlighting and return navigation. Verify typing, disclosure state, drafts, focus and position through immediate toggles and delayed tab-return verification in document and scrolling-list layouts. AC2–AC6.
- [x] T6b [privacy] Check draft disposal on reload, navigation and Back. Confirm a synthetic unsent marker never reaches localStorage, sessionStorage, IndexedDB, cookies or network requests. AC4.
- [x] T7 [performance] Compare matched base and candidate [production builds](../PERFORMANCE.md#production-asset-report). Record initial and combined raw/gzip bytes, Home size and bundle isolation. Run `yarn run perf:assets dist --check-budget`. Report each excess in bytes and propose an exact temporary ceiling for each affected metric on #533 only. Keep the gate failing on overages pending approval. AC6.
- [x] V1 [engineering] Confirm unchanged limits pass or obtain explicit maintainer approval for an exception. For any exception, record rationale, ceilings and expiry in the PR and [performance index](../PERFORMANCE.md#performance-records). Apply only approved values in `scripts/embed-asset-budgets.json` and rerun unchanged checks. Resolve any exception after A and B, before merging #533 into master. AC6.
- [x] V2 [review] Run `yarn run ci:local`. Submit the focused PR to #533’s feature branch with results and outstanding checks. Reuse [#537’s 31 checks and tab return](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876) and [#530 evidence](https://github.com/rendall/simple-comment/issues/530#issuecomment-7791428567). AC2–AC6.
- [x] V3 [acceptance] Coordinate the [staging handoff](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669) for a reviewed candidate. Verify revision, tree and deploy. Record focused maintainer/PM acceptance on #530. Keep #533 unmerged and production untouched. AC2–AC6.
- [x] G1 [governance] Archive this combined document in `docs/archive/` after acceptance. Preserve approvals, evidence and deferrals, repair links and mark complete only in the archived copy.

## Engineering evidence

- Independent review of `bf37ec2` found that a first-visit read, account change or late post could lose or expose text. A second open form could break focus return. The reviewer verified the corrections in the built `e638af3` widget, including guest replies, delayed 201 and 503 responses, a refused write with continued access, logout and native dialog cancellation. The five focused suites passed 95 tests.
- Chromium 156 with synthetic local APIs passed eight combinations across Home and the widget, 375 and 1280 px, document and scrolling list. A 12-level multilingual thread kept the reply anchor within 3 px. Checked native Escape, focus, disclosure and draft continuity during delayed Home page return, teardown on Back and reload, and absence of an unsent marker in storage, cookies and requests.
- Matched Node 24.23.0 production builds from `1771bb2` to `e638af3` measured widget initial raw/gzip 226,859/73,886 → 229,733/75,055 bytes and combined 328,557/116,049 → 331,431/117,218. Home entry 273,859/90,536 → 275,963/91,493. The widget source map contains no Home entries. The original gate caught excesses of 1,733 initial raw, 1,055 initial gzip and 218 combined gzip bytes.
- Moved the existing ResizeObserver fixture to the Home suite setup and supplied it for Discussions now that the ordinary input mounts immediately. All 221 component tests passed. Local CI passed lint, formatting, typecheck and compilation before stopping at the unchanged asset budgets.
- The maintainer authorized the [temporary exception](https://github.com/rendall/simple-comment/issues/530#issuecomment-7962580819) for #533 pending the joint pre-merge review. See the [limits and expiry](../PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533).
- Full `yarn run ci:local` passed on the feature limits, including lint, format, type checks, production build and asset enforcement, 10 environment, 1,235 backend, 369 frontend and 221 component tests.

## Acceptance and closeout

On 22 December 2026 the [maintainer and PM accepted F01–F09](https://github.com/rendall/simple-comment/issues/530#issuecomment-7965875324) after the [combined walkthrough](https://github.com/rendall/simple-comment/issues/530#issuecomment-7965774990). The [staging record](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669) identifies revision `9bb18d8`, tree `09522568dbe7ff1884ef43bbe29b9d02dfd06dee` and Netlify deploy `6b2ac5ee2bfaa3af91757a2a`. This includes the [password control correction](https://github.com/rendall/simple-comment/pull/552) in Part C.

The walkthrough relied on existing engineering evidence for narrow screens, delayed session verification and automatic holds. All [31 moderation checks and the tab-return check](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876) and [earlier Service Home evidence](https://github.com/rendall/simple-comment/issues/530#issuecomment-7791428567) stand.

The [findings register](https://github.com/rendall/simple-comment/issues/530#issuecomment-7957948751) retains the suggestion to show more surrounding conversation above the review highlight as optional polish. F31 and F32 have separate owners and acceptance. The [temporary widget limits](../PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533) remain enforced pending the joint budget decision. [#533](https://github.com/rendall/simple-comment/pull/533) still requires a release decision.
