# Troubleshooting your installation

Start with the last step that worked. Keep the Assistant tab open until you have a private copy of your settings. Check that you are using your own GitHub fork, Netlify project and database.

| What you see                                          | Where to start                                                                                                       |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Your fork in GitHub                                   | [Publish the Assistant](INSTALLATION.md#deploy-on-netlify)                                                           |
| The Assistant’s owner form                            | [Configure the owner and websites](INSTALLATION.md#2-configure)                                                      |
| Atlas wants payment or offers only paid choices       | [Find your existing Free cluster](MONGODB_ATLAS.md#only-paid-plans-or-a-payment-request)                             |
| A cluster, but no database                            | [Grant access to the database name](MONGODB_ATLAS.md#create-a-database-user). The configured deployment prepares it. |
| A failed deploy or the Assistant still appears        | [Check the deploy log and settings](#netlify-deployment-fails)                                                       |
| A working sign-in page                                | [Post a test comment and reload](INSTALLATION.md#try-your-comment-service)                                           |
| Saved test comments, but no comments on your own page | [Check the website integration](#the-service-works-but-your-website-does-not)                                        |

For a working service, keep a [recoverable backup](MAINTENANCE.md#back-up-your-data) before changing any data or indexes. For a development installation, see [local troubleshooting](#running-on-your-own-computer).

## Database setup fails

**The Assistant won’t accept the connection string.** Choose **Help me complete my Atlas connection string** for the original `mongodb+srv://` address from **Connect → Drivers**. Paste just the address, including any placeholders, and enter the raw database password separately. If you have already filled in and encoded the credentials yourself, select **I have a complete connection string**. [Check both entry methods](MONGODB_ATLAS.md#return-to-simple-comment)

**Atlas asks for firewall access.** A database user and network access are separate. Check the [project IP access list](MONGODB_ATLAS.md#allow-netlify-to-connect). Adding your computer’s IP alone won’t allow Netlify to connect.

**Netlify cannot connect or reports insufficient permissions.** Check these in order.

1. In Atlas, confirm you’re in the right project and the cluster is **ACTIVE**.
2. In **Database Users**, check that the user exists, hasn’t expired and has only `readWrite` on the intended database with **Collection** blank. Compare the database name character for character with `DATABASE_NAME`. A cluster name such as `Cluster0` is a different setting.
3. Check that the username and password belong to the dedicated database user. If you reset the password, regenerate the private connection string and replace `DB_CONNECTION_STRING` in Netlify. Never grant administrator access to get past an error.
4. Check network access for **both** Netlify builds and running functions. A temporary IP entry or user may have expired.
5. Check that `DATABASE_NAME` and `DB_CONNECTION_STRING` are available in production for **Builds** and **Functions**. [Correct just the affected settings and redeploy](CONFIGURATION.md#on-netlify).

**An index is missing, conflicting or unverified.** On a new installation, check the permissions above and the first error in the production deploy log. For an existing installation, use the [maintenance procedures](MAINTENANCE.md#upgrading-an-existing-installation) to inspect the index status. Stop on conflicts or unknown results. Preserve records and indexes. Keep account writes paused until the unique user ID index is verified.

## Netlify deployment fails

**I can’t find the Assistant.** Open your permanent project address. A new project with no Simple Comment settings publishes the Assistant automatically. Even one existing core setting can start a configured build. Check the selected repository, project and [deployment instructions](INSTALLATION.md#1-deploy). Preserve the settings of any live service.

**The deploy log reports a configuration error.** Open the failed production deployment in **Deploys** and find the first relevant error in **Deploy log**. Compare the [nine required settings](CONFIGURATION.md#prepare-a-new-configuration), owner ID and scopes. Check for any settings the Assistant asked you to enter separately. Leave optional notifications unconfigured while testing a fresh installation.

**Netlify reports a secret in the build output.** Check the variable name in the warning. If you marked all nine settings as secret, compare them with [the three private settings](INSTALLATION.md#protect-the-three-secrets). Clear the flag only on ordinary public values, such as the public API address, and redeploy. If a real secret appeared in public output, [replace the exposed credential](INSTALLATION_SECURITY.md#if-a-secret-gets-out). Keep secret scanning enabled.

**The old Assistant still opens after importing settings.** Importing values alone leaves the published site unchanged. Use **Deploys → Trigger deploy → Deploy project**. Check that the latest production deployment reached **Published**, then open the permanent service address in a new tab.

**The build succeeded but the test discussion fails.** Follow the [service test](INSTALLATION.md#try-your-comment-service). Check the API address, the server site in `ALLOW_ORIGIN`, production **Functions** settings and [function logs](https://docs.netlify.com/build/functions/logs/). If the function reports timeouts or failed authentication, [check the database](#database-setup-fails).

### Check Node settings before deploying

Keep the repository’s build settings. If you already have runtime overrides, check `NODE_VERSION` against [the pinned version](../.nvmrc) and make sure any `AWS_LAMBDA_JS_RUNTIME` override uses `nodejs24.x`. Check the version in the next deploy log. You don’t need to install Node.js on your computer for a hosted setup.

## The service works but your website does not

**Visitors see a Netlify login or cannot load the widget.** Check the permanent server address in a signed-out browser window. Some Netlify projects start private. For a public service, review [production visibility](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/) before making it public. Keep restricted projects and previews private.

### The comment section is missing or unstyled

Open your browser's developer tools. Most browsers offer a **Console** for messages and a **Network** tab showing requests. Reload the test page.

- Check that the stylesheet, entry module and the module's supporting files return the expected CSS or JavaScript, rather than a 404 or an HTML error page. A module error mentioning MIME type can mean that the host served the wrong content.
- Confirm that the stylesheet, the widget container and the module are present in your page. Check the actual addresses and retain all generated supporting files from one build. See [Embed the widget](INSTALLATION.md#add-comments-to-your-website).
- If your website restricts scripts, styles or connections using Content Security Policy (CSP), check which request is blocked. Where you control the policy, allow the specific intended asset and API addresses in the relevant directives, including [connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src) for API connections. Do not disable the entire policy.

### The widget cannot load a discussion or cannot post

In the Network tab, compare the verification request’s scheme, host, port and path with your [configured API address](CONFIGURATION.md#choose-an-api-address). A relative address sends requests to the page’s site. With `*/path`, check the widget module’s final URL after redirects. Service Home uses its own page origin. If startup reports an invalid setting, correct it and rebuild before testing again.

**Network failure in automatic mode.** Check connectivity and the exact route, including the trailing slash. A generic browser error alone cannot identify a redirect. Check the host logs for a 3xx response. Serve the route directly or rewrite it internally, including nested moderation paths. The browser will refuse even same-origin API redirects in this mode. Changing `ALLOW_ORIGIN` cannot reroute traffic.

- **CORS error:** verify that the exact origin of your website (scheme, hostname and port) matches an entry in `ALLOW_ORIGIN`, and that your widget uses the intended API address. Check the settings for [your chosen arrangement](INSTALLATION.md#add-comments-to-your-website). Redeploy and use the matching widget files.
- **HTTP 403 on a write while signed in:** Read the response and check the request origin, the session cookie and the permissions of the signed-in account. CORS permission and authorization to write are different checks. A literal `*` and page patterns do not grant cookie-authenticated write access.
- **A new page cannot start a discussion.** Check that the request comes from the service itself or a website listed in `ALLOW_ORIGIN`. If `TOPIC_CREATION_ALLOWED_PAGES` is set, inspect the browser’s actual `Referer`. An empty list denies creation and an origin alone cannot match a path. Avoid broadening session trust to solve a page restriction. See [Allowed origins and new discussions](CONFIGURATION.md#allowed-origins-and-new-discussions).

### Signing in does not work or does not persist

If the API returns `403` with `Session cookie changes require a trusted origin`, check the API URL and the exact origin of the page starting sign-in or logout. A cross-origin embed needs an exact or bounded match in `ALLOW_ORIGIN`. If a `403` says guest accounts are forbidden, the service rejected the new guest account. Check that the widget is using the intended API. [Origin configuration](CONFIGURATION.md#allowed-origins-and-new-discussions) · [Guest sign-in responses](API.md#gauth)

If guest sign-in returns `405` after an upgrade, check the request method in the Network tab. An older widget can still send `GET /gauth`. Publish the widget files that match the updated API, which expects `POST /gauth`. [Upgrade guide](MAINTENANCE.md#update-your-installation)

On your service home page, enter the configured owner username and password and select **Sign in**. No registration is needed. Check the [owner settings](CONFIGURATION.md#owner-sign-in-and-password-changes) and that the required user ID index was verified.

If sign-in works on the service but fails on your website, check the exact website addresses in `ALLOW_ORIGIN` and the session mode. Sites that share a main domain can generally share sign-ins. Unrelated websites, including two separate `netlify.app` sites, need cross-site sessions and a browser that supports partitioned cookies. Try a fresh session on each website. [Session settings and how to change modes safely](CONFIGURATION.md#partitioned-sessions)

## Comments are held or email does not arrive

A saved comment containing a link or matching a private moderation term may be held for review. The author and moderator can see its text, but an ordinary reader cannot. Check the moderation reason using an authorized account; do not broaden access to make held text visible. See [Moderation](MODERATION.md).

For optional email delivery, check the selected provider, verified sender, configured recipient list, spam folders and provider limits. A saved comment does not prove that notification delivery succeeded. Follow [Notifications](NOTIFICATIONS.md) for provider-specific checks.

## Running on your own computer

**A command is not found, or dependency installation fails.** Check `git --version`, `node --version` and `yarn --version`. Match the Node version in `.nvmrc` and use Yarn Classic (1.x). Run commands in the folder containing `package.json` and `yarn.lock`. See [Prepare your computer](INSTALLATION_LOCAL.md#1-get-the-software). The hosted installation does not require a local MongoDB server.

**The setup program reports missing settings.** Check that your file is really named `.env`, not `.env.txt`, and is in the project root. Supply the two database settings. Values already set in your terminal can override the file. See [local configuration](CONFIGURATION.md#on-your-computer).

**A local Atlas connection fails.** Only for local development, check that Atlas allows the public IP of the computer running the service. Use a separate development database. Follow the [local preparation steps](INSTALLATION_LOCAL.md#4-prepare-the-database).

## Ask for help

If you still cannot identify the problem, [open an issue](https://github.com/rendall/simple-comment/issues/new). Include:

- The Simple Comment revision or release, the last successful checkpoint, and the step that failed.
- Your hosting arrangement, whether the test discussion works, the browser/version if relevant, and what you expected versus observed.
- The relevant command's exit status or HTTP status, and a short sanitized error message from the deployment, function or browser console.

Remove passwords, database URIs, API keys, session tokens, cookies, account records, email addresses and unpublished comment text. Do not attach full environment dumps, network captures, raw logs or screenshots containing secrets. Function logs and moderation notices can contain private information. See [Installation security](INSTALLATION_SECURITY.md) for responding to an accidental disclosure. Report suspected software vulnerabilities using the [security policy](../SECURITY.md), not a detailed public issue.

After fixing the problem, repeat the failed checkpoint before continuing.
