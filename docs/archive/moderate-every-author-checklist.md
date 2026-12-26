# Automatic moderation for all authors · executable checklist

[Approved plan](moderate-every-author.md) · [Issue #567](https://github.com/rendall/simple-comment/issues/567)

Rendall approved this [executable checklist](https://github.com/rendall/simple-comment/issues/567#issuecomment-8067019330) on 25 December 2026.

Rendall approved the [#567 plan](https://github.com/rendall/simple-comment/issues/567#issuecomment-8065975341) on 25 December 2026. Independent review confirmed coverage of A1–A3. Preserve existing roles, validation, detectors, manual holds and API shape. No new setting or retroactive checks.

## Behavior · Apply the same checks to every author

- [x] **C1** `[publication]` Remove the role exemption from `getCommentPublication` in `src/lib/comment-publication.ts` and its calls in `MongodbService.commentPOST` and `commentPUT`. Keep role checks for visibility and explicit approval. Replace bypass expectations in `comment-publication.test.ts` and `comment.moderation.test.ts`, and update `moderation-terms.test.ts` for the signature. Verify A1 with ordinary, moderator, administrator and owner posts, replies and changed text using clean text, links and private terms. Confirm the right reasons, unchanged-edit handling, validation and manual-hold precedence.
- [x] **T1** `[approval]` After C1, use isolated accounts and separate clean, link and link-free canary samples. Confirm **Awaiting moderation** and the reason for the owner, privacy for an unrelated reader and visibility after explicit self-approval and reload. Exercise **Moderate → Approve** and **Review comments → Approve**. Reuse tests for moderator self-approval, ordinary-author denial and stale-text rejection. A2.
- [x] **T2** `[integration]` With C1 and #568 together locally, edit a held comment as its privileged author more than two hours after creation. Confirm a matching edit remains held, a clean edit can clear an automatic hold and a manual hold retains its reason until explicit **Publish**. Confirm another user cannot edit. Record the shared evidence on both issues. A1–A3.
- [x] **C2** `[guidance]` Correct **What to try** in `src/entry/ServiceHome.svelte`, the README feature table and the exemption paragraph in `docs/MODERATION.md`. Check wording and links against T1 and T2, then send verified steps and labels to #538 and #555. Leave the wider rewrite with the writers. A3.

## Mechanical · Verify and hold for acceptance

- [x] **V1** `[engineering]` Verify A1–A3 through full local CI, widget isolation and budgets, independent review and GitHub checks. Record evidence and limits in a separate, unmerged #567 PR.
- [x] **V2** `[acceptance]` Rendall and Nora confirm A1–A3 on a coordinated staging candidate. Complete the outstanding hosted private-term and privacy checks under #400, reusing verified evidence. Check that the private fixture is absent from public assets and bundles. Record #567 and #568 acceptance separately.
- [x] **R1** `[governance]` After acceptance, archive the approved plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark complete in the archived copy.

## Verification

**C1** The original three publication and moderation suites passed 84 tests on `56e413a`. New MongoDB cases reproduced the bypass for moderators, administrators and the owner. After removing the exemption, all 219 tests in those suites and the two comment notification suites passed. Coverage includes each role’s posts, replies and edits, correct reasons, clean edits, manual holds, unchanged text, validation, visibility and stale approval. Targeted lint, formatting and Functions type checks passed.

**T1** On local HTTPS with Chromium 158, compiled Functions and isolated MongoDB 8.2.1, the owner’s clean control published. A link and a separate link-free private-list phrase each produced the correct private reason. A visitor saw neither held comment. The owner used Moderate → Approve and Review comments → Approve. Both comments then appeared to the visitor after reload. A reply containing a link and an edit introducing a term were held as well.

**T2** With #568 applied locally, an owner could edit a 26-hour-old hold. A matching edit changed the automatic reason, a clean edit published and a manual hold retained its reason through both kinds of edit. Only explicit Publish restored a manually held comment. Returning to public view removed Edit. The external guest, privacy, denied writes and stale-review cases passed as well. [#567 evidence](https://github.com/rendall/simple-comment/issues/567#issuecomment-8067211689) · [#568 evidence](https://github.com/rendall/simple-comment/issues/568#issuecomment-8067212185).

**C2** Checked the rendered Home links and instructions against both journeys. [Verified labels and steps for #538 and #555](https://github.com/rendall/simple-comment/issues/538#issuecomment-8067196623). V1 results belong in the PR.

## Acceptance and closeout

On 26 December 2026, Rendall confirmed product acceptance. Nora reviewed the evidence and recorded the [release decision](https://github.com/rendall/simple-comment/pull/575#issuecomment-8081009930). [PR #575](https://github.com/rendall/simple-comment/pull/575) records the engineering results and independent review. The [hosted rehearsal](https://github.com/rendall/simple-comment/issues/581#issuecomment-8076212857) verified private-list activation and public asset privacy.
