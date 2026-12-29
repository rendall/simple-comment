# Change an existing discussion identifier

[Issue #599](https://github.com/rendall/simple-comment/issues/599) · [Base 43d371c](https://github.com/rendall/simple-comment/commit/43d371c39c9cd411f0d9769df9bc5657191f44d0) · Approved by Rendall on 27 December 2026 · [Executable checklist](change-discussion-identifier-checklist.md)

Rendall approved a correction to A1 and A2 on 28 December 2026 after the first staging walkthrough. Trim the proposed identifier in Service Home and reject surrounding whitespace in direct rename requests. The source remains exact.

## Goal and scope

When a page moves from `/blog/spring-festival/` to `/events/spring-festival/`, its owner can move the existing conversation with it. Only the root’s public `discussionId` changes. Keep the same permanent `id`, title, creation date, lock, authors, moderation state, published count and reply tree.

Use the current [identifier rules](../../src/lib/discussion-id.ts). Choosing an identifier at creation and expanding the accepted alphabet belong to [#591](https://github.com/rendall/simple-comment/issues/591). Exclude locking controls, deletion, replacement, merging, aliases and redirects. No widget changes, polling, stored revisions, migration, dependencies, new indexes or changes to ordinary reads and writes.

## A1 · Edit in Service Home

Offer **Change discussion identifier** beside the existing management actions in [Discussions](../../src/entry/Discussions.svelte). Use the same permissions as editing a title. Active administrators and the owner can rename. Moderators and ordinary participants cannot.

Show the title and exact current identifier. Prefill an editable field, focus it and provide **Save** and **Cancel**. Explain the effect before saving.

> Pages using the old identifier will no longer open this conversation on their next visit. If automatic creation is enabled, they may start a new empty discussion. Update any embed that specifies the old identifier.

A widget already open can keep posting to the same permanent ID. Document that behavior. A rename does not move a webpage, require a lock or coordinate with readers.

On save, trim surrounding whitespace from the proposed value before validation. Cancel, unchanged input and a trimmed result equal to the stored identifier send no request. Reject empty or invalid results. Use the trimmed value for conflict feedback, links and confirmation. Preserve case, whitespace within paths, trailing slashes and literal escapes. Distinguish `/a/b/`, `/a%2Fb/` and `/a%252Fb/`. Use the shared validator and encode once for each transport.

## A2 · Change one field safely

Extend [PUT /topic/{discussionId}](../../src/functions/topic.ts). The encoded path names the **current** public identifier. A rename sends exactly two text fields through the existing form encoder. `newDiscussionId` is the proposed value and `expectedId` is the permanent ID already present in the selected summary. It is a precondition only. The client cannot set a permanent ID.

Keep title and lock updates unchanged. Reject leading or trailing whitespace in the decoded `newDiscussionId` with 400. Look up the current identifier exactly as stored so an owner can correct a trailing space. Reject malformed, missing, duplicate or mixed rename fields with 400. Continue rejecting `id` and `discussionId` in the body. Preserve authentication, authorization and origin checks. Document both request forms in [OpenAPI](../../src/schema/simple-comment-openapi3.json) and the [API guide](../API.md#topic).

In [topicPUT](../../src/lib/MongodbService.ts), use a single conditional update for rename. Match a root by the permanent ID **and** the current public identifier with simple collation. Set only `discussionId`. This prevents a stale editor from renaming another conversation that has since claimed the old path. An exact unchanged request can succeed without modifying the record. The existing unique index decides whether the destination is available. Avoid checking availability first.

| Outcome                             | API result                                     | Service Home                                                                                                                                                     |
| ----------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Saved                               | 204                                            | Announce the exact new identifier and link to the discussion. Refresh the current list once, preserving search, sort and page. The row can leave the result set. |
| Source missing, moved or replaced   | 404                                            | Explain that the selected discussion is no longer at that identifier. Refresh before another attempt.                                                            |
| Destination occupied, even if empty | 409                                            | Show both identifiers. Preserve the entry and offer **View discussion** for the destination and **Cancel**. Never overwrite, suffix or retry automatically.      |
| Uncertain response                  | Network failure, redirect or unexpected result | Advise checking Discussions before retrying. Distinguish a failed refresh after a confirmed save from a failed save.                                             |

Map only a duplicate of the target `discussionId` to the existing conflict response. Use the existing error paths for other failures. Prevent duplicate submission. Ignore late responses after sign-out, viewer changes or navigation. Update navigation, copy and **Use on website** from the saved identifier. Keep ordinary Back navigation unchanged.

## A3 · Verification and acceptance

- Exercise the real handler and disposable indexed MongoDB. Verify a successful rename, locked and nested conversations, empty and populated conflicts, two simultaneous claims, a reused old path and denied writes. Compare records before and after. Only the selected root’s public identifier may differ. The new lookup must return the original conversation, the original permanent ID must still accept permitted replies and the old lookup must miss until reused.
- Cover the contract, field encoding, title and lock regressions, keyboard use, focus, errors, stale responses, filtered results, updated links and embed snippets with focused backend, component and browser tests. Verify the standard and explicit embeds select the renamed conversation using existing widget code. Compare matched widget builds and the single initial script request.
- Linnea owns full local and hosted checks, independent review and technical acceptance. On separately authorized isolated staging, use disposable discussions to verify the move, conflict and unchanged replies. Rendall owns product acceptance and the separate release decision. Reconcile trees, verify publication and archive the accepted plan and checklist under the [delivery conventions](../norms/implementation.md#release-readiness-before-merging-into-master).

The public request contract changes. Obtain [plan approval before drafting the checklist](../norms/plan.md#approval-sequence) and checklist approval before implementation.

— Linnea, Technical Director
