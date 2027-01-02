# Configure Simple Comment

Simple Comment is configured through environment variables: named settings that tell the software where to find its database, who owns the installation and which websites it serves.

Use this guide if you are configuring Simple Comment without the Installation Assistant, or if you want to change the settings of an existing installation. For a guided first installation, see [Install Simple Comment](INSTALLATION.md).

You do not need to edit the source code to change these settings.

## Where to put settings

### On Netlify

Open the Netlify project that runs your Simple Comment service. Go to **Project configuration → Environment variables**.

#### Add or change individual settings

- To add a setting, choose **Add a variable** and enter its name and value.
- To change an existing setting, expand it and choose **Options → Edit**. Change only the intended value and save the variable.

Use the actual value in Netlify's value field, without the surrounding quotes used in dotenv files. Save your private values in a password manager before entering them.

Make sure you are editing the server site, not a separate client site's Netlify project. Leave unrelated settings unchanged.

#### Import several settings at once

For a fresh installation, prepare the settings described below as text, with one `NAME=value` pair per line.

1. Choose **Add a variable → Import from a .env file**.
2. Paste the settings into **Contents of .env file**.
3. Leave **Contains secret values** unchecked during bulk import. Marking every setting as secret can cause the deployment to fail when Netlify finds ordinary configuration values in the build output.
4. For a new project running only trusted production code, use **All scopes** and **All deploy contexts** where offered. If you also run previews or branch builds, [separate the production credentials](#scopes-and-deploy-contexts) before importing. Select **Import variables**.
5. Individually mark the private settings as secret: `DB_CONNECTION_STRING`, `JWT_SECRET` and `SIMPLE_COMMENT_MODERATOR_PASSWORD`. Expand each variable, choose **Options → Edit**, select **Contains secret values** and save. Leave the remaining settings unmarked unless they contain other private credentials, such as an optional email API key.

Keep private copies of secrets: Netlify will not allow you to retrieve their full saved production values after marking them secret. If updating an existing secret, preserve its required scopes and contexts.

See [Netlify's environment variable instructions](https://docs.netlify.com/build/environment-variables/get-started/#import-variables-with-the-netlify-ui) for additional details. See [Netlify’s secret settings](https://docs.netlify.com/build/environment-variables/secrets-controller/#configure-environment-variable-secrets) for details on marking private values as secrets.

#### Scopes and deploy contexts

A scope determines where a setting is available. **Builds** is the environment used to build the service; **Functions** is the environment used by the running API. The reference below identifies the availability each setting needs.

The standard installation uses All scopes and All deploy contexts for simplicity. This can share database credentials and other settings across production and nonproduction deploys. Only run trusted build code and do not give untrusted previews access to live credentials. For projects that run previews, scope production credentials to **Production** and give previews isolated settings. Both `DATABASE_NAME` and `DB_CONNECTION_STRING` need **Builds** and **Functions** in Production. If an existing installation gave them Functions scope only, add Builds before redeploying. See [Netlify's environment variable overview](https://docs.netlify.com/build/environment-variables/overview/).

#### Apply your changes

After saving the intended settings, open **Deploys → Trigger deploy → Deploy project**. Check that the new production deployment is published. Then open your service and check that it works.

Changing the API address also rebuilds the service-hosted widget. If you distribute widget files separately, update the matching assets on your client sites.

For help with a failed deploy, see [Troubleshooting](TROUBLESHOOTING.md).

### On your computer

For a local installation, follow [Run Simple Comment locally](INSTALLATION_LOCAL.md). Copy the supplied [example.env](../example.env) to a private file named `.env` in the project root (beside `package.json`) and replace the secret placeholders.

Use a plain-text editor. Each line contains a setting name, an equals sign and its value. Lines starting with `#` are comments. In a dotenv file, quote values containing significant spaces or a literal `#`. For example:

```dotenv
RESEND_FROM="Simple Comment <notifications@example.com>"
```

The quotes are part of the file syntax, not the value itself. Do not execute or source the file as a shell script. Keep the file out of Git and public assets. The repository's [ignore rules](../.gitignore) are a safeguard, not encryption.

Settings already defined in your terminal take precedence over dotenv values for the database setup command, non-production backend and Vite build. Check for conflicting settings. Use a separate database for local experimentation rather than your live installation.

A local frontend build needs the API URL setting described below. Running the application locally also requires a reachable database. A local `.env` file does not configure Netlify. Rebuild and restart the local application after changing its configuration.

## Required settings

### Prepare a new configuration

For a new hosted installation without the assistant, the following is a starting point. Obtain your database details from the [Atlas guide](MONGODB_ATLAS.md), choose your owner credentials and generate a private signing key using the instructions below.

```dotenv
DB_CONNECTION_STRING=YOUR_PRIVATE_MONGODB_CONNECTION_STRING
DATABASE_NAME=simple-comment-db
JWT_SECRET=YOUR_GENERATED_SIGNING_KEY
SIMPLE_COMMENT_MODERATOR_ID=site-owner
SIMPLE_COMMENT_MODERATOR_PASSWORD=YOUR_NEW_OWNER_PASSWORD
SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL=owner@example.com
ALLOW_ORIGIN=https://comments.example.com
SIMPLE_COMMENT_API_URL=*/.netlify/functions
PARTITIONED_COOKIES=false
```

Replace the placeholders, email address and example server address with your own values. Add the exact origins of your intended client sites to `ALLOW_ORIGIN` and choose the appropriate session mode, as explained under [Website and API](#website-and-api). Do not use the example credentials as actual secrets.

For an existing installation, do not import a new configuration merely to change a setting. Edit only the settings you need to change, preserving your existing owner credentials, signing key and authorized sites unless you specifically intend to change them.

### Database and owner

The names containing `MODERATOR` are historical names for the configured installation owner. They do not give every moderator the same login.

| Variable                                 | Value and example                                                                                                                                                     | Availability                                     | Sensitivity                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| `DB_CONNECTION_STRING`                   | MongoDB connection string with the database credentials filled in.                                                                                                    | Builds and Functions                             | Secret, including the complete URI |
| `DATABASE_NAME`                          | Name of your installation's database, e.g. `simple-comment-db`.                                                                                                       | Builds and Functions                             | Configuration                      |
| `JWT_SECRET`                             | Independently generated random key for signing login tokens. See below.                                                                                               | Functions                                        | Secret                             |
| `SIMPLE_COMMENT_MODERATOR_ID`            | Choose an owner handle, e.g. `site-owner`. Use 5–36 lowercase letters, digits, hyphens or underscores; use a handle, not an email address. Netlify's build checks it. | Builds and Functions                             | Configuration                      |
| `SIMPLE_COMMENT_MODERATOR_PASSWORD`      | A strong, unique password chosen by you.                                                                                                                              | Functions                                        | Secret                             |
| `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` | An email address you control, e.g. `owner@example.com`. Required even when notifications are off.                                                                     | Functions; also Builds if enabling notifications | Personal information               |

For a fresh installation, choose one contact email address. The owner profile uses this setting when it is first created. If you later enable notifications, the configuration also supports a comma-separated recipient list; see [Notifications](NOTIFICATIONS.md). Do not assume changing this setting updates an already stored owner profile.

The database name selects the application data inside the cluster. It is not necessarily the authentication database in the connection URI. Leave the options supplied by Atlas in the URI. The [guided Assistant](MONGODB_ATLAS.md#return-to-simple-comment) fills in the database credentials locally. For manual entry, [complete the connection string](MONGODB_ATLAS.md#complete-the-string-by-hand) before saving it.

#### Generate a signing key

If you need to generate a new signing key, run this command in a terminal with Node.js available:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Use the resulting 64 hexadecimal characters as your private `JWT_SECRET`. Do not reuse your owner password or use the example file's key. Keep it stable across routine deployments.

#### Owner sign-in and password changes

Use the configured owner handle and password to sign in on your server site. The first successful `POST /auth` creates the owner account if the ID is unused, then issues its session. Verification and profile reads use the stored active account. You do not need to register that username separately. Keep the handle unchanged across routine updates.

If you lose your owner password or want to change it, replace `SIMPLE_COMMENT_MODERATOR_PASSWORD` in Netlify and redeploy. New owner sign-ins use the current setting, including sign-ins by the stored account email. Changing the password does not rewrite the saved password hash or invalidate login tokens already issued.

If the signing key is exposed or you need to invalidate tokens signed with it, replace `JWT_SECRET` and redeploy. Existing tokens signed with the old key will stop working and users will need to sign in again. Rotating a database password or email API key does not rotate the signing key. Replace compromised credentials at their source as well as in your deployment.

### Website and API

| Variable                       | Value and example                                                                                                    | Availability                 | Sensitivity   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------- |
| `ALLOW_ORIGIN`                 | Required. Exact origins and optional bounded hostname wildcards.                                                     | Functions                    | Configuration |
| `ALLOW_CONFIGURATION_READ`     | Optional. Allow the owner to read the domain list. Defaults to `true`.                                               | Functions                    | Configuration |
| `TOPIC_CREATION_ALLOWED_PAGES` | Optional. Additional page limits for automatic discussion creation.                                                  | Functions                    | Configuration |
| `PARTITIONED_COOKIES`          | Set to `true` to issue partitioned session cookies. Default `false`. Required values when set are `true` or `false`. | Functions                    | Configuration |
| `SIMPLE_COMMENT_API_URL`       | Required [API address](#choose-an-api-address) for the widget and Service Home. Omit the trailing slash.             | Builds; local frontend build | Public        |

The **server site** runs your comment service. A **client site** displays its discussions. One website can fulfill both roles.

#### Choose an API address

The Installation Assistant supplies `SIMPLE_COMMENT_API_URL=*/.netlify/functions` for new Netlify installations. Set the address before building. Without it, Service Home and the widget cannot contact the API. If you use a proxy or a separate API host, change that line before importing your settings.

| Value                                             | Where requests go                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `*/.netlify/functions`                            | Each deployment serves its own API. The widget uses the final origin of its entry module. Service Home independently uses its page origin. |
| `/.netlify/functions`                             | The site displaying the page serves or proxies the API. A script loaded from another site still calls the page’s site.                     |
| `https://comments.example.com/.netlify/functions` | Both applications call this exact API base, even if a CDN or mirror serves the script.                                                     |

**Existing installations** keep their API address on upgrade. To switch to automatic routing, save the current value of `SIMPLE_COMMENT_API_URL`, [change only that setting](#add-or-change-individual-settings) to `*/.netlify/functions` and [redeploy](#apply-your-changes). To roll back, restore the previous value and any asset links you changed, then redeploy and check the destination again.

**To switch between deployments**, build both with the same automatic setting. Quote the star in a shell so it cannot expand to filenames.

```sh
SIMPLE_COMMENT_API_URL='*/.netlify/functions' yarn run build:frontend
```

Open **Connect your website** at the permanent HTTPS service address. Use the existing three elements and keep the API path out of the stylesheet and module URLs. For a temporary preview, explicitly point both assets at the preview. Check the final script URL in the Network tab. If it lands at `https://comments.example.org:8443/js/simple-comment.js`, verification goes to `https://comments.example.org:8443/.netlify/functions/verify`, even on a nested publisher page. A module redirect can change this destination. Use the absolute setting if the final asset host does not serve the API.

The star selects one origin. It grants no permissions. Authorize the publisher separately in [allowed origins](#allowed-origins-and-new-discussions) and check any page restrictions. Automatic mode requires HTTPS except for local HTTP development on localhost or loopback. Supply a nonempty path with single separators and no trailing slash, whitespace, query, fragment, backslash, dot segments or encoded routing delimiters. Bare `*`, `*/`, `auto` and `auto:/path` are invalid.

**Custom routes** must already work. For example, `*/api/v1` requires the host to serve `/api/v1/verify` and nested actions such as `/api/v1/comment/{id}/approve`. An internal rewrite can map the public prefix to the path depth the Functions expect. An HTTP redirect, even to add a slash on the same host, fails in automatic mode. Explicit addresses retain their existing redirect behavior.

For example, to serve a client website at a sibling subdomain:

```dotenv
ALLOW_ORIGIN=https://comments.example.com,https://blog.example.com
SIMPLE_COMMENT_API_URL=*/.netlify/functions
PARTITIONED_COOKIES=false
```

For two independent Netlify projects:

```dotenv
ALLOW_ORIGIN=https://my-comments.netlify.app,https://my-blog.netlify.app
SIMPLE_COMMENT_API_URL=*/.netlify/functions
PARTITIONED_COOKIES=true
```

An origin consists of the scheme, hostname and any non-default port, without a path. List the server and each authorized client origin, separated by commas. Do not authorize websites you do not intend to serve.

Once your configured service is published, follow [Add comments to your website](INSTALLATION.md#add-comments-to-your-website) for the three HTML elements and an example showing where to place them.

#### Allowed origins and new discussions

**Start with your websites.** For a blog at `https://blog.example.org`, this single setting lets visitors start discussions on nested articles under the default [participation policy](POLICY.md).

```dotenv
ALLOW_ORIGIN=https://blog.example.org
```

The installer lists exact origins. Separate entries with commas. Surrounding spaces are ignored. Use the browser’s lowercase HTTP or HTTPS origin, including any nondefault port (1–65535). Omit default ports, trailing slashes, credentials, paths, queries and fragments. Use ASCII domain spelling, including punycode for international names. Invalid entries grant no access. IP literals, localhost, single-label and trailing-dot names are exact-only.

The API recognizes its own origin independently. For a deployment serving only its own pages, you can define `ALLOW_ORIGIN=` without changing the automatic API address. An empty origin list authorizes no external clients. The key must still be present in Functions. Check that the host preserves the empty value.

**Authorize a family of sites only if you control every matching host and its code.** To trust the blog and a group of review sites, set the following manually.

```dotenv
ALLOW_ORIGIN=https://blog.example.org,https://*.preview.example.org
```

- The wildcard covers one nonempty label such as `pr-42`. It excludes the parent, deeper hosts, other schemes and other ports. Labels are 1–63 ASCII letters, digits or internal hyphens, with at most 253 hostname characters.
- A prefix rule such as `https://*--review.preview.example.org` requires a valid nonempty label prefix followed by `--review` within the same label. No other wildcard positions are supported.
- Wildcards require a registrable domain under a known public suffix. Public suffixes themselves, unknown suffixes and known private hosting namespaces are excluded. Use exact reviewed Netlify URLs. A name ending in `--your-site.netlify.app` alone does not establish ownership. Review delegated subdomains and remove stale grants.
- A literal `*` permits public, noncredentialed CORS only. It never authorizes session changes, cookie writes or first visits. In mixed lists an explicit match now takes priority over `*` regardless of order. Avoid mixing them unless public access is intentional. Browser cookie rules still apply. See [Partitioned sessions](#partitioned-sessions).

**Control access to the domain list.** By default, the signed-in owner can see the effective allowed domains in **Connect your website**. Set `ALLOW_CONFIGURATION_READ=false` to withhold this list. An invalid value also disables disclosure. The setting affects only [reading configuration](API.md#configuration). It leaves website permissions, discussion creation and connection detection unchanged.

**Optionally limit automatic creation.** Omit `TOPIC_CREATION_ALLOWED_PAGES` to allow first visits throughout authorized sites. To limit creation to articles and news on the blog, add this setting.

```dotenv
TOPIC_CREATION_ALLOWED_PAGES=blog.example.org/articles/**,blog.example.org/news/**
```

A referring URL can contain commas in its path or query, as in `https://blog.example.org/articles/one,two?tags=a,b`. In `TOPIC_CREATION_ALLOWED_PAGES`, every comma separates patterns, so a pattern cannot unambiguously specify a literal comma. A broader pattern such as `blog.example.org/articles/**` covers this URL if you intend to allow the whole section. Query parameters are ignored during page matching. `ALLOW_ORIGIN` remains a comma-separated list of origins.

The list applies across all sites, including the server itself. Other sites and pages retain ordinary access to existing discussions. This setting grants no session or site permissions. A defined empty, whitespace-only or malformed list blocks automatic creation. To reserve creation for administrators, set `canFirstVisitCreateTopic` to `false` in [the policy](POLICY.md).

Page rules match the browser’s `Referer` after the trust check. Matching ignores the scheme, `www.`, query and directory index. For example, `www.example.org/blog/index.html` and `example.org/blog` normalize alike. A missing referrer fails a configured restriction. An origin alone can satisfy a host-only rule, never a path rule, even `/**`. Browsers often omit paths across origins. Test with your [referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy). Referrers cannot prove identity or establish that a topic ID belongs to a page.

**Before upgrading a pre-1.0 installation**, review each deployment context. A bare hostname wildcard previously used for page matching can now grant credentialed access. Keep only reviewed clients in `ALLOW_ORIGIN`. Remove redundant all-page globs and move intentional limits to the optional setting, accounting for every intended site. Check whether an exact entry previously limited creation to the root. A root referrer alone cannot distinguish the homepage from a nested page whose path was withheld. Use administrator creation if that distinction matters. Test a new nested page, a denied page and an existing discussion before rollout.

#### Partitioned sessions

The default is an unpartitioned `SameSite=Strict` session cookie. `PARTITIONED_COOKIES=true` selects partitioned sessions for the installation. Each unrelated top-level site has its own session in browsers that support partitioning. The API checks request provenance independently of cookie mode.

Use same-site sessions for the server site itself and sibling domains of the same registrable HTTPS site. Use cross-site sessions for unrelated websites, including separate Netlify projects. If any intended client is cross-site, select partitioned sessions for the installation. Browser support varies; verify sign-in and posting on the browsers your visitors use. When changing cookie mode on an existing installation, rotate the signing key in the same deployment as described below; users will need to sign in again. Do not weaken browser privacy protections. [Cookie contract](API.md#session-cookies) · [Mode changes and rollback](MAINTENANCE.md#change-or-roll-back-the-cookie-mode) · [Cross-site work](https://github.com/rendall/simple-comment/issues/388)

In a Chromium 156 HTTPS rehearsal with partitioned cookies enabled, the same-origin widget and a sibling site under the same registrable domain shared Service Home’s login. Signing out of either widget also signed Home out. An unrelated publisher required a separate sign-in. Signing out there left Home able to complete a new moderation action. Test with distinct accounts and reload each site to verify the result in your visitors’ browsers.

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

A configured Netlify production build runs `yarn setup:database` to verify the required indexes and create any that are missing. If database setup fails, Netlify keeps the previous successful deploy published.

The backend reads required settings at initialization. The required-value check detects missing variables; do not assume it detects every empty value, malformed URI or incorrect credential. The database setup/check commands verify the required indexes for the database you actually connected to. A successful local setup does not prove the hosted functions can reach it.

For a real installation, [try your comment service](INSTALLATION.md#try-your-comment-service) and [test it on your website](INSTALLATION.md#add-comments-to-your-website). Use a fresh discussion as well as an existing one. See [Troubleshooting](TROUBLESHOOTING.md) if any check fails. For more about protecting your settings and responding to an exposed credential, see [Installation security](INSTALLATION_SECURITY.md).

If you run backend tests locally, their test bootstrap reads the fixture values from `example.env`. The environment check instead reads the real environment, with an optional local `.env` file. Do not use test success as evidence that your live configuration is correct.
