# Part B · Service Home navigation and hierarchy

[F01, F06–F08 and ownership](https://github.com/rendall/simple-comment/issues/530#issuecomment-7957948751) · [Assessment](https://github.com/rendall/simple-comment/issues/530#issuecomment-7958015075) · [#533](https://github.com/rendall/simple-comment/pull/533) at `1771bb2` including [#552](https://github.com/rendall/simple-comment/pull/552)

**Approved together by the maintainer on 22 December 2026.** [Part B](https://github.com/rendall/simple-comment/issues/530#issuecomment-7961485111) shared one focused staging acceptance with [Part A](https://github.com/rendall/simple-comment/issues/530#issuecomment-7960616755).

## Goal and scope

Show readers where they are. Keep review controls within reach at any depth. Put setup tools in the Discussions listing. Preserve the restrained five-action Home and existing routes.

Limit changes to Service Home in `src/entry/` and affected tests. Preserve server authorization, private reads, public contracts and independent bundles. Exclude new dependencies, role redesign, changes to identifiers, page associations or listing data (F17–F21), and the later performance investigation.

## Acceptance criteria

| ID | Observable result | Checks |
|---|---|---|
| AC6 · F06 | Each view has one primary heading. A discussion uses its actual title. Breadcrumbs lead through the parent section to Home without redundant Back links. Returning restores search, sort, page, selection, focus and scroll. | T6, T1, T9 |
| AC1 · F01 | Only a discussion opened from Review comments has a compact sticky bar with **Back to Review comments**, the title and **Next review item**. Each jump places the highlight below the bar. Queue filters, order, cursor and return context survive. | T1, T9 |
| AC7 · F07 | Ordinary conversations show no identifier, copy control or embed instructions. Authorized users can reach **Use on website** and **Copy identifier** from each listing row and immediately after successful creation. | T7, T8, T9 |
| AC8 · F08 | Owners see “Find, create and moderate discussions.” A visible secondary **Create discussion** action leaves browsing and moderation primary. Users without permission see no invitation to create. | T8, T9 |
| AC9 · Continuity | Routine verification preserves focus, controls, drafts and position. Access loss clears private state. Home loads independently and widget budgets remain enforced. | T9, T10, V1 |

## Decisions and coordination

- In Review, use the discussion title as the sole `h1` and Back as the parent breadcrumb. Wrapping makes a fixed scroll offset unreliable.
- Keep automatic opening after creation. Offer setup in a dismissible confirmation outside the thread, even when the new row falls outside the current search or page.
- Use one editor for overlapping changes in `Conversation.svelte` and `ReviewComments.svelte`. [Part A](https://github.com/rendall/simple-comment/issues/530#issuecomment-7960616755) owns status, actions, composers and drafts. B owns headings, navigation and scroll offsets. Sequence those edits against the latest #533 head.

## Executable checklist

### Orient readers and restore their place · behavior · C6a, C6b, T6

- [x] C6a [frontend] In `ServiceHome.svelte` reuse `destination` and `navigate` for labelled breadcrumbs such as **Home → Discussions → title**. Replace redundant returns in Discussions and ReviewComments. Preserve nested focus handling. AC6 → T6.
- [x] C6b [frontend] In `Conversation.svelte` use the existing protected read for the detail heading. Set automatic text direction and neutral loading, untitled and unavailable fallbacks. Expose no identifiers or stale titles. AC6 → T6.
- [x] T6 [components] Extend ServiceHome and Discussions tests across Home, sections, direct links and errors. Assert one heading, correct ancestors and no duplicate return. Exercise breadcrumb and browser Back after search, sorting and pagination. Check `enter` restores the row or results fallback and scroll. AC6.

### Keep review controls reachable · behavior · C1a, C1b, T1

- [x] C1a [frontend] In `ReviewComments.svelte` keep `open`, `next` and `restore` authoritative. Place Back, title, Next and advancement feedback together above the full thread. Preserve direct-link recovery without inventing a missing queue cursor. AC1 → T1.
- [x] C1b [frontend] Keep the review bar sticky in the existing scroll container. In `Conversation.markSelection` allow for its rendered height before the initial jump. Preserve highlighting without jumping on refresh. AC1 → T9.
- [x] T1 [components] Extend ReviewComments and Conversation tests for filtered ordering, approval before Next, page boundaries, missing targets, pending, failure, retry and queue end. Check title and highlight follow selection. Verify Back restores the original queue, focus and position. AC1, AC6.

### Make management tools easy to find · behavior · C7a, C7b, T7, C8a, C8b, C8c, T8

- [x] C7a [frontend] In `Discussions.svelte` remove detail identifiers. Place a labelled, keyboard-operable disclosure beside each permitted row link, outside the link. Retain the existing `canCreate` guard. AC7 → T7.
- [x] C7b [frontend] Reuse `DiscussionIdentifier.svelte`, its `copy` fallback, escaped snippet and Connect link for both entry points. AC7 → T7, T8.
- [x] T7 [components] Verify row actions never open the thread. Check the right ID and snippet, clipboard denial, late completions after switching rows, absent controls for moderators and a clean ordinary conversation. AC7.
- [x] C8a [frontend] Apply the approved description in `ServiceHome.svelte` using existing permissions. Retain browsing and moderation wording for viewers without creation access. AC8 → T8.
- [x] C8b [frontend] Move the guarded `CreateDiscussion.svelte` entry beside the listing heading as a secondary button. Preserve form validation and duplicate recovery. AC8 → T8.
- [x] C8c [frontend] Distinguish confirmed 201 creation from **Open existing discussion** in `CreateDiscussion.create` and `Discussions.openNewTopic`. Scope the confirmation to that discussion and viewer. Clear on dismissal, departure, reload or access change. AC7 → T8.
- [x] T8 [components] Test owner, admin and moderator views, invalid input, pending and denied requests. Create under a nonmatching filter. Verify automatic opening, immediate setup, dismissal and clean re-entry. Opening a duplicate must never signal creation. AC7, AC8.

### Verify and hand over the candidate · mechanical · T9, T10, V1, V2, V3, G1

- [x] T9 [browser] Reuse Home, discussion and review fixtures at 375 and 1280 px. Test keyboard use, zoom and long RTL/LTR titles. Jump deep into a long thread. Check the highlight clears the bar and controls stay reachable on resize. Verify ordinary discussions have no sticky bar. Exercise Next, Back, creation and copy. Check delayed tab return, viewer changes and access loss. Reuse A’s draft tests across Next within and between discussions. AC1, AC6–AC9.
- [x] T10 [performance] Compare matched [production builds](../PERFORMANCE.md#production-asset-report). Record Home size, bundle isolation and initial and combined widget raw/gzip bytes. Run `yarn run perf:assets dist --check-budget`. Report each overage in bytes and propose a specific temporary #533 ceiling per affected metric. AC9.
- [x] V1 [engineering] Keep the gate failing on overages pending explicit maintainer approval. Apply only approved ceilings in `scripts/embed-asset-budgets.json` and rerun unchanged checks. Record rationale and expiry in the PR and [performance index](../PERFORMANCE.md#performance-records). Resolve exceptions after A and B before merging #533 into master. AC9.
- [x] V2 [review] Run `yarn run ci:local`. Submit a focused PR against #533’s feature branch with results and outstanding checks. Reuse [#530 evidence](https://github.com/rendall/simple-comment/issues/530#issuecomment-7791428567) and [#537’s 31 checks and tab return](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876). AC1, AC6–AC9.
- [x] V3 [acceptance] Coordinate one deliberate [staging handoff](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669) with A when ready. Verify revision, tree and deployment. Record focused PM and maintainer acceptance on #530. Keep #533 unmerged and production untouched. AC1, AC6–AC9.
- [x] G1 [governance] Archive this combined document in `docs/archive/` after acceptance. Preserve approvals, evidence and deferrals, repair links and mark complete only in the archived copy.

## Engineering evidence

- Implemented over [Part A](https://github.com/rendall/simple-comment/pull/553) at `be154bf`. Independent Chromium review caught focus moving during a slow search, stale creation requests unlocking a newer form, delayed setup, missing denial feedback and restoration after the form closed. The reviewer confirmed the fixes, including direct links and protected reads.
- The reviewer also reproduced obscured keyboard focus and a resize after Next feedback. At `c9794b1`, a 375 → 1280 → 375 px resize with Next focused kept the highlight clear after both 503 and queue end. Scrolling 900 px away prevented further jumps in document and independent list layouts. Focused controls use the measured bar height. Scrolling up to one toolbar height allows for browser adjustments when feedback appears.
- Built Chromium fixtures covered 375 and 1280 px, 320 px reflow and 2× zoom, long Arabic and English text, a 12-level thread, Shift+Tab, Next, Back, search, sort, creation, clipboard denial and ordinary discussions without sticky navigation. A delayed session check preserved a review draft, focus, disclosure and scroll. Viewer replacement cleared the draft and access loss cleared the protected view. Reused Part A for the remaining draft cases.
- Matched production builds on Node 24.23.0 measured Home entry raw/gzip 275,963/91,493 → 282,668/93,090 bytes. Widget JS, CSS and deferred Markdown were byte-identical to A. Initial 229,733/75,055 and combined 331,431/117,218 passed the [temporary #533 limits](../PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533). No Home entry appeared in the widget source map. No further exception. The joint performance review before release remains required.
- Full `yarn run ci:local` passed, including 55 build checks and 1,846 environment, backend, frontend and component tests. Rechecked lint, formatting, types, production assets and the affected browser cases for the final reflow adjustment. Independent review confirmed the correction. The four affected Cypress specs passed all 14 cases after updating the manual-hold test to allow whitespace between the icon and the exact action label. The first run failed seven lookups of the visible Unpublish control.
- The HTTPS widget CSP fixture matched the #343 matrix. Ten profiles passed, including restricted origins and cross-site partitioned sessions. Five pre-existing strict style and image policy gaps remain. No new gap appeared.

## Acceptance and closeout

On 22 December 2026 the [maintainer and PM accepted F01–F09](https://github.com/rendall/simple-comment/issues/530#issuecomment-7965875324) after the [combined walkthrough](https://github.com/rendall/simple-comment/issues/530#issuecomment-7965774990). The [staging record](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669) identifies revision `9bb18d8`, tree `09522568dbe7ff1884ef43bbe29b9d02dfd06dee` and Netlify deploy `6b2ac5ee2bfaa3af91757a2a`. This includes the [password control correction](https://github.com/rendall/simple-comment/pull/552) in Part C.

The walkthrough relied on existing engineering evidence for narrow screens, delayed session verification and automatic holds. All [31 moderation checks and the tab-return check](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876) and [earlier Service Home evidence](https://github.com/rendall/simple-comment/issues/530#issuecomment-7791428567) stand.

The [findings register](https://github.com/rendall/simple-comment/issues/530#issuecomment-7957948751) retains the suggestion to show more surrounding conversation above the review highlight as optional polish. F31 and F32 have separate owners and acceptance. The [temporary widget limits](../PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533) remain enforced pending the joint budget decision. [#533](https://github.com/rendall/simple-comment/pull/533) still requires a release decision.
