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

Use an independent name or a path starting with `/`.

- Names accept lowercase and uncased Unicode letters, decimal digits and hyphens. Combining marks may follow letters or digits. For example, `kevät-juhla` and `京都` are valid. Only title-derived suggestions are lowercased and normalized to NFC. The service compares supplied identifiers exactly, so composed and decomposed spellings can select different conversations.
- Paths exclude `?`, `#`, backslashes and control characters. Case, trailing slashes, spaces and percent escapes are significant.

Connect and the standard widget derive the default identifier from the browser pathname. They restore non-ASCII characters from valid UTF-8 escapes, except whitespace and controls. ASCII escapes such as `%2F`, `%20` and `%25` and malformed sequences keep their spelling. For example, `/kev%C3%A4t/` in a page URL selects `/kevät/`. An identifier supplied directly through a form, the widget options or the API keeps its literal spelling.

The API rejects leading or trailing whitespace on creation or rename. Keep the original spelling, including any trailing space, when addressing an existing discussion.

`GET /topic/{discussionId}` returns both IDs and the replies visible to the viewer. Percent-encode the entire public identifier as one path segment. The server decodes it once.

| Exact discussionId        | Request                                    |
| ------------------------- | ------------------------------------------ |
| `/`                       | `GET /topic/%2F`                           |
| `winter-festival`         | `GET /topic/winter-festival`               |
| `kevät-juhla`             | `GET /topic/kev%C3%A4t-juhla`              |
| `/kevät/`                 | `GET /topic/%2Fkev%C3%A4t%2F`              |
| `/kev%C3%A4t/`            | `GET /topic/%2Fkev%25C3%25A4t%2F`          |
| `/blog/Spring Festival`   | `GET /topic/%2Fblog%2FSpring%20Festival`   |
| `/blog/Spring%20Festival` | `GET /topic/%2Fblog%2FSpring%2520Festival` |

An invalid identifier or malformed outer encoding returns 400. Extra path segments or an unknown discussion return 404. `GET /topic` lists topics. Service Home uses [discussion summaries](topic-browser.md) from `GET /topic?view=summary` for sorting, pagination and search by title or public `discussionId`. Both lists include both IDs. Only the summary view includes `commentCount`, the total number of published comments and replies at every depth.

Active administrators and the owner use the current public path for `PUT` and `DELETE`. To edit the title or lock, send `title`, `isLocked` (`true` or `false`), or both in the `PUT` body. A rename uses a separate pair of fields. Both forms return 204 on success and reject `id` and `discussionId` in the body.

### Change a discussion identifier

Service Home trims surrounding whitespace from the proposed identifier before validating or saving it. If that leaves the current identifier, it sends no request. The API returns 400 for leading or trailing whitespace in the decoded `newDiscussionId`. Spaces inside a path and literal escapes such as `%20` remain significant.

Send `PUT /topic/{discussionId}` with the current public identifier encoded as one segment. Send exactly two fields in a `text/plain` body. Use the root’s permanent `id` from the selected discussion as `expectedId` and a valid name or path as `newDiscussionId`. Encode each value separately. For example, to move `/blog/a%2Fb/` to `/events/a%2Fb/`, send `PUT /topic/%2Fblog%2Fa%252Fb%2F` with this body.

```text
newDiscussionId=%2Fevents%2Fa%252Fb%2F&expectedId=VWvscAzMyN19H_HO
```

Only the root’s public identifier changes. The permanent ID, replies and settings stay intact. A missing or mismatched source returns 404, even if another discussion has claimed the old path. An occupied destination returns 409 and leaves both discussions unchanged. Malformed, duplicate, incomplete or mixed rename fields return 400.

Update any embed that explicitly selects the old identifier. On a subsequent visit, a page still selecting the old identifier may create an empty discussion if first visits allow it. Readers with a page already open can still submit permitted comments and replies using the permanent IDs they loaded.

### Create a discussion

Send `POST /topic` with a `text/plain` body. Encode each field separately, including any literal `+`, `&`, `=` or `%` in a value. For example, this creates the last discussion in the table.

```text
discussionId=%2Fblog%2FSpring%2520Festival&title=Spring%20%26%20Summer&isLocked=false
```

The server assigns `id`. Repeated fields or a supplied `id` return 400. Success returns 201 with a text message. Read the discussion by `discussionId` to obtain the permanent ID. An occupied identifier returns 409 and leaves the existing discussion unchanged.

Use `POST /topic?manual=true` with a nonblank title to prepare an unlocked discussion. Only active administrators and the owner can use this form, even when ordinary first visits are allowed. Both creation forms return 400 for surrounding whitespace in the decoded `discussionId` and 409 for an occupied identifier. See [discussion creation](create-discussion.md).

Administrators and the owner may also create directly through `POST /topic`. The first-visit form defaults to an empty title and an unlocked discussion. When `canFirstVisitCreateTopic` is disabled, anonymous callers receive 401 and authenticated non-administrators receive 403.

With first visits enabled, every non-administrator, including an anonymous or Bearer-only caller, needs trusted same-origin or configured origin evidence. A valid trusted Origin suffices by default. If Origin is absent a valid Referer can establish the source. Conflicting origins, repeated or malformed referrers and insufficient source evidence return 403. When `TOPIC_CREATION_ALLOWED_PAGES` is set, a matching Referer is also required. Origin-only referrers cannot satisfy a path rule. Neither an explicit discussion identifier nor request body fields override these checks. Existing discussions keep their ordinary permissions. See [policy](POLICY.md) and [page matching](CONFIGURATION.md#allowed-origins-and-new-discussions).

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

## `/website-access`

An active administrator or owner can check one website with `POST /website-access`. Send its serialized HTTP or HTTPS origin as the entire `text/plain` body, for example `https://blog.example.org:8443`. Omit the path, query and fragment. The POST keeps this address out of the request URL. It never visits the website or changes a setting. Cookie requests require a trusted caller independently of the website being checked.

The service returns `200` with `{"allowed":true}` for its own origin or a credentialed [website match](CONFIGURATION.md#allowed-origins-and-new-discussions). Other valid origins return `200` with `{"allowed":false}`. A public `*` alone grants no website trust. The answer applies to the deployment handling the request. Sign-in, page rules for first visits and whether the widget is installed are separate questions.

Invalid origins return 400. Missing or inactive authentication returns 401. Insufficient privileges or an untrusted cookie request return 403. An error is inconclusive. The service never returns its list of websites. Responses use `Cache-Control: private, no-store`.

## `/verify`

Verifies a JWT supplied in the active session cookie or as an HTTP Bearer token. If both are present, the active cookie takes precedence. Verification requires an active account and responses carry `Cache-Control: no-store`.

- `200` returns the verified JWT claims, including the user ID and expiration time.
- `400` means the Bearer token is malformed or invalid.
- `401` means there is no usable session or the account is missing or deleted.
- `403` means the Bearer token has expired.
- `500` means a service error such as a failed account lookup.

After deletion, protected requests return `401` for the former session. Public operations continue according to the site's anonymous participation policy.
