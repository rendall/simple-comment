# API

The API specification is described by the file [simple-comment-openapi3.json](../src/schema/simple-comment-openapi3.json) in Open API 3 format and is designed to be interchangeable with any backend, frontend and identification system

This is an overview of the _Simple Comment API_ endpoints

## `/comment`

Use `POST /comment/{commentId}` with the immediate parent’s permanent `id` and a plain-text body for both comments and replies. The saved comment records that value as `parentId` and receives its own `id`.

| To post                 | Use                                              | Example                          |
| ----------------------- | ------------------------------------------------ | -------------------------------- |
| A top-level comment     | The root’s `id` from `GET /topic/{discussionId}` | `POST /comment/VWvscAzMyN19HcHO` |
| A reply to that comment | The saved comment’s `id`                         | `POST /comment/Km7pQ2nRx8Ld4sZa` |

Use the comment’s own permanent `id` to read, edit, delete, hold or approve it. The moderation actions are literal route segments, as in `POST /comment/Km7pQ2nRx8Ld4sZa/hold`.

For a cross-discussion review queue, active moderators, administrators and the owner can request `GET /comment?held=automatic`. Choose `manual` or `all` for the other filters. A resolved `topic` includes `id`, `discussionId` and `title`. Unavailable context returns `topic: null`. Follow the [held comments contract](held-comments.md) for ordering and continuation. This private read never approves or changes a comment.

## `/topic`

A topic is the root of a discussion. It has a public `discussionId` and a permanent `id`. A public identifier can equal another record’s permanent ID. Each operation looks up only its designated field.

Choose a name made of lowercase ASCII letters, digits and hyphens, or a path starting with `/`. Paths exclude `?`, `#`, backslashes and control characters. Case, trailing slashes, spaces and percent escapes are significant. To match a page, use its exact `window.location.pathname`.

`GET /topic/{discussionId}` returns both IDs and the replies visible to the viewer. Percent-encode the entire public identifier as one path segment. The server decodes it once.

| Exact discussionId        | Request                                    |
| ------------------------- | ------------------------------------------ |
| `/`                       | `GET /topic/%2F`                           |
| `winter-festival`         | `GET /topic/winter-festival`               |
| `/blog/Spring Festival`   | `GET /topic/%2Fblog%2FSpring%20Festival`   |
| `/blog/Spring%20Festival` | `GET /topic/%2Fblog%2FSpring%2520Festival` |

