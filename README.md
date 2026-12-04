<a href="https://simple-comment.netlify.app"><img src="docs/simple-comment-logo.svg" alt="Simple Comment logo" height="72"></a>

# Simple Comment

**Your community. Your website. Your data.**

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
- **Free as in beer.** Simple Comment costs nothing to use. The recommended hosting and database providers offer free plans that may be enough for a small installation.

## Features

|                                               | Feature                             | What it offers                                                                                          |
| :-------------------------------------------: | ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
|        ![](docs/images/icons/plug.svg)        | Flexible integration                | Add Simple Comment to a website you control, subject to the hosting requirements below.                 |
|  ![](docs/images/icons/messages-square.svg)   | Threaded discussions                | Nested replies, comment editing and deletion.                                                           |
|       ![](docs/images/icons/shield.svg)       | Privacy-conscious design            | Your users' data stays with you, not with an opaque third-party service.                                |
|       ![](docs/images/icons/house.svg)        | Self-hosted                         | Run your own independent installation. Choose your own hosting and database providers.                  |
|      ![](docs/images/icons/database.svg)      | Data ownership                      | Direct access to your user and comment data, with the freedom to query, export, back up and migrate it. |
|  ![](docs/images/icons/cloud-lightning.svg)   | Serverless architecture             | No traditional application server to maintain.                                                          |
|       ![](docs/images/icons/wallet.svg)       | Free-tier deployment                | Small installations may fit within the providers' free plans.                                           |
|      ![](docs/images/icons/code-xml.svg)      | Open source (AGPLv3)                | Inspect, modify and freely use the software.                                                            |
|     ![](docs/images/icons/lock-open.svg)      | No vendor lock-in                   | Change hosting providers or move your installation without losing your community.                       |
| ![](docs/images/icons/sliders-horizontal.svg) | Configurable participation policies | Decide who can read, register and participate.                                                          |
|    ![](docs/images/icons/shield-check.svg)    | Human moderation                    | Manually review, hide, approve and remove comments directly in discussions.                             |
|        ![](docs/images/icons/link.svg)        | Link moderation                     | Automatically hold comments for review if they contain links.                                           |
|       ![](docs/images/icons/funnel.svg)       | Custom moderation filters           | Automatically hold comments for review if they contain words or phrases you specify.                    |
|     ![](docs/images/icons/user-round.svg)     | Guest participation                 | Optionally let readers comment without registering.                                                     |
|       ![](docs/images/icons/users.svg)        | Registered accounts                 | Give regular contributors a persistent identity and control over their own comments.                    |
|      ![](docs/images/icons/contact.svg)       | User account management             | Let registered users manage their own profiles, data, and participation.                                |
|      ![](docs/images/icons/feather.svg)       | Lightweight frontend                | Minimize the overhead imposed on your host website.                                                     |
|     ![](docs/images/icons/file-json.svg)      | OpenAPI 3 specification             | Integrate with the well documented REST API to develop your own alternative frontends and backends.     |
|      ![](docs/images/icons/palette.svg)       | Full customizability                | Adapt the appearance, functionality and behavior to suit your website.                                  |
|      ![](docs/images/icons/pilcrow.svg)       | Markdown formatting                 | Format comments with emphasis, lists, quotations, inline code, visible links and Unicode emoji.         |
|        ![](docs/images/icons/mail.svg)        | Email notifications                 | Optionally receive notifications about new comments and edits through Resend or SendGrid.               |
|     ![](docs/images/icons/smartphone.svg)     | Responsive layout                   | Accommodate mobile and desktop readers.                                                                 |

### A closer look

| Joining the conversation                                                                            | Formatting comments                                                                                         |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| <img src="docs/images/posting.svg" alt="Illustration of a visitor composing a comment" width="340"> | <img src="docs/images/formatting.svg" alt="Illustration of a comment with Markdown formatting" width="340"> |

| Moderating a discussion                                                                                        | On mobile                                                                                            |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| <img src="docs/images/moderation.svg" alt="Illustration of a held comment and moderation actions" width="340"> | <img src="docs/images/mobile.svg" alt="Illustration of a discussion on a mobile device" width="340"> |

