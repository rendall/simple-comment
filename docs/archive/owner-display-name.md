# Show account identity and edit the owner’s display name

[Issue #551](https://github.com/rendall/simple-comment/issues/551) · [F13–F15](https://github.com/rendall/simple-comment/issues/530#issuecomment-7957948751)

Rendall approved this [combined plan and executable checklist](https://github.com/rendall/simple-comment/issues/551#issuecomment-8063855886) on 25 December 2026.

## Goal and scope

Let operators see who is signed in, which name readers see and what role the service reports. Let owners change their own public display name. Keep the existing profile client, validation, moderation, authorization and five destinations. No changes to the widget, server, credentials, other users or role assignment.

## Acceptance

- **A1** A consistent account area outside discussion actions shows the verified username, public display name and effective role. Denied sessions retain Sign out. Verify role-specific navigation and account privacy.
- **A2** Only the owner can edit here. The accessible input starts with the actual current name. Cancel leaves it intact. Rejections permit correction. Changing viewers clears private state and stale responses cannot revive it.
- **A3** Only `name` is sent in the update body. The new name survives reloading and signing in again. All other fields and privileges are preserved.

## Checklist

### Behavior · Identity and name editing

- [x] **C1** `[Home]` Group identity and Sign out in `src/entry/ServiceHome.svelte`. Keep role boundaries, denied sign-out and all destinations. Verify A1 in `ServiceHome.test.ts`.
- [x] **C2a** `[Home]` Prefill an owner-only editor from the verified name. Handle cancel, accessible validation and correctable rejection. Verify A2 in component tests.
- [x] **C2b** `[Home]` Use `updateUser` with the signed-in ID and name only. Refresh the verified profile on success. Exercise delayed results and session changes in component tests. A2–A3.
- [x] **T1** `[integration]` Check keyboard use, narrow layout, a moderated rejection and corrected save on an isolated account. Check the payload, reload, fresh sign-in and unchanged account fields. A1–A3.

### Mechanical · Review and acceptance

- [x] **V1** `[engineering]` Verify local CI, independent review, widget isolation, budgets and PR checks. Record evidence and remaining limits for A1–A3 in the PR.
- [x] **V2** `[acceptance]` Maintainer and PM confirm the account area and edit journey on an authorized staging candidate under #551. A1–A3.
- [x] **R1** `[governance]` After acceptance, archive this combined plan and checklist in `docs/archive/`, preserve decisions, evidence and deferrals, repair links and mark complete there.

## Verification

**C1–C2b** The role and edit cases failed before their respective changes. Independent review found that a delayed save could pull keyboard focus away from Help. Two regression tests reproduced this on success and moderated rejection. All 54 Home component tests passed after correction, including a delayed save after a viewer change, loss of privilege and denied-session sign-out.

**T1** Chromium 158, a local HTTPS production build, compiled Functions and isolated MongoDB 8.2.1 verified the initial owner name, cancellation with no write, keyboard use and recovery from both local validation and a moderated rejection. The accepted update sent only the encoded name and returned 204. The verified name survived reload and fresh sign-in and prefilled the next edit. All other stored account properties were unchanged. Checked 320, 390 and 1280 CSS pixels, including a 100-character unbroken name at 320. See the implementation PR for V1 results.

## Acceptance and closeout

On 26 December 2026, Rendall confirmed product acceptance. Nora reviewed the evidence and recorded the [release decision](https://github.com/rendall/simple-comment/pull/571#issuecomment-8081010411). [PR #571](https://github.com/rendall/simple-comment/pull/571) records the engineering results and independent review.
