# Configuration reference

Use the [installation guide](INSTALLATION.md) for your first installation. This reference explains the environment variables and where to configure them. Simple Comment uses the same variable names locally and on Netlify, but these environments are separate.

## Where to put settings

### On your computer

For the database setup command, you only need these two settings in a file named `.env` in the project root (the folder containing `package.json`):

```dotenv
DB_CONNECTION_STRING=YOUR_PRIVATE_MONGODB_CONNECTION_STRING
DATABASE_NAME=simple-comment-db
```

Replace the placeholder with the actual value from [MongoDB Atlas](MONGODB_ATLAS.md). Use the same database name for setup and runtime. If you have a separate maintenance user, its credentials belong only in the maintenance environment.

Use a plain-text editor. The filename starts with a dot and has no `.txt` extension. Put one `NAME=value` setting on each line. Lines starting with `#` are comments. In a local dotenv file, quote values that contain spaces you need to preserve or a literal `#`, for example:

```dotenv
RESEND_FROM="Simple Comment <notifications@example.com>"
```

The quotes are part of the file syntax, not the value itself. If a password contains quotation marks or other characters that are difficult to represent, check the dotenv syntax or enter it directly in Netlify's separate name and value fields. Do not execute or source the file as a shell script.

The tracked [example.env](../example.env) contains test fixtures and comments. Never use its sample secrets in a real installation. Create your own file and keep it out of Git and public assets. The repository's [ignore rules](../.gitignore) help prevent accidentally adding it; they do not encrypt it or protect a file already tracked by Git.

The database setup command uses environment values already set in your terminal before values from `.env`. The non-production backend uses dotenv without overriding existing environment values. Vite reads its build environment, with environment variables taking priority over dotenv files. Check that you have not set conflicting values in your terminal.

A local frontend build needs the API URL setting described below. Running the entire application locally is optional and requires additional settings and a reachable database; see [Development](DEVELOPMENT.md). Use a separate database for experimentation rather than your live installation.

### On Netlify

Set your hosted configuration in your Netlify project's environment-variable settings, either individually or by [importing .env-style text](https://docs.netlify.com/build/environment-variables/get-started/#import-variables-with-the-netlify-ui). A local file does not configure the hosted service automatically.

Use the production deploy context for the live service. Avoid sharing production credentials with preview deployments. If your plan supports scopes, **Builds** means the settings Netlify uses to build your software and **Functions** means the settings the running API receives. The tables below give the required availability. Otherwise use the default scope. In a separate value field, enter the actual value, without the surrounding dotenv syntax quotes.

