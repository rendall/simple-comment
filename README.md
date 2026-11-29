<a href="https://simple-comment.netlify.app"><img src="docs/simple-comment-logo.svg" alt="Simple Comment logo" height="72"></a>

# Simple Comment

**Your website. Your community. Your data.**

Simple Comment is a free, open-source commenting system for websites and blogs. Add threaded discussions to your site without handing your visitors' comments over to a proprietary commenting platform or maintaining a traditional application server.

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Netlify Status](https://api.netlify.com/api/v1/badges/fb816766-6f5b-4dff-9c27-3f5948ac9705/deploy-status)](https://app.netlify.com/sites/simple-comment/deploys)
[![OpenAPI 3.0 Validator](https://img.shields.io/swagger/valid/3.0?label=OpenAPI%203.0&specUrl=https%3A%2F%2Fraw.githubusercontent.com%2Frendall%2Fsimple-comment%2Fmaster%2Fsrc%2Fschema%2Fsimple-comment-openapi3.json)](src/schema/simple-comment-openapi3.json)

**[Try the live demo](https://simple-comment.netlify.app/)** · [Install Simple Comment](docs/INSTALLATION.md) · [Documentation](#documentation)

Try posting a comment, replying to a discussion, or formatting a comment with Markdown in the live demo.

<p align="center">
  <img src="docs/images/discussion.svg" alt="Illustration of a discussion with nested replies" width="460">
</p>

<p align="center"><em>Threaded discussions — illustrated interface.</em></p>

## Why Simple Comment?

A comment section should be part of your website, not someone else's platform.

- **Keep control of your data.** Your installation stores comments and accounts in a MongoDB database you control. You choose where to host the software and how to operate it.
- **No server to maintain.** The default deployment uses serverless functions and a hosted database, making it a practical option even for static websites.
- **Make it your own.** Configure participation and moderation policies, customize the frontend, or build your own client against the documented API.
- **Free as in freedom.** You can inspect, modify, and run the software under its open-source license.
- **Free as in beer.** Simple Comment costs nothing, and all the services needed to run it have free tiers.

## Features

|   | Feature                       | What it offers                                                                                                                                                     |
| :---: | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| <img src="docs/images/icons/plug.svg" width="24" height="24" alt="" /> | Flexible integration          | Add Simple Comment to any website you own.                                                                                                                         |
| <img src="docs/images/icons/messages-square.svg" width="24" height="24" alt="" /> | Threaded discussions          | Nested replies, comment editing and deletion.                                                                                                                      |
| <img src="docs/images/icons/shield.svg" width="24" height="24" alt="" /> | Privacy-conscious design      | Choose your own hosting and database providers. Your users' data stays with you, not with a third-party commenting service.                                        |
| <img src="docs/images/icons/shield-check.svg" width="24" height="24" alt="" /> | Built-in moderation           | Hide, approve and remove comments directly in discussions. Automatically hold comments that contain links or questionable words or phrases until moderator review. |
| <img src="docs/images/icons/users.svg" width="24" height="24" alt="" /> | Guest and registered accounts | Let readers participate without registering, or configure access policies to suit your site.                                                                       |
| <img src="docs/images/icons/text.svg" width="24" height="24" alt="" /> | Markdown formatting           | Use markdown to emphasize, list, quote, post code, add visible links, or include Unicode emoji.                                                                    |
| <img src="docs/images/icons/mail.svg" width="24" height="24" alt="" /> | Notifications by email        | Receive usage notifications through Resend or SendGrid. No email provider is required for basic commenting.                                                        |
| <img src="docs/images/icons/code-xml.svg" width="24" height="24" alt="" /> | OpenAPI 3 specification       | Integrate with the HTTP API or develop alternative frontends and backends.                                                                                         |

### A closer look

| Joining the conversation                                                                            | Formatting comments                                                                                         |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| <img src="docs/images/posting.svg" alt="Illustration of a visitor composing a comment" width="340"> | <img src="docs/images/formatting.svg" alt="Illustration of a comment with Markdown formatting" width="340"> |

| Moderating a discussion                                                                                        | On mobile                                                                                            |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| <img src="docs/images/moderation.svg" alt="Illustration of a held comment and moderation actions" width="340"> | <img src="docs/images/mobile.svg" alt="Illustration of a discussion on a mobile device" width="340"> |

Explore the [live demo](https://simple-comment.netlify.app/) yourself.

## Getting started

The default installation uses Netlify for hosting and serverless functions, and MongoDB for persistent storage. You will need a GitHub account, a MongoDB database, a Netlify account, and a website served over HTTPS. All of these can be obtained for free, making it possible to run Simple Comment at no cost.

1. Fork this repository.
2. Set up a MongoDB database.
3. Connect your fork to Netlify and configure the required environment variables.
4. Deploy Simple Comment.
5. Add the comment widget to your website.

Once your installation is configured, include the widget's stylesheet, container, and JavaScript module on your page:

```html
<link rel="stylesheet" href="/css/simple-comment-style.css" />
<div id="simple-comment"></div>
<script type="module" src="/js/simple-comment.js"></script>
```

These paths assume that the generated frontend assets are available on your website. Keep the module's supporting files from the same build alongside it. See the [installation guide](docs/INSTALLATION.md#embed-the-widget) for asset placement, API URL configuration, and cross-origin deployments. You can customize the appearance with your own CSS.

**Hosting costs:** Simple Comment is free software. Netlify and MongoDB Atlas offer free tiers that may be sufficient for smaller sites; hosting, database and optional email costs depend on your providers and usage.

## How it works

The widget runs in the reader's browser and communicates with the Simple Comment API. Your database stores comments and accounts, while the optional email provider delivers notifications.

```mermaid
flowchart TD
    subgraph Browser["Your website — in the browser"]
        Widget["Simple Comment widget"]
    end
    Widget <-->|HTTPS / JSON| API["Simple Comment API<br/>Netlify Functions"]
    API <--> DB[("MongoDB<br/>Your database")]
    API -.-> Email["Email provider (optional)"]
```

The supplied frontend is built with Svelte and TypeScript, using Vite. The backend runs on Node.js and Netlify Functions. An [OpenAPI 3 specification](src/schema/simple-comment-openapi3.json) describes the interface between client and server.

## Is Simple Comment right for you?

Simple Comment is designed for website owners and developers who want to run their own comment section, particularly personal websites, blogs, static sites and smaller online communities.

It is not a fully managed commenting service. You are responsible for configuring your installation, managing access to your hosting and database accounts, moderating your community, and arranging backups and upgrades. If you need a point-and-click hosted service, extensive social-login integrations or a dedicated moderation dashboard, another solution may suit your needs better.

See the [alternatives survey](docs/ALTERNATIVES.md) for other approaches to website commenting.

## Documentation

| Guide                                                  | Description                                                           |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| [Installation and configuration](docs/INSTALLATION.md) | Deployment, environment variables, embedding and troubleshooting.     |
| [Styling](docs/STYLING.md)                             | Customize the widget with CSS and understand the styling approach.    |
| [MongoDB Atlas setup](docs/MONGODB_ATLAS.md)           | Set up a hosted database.                                             |
| [Moderation](docs/MODERATION.md)                       | Automatic holds, review controls, private terms and upgrade guidance. |
| [Comment formatting](docs/FORMATTING.md)               | Supported Markdown syntax and rendering behavior.                     |
| [Email notifications](docs/NOTIFICATIONS.md)           | Configure Resend or SendGrid, or leave notifications disabled.        |
| [Participation and access policies](docs/POLICY.md)    | Configure guest access, account permissions and comment length.       |
| [API reference](docs/API.md)                           | Endpoint overview and links to the API specification.                 |
| [Development guide](docs/DEVELOPMENT.md)               | Local development, testing and build workflows.                       |
| [Contributing](CONTRIBUTING.md)                        | Reporting issues, proposing changes and submitting pull requests.     |

## Reliability and development

Simple Comment is actively developed. Pull requests are validated through automated linting, formatting checks, TypeScript type checking, builds, backend tests, and frontend unit and component tests. Contributors can run the same required validation path locally with `yarn run ci:local`. Cypress browser tests are also available as a separate check.

See the [GitHub Actions validation workflow](https://github.com/rendall/simple-comment/actions/workflows/netlify-api-test.yml) and the [development guide](docs/DEVELOPMENT.md) for details.

Security-related behavior includes server-side input validation, authentication, and origin restrictions on cookie-authenticated writes. Please report vulnerabilities privately using the contact options in the [security policy](SECURITY.md).

Before updating an existing installation, review the [moderation upgrade guidance](docs/MODERATION.md#upgrading-an-existing-installation) and back up your database. In particular, older versions do not respect moderation holds, so rolling back across the moderation release can expose unpublished comments.

## Contributing

Bug reports, suggestions, documentation improvements and code contributions are welcome.

- [Open an issue or browse existing discussions](https://github.com/rendall/simple-comment/issues).
- Read the [contribution guide](CONTRIBUTING.md) for how to participate and submit changes.
- See the [development guide](docs/DEVELOPMENT.md) for local setup and validation instructions.
- Review the [contributor license agreement](CLA.md) before submitting code.

If you use Simple Comment, you are welcome to display this badge on your website:

[![Powered by Simple Comment](docs/simple-comment-badge.svg)](https://simple-comment.netlify.app/)

## License

Simple Comment is licensed under the [GNU Affero General Public License, version 3](LICENSE).
