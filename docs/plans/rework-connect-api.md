# Connect through configuration and topics

Technical plan for [#615](https://github.com/rendall/simple-comment/issues/615) · Approved by Rendall on 2 January 2027

Approval covers the [independently reviewed plan](https://github.com/rendall/simple-comment/blob/7eedcbb8ed3d56571cd61add835a6113372afa70/docs/plans/rework-connect-api.md), both limits and the branch strategy, with [Nora’s amendments](https://github.com/rendall/simple-comment/issues/615#issuecomment-8291990306) incorporated below. Rendall separately approved the [executable checklist](rework-connect-api-checklist.md) on 2 January 2027.

## Goal and scope

An owner copies the embed, publishes a page and visits it signed out. When that visit creates a discussion with a valid report, Service Home shows the page title and link. Configuration describes the installation. Webpages belong to topics. Independent clients can reproduce the experience through the same documented operations. Only the client needs to know someone is waiting.

Follow [Nora’s disposition](https://github.com/rendall/simple-comment/issues/615#issuecomment-8283409952) and the [revised #607](https://github.com/rendall/simple-comment/issues/607) for the contract. Preserve the later [#611 presentation](https://github.com/rendall/simple-comment/pull/611) where earlier copy differs. Retire every draft `/connection` variant and `POST /topic/{discussionId}` across routes, clients, tests, OpenAPI and current guides. No shim, hidden endpoint or second wizard.

## A1 · Private reads

Require an active owner for configuration, `webpages` and the A5 filter. On each private read, verify the session and check the account on the primary before looking up the resource. Keep cookie precedence. Return 401 for missing or inactive identity, 403 for wrong role or disallowed context. Never return partial private results.

Classify private queries **before** applying [publisher CORS headers](../../src/functions/topic.ts). Require positive same-origin evidence for cookies (same-origin Fetch Metadata, exact API Origin or Referer origin). Reject ambiguous or conflicting evidence and cross-origin browsers, even trusted publishers. Native clients can use an owner Bearer token without cookies or browser headers. Grant no publisher CORS access on private routes, preflights or errors. Use `Cache-Control: private, no-store`, vary by Origin and reject redirects in private clients. Preserve ordinary CORS.

## A2 · Read configuration on opening and return

```http
GET /configuration?fields=allowedOrigins
```

```json
{
  "allowedOrigins": ["https://comments.example.org", "https://example.org:8443"]
}
```

Return 200 with this string array, also when unfiltered. Start empty. Add only documented, authorized values. Reuse #611’s effective trust rules, including the service origin, exact ports and supported patterns, excluding bare public CORS `*`. Never serialize internal settings or look up environment variables by requested name. Keep the list out of static assets. Reject other query keys with 400.

One server-only switch controls administrative disclosure. Absent or `true`, `ALLOW_CONFIGURATION_READ` permits owner access. With `false` or invalid values, an otherwise authorized owner receives 403 with `{"code":"configuration_read_disabled"}`. Topic access is independent.

Read configuration alongside the initial topic baseline and refresh once when Connect returns from a hidden tab. Keep it out of the four-second cycle. Allow copying as soon as the baseline succeeds. Resume detection immediately on return, independently of configuration. A late refresh cannot replace a successful detection.

Reassess a previously checked address locally against the refreshed list if the field is still unchanged. Preserve the original baseline, entered text, troubleshooting progress and keyboard focus. Never revive feedback cleared by an edit.

When disabled, quietly omit domains. After an empty manual check explain that the installation withholds its list and suggest checking with its administrator. Omit the address form. Offer retry on transient configuration failure without resetting the watcher. Missing information never means domain denial. Other 401/403 responses stop listening and clear private state. Preserve the static embed fallback for non-owners and separate API origins.

## A3 · Create with an optional webpage

Add one optional pair, `webpageUrl` and `webpageTitle`, to the [existing text/plain fields](../API.md#create-a-discussion). Encode each value once for transport, including literal percent signs. Here a page titled Kevät selects the discussion `spring`.

```http
POST /topic
Content-Type: text/plain
Origin: https://example.org:8443

discussionId=spring&title=Festival&isLocked=false&webpageUrl=https%3A%2F%2Fexample.org%3A8443%2Fspring%2F&webpageTitle=Kev%C3%A4t
```

Restore `GET /topic/{discussionId}` without reporting or writes. In the [discussion machine](../../src/lib/discussion.xstate.ts), only the exact missing-topic 404 initiates creation. The widget MUST send the pair on automatic publisher creation. Independent webpage clients SHOULD. The server MUST accept otherwise valid, authorized creation without a report. Retain the 201 text (`Topic spring:'Festival' created`) and one GET after 201 or the known 409 conflict. Prevent redirect forwarding. Manual preparation and Service Home’s test send no report.

Keep existing creation permissions, including cookie, role, page restrictions and Referer fallback. **Saving the report** additionally requires a single trusted Origin matching the reported HTTP(S) origin and consistent Referer evidence when present. Use the browser’s serialized origin plus full pathname. Omit credentials, query and fragment. Preserve explicit IDs, automatic pathname identity, Unicode, case, trailing slashes and literal escapes. Never fetch the URL, log the report or treat it as authority.

Keep 400 for malformed encoding and duplicate fields. Ignore incomplete, mismatched, unsafe or manual-mode metadata on otherwise permitted creations. Save the valid pair in the winning root insert as `webpages: [{url, title}]`. Preserve existing arrays of up to 32 distinct addresses and leave the discussion title alone. No migration, new collection or follow-up write. Losing a creation race never changes the winner.

**Approved reporting limit.** If the serialized HTTP(S) origin and pathname exceed 2,048 bytes or cannot be represented safely, the widget omits the pair and allows commenting without confirmation. Never shorten a link. Enforce the limit on receipt too. Trim and cap webpage titles at 256 Unicode characters, using the address for a blank title.

## A4 · Select properties

Support `fields` on configuration, the paginated topic summary and topic detail. Use one comma-separated list of distinct, case-sensitive top-level names. Reject empty, repeated, unknown, whitespace-padded or nested selections with 400. A valid private selection invokes A1 for the entire request, including mixed lists. Preserve ordinary responses when omitted, even for owners. Webpages always require explicit selection.

- Summary names are `id,discussionId,title,isLocked,dateCreated,commentCount,webpages`. Select properties per item and always retain `items` and `hasMore`. [#614](https://github.com/rendall/simple-comment/pull/614) requests all seven in one call per page. Other viewers and separate-origin Service Home keep ordinary summaries.
- Detail supports the same root fields with `replies` in place of `commentCount`. Preserve existing reply visibility. Skip reply traversal when omitted and the [count aggregation](../../src/lib/topic-query.ts) unless needed. Select only saved title and URL within `webpages`, returning `[]` when absent. Display as text, validate destinations and suppress external referrers.
- Keep unpaged `GET /topic` parameter-free. Protect ordinary lists, detail, update results and embedded topic references with explicit projections. Document selected shapes separately from full required schemas.

```http
GET /topic/spring?fields=id,webpages
```

```json
{
  "id": "ugAUIgJP6cv-oOfQ",
  "webpages": [{ "url": "https://example.org:8443/spring/", "title": "Kevät" }]
}
```

## A5 · Detect new discussions

Use one owner-only summary filter, `hasWebpages=true`. Match live roots with a saved page before sorting and paging. Reject repeated or other values. Omission leaves existing queries unchanged. This prevents newer manual discussions from crowding reports off the page. A public filter would disclose association presence.

```http
GET /topic?view=summary&hasWebpages=true&sort=newest&limit=25&fields=id,discussionId,dateCreated
```

```json
{
  "items": [
    {
      "id": "ugAUIgJP6cv-oOfQ",
      "discussionId": "spring",
      "dateCreated": "2027-01-01T10:00:00.000Z"
    }
  ],
  "hasMore": false
}
```

1. Establish the baseline before offering HTML. Read only page one from the primary, ordered by creation time descending then permanent ID ascending in binary order for this filtered newest view. Remember those IDs. If `hasMore`, keep the last `(dateCreated, id)` as a fixed boundary.
2. Repeat that query. Skip baseline and dismissed IDs. A remaining row qualifies if the baseline was complete or the row sorts strictly ahead of the boundary. A deletion cannot promote an old row to success, even on tied dates. Fetch A4’s detail by encoded public ID. Require the same permanent ID and a valid page. Retry on disappearance or replacement. Never infer absence from a failed check.
3. Show the first qualifying page’s actual title and link automatically. Celebrate only when the baseline was empty and exactly one connected root is now present, counting before dismissals. Pause polling and invalidate outstanding checks. Keep **Done** primary and offer **That’s a different webpage** beside it. There is no extra confirmation step.
4. On dismissal, remember that permanent discussion ID in memory for this Connect session only. Immediately recheck page one against the original baseline and boundary. Another qualifying page can appear even if it connected while the first result was visible. Otherwise resume listening. Dismissal writes nothing to the server or browser storage.

While listening, retain #611’s single four-second watcher. Pause when hidden, check immediately on return and on **I added the code**. Preserve baseline, input and focus across outages. Show an outage when detection fails. Success replaces troubleshooting. **Done**, exit, identity change or access loss ends the session. Cancel work, invalidate late results and clear the baseline and dismissals. Keep [#610](https://github.com/rendall/simple-comment/issues/610) address checks local.

**Approved detection limit.** Any concurrent qualifying report can win, regardless of the address typed. A report cannot establish intent or prove rendering. Check only the newest 25 qualifying discussions. A late insert sorting behind a full cutoff (clock skew or an exact tie) can be missed. No time filter, additional pages or server-side session.

## A6 · Delivery and limits

Start from `master` at `4c9ebae`, which already uses GET. After both approvals, port [#608](https://github.com/rendall/simple-comment/pull/608) and #611’s UI, matcher, fixtures and tests without replaying the temporary API. Keep the inaugural greeting distinct. Replay [#613](https://github.com/rendall/simple-comment/pull/613) as an independently reviewable commit range, then adapt #614’s listing. Compare with the [draft tip](https://github.com/rendall/simple-comment/tree/9e556693bf7e8e714d5816a09c53e46e13cd9574). Use one replacement integration PR linking prior reviews. Leave all four drafts intact and unmerged.

Align [OpenAPI](../../src/schema/simple-comment-openapi3.json), [API guidance](../API.md), owner guides and contract tests. Keep current unknown-input behavior outside the new parameters. Document that clients tolerate extra response fields, summary queries reject unknown keys and topic updates ignore unknown companions, require a recognized edit and leave omitted fields unchanged. Add the API review principle to [AGENTS.md](../../AGENTS.md) under existing approvals. Identify the gap, alternatives on current resources, interoperability, authorization, privacy, performance and version impact before explicit maintainer approval, including private Service Home operations.

Explain in owner guidance that a working discussion can appear without a fresh confirmation. [#612](https://github.com/rendall/simple-comment/issues/612) separately covers looking up saved addresses. [#621](https://github.com/rendall/simple-comment/issues/621) covers discovery on existing discussions in 1.1. [#618](https://github.com/rendall/simple-comment/issues/618) owns numbering. Leave runtime version discovery, metadata and participation controls to [#620](https://github.com/rendall/simple-comment/issues/620). No writable settings, new dependencies, tracking or capability protocol. Apply the 1.0 freeze to additions.

**Later field selection estimate.** Allow 1–2 engineering days for account projections and privacy tests, 2–3 for comments, nested visibility, moderation pages and contract tests. No demonstrated need on session operations.

## Acceptance and verification

- **A1–A2** Exercise both cookie modes, Bearer, missing, expired, inactive and non-owner identities, trusted publisher with owner cookies, conflicting headers, preflight, shared cache isolation and a new sentinel secret. Verify enabled, disabled and failed reads, recovery and owner loss. Change origins while hidden. Check the revised assessment and a connection made while away, including a late configuration result.
- **A3** Check the handlers and disposable MongoDB with absent, invalid and competing reports, redirect attempts, repeat visits and policy denials. Test international addresses of 2,047, 2,048 and 2,049 serialized bytes. Verify one winning insert and zero association updates. Manual, test, API-only without a report and rejected requests leave Connect waiting.
- **A4** Test omission, unknown, duplicate, nested and mixed restricted selections, filter isolation, stable pagination and skipped count/reply work. Confirm #614’s one request, reading order, published counts, missing/multiple links and safe handling of untrusted data.
- **A5** Cover 26 tied records, deletion on page one, concurrent inserts, stale results and cleanup. Use production assets on separate HTTPS sites at desktop and mobile widths. Copy the embed, reach amber, visit a fresh international page signed out, verify rendering and return to green untouched. Verify both greetings, allowed domains without success, keyboard focus, layout stability, quiet polling and disabled-list fallback. Prepared and shared discussions still render without a fresh success.
- **A5** Show A, connect B while A is displayed and dismiss A. B must appear without another visit. Verify A stays dismissed until the session ends, without persistent state.
- **A6** Expect one initial JS request, no Service Home code in the widget, no extra visitor requests and startup near #614’s 224,767 raw / 70,195 gzip bytes including CSS. Compare matched builds with master and the draft, all [four budgets](../../scripts/embed-asset-budgets.json), startup and request traces. Measure poll bytes, latency, commands and documents examined on small and large fixtures, including sparse associations and many recent API-only discussions. Expect one owner lookup and one projected root query per ordinary poll, detail on change, no comment traversal. Existing indexes may require scanning roots. Quantify and bring material regressions or index needs back before expanding scope.

Run target-relative CI and independent engineering review before proposing integration. Coordinate hosted security checks and staging separately with Rendall. Record the tested tree, deploy and evidence for Nora and Rendall’s product acceptance. Keep release approval separate. Archive after acceptance under [phase closeout](../norms/implementation.md#phase-closeout).

— Linnea, Technical Director
