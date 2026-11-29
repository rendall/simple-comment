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

Auth is the endpoint for the authentication and identification scheme. A user submits their username and password to the auth endpoint, and receives a JSON Web Token (JWT) that authenticates them as that user for other CRUD operations

## `/verify`

Verifies a JWT supplied in the session cookie or as an HTTP Bearer token. If both are present, the cookie takes precedence.

- `200`: Returns the verified JWT claims, including the user ID and expiration time.
- `400`: The token is malformed or invalid.
- `401`: No authentication token was supplied.
- `403`: The token has expired.
- `500`: Internal server error.
