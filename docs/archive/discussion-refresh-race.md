# Keep saved comments visible during discussion refresh

Status — Approved for implementation

[#409](https://github.com/rendall/simple-comment/issues/409) · [Plan conventions](../norms/plan.md)

## Goal

Keep a successfully posted or edited comment visible when a discussion refresh is already underway.

## Intent

After signing up or signing in, a visitor can post as soon as the form is ready. The saved comment should appear once and stay visible through the reload that sign-in triggers. An edit should behave the same way. The discussion should continue to reflect what the current visitor is allowed to see, including later edits, removals, and moderation changes.

## Evidence

The moderation release introduced a full discussion fetch when the viewer changes. The Cypress upgrade validation found the same signup assertion timeout on both Cypress versions in full runs. In the issue's controlled browser reproduction, an older GET removed the comment from the screen after a successful POST. A fresh API read and page reload found the stored comment. [Moderation PR #306](https://github.com/rendall/simple-comment/pull/306) · [Cypress PR #408](https://github.com/rendall/simple-comment/pull/408) · [Browser reproduction](https://github.com/rendall/simple-comment/issues/409)

An isolated Vitest component run at `5c0f283` used the real Svelte widget and controlled API promises. Releasing an older response after the write removed a new comment and reverted a nested edit. When the read finished first and already contained the new ID, the POST acknowledgement caused a Svelte duplicate-key error. The delete control kept the deleted-parent placeholder and its surviving reply because deletion starts a newer read. [Read guard](../../src/components/DiscussionDisplay.svelte#L51) · [Local write handling](../../src/components/DiscussionDisplay.svelte#L167) · [Deletion refresh](../../src/components/DiscussionDisplay.svelte#L227)

## In Scope

- Apply successful POST and PUT results immediately from the server-returned comment. Insert a posted comment by its stable ID only when the ID is absent. Replace the matching live record for an edit and preserve a deletion already reflected in the list. Keep the existing flat reply list, threading, ordering, and moderation display. [Discussion display](../../src/components/DiscussionDisplay.svelte)
- When a successful post or edit overlaps an older full discussion read, supersede that read and start a replacement for the current viewer after the write. Reuse the existing refresh path and request-order and viewer guards. A superseded response cannot replace the replies, report an error, or complete the current load. A read already scheduled to start after the write can serve as the replacement. Keep the normal request count for writes with no overlapping read.
- Preserve immediate viewer redaction and the rejection of late responses from a previous viewer or destroyed widget. Keep the existing post-success refreshes for delete, hide, and approve. A failed write leaves a pending read eligible to apply. A failed replacement preserves the saved replies while the current viewer follows the existing error and retry path. [Viewer handling](../../src/components/DiscussionDisplay.svelte#L217) · [Moderation refreshes](../../src/components/CommentDisplay.svelte#L163)
- Keep the freshness check separate from applying a full response. When a full response passes that check, it can replace the list, including removing or redacting records that are no longer visible. This keeps local writes and future partial updates grounded in stable comment IDs and the server's view of each record.

## Out of Scope

- Change-only refresh requests, polling, initial batching, and the server contract for reporting or ordering changes. Track these under #282 and its draft design. Edit timestamps remain under #279. [Incremental endpoint #282](https://github.com/rendall/simple-comment/issues/282) · [Incremental fetch draft](../plans/incremental-fetch.md#changes-during-loading-and-saved-state) · [Edit timestamps #279](https://github.com/rendall/simple-comment/issues/279)
- Backend and database changes, new dependencies, a client cache, changes to moderation policy, and unrelated Cypress fixes.

## Acceptance Criteria

- A controlled pre-write GET delivered after a successful POST or PUT leaves the new or edited comment visible. The same holds for a superseded GET that fails. The current read reaches its normal success or error state.
- When a GET already contains the new comment before the POST acknowledgement arrives, the widget renders exactly one item for that ID, with no duplicate-key error. A late edit cannot restore a known deleted record.
- A valid current GET can apply a later change, omission, or redaction. Switching viewers immediately clears restricted details, and old-viewer results cannot restore them. Deleting a parent still leaves surviving replies in context. The existing hide and approve flows still reflect the server's result.
- Request counts match the base for ordinary writes. In the controlled single-write overlap, one replacement GET begins after the write, and the saved comment is already visible while that read is pending. A rejected write leaves the existing read in place.

## Validation Strategy

- Add deterministic component regressions using independently released GET and write promises. Show the post, edit, and duplicate cases fail on the base and pass with the fix. Assert visibility before and after releasing responses, request counts, and that stale errors or a failed replacement preserve the expected display. Reuse existing moderation and viewer-switch tests where they already demonstrate the corresponding acceptance criteria. Run `yarn test:frontend:components`. [Existing test fixtures](../../src/tests/frontend/components/DiscussionDisplay.moderation.test.ts)
- Run the existing Cypress signup error-recovery spec against disposable local services as a browser smoke check. Record the result or a concrete environment blocker. Keep the required `yarn run ci:local` check separate. The deterministic component regressions provide the response-order evidence. [Cypress guide](../CYPRESS.md) · [CI parity](../norms/ci-parity.md)
- Use matched request counts as the performance evidence. Record the one extra read in the overlap case and compare the ordinary path against the base. [Performance policy](../PERFORMANCE_POLICY.md#performance-measurement-and-documentation)

## Fit with Change-Only Refresh

A future refresh can apply the current authorized version of each changed comment by ID. A change response needs an explicit way to remove or redact a comment, with a deleted-parent placeholder where surviving replies need it. The client can leave unmentioned comments as they are and advance the server-issued checkpoint after applying the response. The #282 design needs to settle how that checkpoint covers writes that commit near a refresh boundary. The request-order guard in this plan has no role in assigning that server checkpoint. [Changes during loading and saved state](../plans/incremental-fetch.md#changes-during-loading-and-saved-state)
