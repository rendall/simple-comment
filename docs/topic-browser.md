# Browse discussion summaries

Choose **View discussions** in Service Home. As the owner using the service on the same origin as its API, you’ll see saved webpage titles and links under each discussion title. Select a link to open the page in a new tab or select the discussion title to read the conversation. These addresses can outlast the webpage or its comment section.

Service Home calls `GET /topic?view=summary`. To include links in that same request, the owner view adds `fields=id,discussionId,title,isLocked,dateCreated,commentCount,webpages`. Other viewers and separately hosted frontends use ordinary summaries. The unqualified `GET /topic` still returns the original array. The ordinary summary view uses the same access policy. When `canPublicReadDiscussion` is false, an active account is required. Responses are private and marked `no-store`.

| Parameter     | Meaning                                                                                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `view`        | Required for paged results. Use `summary`.                                                                                                                                             |
| `q`           | Optional case-insensitive literal substring of a title or public `discussionId`. Surrounding whitespace is trimmed. At most 100 UTF-16 code units before trimming. NUL is unsupported. |
| `sort`        | `newest` (default) or `oldest` by creation time, or `title` for A–Z with English, case-insensitive collation.                                                                          |
| `page`        | A decimal integer from 1 through 10,000. Defaults to 1.                                                                                                                                |
| `limit`       | A decimal integer from 1 through 50. Defaults to 25.                                                                                                                                   |
| `fields`      | Optional [field selection](API.md#selecting-fields) per item. Always retain `items` and `hasMore`. Selecting `webpages` requires [owner access](API.md#private-reads).                 |
| `hasWebpages` | Optional. Only `true` is supported. Requires owner access even if `webpages` is omitted. Filter before pagination.                                                                     |

Send query parameters once, with values URL-encoded. Invalid, repeated or unknown parameters return HTTP 400. Ordinary title and date ties sort by ascending `discussionId`, then internal record identity. A later request reads the current data. Adding or removing topics can move results between numbered pages.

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

By default each summary includes `commentCount`, a nonnegative integer. It counts published comments and replies at every depth. The discussion itself, deleted comments and comments awaiting review contribute nothing. A parent with two published replies counts as three. Hiding or deleting the parent leaves two. Every viewer gets the same count, including moderators.

Counts update on the next list request. Returning to a saved list with the browser’s Back button preserves the previous results.

A missing title is returned as an empty string. `hasMore` indicates that another matching topic exists. Narrow the search when the page limit is reached. The list excludes deleted topics, comments and authors. Open an existing discussion with [the single-topic read](API.md#topic).

## Listening for a new discussion

When Connect opens, it takes a snapshot with `GET /topic?view=summary&hasWebpages=true&sort=newest&limit=25&fields=id,discussionId,dateCreated`. This view orders new discussions first, breaking ties by permanent `id` in ascending binary order. Omitting `commentCount` avoids counting replies. Search still matches only the discussion title and public identifier.

Connect checks the first page every four seconds while visible and listening. It checks immediately on return and on **I added the code**. Configuration refreshes separately on opening and return. A candidate must have a new permanent ID. If the snapshot had more pages, the candidate must also sort ahead of the snapshot’s last entry. This avoids mistaking an older record for a new one after a deletion.

Read the candidate by encoded public identifier with `fields=id,webpages`. Check its permanent ID and link before showing a result. A failed read gives no confirmation. An unrelated first visit can appear, and a late insert beyond the first-page boundary can be missed. **That’s a different webpage** dismisses that ID for the current session and rechecks immediately against the original snapshot. It leaves every discussion unchanged.
