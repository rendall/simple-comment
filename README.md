<a href="https://simple-comment.netlify.app"><img src="docs/simple-comment-logo.svg" alt="Simple Comment logo" height="72"></a>

# Simple Comment

**Your community. Your website. Your data.**

Simple Comment is a free, open-source commenting platform for websites and online communities. Give your readers a place to ask questions, exchange ideas and get to know one another — without handing their conversations over to someone else's platform.

Run your own independent comment service, store comments and accounts in a database you control, and make the discussion feel at home on your website. Get started in your browser, with hosting options ranging from free plans to scalable commercial infrastructure.

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Netlify Status](https://api.netlify.com/api/v1/badges/fb816766-6f5b-4dff-9c27-3f5948ac9705/deploy-status)](https://app.netlify.com/sites/simple-comment/deploys)
[![OpenAPI 3.0 Validator](https://img.shields.io/swagger/valid/3.0?label=OpenAPI%203.0&specUrl=https%3A%2F%2Fraw.githubusercontent.com%2Frendall%2Fsimple-comment%2Fmaster%2Fsrc%2Fschema%2Fsimple-comment-openapi3.json)](src/schema/simple-comment-openapi3.json)

**[Try the live demo](https://simple-comment.netlify.app/)** · **[Install Simple Comment](docs/INSTALLATION.md)** · [Documentation](#documentation)

Try posting a comment, replying to a discussion, or formatting a comment with Markdown in the live demo.

<p align="center">
  <img src="docs/images/discussion.svg" alt="Illustration of a discussion with nested replies" width="460">
</p>

<p align="center"><em>Threaded discussions — illustrated interface.</em></p>

## Why Simple Comment?

With Simple Comment, your website can be a place where people meet, share their experiences and build relationships. Whether you run a personal blog, an independent publication, a community project or a business, you can build a community on your own terms.

Simple Comment is:

- **Under your control.** Your installation stores comments and accounts in a MongoDB database you control. You decide how to host and operate your comment service.
- **Easy to install and run.** Set up Simple Comment in your web browser. The recommended deployment uses serverless functions and a hosted database, so there is no traditional application server to maintain.
- **Adaptable.** Choose who can participate and how discussions are moderated, customize the appearance of your comment section, or build your own client against the documented API.
- **Built to grow.** Scale your hosting and database resources to meet the needs of your audience, whether you are establishing a new community or serving an existing one. Simple Comment can support a personal project or form part of a commercial service, without requiring you to adopt a different commenting platform simply because your audience grows.
- **Free as in freedom.** You can inspect, modify, run and share the software under its open-source license, including for commercial purposes.
- **Free as in beer.** Simple Comment costs nothing to use. Start with the recommended providers' free plans if they meet your needs, and pay for additional hosting and database resources as needed.

## Highlighted features

|                                            | Feature                   | What it means for you                                                                                     |
| :----------------------------------------: | ------------------------- | --------------------------------------------------------------------------------------------------------- |
|    ![](docs/images/icons/database.svg)     | Your community, your data | Run your own independent installation with comments and accounts in a database you control.               |
|      ![](docs/images/icons/plug.svg)       | Simple to install         | Set up your service in your browser and connect your website with three HTML elements.                    |
| ![](docs/images/icons/messages-square.svg) | Built for conversation    | Threaded discussions, guest participation, registered accounts and human moderation.                      |
|    ![](docs/images/icons/code-xml.svg)     | Free and open source      | Inspect, modify and share the software. No licensing fees, regardless of audience size or commercial use. |

[Explore all features ↓](#all-features)

## A closer look

| Illustration                                                                                                   | What you can do                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/images/posting.svg" alt="Illustration of a visitor composing a comment" width="340">            | **Join the conversation.** Readers can write a comment, enter a display name and email address, and post. No registration required.                                                                                                                                                                                                            |
| <img src="docs/images/formatting.svg" alt="Illustration of a comment with Markdown formatting" width="340">    | **Format comments.** Writers can express themselves using simple [Markdown](docs/FORMATTING.md): bold and italic text, lists, quotations, inline code and links.                                                                                                                                                                               |
| <img src="docs/images/moderation.svg" alt="Illustration of a held comment and moderation actions" width="340"> | **Moderate discussions.** Simple Comment automatically holds comments containing links or words and phrases you specify. Review, approve, hide or delete comments directly in the discussion.                                                                                                                                                  |
| <img src="docs/images/mobile.svg" alt="Illustration of a discussion on a mobile device" width="340">           | **Customize the appearance.** Readers can write comments in their own languages, using Unicode text and emoji. The supplied stylesheet accommodates mobile and desktop screens out of the box. Use ordinary [CSS](docs/STYLING.md) to adapt colors, typography, spacing and layout to suit your website, or replace the stylesheet altogether. |

Explore the [live demo](https://simple-comment.netlify.app/) yourself.

## Getting started

You don't need to be a software developer to install Simple Comment. The [installation guide](docs/INSTALLATION.md) walks you through the recommended setup in your web browser, without installing local development tools or administering a traditional application server.

You will use GitHub to keep your own copy of Simple Comment, Netlify to run your comment service, and MongoDB Atlas to store your comments and user accounts. All three offer free plans for getting started.

Your newly deployed site includes an Installation Assistant that guides you through four steps:

1. **Deploy** — Fork Simple Comment and publish your own copy on Netlify.
2. **Configure** — Choose your owner credentials and the websites you want to connect.
3. **Database** — Set up your database and obtain its connection string.
4. **Connect** — Apply your settings, deploy your configured service and add comments to your website.

Once your service is working, add three HTML elements to the website where you want discussions:

```html
<link rel="stylesheet" href="https://comments.example.com/css/simple-comment-style.css" />
<div id="simple-comment"></div>
<script type="module" src="https://comments.example.com/js/simple-comment.js"></script>
```

Replace the example address with the HTTPS address of your own comment service. The assistant prepares these elements for you, and the [embedding instructions](docs/INSTALLATION.md#add-comments-to-your-website) show where to place them in your HTML. You do not need to copy JavaScript, CSS, fonts or other supporting files to your website: your service supplies them.

You can connect multiple authorized websites to your service. Sign-in across unrelated sites depends on browser support for partitioned sessions; see [website and API configuration](docs/CONFIGURATION.md#website-and-api).

**[Install Simple Comment →](docs/INSTALLATION.md)**

### What does it cost?

Simple Comment is free, whether you use it for a personal website or a commercial service.

The recommended providers' free plans may be enough for a small website or community. Scale up your hosting and database resources through their paid plans as needed. There are no additional licensing fees for using Simple Comment.

See the [provider limits in the installation guide](docs/INSTALLATION.md#before-you-begin) for information on hosting and database usage. Backups and optional email services may also involve costs.

### Run Simple Comment locally

If you want to experiment, customize the software or contribute code, follow [Run Simple Comment locally](docs/INSTALLATION_LOCAL.md). You do not need a local installation to deploy Simple Comment on Netlify.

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

The supplied frontend is built with Svelte and TypeScript, using Vite. The backend runs on Node.js and Netlify Functions. An [OpenAPI 3 specification](src/schema/simple-comment-openapi3.json) describes the interface between client and server, so you can build your own client or integrate discussions into another application.

## Is Simple Comment right for you?

Simple Comment is for people who want to look after their own online communities, from personal websites and blogs to independent publications, community projects and commercial services.

Your comments and accounts are stored in your own MongoDB database. You can query, export and back up that data independently of this project. You choose how your community participates, how the comment section looks and when to update the software.

The recommended setup takes care of much of the infrastructure, but Simple Comment is not a fully managed commenting service. You still look after access to your hosting and database accounts, moderation, backups and updates. The [maintenance guide](docs/MAINTENANCE.md) and [security guide](docs/INSTALLATION_SECURITY.md) explain what this involves.

If you prefer someone else to operate your comment service for you, or need extensive social-login integrations or a dedicated moderation dashboard, the [alternatives survey](docs/ALTERNATIVES.md) describes other approaches.

## Documentation

### Install and operate

| I want to…                                 | Guide                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| Install Simple Comment on the web          | [Installation](docs/INSTALLATION.md)                                        |
| Try it on my computer                      | [Local installation](docs/INSTALLATION_LOCAL.md)                            |
| Provision my hosted database               | [MongoDB Atlas setup](docs/MONGODB_ATLAS.md)                                |
| Manage or change settings directly         | [Configuration](docs/CONFIGURATION.md)                                      |
| Add comments to an HTML page               | [Embedding instructions](docs/INSTALLATION.md#add-comments-to-your-website) |
| Work out why something is not working      | [Troubleshooting](docs/TROUBLESHOOTING.md)                                  |
| Back up, update or recover my installation | [Maintenance](docs/MAINTENANCE.md)                                          |
| Protect credentials and data               | [Installation security](docs/INSTALLATION_SECURITY.md)                      |

### Customize and moderate

| I want to…                           | Guide                                               |
| ------------------------------------ | --------------------------------------------------- |
| Manage what is published             | [Moderation](docs/MODERATION.md)                    |
| Decide who can read and participate  | [Participation and access policies](docs/POLICY.md) |
| Change how the comment section looks | [Styling](docs/STYLING.md)                          |
| Receive email alerts about comments  | [Email notifications](docs/NOTIFICATIONS.md)        |
| Learn the supported Markdown syntax  | [Comment formatting](docs/FORMATTING.md)            |

### Develop and contribute

| I want to…                                    | Guide                                            |
| --------------------------------------------- | ------------------------------------------------ |
| Build my own client or integrate with the API | [API reference](docs/API.md)                     |
| Develop, customize or test the software       | [Development guide](docs/DEVELOPMENT.md)         |
| Understand performance goals                  | [Performance policy](docs/PERFORMANCE_POLICY.md) |
| Report a problem or contribute a change       | [Contributing](CONTRIBUTING.md)                  |

## Reliability and development

A comment section shares a page with the content the reader came to see. Our [performance policy](docs/PERFORMANCE_POLICY.md) treats the widget's impact on that page as a product requirement. Automated checks track production widget asset sizes.

Simple Comment is actively developed. Pull requests are validated through automated linting, formatting checks, TypeScript type checking, builds, backend tests, and frontend unit and component tests. Contributors can run the same required validation path locally with `yarn run ci:local`. Cypress browser tests are also available as a separate check.

See the [GitHub Actions validation workflow](https://github.com/rendall/simple-comment/actions/workflows/netlify-api-test.yml) and the [development guide](docs/DEVELOPMENT.md) for details.

Security-related behavior includes server-side input validation, authentication, and trusted-origin checks for session cookie changes and cookie-authenticated writes. Please report vulnerabilities privately using the contact options in the [security policy](SECURITY.md).

Before updating an existing installation, follow the [maintenance guide](docs/MAINTENANCE.md) and review the [moderation upgrade guidance](docs/MODERATION.md#upgrading-an-existing-installation). In particular, older versions do not respect moderation holds, so rolling back across the moderation release can expose unpublished comments.

## Road to 1.0

Simple Comment is approaching its first stable release. Until then, breaking changes are possible.

If you are interested in adopting Simple Comment before 1.0, please get in touch. We'd be happy to help you navigate any breaking changes.

Want to help us reach 1.0? See our [roadmap to 1.0](docs/RELEASE_READINESS.md).

## Contributing

You do not need to be a developer to contribute. An unclear instruction, a confusing interaction or a description of a problem can help us understand where the project needs work. Feedback from people installing Simple Comment for the first time is especially useful as we approach 1.0.

- [Open an issue or browse existing discussions](https://github.com/rendall/simple-comment/issues).
- Read the [contribution guide](CONTRIBUTING.md) for how to participate and submit changes.
- See the [development guide](docs/DEVELOPMENT.md) for local setup and validation instructions.
- Review the [contributor license agreement](CLA.md) before submitting code.

If you use Simple Comment, you are welcome to display this badge on your website:

[![Powered by Simple Comment](docs/simple-comment-badge.svg)](https://simple-comment.netlify.app/)

## All features

For a closer look at what Simple Comment offers, here is the complete feature catalogue.

|                                               | Feature                             | What it offers                                                                                          |
| :-------------------------------------------: | ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
|        ![](docs/images/icons/plug.svg)        | Flexible integration                | Connect authorized websites using a stylesheet link, discussion placeholder and JavaScript module.      |
|  ![](docs/images/icons/messages-square.svg)   | Threaded discussions                | Nested replies, comment editing and deletion.                                                           |
|       ![](docs/images/icons/shield.svg)       | Privacy-conscious design            | Independent installations store comments and accounts in a database controlled by the operator.         |
|       ![](docs/images/icons/house.svg)        | Self-hosted                         | Run your own independent installation with your own hosting and database accounts.                      |
|      ![](docs/images/icons/database.svg)      | Data ownership                      | Direct access to your user and comment data, with the freedom to query, export, back up and migrate it. |
|  ![](docs/images/icons/cloud-lightning.svg)   | Serverless architecture             | No traditional application server to maintain.                                                          |
|       ![](docs/images/icons/wallet.svg)       | Flexible hosting costs              | Start with free plans or choose paid hosting and database resources to accommodate a larger audience.   |
|  ![](docs/images/icons/cloud-lightning.svg)   | Scalable architecture               | Scale hosting and database capacity to suit your audience without changing commenting platforms.        |
|      ![](docs/images/icons/code-xml.svg)      | Open source (AGPLv3)                | Inspect, modify and freely use the software.                                                            |
|     ![](docs/images/icons/lock-open.svg)      | Data portability                    | Export and restore your data independently of Simple Comment; adapt the open-source software as needed. |
| ![](docs/images/icons/sliders-horizontal.svg) | Configurable participation policies | Decide who can read, register and participate.                                                          |
|    ![](docs/images/icons/shield-check.svg)    | Human moderation                    | Manually review, hide, approve and remove comments directly in discussions.                             |
|        ![](docs/images/icons/link.svg)        | Link moderation                     | Automatically hold ordinary authors' comments containing links for human review.                        |
|       ![](docs/images/icons/funnel.svg)       | Custom moderation filters           | Hold ordinary authors' comments matching your private list of words or phrases.                         |
|     ![](docs/images/icons/user-round.svg)     | Guest participation                 | Optionally let readers comment without registering.                                                     |
|       ![](docs/images/icons/users.svg)        | Registered accounts                 | Give regular contributors a persistent identity and control over their own comments.                    |
|      ![](docs/images/icons/contact.svg)       | User account management             | Let users manage their profiles and, subject to policy, delete their own accounts.                      |
|      ![](docs/images/icons/feather.svg)       | Lightweight frontend                | Minimize the overhead imposed on your host website.                                                     |
|     ![](docs/images/icons/file-json.svg)      | OpenAPI 3 specification             | Use the documented HTTP API to develop alternative clients and compatible implementations.              |
|      ![](docs/images/icons/palette.svg)       | Customizable software               | Adapt the appearance, functionality and behavior to suit your website.                                  |
|      ![](docs/images/icons/pilcrow.svg)       | Markdown formatting                 | Format comments with emphasis, lists, quotations, inline code, visible links and Unicode emoji.         |
|        ![](docs/images/icons/mail.svg)        | Email notifications                 | Optionally receive notifications about new comments and edits through Resend or SendGrid.               |
|     ![](docs/images/icons/smartphone.svg)     | Responsive layout                   | Accommodate mobile and desktop readers.                                                                 |
|        ![](docs/images/icons/plug.svg)        | Installation Assistant              | Browser-based guidance for preparing your installation settings and embed elements.                     |
|       ![](docs/images/icons/shield.svg)       | Cross-site sessions                 | Opt-in partitioned sessions for unrelated websites, subject to browser support.                         |

[↑ Back to highlighted features](#highlighted-features)

## License

Simple Comment is licensed under the [GNU Affero General Public License, version 3](LICENSE).
