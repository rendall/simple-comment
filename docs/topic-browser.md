# Browse discussion summaries

In Service Home, choose **View discussions**. When you sign in as the owner on the same origin as the API, each discussion lists its saved webpages beneath its title. Select a webpage address to open it in a new tab. Select the discussion title to read the conversation. These are the addresses and titles the widget first reported. A saved address can remain after a page moves or stops displaying comments.

Service Home calls [`GET /connection?view=summary`](API.md#connection) for this private view. It takes the parameters below and includes a `webpages` array on each discussion. Each entry contains a `title` and `url`. A discussion with no saved webpages has an empty array. Search still matches discussion titles and identifiers only.

Other roles and installations with a separate API origin use `GET /topic?view=summary`. Neither topic list includes saved webpages. The unqualified `GET /topic` still returns the original array. The summary view uses the same access policy. When `canPublicReadDiscussion` is false, an active account is required. Responses are private and marked `no-store`.

| Parameter | Meaning                                                                                                                                                                                |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `view`    | Required for paged results. Use `summary`.                                                                                                                                             |
| `q`       | Optional case-insensitive literal substring of a title or public `discussionId`. Surrounding whitespace is trimmed. At most 100 UTF-16 code units before trimming. NUL is unsupported. |
| `sort`    | `newest` (default) or `oldest` by creation time, or `title` for A–Z with English, case-insensitive collation.                                                                          |
| `page`    | A decimal integer from 1 through 10,000. Defaults to 1.                                                                                                                                |
| `limit`   | A decimal integer from 1 through 50. Defaults to 25.                                                                                                                                   |

Send query parameters once, with values URL-encoded. Invalid, repeated or unknown parameters return HTTP 400. Title and date ties sort by ascending `discussionId`, then internal record identity. A later request reads the current data. Adding or removing topics can move results between numbered pages.

For example, `GET /topic?view=summary&q=reading&sort=oldest` could return

```json
{
  "items": [
    {
      "id": "VWvscAzMyN19HcHO",
      "discussionId": "reading-group",
      "title": "Reading group",
      "dateCreated": "2026-03-19T13:40:00.000Z",
      "isLocked": false,
      "commentCount": 12
    }
  ],
  "hasMore": false
}
```

Each summary includes `commentCount`, a nonnegative integer. It counts published comments and replies at every depth. The discussion itself, deleted comments and comments awaiting review contribute nothing. A parent with two published replies counts as three. Hiding or deleting the parent leaves two. Every viewer gets the same count, including moderators.

Counts update on the next list request. Returning to a saved list with the browser’s Back button preserves the previous results.

A missing title is returned as an empty string. `hasMore` indicates that another matching topic exists. Narrow the search when the page limit is reached. The list excludes deleted topics, comments and authors. Open an existing discussion with [the single-topic read](API.md#topic).
