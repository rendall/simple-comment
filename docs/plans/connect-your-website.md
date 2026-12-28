# Connect a webpage to a discussion

[Connect #448](https://github.com/rendall/simple-comment/issues/448) · [Create #591](https://github.com/rendall/simple-comment/issues/591) · [Inspection #601](https://github.com/rendall/simple-comment/issues/601#issuecomment-8152702194) · [Base #600](https://github.com/rendall/simple-comment/pull/600)

Rendall authorized working feature branches on 28 December 2026 with one exception to the usual process. The first product review will be of working software, so design, planning, checklist and implementation can proceed without intermediate human approvals. Retain independent review, security, compatibility, performance and verification. Staging requires coordination. Leave the PRs unmerged and production untouched.

## Approach

**A1 · Prepare a discussion.** Reuse the owner and administrator creation form, manual endpoint and unique index. Suggest a lowercase NFC name from letters, attached marks and decimal digits across scripts. Preserve accepted independent spellings exactly, including existing hyphens. Keep the existing fallback and bounded collision handling only for untouched suggestions. Trim editor input before checking or sending it. Reject padded new identifiers at the API boundary and preserve existing reads. A chosen path or an edited name is final. A conflict preserves the draft and offers a link. No schema change.

**A2 · Choose a conversation.** Parse a planned or published HTTP(S) address locally. Only look up its browser pathname through the current service. Keep the entered address in the active view. Discard it on navigation or identity change. No external inspection, registry, polling or new endpoint. An exact read can load a large thread, so do it only on request, discard the content and reuse the published count rule. Distinguish a confirmed miss from an unavailable check. Offer automatic setup, explicit preparation and paged search. Preparation is the only write. Use existing authorization and session lifecycles.

**A3 · Install and verify.** Offer the standard template embed directly. Include an escaped selection module only for an intentional override or an explicit selection without a known page. Separate temporary preview code from production. Explain access, first visits and sign-in using the actual origins where known, the [session guidance](https://github.com/rendall/simple-comment/issues/500) and links for settings the browser cannot see. Never change settings. Finish on the owner's website with a visitor post and reload. Keep these features in Service Home.

## Executable checklist

- [ ] T1 · A1 · Test suggestions, fallback, intentional edits, whitespace, collisions, exact Unicode and escaped path transport, posting, replies and permissions with the existing API and a disposable indexed database. Align OpenAPI and documentation.
- [ ] T2 · A2 · Exercise first visits, occupied paths, private and planned pages, existing and shared discussions, failed checks, cancellation and keyboard focus. Check traffic for accidental writes and address disclosure.
- [ ] T3 · A3 · Verify whole and individual snippets, selected and automatic widget startup, access guidance, mobile and desktop. Compare production widget assets and initial requests against the base. Update installation guidance and [#566](https://github.com/rendall/simple-comment/issues/566).
- [ ] V1 · Run local parity, collect hosted CI for the exact revision and obtain independent engineering review. Record evidence and limitations in the PR.
- [ ] V2 · After handoff, record the staging tree, deployment, scenarios and technical recommendation separately from product acceptance.
- [ ] G1 · After acceptance and separate integration authorization, reconcile the release tree, verify the release and archive this record.

— Linnea, Technical Director