An invalid identifier or malformed outer encoding returns 400. Extra path segments or an unknown discussion return 404. `GET /topic` lists topics. `GET /topic?view=summary` provides [discussion summaries](topic-browser.md) with sorting, pagination and search by title or public `discussionId`. Neither topic list exposes saved webpages. Service Home uses the [private summary view](#connection) to show them to the owner. Both lists include both IDs. Only the summary view includes `commentCount`, the total number of published comments and replies at every depth.

Administrators and the owner use the same public path for `PUT` and `DELETE`. A `PUT` body sets `title`, `isLocked` (`true` or `false`), or both. Sending either identifier in the body returns 400.

### Create a discussion

Send `POST /topic` with a `text/plain` body. Encode each field separately, including any literal `+`, `&`, `=` or `%` in a value. For example, this creates the last discussion in the table.

```text
discussionId=%2Fblog%2FSpring%2520Festival&title=Spring%20%26%20Summer&isLocked=false
```

The server assigns `id`. Repeated fields or a supplied `id` return 400. Success returns 201 with a text message. Read the discussion by `discussionId` to obtain the permanent ID. An occupied identifier returns 409 and leaves the existing discussion unchanged.

Use `POST /topic?manual=true` with a nonblank title to prepare an unlocked discussion. Only active administrators and the owner can use this form, even when ordinary first visits are allowed. See [discussion creation](create-discussion.md).

Administrators and the owner may also create directly through `POST /topic`. The first-visit form defaults to an empty title and an unlocked discussion. When `canFirstVisitCreateTopic` is disabled, anonymous callers receive 401 and authenticated non-administrators receive 403.

With first visits enabled, every non-administrator, including an anonymous or Bearer-only caller, needs trusted same-origin or configured origin evidence. A valid trusted Origin suffices by default. If Origin is absent a valid Referer can establish the source. Conflicting origins, repeated or malformed referrers and insufficient source evidence return 403. When `TOPIC_CREATION_ALLOWED_PAGES` is set, a matching Referer is also required. Origin-only referrers cannot satisfy a path rule. Neither an explicit discussion identifier nor request body fields override these checks. Existing discussions keep their ordinary permissions. See [policy](POLICY.md) and [page matching](CONFIGURATION.md#allowed-origins-and-new-discussions).

### Introducing a webpage

The embedded widget uses `POST /topic/{discussionId}` in place of its discussion GET. It sends a JSON string as `text/plain` with no custom headers. For example, a page could introduce itself with the following body.

```json
{
  "url": "https://blog.example.org/spring/",
  "title": "Spring Festival"
}
```

The URL contains the serialized HTTP(S) origin and pathname. The widget omits credentials, query and fragment. The discussion ID in the route still follows the ordinary rules, including explicit selection. Only a permitted, successful discussion read can append a page. An unknown discussion still returns 404. First-visit creation remains a separate `POST /topic` with its existing policy. A subsequent successful read can introduce the new page. Without permission to create a missing discussion, there is nothing to confirm.

The server requires a single trusted Origin matching the URL. A conflicting Referer prevents association. Page rules governing creation still use actual request headers. Invalid or oversized reports are ignored and the normal read and cookie protections still apply. The response has the same public shape as GET. Neither a URL nor a title grants any privilege.

A discussion retains up to 32 distinct URLs in `webpages`. Each entry keeps only the canonical URL (at most 2,048 serialized bytes) and the first reported title (up to 256 Unicode characters, with an address fallback). A new page never overwrites the discussion title. Repeat visits leave the stored entry alone. At capacity, existing pages remain and additional pages can still display comments.

## `/connection`

Only the active owner can read these private, uncached responses. Serve Service Home and this endpoint on the same origin. Publisher origins have no CORS access to this endpoint.

- `GET /connection` returns `origins` and `counts`. Each count has a permanent discussion `id` and the number of saved webpages, excluding discussions with none.
- `GET /connection?view=summary` accepts the same [paging, search and sort parameters](topic-browser.md) as the topic summary. It adds `webpages` to each item, in the order the installation saved them. A discussion with no saved pages returns `webpages: []`. Do not combine this view with `id` or `index`.
- `GET /connection?id=VWvscAzMyN19HcHO&index=0` returns one saved URL and title. Supply both the permanent ID and a zero-based index. An invalid selection returns 400 and a missing entry returns 404. Missing sessions return 401 and non-owners receive 403.

Service Home takes a baseline before showing the snippet. An increase from N entries means index N is new, even if the discussion already existed. A manually created discussion alone, a repeat visit, and the Service Home installation test cannot trigger confirmation. The panel checks every four seconds while visible and waiting, on return and on request. With simultaneous introductions it can show any new page. The owner should check the link. A report indicates that the service returned a discussion, without establishing ownership or verifying the browser’s rendering.

## `/user`

Use `POST /user` to register a regular account. Anonymous registration follows the site policy. Use [`POST /gauth`](#gauth) to create a guest account. Profile reads expose private fields only to an active account with the applicable access.

A display name that matches the site's private moderation terms returns `400` with the plain-text message `Please choose another display name.` This applies to signup and to a rename submitted through `PUT /user/{userId}`. A rejected rename preserves the existing profile. [Private moderation terms](MODERATION.md#configure-the-private-terms-list)

## `/auth`

`POST /auth` uses HTTP Basic authentication. Registered users supply their user ID or email and password. Returning guests supply their saved guest ID and challenge. The first successful sign-in with the configured owner credentials creates the owner account before issuing the session. A successful response returns `200 OK` and sets the active session cookie.

`DELETE /auth` returns `202 Accepted` and expires that cookie in its current browser scope. Previously issued JWTs can still authenticate while the account is active and the tokens pass expiry and signing-key checks.

Both operations accept the API’s own origin or trusted exact and bounded embed origins in either cookie mode. They require trusted request provenance, including when the client sends no session cookie. A tool using a cookie jar can send the API's exact origin in `Origin`. The origin consists of the scheme, hostname, and any non-default port. Requests without trusted evidence receive `403 Forbidden`. [Origin configuration](CONFIGURATION.md#allowed-origins-and-new-discussions)

### Browser origin checks

CORS preflights and actual responses vary by Origin, including errors. A configured exact or bounded match gets its concrete origin and credentials permission. This takes precedence over a literal `*`, which grants only public CORS for other valid origins. A permitted client can read a signed-out `GET /verify` 401. Preflight requires no session.

The API checks provenance separately. Invalid or repeated Origin values fail before fallback. Same-origin browser evidence works through a local proxy. Otherwise the server compares Origin with its own address or configured clients, falling back to Referer only when Origin is absent. These checks do not replace account authorization.

## Session cookies

Each installation selects one host-only `HttpOnly` cookie with `Path=/`. The default `simple_comment_token` uses `SameSite=Strict` and adds `Secure` on HTTPS. With `PARTITIONED_COOKIES=true`, `__Host-simple_comment_partitioned_token` uses `SameSite=None`, `Secure`, and `Partitioned`. Session issuance, verification, resource requests, and logout use the active name. Partitioned logout applies to the current top-level site.

## `/gauth`

`POST /gauth` creates a guest account and starts its session. Send `name` and `email` as percent-encoded form fields in a `text/plain` body, for example `name=Guest%20Example&email=guest%40example.com`. The server allocates the guest ID. A successful trusted request returns `200` with the account `id` in a JSON body and sets the active HttpOnly session cookie.

Both `isGuestAccountAllowed` and `canGuestCreateUser` must allow new guest accounts. A missing or invalid guest profile gives `400`, a policy or provenance rejection gives `403`, and an ID conflict gives `409`. `GET` and `HEAD` return `405 Method Not Allowed`.

A name that matches the site's private terms returns `400` with `Please choose another display name.` An accepted name is required for account creation and session issuance in either response mode.

Supply a nonempty `token` query value, as in `POST /gauth?token=true`, to receive the new guest JWT as plain text with no session cookie. A tool can omit provenance headers in this mode. When supplied, those headers must satisfy the trusted-origin check. Send the JWT as an HTTP Bearer token on subsequent API requests. [Guest authentication flow](GUEST_AUTHENTICATION_FLOW.md)

## `/verify`

Verifies a JWT supplied in the active session cookie or as an HTTP Bearer token. If both are present, the active cookie takes precedence. Verification requires an active account and responses carry `Cache-Control: no-store`.

- `200` returns the verified JWT claims, including the user ID and expiration time.
- `400` means the Bearer token is malformed or invalid.
- `401` means there is no usable session or the account is missing or deleted.
- `403` means the Bearer token has expired.
- `500` means a service error such as a failed account lookup.

After deletion, protected requests return `401` for the former session. Public operations continue according to the site's anonymous participation policy.
