# API

The [OpenAPI definition](../src/schema/simple-comment-openapi3.json) describes the requests and responses. Clients should ignore additional response properties they do not recognize.

## `/configuration`

An active owner can read effective settings with `GET /configuration` or `GET /configuration?fields=allowedOrigins`. Both return 200 with a JSON object such as

```json
{
  "allowedOrigins": ["https://comments.example.org", "https://example.org:8443"]
}
```

Include the service origin, exact trusted origins with their ports and supported [hostname patterns](CONFIGURATION.md#allowed-origins-and-new-discussions). Exclude a bare public CORS `*`. Build the result from an empty object, adding only documented properties authorized for the caller. Never select environment variables by name. Other query keys return 400.

An operator can disable disclosure. Only an otherwise authorized owner receives 403 with `{"code":"configuration_read_disabled"}`. Keep topic access independent. Clients can omit the list and continue listening for a newly created discussion. A failed or disabled read says nothing about a particular website’s permission.

### Private reads

Configuration, the `webpages` selection and the `hasWebpages` filter require an active owner. Verify identity and current role on every request before reading the resource, even for an empty result. Missing, expired or inactive sessions receive 401. Wrong roles and disallowed browser contexts receive 403. A private selection protects the entire response, including ordinary fields requested with it.

Session cookies take precedence over a Bearer token. Require affirmative same-origin evidence for cookies from `Sec-Fetch-Site: same-origin`, an exact API Origin or a matching Referer origin. Reject conflicting or ambiguous sources, including cross-origin requests from trusted publishers. A native client may use an owner Bearer token without cookies or browser headers.

Keep publisher CORS off private responses, errors and preflights. Return `Cache-Control: private, no-store` and `Vary: Origin`. Clients must reject redirects on private reads. Keep configuration out of public assets.

### Selecting fields

Configuration, the paginated topic summary and topic detail accept one `fields` parameter. Use distinct, case-sensitive top-level names separated by commas. Empty, unknown, repeated, nested or whitespace-padded selections return 400. Omit `fields` for each operation’s ordinary response. Selections never grant access to restricted properties.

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

An invalid identifier or malformed outer encoding returns 400. Extra path segments or an unknown discussion return 404. `GET /topic` lists topics. Service Home uses [discussion summaries](topic-browser.md) from `GET /topic?view=summary` for sorting, pagination and search by title or public `discussionId`. Both lists include both IDs. Only the summary view includes `commentCount`, the total number of published comments and replies at every depth.

Administrators and the owner use the same public path for `PUT` and `DELETE`. A `PUT` body sets `title`, `isLocked` (`true` or `false`), or both. At least one recognized edit is required. Omitted values remain unchanged. Sending either identifier in the body returns 400. Other unknown companions are ignored.

### Webpages on discussions

`GET /topic/spring?fields=id,webpages` can return

```json
{
  "id": "ugAUIgJP6cv-oOfQ",
  "webpages": [{ "url": "https://example.org:8443/spring/", "title": "Kevät" }]
}
```

Both topic detail and [summaries](topic-browser.md) support `id,discussionId,title,isLocked,dateCreated,webpages`. Detail also supports `replies`, subject to ordinary visibility rules. Summaries support `commentCount` instead. Unpaged `GET /topic` does not support selection. Webpages require explicit owner selection even when the owner is signed in. Return `[]` for a topic with no report and at most 32 distinct addresses. Treat names as untrusted text, validate HTTP(S) links and suppress referrers.

Topic reads never create or change an association. Clients looking for a new connection can compare the [newest reported discussions](topic-browser.md#listening-for-a-new-discussion) with an initial snapshot and request detail only for a new candidate.

### Create a discussion

Send `POST /topic` with a `text/plain` body. Encode each field separately, including any literal `+`, `&`, `=` or `%` in a value. For example, this creates the last discussion in the table.

```text
discussionId=%2Fblog%2FSpring%2520Festival&title=Spring%20%26%20Summer&isLocked=false
```

The server assigns `id`. Repeated fields or a supplied `id` return 400. Success returns 201 with a text message. Read the discussion by `discussionId` to obtain the permanent ID. An occupied identifier returns 409 and leaves the existing discussion unchanged.

Use `POST /topic?manual=true` with a nonblank title to prepare an unlocked discussion. Only active administrators and the owner can use this form, even when ordinary first visits are allowed. See [discussion creation](create-discussion.md).

Administrators and the owner may also create directly through `POST /topic`. The first-visit form defaults to an empty title and an unlocked discussion. When `canFirstVisitCreateTopic` is disabled, anonymous callers receive 401 and authenticated non-administrators receive 403.

With first visits enabled, every non-administrator, including an anonymous or Bearer-only caller, needs trusted same-origin or configured origin evidence. A valid trusted Origin suffices by default. If Origin is absent a valid Referer can establish the source. Conflicting origins, repeated or malformed referrers and insufficient source evidence return 403. When `TOPIC_CREATION_ALLOWED_PAGES` is set, a matching Referer is also required. Origin-only referrers cannot satisfy a path rule. Neither an explicit discussion identifier nor request body fields override these checks. Existing discussions keep their ordinary permissions. See [policy](POLICY.md) and [page matching](CONFIGURATION.md#allowed-origins-and-new-discussions).

### Optional webpage report

When creating a discussion for a webpage, independent clients SHOULD include `webpageUrl` and `webpageTitle`. The reference widget MUST include them on automatic publisher creation within the limits below. The server MUST accept an otherwise valid and authorized request without either value. For a page on `https://example.org:8443`, a valid `text/plain` body is

```text
discussionId=spring&title=Festival&isLocked=false&webpageUrl=https%3A%2F%2Fexample.org%3A8443%2Fspring%2F&webpageTitle=Kev%C3%A4t
```

Use the browser’s serialized HTTP(S) origin and full pathname, preserving literal escapes, case and trailing slashes. Omit credentials, query and fragment. Encode each field once for transport. If the address is unsafe or exceeds 2,048 serialized bytes, omit both fields. Never shorten the link. Trim the page title and keep up to 256 Unicode characters, using the address for a blank title. The discussion title stays separate.

The server checks creation permission independently. Saving a report additionally requires one trusted Origin matching the address and a consistent Referer if present. Ignore incomplete, oversized, unsafe, mismatched and manual-mode reports. Duplicate keys and malformed encoding still return 400. Save a valid pair in the original topic insert. A report grants no privileges and proves neither ownership nor rendering. Do not fetch the page or log the report.

The widget first reads the selected discussion. Only the specific missing-topic 404 starts creation. After 201 or the known 409 creation conflict, read once more. Never replace the winner’s data or forward reports on redirects. A prepared or shared discussion works normally without a new report.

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