Save your database connection string and owner password in your password manager first. Netlify hides the existing production values from the UI, CLI, and API after you mark them as secrets. After importing your settings, choose **Options → Edit** for `DB_CONNECTION_STRING` and `SIMPLE_COMMENT_MODERATOR_PASSWORD` and select **Contains secret values** where available. See [Netlify’s secret settings](https://docs.netlify.com/build/environment-variables/secrets-controller/#configure-environment-variable-secrets).

Never commit credentials in `netlify.toml`, your fork or your website. Anything put into a frontend build's public variables or files can become visible to visitors. Only the API address belongs in the public frontend configuration.

[Netlify's environment-variable overview](https://docs.netlify.com/build/environment-variables/overview/) and [Functions configuration guide](https://docs.netlify.com/build/functions/environment-variables/) explain context and scope. Redeploy after changing hosted settings; changing the API URL also requires rebuilding and publishing the widget.

## Required settings

### Database and owner

The names containing `MODERATOR` are historical names for the configured installation owner. They do not give every moderator the same login.

| Variable                                 | Value and example                                                                                                                                                     | Availability                                     | Sensitivity                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| `DB_CONNECTION_STRING`                   | Atlas-provided connection URI with database user credentials filled in. Use the runtime user's URI in Netlify.                                                        | Local database setup; Functions                  | Secret, including the complete URI |
| `DATABASE_NAME`                          | Name of your installation's database, e.g. `simple-comment-db`.                                                                                                       | Local database setup; Functions                  | Configuration                      |
| `JWT_SECRET`                             | Independently generated random key for signing login tokens. See below.                                                                                               | Functions                                        | Secret                             |
| `SIMPLE_COMMENT_MODERATOR_ID`            | Choose an owner handle, e.g. `site-owner`. Use 5–36 lowercase letters, digits, hyphens or underscores; use a handle, not an email address. Netlify's build checks it. | Builds and Functions                             | Configuration                      |
| `SIMPLE_COMMENT_MODERATOR_PASSWORD`      | A strong, unique password chosen by you.                                                                                                                              | Functions                                        | Secret                             |
| `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` | An email address you control, e.g. `owner@example.com`. Required even when notifications are off.                                                                     | Functions; also Builds if enabling notifications | Personal information               |

For a fresh installation, choose one contact email address. The owner profile uses this setting when it is first created. If you later enable notifications, the configuration also supports a comma-separated recipient list; see [Notifications](NOTIFICATIONS.md). Do not assume changing this setting updates an already stored owner profile.

The database name selects the application data inside the cluster. It is not necessarily the authentication database in the connection URI. Leave the options supplied by Atlas in the URI. See [the Atlas connection-string instructions](MONGODB_ATLAS.md#get-your-connection-string).

#### Generate a signing key

Run this command on your computer, using the Node.js version you installed for Simple Comment:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Use the resulting 64 hexadecimal characters as your private `JWT_SECRET`. Do not reuse your owner password or use the example file's key. Keep it stable across routine deployments.

#### Owner sign-in and password changes

Use the configured owner handle and password to sign in on your own demonstration page. The first successful `POST /auth` creates the owner account if the ID is unused, then issues its session. Verification and profile reads use the stored active account. You do not need to register that username separately. Keep the handle unchanged across routine updates.

If you lose your owner password or want to change it, replace `SIMPLE_COMMENT_MODERATOR_PASSWORD` in Netlify and redeploy. New owner sign-ins use the current setting, including sign-ins by the stored account email. Changing the password does not rewrite the saved password hash or invalidate login tokens already issued.

If the signing key is exposed or you need to invalidate tokens signed with it, replace `JWT_SECRET` and redeploy. Existing tokens signed with the old key will stop working and users will need to sign in again. Rotating a database password or email API key does not rotate the signing key. Replace compromised credentials at their source as well as in your deployment.

### Website and API

| Variable                      | Value and example                                                                                                                                                                     | Availability                 | Sensitivity   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------- |
| `ALLOW_ORIGIN`                | Comma-separated trusted origins and, where needed, topic-creation patterns. Required. See below.                                                                                      | Functions                    | Configuration |
| `PARTITIONED_COOKIES`         | Set to `true` to issue partitioned session cookies. Default `false`. Required values when set are `true` or `false`. | Functions | Configuration |
| `SIMPLE_COMMENT_API_URL` | The URL of the API, e.g. `https://comments.example.com/.netlify/functions` or `/.netlify/functions`. No trailing slash. Required for the widget to communicate with its API.          | Builds; local frontend build | Public        |

The older name `SIMPLE_COMMENT_API_URL` is supported for existing configurations. `SIMPLE_COMMENT_API_URL` takes precedence. Prefer the latter for new installations.

For the initial deployment, use the Netlify project's own HTTPS address:

```dotenv
ALLOW_ORIGIN=https://your-comment-project.netlify.app
SIMPLE_COMMENT_API_URL=/.netlify/functions
```

After the demonstration page works, use the appropriate settings from [step 4 of the installation guide](INSTALLATION.md#4-add-comments-to-your-website). The recommended arrangements are a separate subdomain on your own domain or one Netlify project hosting both your website and the API.

For example, the website `https://blog.example.com` and API host `https://comments.example.com` belong to the same site, but they are different origins. Configure:

```dotenv
ALLOW_ORIGIN=https://blog.example.com,https://comments.example.com
SIMPLE_COMMENT_API_URL=https://comments.example.com/.netlify/functions
```

If both the website and API use the same origin, keep the relative API URL. For a site with several pages, you may need both the exact origin and a hostname/path pattern:

```dotenv
ALLOW_ORIGIN=https://blog.example.com,blog.example.com/**
SIMPLE_COMMENT_API_URL=/.netlify/functions
```

This last example requires the API to be available at `https://blog.example.com/.netlify/functions`. An origin consists of the scheme, hostname and any non-default port. Both same-site examples use the default Strict cookie policy.

#### Allowed origins and new discussions

`ALLOW_ORIGIN` configures cross-origin API access, trusted embed origins, and automatic discussion creation.

- **Session cookies and signed-in writes.** Sign-in, guest session issuance and logout require trusted origin evidence even when the request starts without a session cookie. The same rules apply when a browser uses its session cookie to write. The API trusts its own origin and exact embed origins listed in `ALLOW_ORIGIN` in either cookie mode. Account permissions and moderation still govern the requested operation. A rejected origin check returns HTTP 403. Bearer-only resource requests use token authorization. [Authentication API](API.md#auth)
- **Creation of new discussions.** For automatic topic creation, the server checks the referring page against allowed patterns. It normalizes the address (including removing protocol, query, hash and directory index) and matches it using glob patterns. A browser may send just an origin or the full referring address. If needed, add a pattern such as `blog.example.com/**` alongside the exact origin. A missing referrer can prevent automatic creation.

For local Vite and Netlify development, the relative API URL lets the widget use the browser's same-origin evidence through the proxy. Include the actual frontend origin in `ALLOW_ORIGIN` for local discussion creation. [Local development](DEVELOPMENT.md#frontend-builddev-workflow)

See [MDN's referrer policy explanation](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy). Use only your intended website origins and appropriately scoped page patterns. Do not use a blanket `*` to resolve configuration problems. Test a new nested page, not just an existing discussion.

#### Partitioned sessions

The default is an unpartitioned `SameSite=Strict` session cookie. `PARTITIONED_COOKIES=true` selects partitioned sessions for the installation. Each unrelated top-level site has its own session in browsers that support partitioning. The API checks request provenance independently of cookie mode.

The installation guide recommends same-site hosting. Hosted verification for unrelated sites is pending. [Cookie contract](API.md#session-cookies) · [Mode changes and rollback](MAINTENANCE.md#change-or-roll-back-the-cookie-mode) · [Cross-site work](https://github.com/rendall/simple-comment/issues/388)

## Optional settings

### Email notifications

Leave the provider-specific settings unset to keep notifications disabled. The contact email remains required. Choose Resend or SendGrid, not both.

| Variable                   | Value                                                                                             | Availability         | Sensitivity                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------- |
| `RESEND_API_KEY`           | Private API key from Resend                                                                       | Builds and Functions | Secret                                       |
| `RESEND_FROM`              | Verified sender, e.g. `notifications@example.com` or `Simple Comment <notifications@example.com>` | Builds and Functions | Configuration                                |
| `SENDGRID_API_KEY`         | Private API key from SendGrid                                                                     | Builds and Functions | Secret                                       |
| `SENDGRID_VERIFIED_SENDER` | Verified sender address, optionally with a display name                                           | Builds and Functions | Configuration                                |
| `RESEND_DEBUG`             | Optional `true` for deliberate delivery troubleshooting                                           | Functions            | Configuration; logs may contain private data |

Use the same notification values in Builds and Functions. The recipient list is the comma-separated `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` setting, not a list automatically derived from stored moderators. Provide plain email addresses without display names. At least one valid recipient is required when notifications are enabled.

See [Notifications](NOTIFICATIONS.md) for setting up providers, switching providers, disabling notifications and handling old configurations. Remove an unused provider's settings rather than leaving empty values. If an older SendGrid installation reports a deprecated key or conflicting key names, follow the notification guide and retain only the current SendGrid key. Turn debug logging off again after troubleshooting; raw provider output can contain private information.

### Private moderation terms

Link filtering works without any terms file. If you want to configure additional private terms, follow [Moderation](MODERATION.md#configure-the-private-terms-list).

| Variable                                | Value                                                                     | Availability | Sensitivity   |
| --------------------------------------- | ------------------------------------------------------------------------- | ------------ | ------------- |
| `SIMPLE_COMMENT_FETCH_MODERATION_TERMS` | Set to `true` only if you configured the private Netlify Blobs terms file | Builds       | Configuration |
| `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN` | Netlify access token for the selected project                             | Builds       | Secret        |

The build obtains `SITE_ID` from Netlify. It fetches the private file and bundles it only into the `comment`, `user` and `gauth` functions. Keep the file and token private. Use these settings only in trusted deploy contexts.

## What configuration checks tell you

Netlify runs `yarn test:environment` before building. It checks the configured owner ID (required for Netlify builds) and the notification configuration, including incomplete or conflicting providers. It does not send email or prove that the configured addresses, passwords, database, network access or browser integration work. Running `yarn build` on its own does not run this pre-build check.

The backend reads required settings at initialization. The required-value check detects missing variables; do not assume it detects every empty value, malformed URI or incorrect credential. The database setup/check commands verify the required indexes for the database you actually connected to. A successful local setup does not prove the hosted functions can reach it.

For a real installation, complete the [Netlify demonstration-page checkpoint](INSTALLATION.md#try-your-own-demonstration-page) and the [website smoke checks](INSTALLATION.md#5-check-your-installation). Use a fresh discussion as well as an existing one. See [Troubleshooting](TROUBLESHOOTING.md) if any check fails. For more about protecting your settings and responding to an exposed credential, see [Installation security](INSTALLATION_SECURITY.md).

If you run backend tests locally, their test bootstrap reads the fixture values from `example.env`. The environment check instead reads the real environment, with an optional local `.env` file. Do not use test success as evidence that your live configuration is correct.
