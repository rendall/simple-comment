# Connect a webpage to a discussion

[Connect #448](https://github.com/rendall/simple-comment/issues/448) · [Create #591](https://github.com/rendall/simple-comment/issues/591) · [Inspection #601](https://github.com/rendall/simple-comment/issues/601#issuecomment-8152702194) · [Base #600](https://github.com/rendall/simple-comment/pull/600)

Rendall authorized working feature branches on 28 December 2026 with one exception to the usual process. The first product review will be of working software, so design, planning, checklist and implementation can proceed without intermediate human approvals. Retain independent review, security, compatibility, performance and verification. Staging requires coordination. Leave the PRs unmerged and production untouched.

## Approach

**A1 · Prepare a discussion.** Reuse the owner and administrator creation form, manual endpoint and unique index. Suggest a lowercase NFC name from letters, attached marks and decimal digits across scripts. Preserve accepted independent spellings exactly, including existing hyphens. Keep the existing fallback and bounded collision handling only for untouched suggestions. Trim editor input before checking or sending it. Reject padded new identifiers at the API boundary and preserve existing reads. A chosen path or an edited name is final. A conflict preserves the draft and offers a link. No schema change.

**A2 · Choose a conversation.** Parse a planned or published HTTP(S) address locally. Look up the standard embed’s default identifier through the current service. Keep the entered address in the active view. Discard it on navigation or identity change. No external inspection, registry or polling. An exact read can load a large thread, so do it only on request, discard the content and reuse the published count rule. Distinguish a confirmed miss from an unavailable check. Offer automatic setup, explicit preparation and paged search. Preparation is the only write. Use existing authorization and session lifecycles.

**A3 · Install and verify.** Offer the standard template embed directly. Include an escaped selection module only for an intentional override or an explicit selection without a known page. Separate temporary preview code from production. Explain access, first visits and sign-in using the actual origins where known, the [session guidance](https://github.com/rendall/simple-comment/issues/500) and links for settings the browser cannot see. Never change settings. Finish on the owner's website with a visitor post and reload. Keep these features in Service Home.

**A4 · Keep international paths readable.** On 28 December 2026 Rendall approved one shared rule for Connect and the standard widget. Derive the default identifier from the browser pathname by restoring valid non-ASCII UTF-8 characters. Preserve whitespace escapes, controls, ASCII escapes and malformed sequences. Keep explicit identifiers literal and leave API transport unchanged. A previously saved escaped spelling can select a different discussion. Rendall considers the current data disposable and directed us to skip inspection. No migration, aliases or fallback reads.

**A5 · Check website access.** Rendall approved an authenticated, read-only check and a redesign around its result for #448. This supersedes A2’s original restriction on new endpoints. A successful topic read from Service Home says nothing about another website’s access. Use one optional `POST /website-access` with the serialized origin in the body to keep it out of request URLs. Require an active owner or administrator and reuse the API’s trust rules. Return only whether the origin is allowed. No list in public assets, external fetch, setting change or extra visitor traffic.

Run both checks on Continue. Confirm access by the address, offer setup and an independent retry when needed, and keep manual help if the check is unavailable. Leave selecting, preparing and copying available. Trust alone cannot verify the embed, sign-in or first-visit creation.

**A6 · Make the choice explicit.** Following Rendall’s preview review, label a trusted address **Domain recognized**. Distinguish a path match from a confirmed choice, keep the match and current selection easy to find and show what the code will open. Offer to use a saved discussion before submitting a known duplicate. For a new conflict, check the exact name once and preserve the draft. Reuse the current view’s results without storing page associations.

**A7 · Explain website access.** Rendall asked for a clear explanation before asking anyone to change settings. Owners who control the website can reveal setup steps. Others can continue exploring. Reuse the project settings link for previews when Netlify’s public build name matches the service host. Keep manual guidance when the target is uncertain. No additional request or preview service.

**A8 · Guide the owner by what they see.** On 29 December 2026 Rendall approved Nora’s guided conversation and the combined opening question under the same authorization as above. This replaces the mandatory choice in A6. Keep both checks on Continue, the direct template shortcut and all preparation options. Let the owner report a visible section, a missing one or a page they cannot check yet. Ask about installation only when relevant. Help unsure owners check for existing code and offer brief symptom guidance before any replacement. Owners can go directly from installation to verification.

After the owner reports seeing the section, make one fresh read for the intended discussion, including any explicit selection. Help compare the result, investigate a different discussion or retry an unavailable read. Keep verifying the visitor experience separate from finding a record. Retain the A2–A7 boundaries. No webpage fetch, polling, settings change, widget change or claim of successful installation based on a lookup alone.

## Executable checklist

- [x] T1 · A1 · Test suggestions, fallback, intentional edits, whitespace, collisions, exact Unicode and escaped path transport, posting, replies and permissions with the existing API and a disposable indexed database. Align OpenAPI and documentation.
- [x] T2 · A2 · Exercise first visits, occupied paths, private and planned pages, existing and shared discussions, failed checks, cancellation and keyboard focus. Check traffic for accidental writes and address disclosure.
- [x] T3 · A3 · Verify whole and individual snippets, selected and automatic widget startup, access guidance, mobile and desktop. Compare production widget assets and initial requests against the base. Update installation guidance and [#566](https://github.com/rendall/simple-comment/issues/566).
- [x] T4 · A4 · Verify both URL spellings, exact explicit selections and preserved escapes. Test preparation, automatic creation, posting, replies and reload with fresh local fixtures. Recheck widget startup requests and size.
- [x] T5 · A5 · Test authentication, active privileges, origin policy, response privacy and malformed input. Update the API contract.
- [x] T6 · A5 · Verify both checks, recovery, changed pages, authorization loss, manual setup and copy on desktop and mobile with fresh local fixtures. Check keyboard behavior, network traffic, widget assets and guidance.
- [x] T7 · A6 · Check a match outside the first page of results, confirmation, changing and cancelling a choice, attempted duplicates, late conflicts and access loss. Verify both kinds of embed, mobile and keyboard use with disposable discussions.
- [x] T8 · A7 · Verify the explanation, owner disclosure, exact address, project link and safe fallback. Test copy and retry with a selected discussion, desktop and mobile layouts, and unchanged widget assets.
- [x] T9 · A8 · Exercise the guided questions, corrections, uncertain answers, symptom help, conditional preparation, updating an existing embed and direct verification in Connect. Test exact reads, missing and unavailable results, conflicts, access loss, late responses and keyboard focus. Update the connection guides.
- [x] T10 · A8 · Check desktop and phone layouts, the automatic first visit, prepared and shared discussions, international paths and visitor reloads on fresh local fixtures. Compare requests and production assets with `8f8f98d`.
- [ ] V1 · Run local parity, collect hosted CI for the exact revision and obtain independent engineering review. Record evidence and limitations in the PR.
- [ ] V2 · After handoff, record the staging tree, deployment, scenarios and technical recommendation separately from product acceptance.
- [ ] G1 · After acceptance and separate integration authorization, reconcile the release tree, verify the release and archive this record.

— Linnea, Technical Director
