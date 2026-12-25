# Edit held comments at any age

[Issue #568](https://github.com/rendall/simple-comment/issues/568) · [Related policy change #567](https://github.com/rendall/simple-comment/issues/567)

Rendall approved this [combined plan and executable checklist](https://github.com/rendall/simple-comment/issues/568#issuecomment-8065975669) on 25 December 2026.

**Goal** — Let the original author act on moderation feedback even days later. The existing API checks authorship and imposes no age limit. Change the shared discussion control only. Keep the published window measured from creation and the existing server policy intact. No new privileges, configurable duration, history or redaction.

## Acceptance

- **A1** A live comment in **Awaiting moderation** or **Unpublished** offers its author **Edit** at any age. Other people, including moderators and owners, cannot edit it. Removed, deleted and redacted rows stay ineligible.
- **A2** Changed text receives the existing automatic checks. A clean edit can clear an automatic hold. A manual hold and reason survive until explicit **Publish**. Stale reviews cannot publish revised held text.
- **A3** Published comments, including legacy rows, have the existing two-hour window from creation. Approval and publication never restart it.

## Behavior · Edit and verify held comments

- [x] **C1** `[discussion]` Update `canEdit` in `CommentDisplay.svelte`. Use controlled creation times in `DiscussionDisplay.moderation.test.ts` to verify A1 and A3, including the two-hour boundary, a next-day unpublish, changes of viewer and a return to publication.
- [ ] **T1** `[integration]` Reuse backend authorship, publication and stale-review tests. Verify both hold types past two hours, a still-triggering and a clean edit, public visibility, reason preservation, explicit publication and reload in the widget and Home discussions. Include a privileged author on the combined #567 candidate. Verify A1–A3.
- [ ] **C2** `[guidance]` Give #538 and #555 the verified labels, original clock and editing outcomes. Verify A1–A3 against the rendered controls.

## Mechanical · Review and acceptance

- [ ] **V1** `[engineering]` Verify local CI, widget budgets and isolation, independent review and PR checks for A1–A3. Record evidence and limits in the PR.
- [ ] **V2** `[acceptance]` Maintainer and PM confirm the held-to-published transitions and author boundaries on an authorized staging candidate. Reuse #567 acceptance where applicable.
- [ ] **R1** `[governance]` After acceptance, archive this combined document in `docs/archive/`, preserve decisions, evidence and deferrals, repair links and mark complete there.

## Verification

**C1** All 30 original moderation component tests passed on `56e413a`. With the expanded tests, the original component failed three cases because Edit was absent on day-old holds. All 33 passed after the change, including the author and reviewer transitions, next-day unpublishing, explicit approval and publication, and the two-hour boundary plus one millisecond for published and legacy comments. Targeted lint, test formatting and frontend type checks passed.

Independent review reproduced an open editor remaining writable when a refresh published an old held row. The regression test failed before correction. The editor now preserves the draft for copying, explains the expired window and prevents submission. All 35 component tests passed. Six Chromium checks covered refreshed automatic and manual holds, cancellation, a forced form submission with no PUT and comments still eligible for editing. This is a UI check after the client receives an updated row. The server continues to enforce authorship without an age limit.
