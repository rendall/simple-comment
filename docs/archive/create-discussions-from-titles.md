# F31 · Create a discussion from its title

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The maintainer and PM [accepted F31](https://github.com/rendall/simple-comment/issues/530#issuecomment-7988919628) at `f97d03d`. The [hosted walkthrough](https://github.com/rendall/simple-comment/issues/530#issuecomment-7988442678) verified two distinct records from one title, the original unchanged, and the second identifier in setup and on the clipboard. [#556](https://github.com/rendall/simple-comment/issues/556) retains the engineering evidence. Page association remains separate.

[#556](https://github.com/rendall/simple-comment/issues/556) · [#533 at `9bb18d8`](https://github.com/rendall/simple-comment/commit/9bb18d8b827391b99032c53c31ad2c6262ff9cc7) · [#530 findings](https://github.com/rendall/simple-comment/issues/530#issuecomment-7957948751)

**[Combined plan and checklist approved by the maintainer on 22 December 2026.](https://github.com/rendall/simple-comment/issues/556#issuecomment-7966092068)**

## Goal and scope

An owner or administrator enters a title once. Service Home chooses the identifier, opens the discussion it created and offers setup immediately. This supersedes [#529](https://github.com/rendall/simple-comment/issues/529) only for manual identifier entry and the duplicate-choice prompt.

Limit changes to the Home form, affected tests and [creation guide](../create-discussion.md). Preserve permissions, the [topic API](../API.md#topic), stored data, first visits, widget startup and dependencies. F18 and F21 cover links to zero, one or several actual webpages. Never infer a URL from an identifier.

## Acceptance criteria and decisions

| ID  | Observable outcome                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 | **Discussion title** is the only creation field. Focus it on opening. Reject blank input locally. Trim outer whitespace as today and preserve the title, including case, punctuation and Unicode, across attempts. Keep existing role guards.                                                                                                                                                                                                   |
| AC2 | Call `toSlug(title)` from `src/apiClient.ts` with the title. Never use the Home URL. **Spring Festival 2027** gives `spring-festival-2027`. For an empty result or more than 95 characters, use a suffixed fallback such as `discussion-k7m2`. Reserving five characters for a hyphen and four lowercase letters or digits keeps generated IDs within [search’s 100-character limit](../topic-browser.md). This sets no new API or title limit. |
| AC3 | Send an unlocked `POST /topic?manual=true` without a lookup. Only that endpoint’s HTTP 409 confirms a duplicate. Automatically try the same base with a fresh suffix, e.g. `spring-festival-2027-k7m2`. Stop after three POSTs total and explain exhaustion. Never open or change a conflicting discussion.                                                                                                                                     |
| AC4 | Prevent duplicate submission throughout. Stop on every other failure. Retain the title and safe feedback while authorized. A lost response can mask a successful write, so advise checking Discussions before resubmitting. Recheck access on 401/403. Ignore late results and stop retries on departure, account change or access loss.                                                                                                        |
| AC5 | Only a confirmed 201 opens the submitted ID for that attempt. Immediate setup, listing controls, **Copy identifier** and **Use on website** all use that ID. A configured widget reads the prepared topic without creating another.                                                                                                                                                                                                             |

## Executable checklist

### Derive the ID · behavior · C1, T1

- [x] C1 [Home] In `src/entry/CreateDiscussion.svelte`, remove identifier entry, help and duplicate choice. Snapshot the trimmed title in `create`, generate a valid ID and preserve `objToQuery` encoding. AC1–AC2 → T1.
- [x] T1 [components] Adapt `CreateDiscussion.test.ts` for keyboard submission, blank input, the example, accents, punctuation only, non-Latin text, emoji and 95/96-character slugs. Assert the exact encoded title, valid ID and unlocked request. AC1–AC2.

### Resolve collisions safely · behavior · C2, T2, C3, T3

- [x] C2 [Home] Bound attempts in `create`. Start suffixes at a random four-digit base-36 value. Advance with wraparound within this submission to avoid repeated IDs or an unbounded redraw. Check form, route, viewer revision and permission before retry or completion. AC3–AC4 → T2.
- [x] T2 [components] Control responses and randomness. Assert IDs and counts for 409 → 201, final-attempt success, exhaustion and wraparound. Test double submit, 200, 400, 401/403, 5xx, network loss after a conflict and departure or account change mid-request. Verify preserved input, safe errors and no stale retry, navigation or unlocking a newer form. AC3–AC4.
- [x] C3 [Home] In `Discussions.svelte`, simplify `openNewTopic` to accept only a confirmed ID. Pass it through to `DiscussionIdentifier.svelte`. AC5 → T3.
- [x] T3 [components] Update `Discussions.test.ts` for role restrictions, pending ownership and immediate setup with the successful ID even during a slow follow-up read. Verify setup disappears on access loss. AC1, AC4–AC5.

### Connect the saved discussion · behavior · C4, T4

- [x] C4 [docs] Update `docs/create-discussion.md` for title-only creation and using the copied ID after the standard embed module. AC1, AC5 → T4.
- [x] T4 [browser] Use the existing local fixtures at narrow width. Create the same title twice and verify both records, the original unchanged. Check navigation, setup and clipboard use the successful ID. Follow the guide and verify `window.setSimpleCommentDiscussion` selects that ID with one signed-out topic read and no widget POST. AC1–AC3, AC5.

### Verify and hand off · mechanical · V1, V2, G1

- [x] V1 [engineering] Reuse [#529 evidence](service-home-529.md#verification-on-17-december-2026) and [Part B evidence](service-home-navigation.md#engineering-evidence). Run `yarn run ci:local` before PR. Compare matched Home and widget builds, confirm bundle separation and enforce [unchanged temporary budgets](../PERFORMANCE.md#temporary-exception-for-service-home-refinements-on-533). Record independent review and results on #556. AC1–AC5.
- [x] V2 [acceptance] Keep work based on #533. Hold build-triggering pushes and PR activity for the coordinated batch. Preserve [staging at `9bb18d8`](https://github.com/rendall/simple-comment/pull/533#issuecomment-7951227669). At the next promotion, record focused maintainer/PM acceptance on #556. Keep #533 open for performance and release decisions. AC1–AC5.
- [x] G1 [governance] After acceptance, archive this combined document in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark complete only in the archived copy.

## Focused evidence · 22 December 2026

- The former form failed 25 of the new title-only cases. All 49 focused creation and discussion cases now pass, including the 95/96 boundary, wraparound, authorization loss, navigation during a write and failure after a conflict.
- Chromium 156 at 375 px used the production build and local API fixtures. Enter submitted **Spring Festival 2027** twice. The fixture returned 201, 409 and 201 for three POSTs. The original record stayed unchanged. Setup, clipboard and listing management used the exact saved IDs, `spring-festival-2027` and `spring-festival-2027-msvm`. The two modules in the guide selected the second ID in a signed-out browser with one topic GET and no POST.
- Independent review caught the missing automatic API route hint on network failure and an access check skipped on redirected 401/403. Tests now cover both corrections. Re-review found no remaining blocker.
- The [F32 base](https://github.com/rendall/simple-comment/pull/557) and F31 measured 282,662/93,092 and 282,276/93,130 raw/gzip bytes for the Home entry. Widget JS, CSS and deferred Markdown were byte-identical to `9bb18d8`. The widget source map contained no Home entries. Initial 229,733/75,055 and combined 331,431/117,218 passed the enforced limits.
- [Local CI and review record](https://github.com/rendall/simple-comment/issues/556#issuecomment-7966366728) covers 55 build checks and 1,870 tests. Lint, formatting, types, the frontend build, the asset gate and focused tests passed on the reviewed files. The next promotion needs only focused product acceptance of the changed flows.
