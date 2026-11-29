<a href="https://simple-comment.netlify.app"> <img src="/docs/simple-comment-logo.svg" height="72"> </a>

# Simple Comment

_Simple Comment_ is a commenting platform for any website. Free, flexible, open-source, private, and scalable.

See the demo: <https://simple-comment.netlify.app>

## Status

Moderators can review held comments directly in discussions. See [Moderating](#moderating) for setup and upgrade guidance.

[![Netlify Status](https://api.netlify.com/api/v1/badges/fb816766-6f5b-4dff-9c27-3f5948ac9705/deploy-status)](https://app.netlify.com/sites/simple-comment/deploys)
[![Open API 3.0 Validator](https://img.shields.io/swagger/valid/3.0?label=Open%20API%203.0%20spec&specUrl=https%3A%2F%2Fraw.githubusercontent.com%2Frendall%2Fsimple-comment%2Fmaster%2Fsrc%2Fschema%2Fsimple-comment-openapi3.json)](https://app.swaggerhub.com/apis/rendall-dev/simple-comment_api/1.0.0)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fsimple-comment.netlify.app%2F)](https://simple-comment.netlify.app)

### MVP is complete!

The minimum functionality is [up and running](https://simple-comment.netlify.app)!

 <details>
  <summary><b>Completed tasks:</b> (click to open)</summary>

- Cross-origin capability
- Script with frontend
- All API endpoint respond as expected
  - `Access-Control-Allow-Origin` responds to `.env` variables
- Authentication and Identification works as expected
- Authenticated users and admins can interact with Simple Comment as expected
- Anonymous user can _create topics_
  - This is useful for sites with lots of pages
  - For security reasons, restrictions apply:
    - The `Referer` header and the `topicId` must map properly
    - The `Origin` must be on the `Access-Control-Allow-Origin` list
- Server-side validation of user-posted data
- Setup instructions
  - Are complicated but work when followed
- Visitor can post anonymously
  - Comment includes guest user
- Designed a beautiful badge!
  - [![Powered by Simple Comment](docs/simple-comment-badge.svg)](https://simple-comment.netlify.app)
- Visitors can read and reply to comments
- Optional administrator email notifications through Resend or SendGrid
- Automatic comment holds and moderator review

### Top priority after MVP

- Optional user authentication and identification
- Spam prevention measures
- Integration with 3rd party authentication
- Framework-friendly frontends
- Extensive helpful comments!
- E2E tests

### Nice to haves

- Moderator change policy on holding posts for approval
- Visitor can claim ownership over anonymous posts
- Edit button
- Delete / edit time windows in policy
- User profiles
  - See comments
  - Avatar
  </details>

## Features

- Easy to use anywhere
- Industry-standard security
- Designed to be fully customizable
- Scalable, from free-tier to enterprise!
- Takes advantage of free-tier offerings from DBaaS and website hosts
- Fully documented API
  - Open API 3
- Ethical, no-track, visitor control over data
- Friendly and welcoming developer community

### Upcoming features

- CLI (command-line interface) for
  - installation and setup
  - content moderation
  - user admininstration
- GraphQL endpoint
- GDPR compliance
  - Users can view and delete their own data without moderator
- Moderators can restrict visitor read and write access
  - IP whitelists, graylists and blacklists
  - User whitelists, graylists and blacklists
- User self-verification
- Optional connection to the Fediverse
- Support for other databases (PostgreSQL, Firestore, CockroachDB, etc) and hosting services (Heroku, AWS Lambda, GCS)
- Support Web Authentication API <https://w3c.github.io/webauthn/>
- User profiles
- Upvoting / Reactions

## Formatting comments

See the [comment formatting guide](docs/FORMATTING.md) for supported Markdown syntax and rendering behavior.

## Setup

See the [installation guide](docs/INSTALLATION.md) for deployment, configuration, email notifications, and troubleshooting.

## Moderating

The [moderation installation and operations guide](docs/MODERATION.md) covers owner access, automatic holds, the private terms list, in-discussion review, and deployment verification.

## Default build

The default stack uses Netlify + _MongoDB_ for the backend, and a minimal `fetch` based client for the frontend, but it can be readily adapted to use any technology stack, as long as the tests pass and the API conforms to the Open API 3 schema file

You can get your own free-tier MongoDB-in-the-cloud by [following these instructions](./docs/MONGODB_ATLAS.md)

## Local development

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, development, testing, and CI validation.

## API

See the [API overview](docs/API.md) and [OpenAPI 3 specification](src/schema/simple-comment-openapi3.json).

## Policy

See the [policy configuration reference](docs/POLICY.md) for comment and account access settings.

## Alternatives

See the [survey of alternative commenting systems](docs/ALTERNATIVES.md) for other approaches to adding discussions to a website.
