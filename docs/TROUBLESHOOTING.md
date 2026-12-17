# Troubleshooting your installation

Start with the last [installation checkpoint](INSTALLATION.md#setup) that worked. If your Netlify demonstration page does not work, fix that before changing your own website. If the demo works but the widget on your website does not, focus first on the integration.

## Before changing anything

Confirm that you are working with your own GitHub fork, Netlify project and database. Do not copy the public project's demo configuration or credentials. If you have an existing installation, keep a [recoverable backup](MAINTENANCE.md#back-up-your-data) before changing data or indexes.

## Preparing your computer

**A command is not found, or dependency installation fails.** Check `git --version`, `node --version` and `yarn --version`. Match the Node version in `.nvmrc` and use Yarn Classic (1.x). Run commands in the folder containing `package.json` and `yarn.lock`. See [Prepare your computer](INSTALLATION.md#prepare-your-computer). The hosted installation does not require a local MongoDB server.

**The setup program reports missing settings.** Check that your file is really named `.env`, not `.env.txt`, and is in the project root. Supply the two database settings. Values already set in your terminal can override the file. See [local configuration](CONFIGURATION.md#on-your-computer).

## Database setup fails

**The setup program cannot connect.** Check that your Atlas cluster is available, that its network access list permits your computer's current public IP, and that the connection string belongs to the correct cluster and database user. If you changed the password, update the URI. Special characters in the credentials may need URI encoding. Follow the [Atlas guide](MONGODB_ATLAS.md) and [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/).

**A database command reports insufficient permissions.** Confirm the user's privileges for the named database, including those needed to inspect and create indexes. Do not switch to a cluster-wide administrator merely to silence the error. If using separate maintenance and runtime users, confirm which credential the command is using.

**An index is missing, conflicting or unverified.** Run the read-only check again and read the reported index and status. A missing index in check mode is not itself a data conflict. A conflict or unknown result is a reason to stop, not to drop data or indexes. For an existing installation, see the [maintenance procedures](MAINTENANCE.md#upgrading-an-existing-installation). Do not expose a new installation to account writes until the required unique user ID index is verified.

## Netlify deployment fails

**The deploy log reports a configuration error.** Open the failed deploy and find the first relevant error. Check the owner ID, required settings, build/function scopes and optional notification settings against the [configuration reference](CONFIGURATION.md). Leave optional provider settings unset until the basic installation works. Use the repository's build settings and pinned Node version.

**The build succeeded but the demo fails.** A successful deploy does not establish database connectivity. Open the published HTTPS address of your own project and follow the [demonstration-page check](INSTALLATION.md#try-your-own-demonstration-page). Check the API URL, your project's address in `ALLOW_ORIGIN`, and the settings in the production Functions scope. If Netlify is reporting a connection timeout or authentication failure, check Atlas availability, the runtime user's URI and network access for the hosted functions. Your computer's allowed IP alone does not permit Netlify to connect. Check [function logs](https://docs.netlify.com/build/functions/logs/) for the relevant request. Redeploy after correcting hosted settings.

## The demo works but your website does not

### The comment section is missing or unstyled

Open your browser's developer tools. Most browsers offer a **Console** for messages and a **Network** tab showing requests. Reload the test page.

- Check that the stylesheet, entry module and the module's supporting files return the expected CSS or JavaScript, rather than a 404 or an HTML error page. A module error mentioning MIME type can mean that the host served the wrong content.
- Confirm that the stylesheet, the widget container and the module are present in your page. Check the actual addresses and retain all generated supporting files from one build. See [Embed the widget](INSTALLATION.md#embed-the-widget).
- If your website restricts scripts, styles or connections using Content Security Policy (CSP), check which request is blocked. Where you control the policy, allow the specific intended asset and API addresses in the relevant directives, including [connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src) for API connections. Do not disable the entire policy.

### The widget cannot load a discussion or cannot post

In the Network tab, compare the verification request’s scheme, host, port and path with your [configured API address](CONFIGURATION.md#choose-an-api-address). A relative address sends requests to the page’s site. With `*/path`, check the widget module’s final URL after redirects. Service Home uses its own page origin. If startup reports an invalid setting, correct it and rebuild before testing again.

**Network failure in automatic mode.** Check connectivity and the exact route, including the trailing slash. A generic browser error alone cannot identify a redirect. Check the host logs for a 3xx response. Serve the route directly or rewrite it internally, including nested moderation paths. The browser will refuse even same-origin API redirects in this mode. Changing `ALLOW_ORIGIN` cannot reroute traffic.

- **CORS error:** verify that the exact origin of your website (scheme, hostname and port) matches an entry in `ALLOW_ORIGIN`, and that your widget uses the intended API address. Check the settings for [your chosen arrangement](INSTALLATION.md#add-comments-to-your-website). Redeploy and use the matching widget files.
- **HTTP 403 on a write while signed in:** the API may have rejected the requesting origin or the user's permission. Verify the origin and cookie-write settings and read the response before changing participation policies. CORS permission and authorization to write are different checks. A literal `*` and page patterns do not grant cookie-authenticated write access.
- **A new page cannot start a discussion.** Check `canFirstVisitCreateTopic` and the origin of the request. If `TOPIC_CREATION_ALLOWED_PAGES` is set, inspect the browser’s actual `Referer`. An empty list denies creation and an origin alone cannot match a path. Avoid broadening session trust to solve a page restriction. See [Allowed origins and new discussions](CONFIGURATION.md#allowed-origins-and-new-discussions).

### Signing in does not work or does not persist

If the API returns `403` with `Session cookie changes require a trusted origin`, check the API URL and the exact origin of the page starting sign-in or logout. A cross-origin embed needs an exact or bounded match in `ALLOW_ORIGIN`. A `403` that says guest accounts are forbidden points to the site policy for new guests. [Origin configuration](CONFIGURATION.md#allowed-origins-and-new-discussions) · [Participation policy](POLICY.md)

If guest sign-in returns `405` after an upgrade, check the request method in the Network tab. An older widget can still send `GET /gauth`. Publish the widget files that match the updated API, which expects `POST /gauth`. [Upgrade guide](MAINTENANCE.md#update-your-installation)

If sign-in fails on your own demo, check the configured owner handle and current password in the hosted settings. Use **Login**, not registration, to sign in as the owner. See [Owner sign-in](CONFIGURATION.md#owner-sign-in-and-password-changes). Check that the required user ID index was verified.

If sign-in works on the demo but not your website, check that the widget uses the new API address rather than the original Netlify hostname. The recommended installations use either a subdomain of your own domain or one Netlify project hosting both website and API. Two separate `netlify.app` projects are not the same site.

Check the trusted origins and try a fresh browser session. Same-site installations use the default Strict cookie. A browser may refuse to store or send a session cookie between unrelated sites. Use a same-site arrangement with ordinary browser privacy protections enabled. [Cookie mode and hosted verification](CONFIGURATION.md#partitioned-sessions)

## Comments are held or email does not arrive

A saved comment containing a link or matching a private moderation term may be held for review. The author and moderator can see its text, but an ordinary reader cannot. Check the moderation reason using an authorized account; do not broaden access to make held text visible. See [Moderation](MODERATION.md).

For optional email delivery, check the selected provider, verified sender, configured recipient list, spam folders and provider limits. A saved comment does not prove that notification delivery succeeded. Follow [Notifications](NOTIFICATIONS.md) for provider-specific checks.

## Ask for help

If you still cannot identify the problem, [open an issue](https://github.com/rendall/simple-comment/issues/new). Include:

- The Simple Comment revision or release, the last successful checkpoint, and the step that failed.
- Your hosting arrangement, whether the demo works, the browser/version if relevant, and what you expected versus observed.
- The relevant command's exit status or HTTP status, and a short sanitized error message from the deployment, function or browser console.

Remove passwords, database URIs, API keys, session tokens, cookies, account records, email addresses and unpublished comment text. Do not attach full environment dumps, network captures, raw logs or screenshots containing secrets. Function logs and moderation notices can contain private information. See [Installation security](INSTALLATION_SECURITY.md) for responding to an accidental disclosure. Report suspected software vulnerabilities using the [security policy](../SECURITY.md), not a detailed public issue.

After fixing the problem, repeat the failed checkpoint before continuing.
