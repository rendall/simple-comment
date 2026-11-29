# Installation

## Setup

_Simple Comment_ can be run on the same server as your website or on a separate, cross-domain server

It is _necessary_ that _Simple Comment_ is served via _https:_

Follow these instructions. If anything is unclear, please [create a new issue](https://github.com/rendall/simple-comment/issues/new)

1. [Fork this repository](https://docs.github.com/en/get-started/quickstart/fork-a-repo) to your own account
1. [Clone your fork](https://docs.github.com/en/get-started/quickstart/fork-a-repo#cloning-your-forked-repository)
1. Copy [`example.env`](../example.env) into the same, project root directory and rename it to be `.env`
1. In `.env`, enter your own values for the required backend runtime variables (replace everything to the right of `=`):
   - `DB_CONNECTION_STRING`
   - `DATABASE_NAME`
   - `JWT_SECRET`
   - `ALLOW_ORIGIN`
   - `SIMPLE_COMMENT_MODERATOR_ID`
   - `SIMPLE_COMMENT_MODERATOR_PASSWORD`
   - `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` (one administrator contact address, or a comma-separated list of notification recipients)
   - Optional:
   - `IS_CROSS_SITE` (`true` only when API/client are on different sites; otherwise `false`)
1. sign up for a free MongoDB Atlas account
   1. [Follow these instructions](MONGODB_ATLAS.md)
   1. In `.env` add the proper `DB_CONNECTION_STRING`
1. Sign up for a Netlify account, begin a new website, and link your repository
   to the new website
   1. Review [Netlify's Build environment variables](https://docs.netlify.com/configure-builds/environment-variables/#environment-variables-in-the-build-environment) page
   1. Navigate to 'Build & Deploy => Environment`
   1. Under `Environmental Variables` click the button `Edit Variables`
   1. For each entry in `.env` add the key and corresponding value for _all_
      variables
   1. For `IS_CROSS_SITE` add the value `true` if the comment system is hosted in its own domain and `false` if it is the same domain.
1. Modify your website. These are simple instructions, but feel free to hack away
   1. In the HTML for each page on your website where you want Simple Comment to run, add these two tags:
      1. `<script src="[path-to]/simple-comment.js" defer></script>` (`src` must point to the `simple-comment.js` file)
      1. `<div id="simple-comment"></div>`
   1. Upload the `simple-comment.js` file to your website's script folder
1. It should now be possible to leave and read comments on your website
1. Optionally set up email notifications to the configured [moderator emails](#email-notifications). Follow the [notification guide](NOTIFICATIONS.md) to configure Resend or SendGrid.

### Environment Contract (Backend/Functions Runtime)

Required variables:

- `DB_CONNECTION_STRING`
- `DATABASE_NAME`
- `JWT_SECRET`
- `ALLOW_ORIGIN`
- `SIMPLE_COMMENT_MODERATOR_ID`
- `SIMPLE_COMMENT_MODERATOR_PASSWORD`
- `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`

`SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` remains required when notifications are disabled. For notification delivery, the service splits comma-separated addresses, trims surrounding whitespace, and ignores empty entries. At least one recipient must remain when notifications are enabled. Recipients come from this configuration; they are not discovered from users with administrator privileges.

Optional variables:

- `IS_CROSS_SITE` (parsed as `true` only when the value is exactly `"true"`; all other values are treated as `false`)
- `RESEND_API_KEY` and `RESEND_FROM` for Resend notifications
- `SENDGRID_API_KEY` and `SENDGRID_VERIFIED_SENDER` for SendGrid notifications

Writes authenticated by a session cookie must come from the API's origin or, with `IS_CROSS_SITE=true`, an origin explicitly listed in `ALLOW_ORIGIN`. Use full origins with scheme, host, and any non-default port for trusted embeds. Wildcards and referer patterns grant no write access. A cookie-authenticated write without trusted origin evidence returns `403`. Bearer-only clients continue to use the existing token authorization.

Configure only one email provider. Leave all provider settings unset to keep notifications off. An incomplete configuration, empty values, or settings for both providers produce an error. See the [notification guide](NOTIFICATIONS.md) for examples and configuration rules.

### Email notifications

Simple Comment can email your moderators when someone posts a comment or reply or changes its text. Notifications are **off until you configure an email provider**.

We recommend Resend for getting started, and SendGrid is also supported. Existing SendGrid installations can keep their provider, API key, and verified sender, including its display name.

See the [notification guide](NOTIFICATIONS.md) for setup instructions, switching providers, turning notifications off, and troubleshooting.

### Troubleshooting

- Error: `Refused to connect to 'api/auth' because it violates the following Content Security Policy directive: connect-src 'self'`
  - Add `https://<your-comment-app>.netlify.app` to your Content Security Policy header next to `connect-src` (q.v.
    <https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/connect-src>)
- Error:
  `Access to fetch at 'https://<your-comment-app>.netlify.app/.netlify/functions/' from origin '<your-website>' has been blocked by CORS policy...`
  - Add `<your-website>` to the `ALLOW_ORIGIN` key in `.env` and as a Netlify environmental variable
