# Approved plan for #539 · Moderate in context

[Issue #539](https://github.com/rendall/simple-comment/issues/539) · [Original proposal](https://github.com/rendall/simple-comment/issues/539#issuecomment-7807327417) · [Executable checklist](moderation-controls-checklist.md)

The maintainer approved this plan in the project conversation with the presentation clarifications incorporated below. The maintainer [approved the checklist](https://github.com/rendall/simple-comment/issues/539#issuecomment-7816862505) at `ce3c914`. [#534](https://github.com/rendall/simple-comment/issues/534) integrated at e834747. Keep [#533](https://github.com/rendall/simple-comment/pull/533) unmerged pending maintainer acceptance.

**Goal.** A moderator reading a discussion can find the appropriate action on any eligible comment and tell who can see it afterward. The same words mean the same thing in the widget, Discussions (#528) and Review comments (#241).

**Accepted and archived.** The maintainer passed all 31 checks in the [#537 walkthrough](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876). See the [integration and closeout record](moderation-controls-checklist.md#acceptance-and-closeout).

## In scope and acceptance

**R1 · Discoverability.** Reuse the shared comment footer in the widget and Service Home conversations. Show a keyboard-operable **Moderate** disclosure beside **Reply** for authorized moderators, including on nested replies. Where a hold precludes Reply, keep Moderate available independently. Expose expanded state, support closing and restore focus. Preserve ordinary readers’ and authors’ controls.

**R2 · Action vocabulary.** Choose actions from the current viewer, author and server publication state.

| Another author’s comment | Moderator actions |
| --- | --- |
| Published | Unpublish · Remove |
| Automatically held | Approve · Remove |
| Manually unpublished | Publish · Remove |

On one’s own comments retain **Edit** where permitted and **Delete**, including for moderators. Use **Delete comment** and **Remove comment** for the corresponding confirmation headings and final buttons under #343. Accessible names may be more descriptive. Keep authorized self-moderation, including self-approval. Apply the same verbs to tooltips, accessible names, errors, pending and success feedback, filters and existing prompts. Keep the queue’s direct Approve or Publish action and **Open in context** for the full controls. Preserve selection, navigation and exact reviewed-text checks. A stale review requires fresh review. Where a public placeholder lacks actor information, use neutral wording without inferring who acted.

**R3 · Unpublish.** Explain that the comment leaves public view and **Publish** reverses this. Label **Reason for unpublishing (required)**. Explain that only the original author and moderators can see the reason. Require nonblank input, retain it on retryable failure for the same authorized viewer and comment, and clear private state on loss of access. No additional confirmation for wording changes.

**R4 · Status and layout.** Give **Awaiting moderation** a dedicated overridable class with readable text, a contrasting background or border and `role="status"`. Leave unrelated status elements unchanged. Distinguish **Unpublished** when manual state is available. Preserve redaction, omitted leaves and visible replies. Keep controls in the interface direction independently of author names, comment text and reasons. Ensure keyboard focus and complete labels remain visible at narrow widths.

## Validation and closeout

Extend existing moderation, Conversation and Review comments component checks for R1–R4. Exercise author, unrelated visitor, moderator and owner across parent and nested comments. Verify both transitions, conflicts, retry and viewer changes. In built widget and Home, check keyboard use, RTL content, narrow screens and reload as each viewer. Pass requires correct visibility, no unauthorized controls or writes, and no private data left after a viewer change. Compare equivalent production assets and thread interactions against the integration base, run local CI and preserve all current widget budgets.

One frontend engineer owns shared component edits across #539 then #343 in focused PRs targeting the #533 feature branch, coordinating with #534 before touching Home. #343 owns confirmation behavior. Preserve backend policy, API, storage and session handling. Exclude #344 and future #537 ideas. Give #538 writers the verified labels and audience rules. Link integrated evidence on #537 for maintainer and PM walkthrough with isolated data before closeout.
