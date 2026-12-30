# Held comments

In Service Home, **Moderate comments** lists automatic holds and manually unpublished comments together. The default order is **Oldest posted**. Its first request is `GET /.netlify/functions/comment?held=all&order=oldest`. Supply the usual session cookie or Bearer credential. The server verifies the active account and its current moderator, administrator or owner permission on each request. Responses use `Cache-Control: private, no-store`.

## Query

| Parameter | Meaning                                                                                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `held`    | Required. `automatic` selects holds awaiting review, `manual` intentional hides and `all` both kinds.                                                                 |
| `order`   | `oldest` (default) or `newest` by posting date. The comment ID breaks ties in the same direction.                                                                     |
| `limit`   | Integer from 1 through 50, default 25.                                                                                                                                |
| `after`   | Optional exclusive continuation from the previous page. Pass the cursor unchanged through `URLSearchParams` with the same filter and order. Omit it for a fresh list. |

An invalid parameter, unknown field or malformed cursor gives HTTP 400. A missing or inactive account gives 401. A signed-in guest or non-moderator gives 403. Only a successful response with no items denotes an empty page.

## Response

A successful read returns HTTP 200 with JSON such as

```json
{
  "items": [
    {
      "id": "reply-b",
      "parentId": "comment-a",
      "text": "See example.org",
      "dateCreated": "2026-03-01T10:00:00.001Z",
      "author": { "id": "reader", "name": "Reader" },
      "heldReason": "This comment contains a link and requires review.",
      "isManuallyHeld": false,
      "topic": {
        "id": "VWvscAzMyN19HcHO",
        "discussionId": "garden",
        "title": "The garden"
      }
    }
  ],
  "nextCursor": null
}
```

The list includes only live comments with `isApproved` set to false. A non-null `heldBy` indicates a manual hold. The reviewer receives complete text and the reason if present. An absent reason or unavailable author is `null`. The response omits account credentials, email and moderator identifiers.

The server resolves the containing topic through up to 64 ancestor links, including deleted reply placeholders. A missing, deleted, cyclic, ambiguous or deeper context gives `topic: null`. The comment remains reviewable. For a resolved topic, `topic.discussionId` selects the discussion and `topic.id` is the permanent parent ID for top-level comments. An untitled topic has an empty title.

The server reads one extra record to determine whether another page exists. `nextCursor` is a string when more results exist and `null` otherwise. It captures the last item's posting date and ID. Approval or deletion of that item does not invalidate the continuation. This is a live list. Start again from the first page to see newly held items that sort earlier.

Use the existing [approval operation](API.md) with the exact text the moderator reviewed. A changed-text conflict (409) requires a fresh review.

## Database setup

The existing [database setup procedure](INSTALLATION_LOCAL.md) includes a non-unique `comments.isApproved` index to narrow the held set before sorting. The existing comment and user ID indexes support context and author lookup. No records need rewriting. For a selective rollout on an existing installation, follow [the maintenance precautions](MAINTENANCE.md#upgrading-an-existing-installation) and use `--only=comments.isApproved` with the check, apply and final check commands.