Explore the [live demo](https://simple-comment.netlify.app/) yourself.

## Road to 1.0

Simple Comment is approaching its first stable release. Until then, breaking changes are possible.

If you are interested in adopting Simple Comment before 1.0, please get in touch. We'd be happy to help ameliorate any breaking changes.

### Roadmap

| Requirement                                                                                                   | Status                                   |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| [#388](https://github.com/rendall/simple-comment/issues/388) — Reliable cross-site authentication and support | ☑ Implemented · hosted rehearsal pending |
| [#299](https://github.com/rendall/simple-comment/issues/299) — Session integrity                              | ☑ Implemented                            |
| [#213](https://github.com/rendall/simple-comment/issues/213) — Guest identity recovery and logout             | ☑ Implemented                            |
| End-to-end installation rehearsal                                                                             | ☐ Outstanding                            |
| Final security and release-readiness review                                                                   | ☐ Outstanding                            |
| Comment moderation                                                                                            | ☑ Implemented                            |
| Automatic holds for links and objectionable words                                                             | ☑ Implemented                            |
| Comment notifications                                                                                         | ☑ Implemented                            |

## Getting started

The [installation guide](docs/INSTALLATION.md) walks you through setting up your own independent installation with GitHub, Netlify and MongoDB Atlas. You will need accounts with those services, a computer where you can install Git, Node.js and Yarn, and a website where you can add HTML and publish widget files.

**Check your hosting first.** For the recommended installation, you must be able to give Simple Comment a subdomain of your website's own domain, or publish your website and Simple Comment from the same Netlify project. Two separate `netlify.app` projects do not meet that requirement. This avoids dependence on third-party cookies. See [Before you install](docs/INSTALLATION.md#before-you-install) before creating accounts or provisioning services.

1. Fork this repository and prepare your local tools.
2. Create and initialize your MongoDB Atlas database.
3. Configure and deploy your comment service on Netlify. Sign in and post on your own demonstration page to confirm it works.
4. Connect your website and add the widget to a test page.
5. Verify the installation before adding it to your other pages.

Once your installation is configured, include the widget's stylesheet, container, and JavaScript module on your page:

```html
<link rel="stylesheet" href="/css/simple-comment-style.css" />
<div id="simple-comment"></div>
<script type="module" src="/js/simple-comment.js"></script>
```

These paths assume that the generated frontend assets are available on your website. Keep the module's supporting files from the same build alongside it. See the [installation guide](docs/INSTALLATION.md#embed-the-widget) for asset placement and the appropriate API settings for your hosting arrangement. You can customize the appearance with your own CSS.

**Hosting costs:** Simple Comment is free software. Netlify and MongoDB Atlas offer free plans that may be sufficient for smaller sites. Storage, traffic, backups and optional email have limits and may incur costs; a service may pause when its allowance is exhausted. Check the [provider limits in the installation guide](docs/INSTALLATION.md#before-you-install).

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

### Install and operate

| Guide                                                  | Description                                                                           |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| [Installation](docs/INSTALLATION.md)                   | The first-time installation journey, from prerequisites to a working comment section. |
| [MongoDB Atlas setup](docs/MONGODB_ATLAS.md)           | Provision your hosted database.                                                       |
| [Configuration reference](docs/CONFIGURATION.md)       | Environment variables, secrets, scopes and website/API settings.                      |
| [Troubleshooting](docs/TROUBLESHOOTING.md)             | Diagnose installation problems and report them safely.                                |
| [Maintenance](docs/MAINTENANCE.md)                     | Backups, updates, existing database upgrades and recovery.                            |
| [Installation security](docs/INSTALLATION_SECURITY.md) | Protect your credentials and data, and recover from a disclosure.                     |

### Customize and moderate

| Guide                                               | Description                                                           |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| [Moderation](docs/MODERATION.md)                    | Automatic holds, review controls, private terms and upgrade guidance. |
| [Participation and access policies](docs/POLICY.md) | Configure guest access, account permissions and comment length.       |
| [Styling](docs/STYLING.md)                          | Customize the widget with ordinary CSS.                               |
| [Email notifications](docs/NOTIFICATIONS.md)        | Optionally configure Resend or SendGrid.                              |
| [Comment formatting](docs/FORMATTING.md)            | Supported Markdown syntax and rendering behavior.                     |

### Develop and contribute

| Guide                                    | Description                                                       |
| ---------------------------------------- | ----------------------------------------------------------------- |
| [API reference](docs/API.md)             | Endpoint overview and links to the API specification.             |
| [Development guide](docs/DEVELOPMENT.md) | Local development, testing and build workflows.                   |
| [Contributing](CONTRIBUTING.md)          | Reporting issues, proposing changes and submitting pull requests. |

## Reliability and development

Simple Comment is actively developed. Pull requests are validated through automated linting, formatting checks, TypeScript type checking, builds, backend tests, and frontend unit and component tests. Contributors can run the same required validation path locally with `yarn run ci:local`. Cypress browser tests are also available as a separate check.

See the [GitHub Actions validation workflow](https://github.com/rendall/simple-comment/actions/workflows/netlify-api-test.yml) and the [development guide](docs/DEVELOPMENT.md) for details.

Security-related behavior includes server-side input validation, authentication, and trusted-origin checks for session cookie changes and cookie-authenticated writes. Please report vulnerabilities privately using the contact options in the [security policy](SECURITY.md).

Before updating an existing installation, follow the [maintenance guide](docs/MAINTENANCE.md) and review the [moderation upgrade guidance](docs/MODERATION.md#upgrading-an-existing-installation). In particular, older versions do not respect moderation holds, so rolling back across the moderation release can expose unpublished comments.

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
