# API

The API specification is described by the file [simple-comment-openapi3.json](../src/schema/simple-comment-openapi3.json) in Open API 3 format and is designed to be interchangeable with any backend, frontend and identification system

This is an overview of the _Simple Comment API_ endpoints

## `/comment`

A `comment` is text that a user posts in reply to either another `comment` or a `topic`, and presenting these replies is the sole reason this project exists!

The comment endpoint is for the creation, reading, updating and deleting (CRUD) of individual comments. All comments must have a parent, that is, something it replies to, whether a `topic` or `comment`

## `/topic`

A topic is a root comment that groups a discussion and has no parent. By default, the first-visit creation policy allows anonymous visitors and non-admin users to create topics with an allowed `Referer`. If `canFirstVisitCreateTopic` is disabled, only authenticated administrators can create topics. See the [policy guide](POLICY.md).

The `/topic` endpoint handles CRUD for these root comments. `GET /topic` lists topics. `GET /topic/{topicId}` returns the discussion and replies visible to the requesting viewer.

## `/user`

By default, comments can be posted by anonymous users, but _Simple Comment_ does have a minimal identification scheme so that commenters who choose to do so can have control over their comments after the are posted, according to policy

## `/auth`

`POST /auth` uses HTTP Basic authentication. Registered users supply their user ID or email and password. Returning guests supply their saved guest ID and challenge. A successful response returns `200 OK` and sets the active session cookie. `DELETE /auth` returns `202 Accepted` and expires that cookie in its current browser scope. Previously issued JWTs remain valid until expiry or signing-key rotation.

Both operations accept the API’s own origin or exact trusted embed origins in either cookie mode. They require trusted request provenance, including when the client sends no session cookie. A tool using a cookie jar can send the API's exact origin in `Origin`. The origin consists of the scheme, hostname, and any non-default port. Requests without trusted evidence receive `403 Forbidden`. [Origin configuration](CONFIGURATION.md#allowed-origins-and-new-discussions)

## Session cookies

Each installation selects one host-only `HttpOnly` cookie with `Path=/`. The default `simple_comment_token` uses `SameSite=Strict` and adds `Secure` on HTTPS. With `PARTITIONED_COOKIES=true`, `__Host-simple_comment_partitioned_token` uses `SameSite=None`, `Secure`, and `Partitioned`. Session issuance, verification, resource requests, and logout use the active name. Partitioned logout applies to the current top-level site.

## `/gauth`

`POST /gauth` starts a guest session when guest accounts are enabled. The default response to a trusted request returns `200 OK` and sets the HttpOnly session cookie. `GET` and `HEAD` return `405 Method Not Allowed`. The API returns `403 Forbidden` when policy disables new guest accounts or the request fails the origin check.

Supply a nonempty `token` query value, as in `POST /gauth?token=true`, to receive the new guest JWT as plain text with no session cookie. A tool can omit provenance headers in this mode. When supplied, those headers must satisfy the trusted-origin check. Send the JWT as an HTTP Bearer token on subsequent API requests. [Guest authentication flow](GUEST_AUTHENTICATION_FLOW.md)

## `/verify`

Verifies a JWT supplied in the active session cookie or as an HTTP Bearer token. If both are present, the active cookie takes precedence.

- `200`: Returns the verified JWT claims, including the user ID and expiration time.
- `400` means the Bearer token is malformed or invalid.
- `401` means no credentials were supplied or the active session cookie is unusable.
- `403` means the Bearer token has expired.
- `500` means an internal server error.
