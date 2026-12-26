# Apply automatic moderation to every author

[Issue #567](https://github.com/rendall/simple-comment/issues/567) · [Executable checklist](moderate-every-author-checklist.md)

Rendall approved the [plan](https://github.com/rendall/simple-comment/issues/567#issuecomment-8065975341) on 25 December 2026.

**Goal** — An owner can test moderation with their own account, then deliberately approve a held comment. This changes the published exemption described in [the current guide](https://github.com/rendall/simple-comment/blob/56e413a/docs/MODERATION.md#L89). No new privilege, setting, data migration, retroactive scan or change to the API shape.

**Scope** — Remove the privileged-author exemption at the shared publication decision and its create and edit callers. Keep the existing detectors, visibility rules, private reasons, explicit approval, exact-text conflict check and manual holds. Correct the affected guidance in Service Home, README and the exemption sentence in the current guide. Leave the wider rewrite with #538 and #555.

## Acceptance and verification

- **A1** Test new comments, replies and changed text from ordinary authors, moderators, administrators and owners. Clean text publishes, a link or private term produces **Awaiting moderation** with the correct reason. Retain validation, unchanged-edit handling and manual hold precedence. Use existing publication and MongoDB integration tests.
- **A2** In an isolated service, use distinct link, link-free canary and clean samples. Verify an owner sees their own hold and reason, an unrelated reader cannot see the held text, and explicit self-approval makes it visible after reload. Cover both **Moderate → Approve** and **Review comments → Approve**. Check ordinary authors cannot approve and stale text requires fresh review. Reuse unchanged coverage for publication and visibility.
- **A3** Verify guidance and send the observed labels and steps to #538 and #555. Test the interaction with #568 on the combined candidate, keeping separate PRs and acceptance records.

**Delivery** — Independent review, full local and GitHub checks, widget isolation and budgets. Hold for maintainer and PM acceptance on an authorized staging candidate, including the hosted private-term and privacy checks under #400. No shared configuration changes or promotion without coordination. Keep the plan and subsequent checklist active until acceptance, then archive together with decisions, evidence and deferrals and repair links.

## Acceptance and closeout

On 26 December 2026, Rendall confirmed product acceptance. Nora reviewed the evidence and recorded the [release decision](https://github.com/rendall/simple-comment/pull/575#issuecomment-8081009930). [PR #575](https://github.com/rendall/simple-comment/pull/575) records the engineering results and independent review. The [hosted rehearsal](https://github.com/rendall/simple-comment/issues/581#issuecomment-8076212857) verified private-list activation and public asset privacy.
