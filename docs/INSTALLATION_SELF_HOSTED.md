# Run Simple Comment on your own server

This experimental production deployment runs Service Home, the widget and the API in one Node.js process. The default installation adds a private, authenticated MongoDB Community server. You control the files, credentials, data, backups, TLS and updates. You need no GitHub, Netlify, Atlas or Simple Comment account.

Use this guide for a Linux server. The [guided Netlify installation](INSTALLATION.md) is the recommended browser-based option for 1.0. [Local development](INSTALLATION_LOCAL.md) uses different settings and development servers. Keep each installation in a separate directory.

## Quick installation

Use a current Linux host with Docker Engine 28 or later, the Docker Compose v2 plugin (2.24.4 or newer), a POSIX shell and standard Unix tools. Check that the host supports MongoDB 8.0, including AVX on x86-64. Start with about 1–2 GiB available for a small running installation, plus room for your OS, data and backups. Allow several GiB of RAM and disk for a source build or build on another compatible machine. See [measurements and limitations](SELF_HOSTING_VERIFICATION.md).

1. Obtain the source and unpack it in a private directory named `simple-comment`. Keep hidden files, including `.env.example` and `.dockerignore`. If you prefer Git and the evaluation branch is available, use `git clone --branch support-independent-hosting https://github.com/rendall/simple-comment.git`.
2. Run these commands from the parent directory.

   ```sh
   cd simple-comment
   docker compose version
   sh standalone/init.sh
   ```

3. Open `.env` in a text editor. Enter your **one owner contact email** in `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`. Save `SIMPLE_COMMENT_MODERATOR_ID` and the generated `SIMPLE_COMMENT_MODERATOR_PASSWORD` in your password manager. You can choose your own handle before the first sign-in. Leave `PUBLIC_URL=http://127.0.0.1:3000` for a loopback trial. For a live installation, use your permanent HTTPS origin and [set up the proxy](#https-and-reverse-proxies).
4. Build and start the service. This first build downloads base images and locked dependencies.

   ```sh
   docker compose config --quiet
   docker compose up -d --build --wait --wait-timeout 120
   docker compose ps
   curl -fsS http://127.0.0.1:3000/readyz
   ```

5. Open **exactly** the address in `PUBLIC_URL`. For the loopback trial on a remote server, run `ssh -N -L 3000:127.0.0.1:3000 user@server` on your computer, then open <http://127.0.0.1:3000/>. Sign in with the owner handle and password. First sign-in creates the owner. Choose **Test your installation**, post `Hello **world**` and reload. This is a real, normally public discussion. Use harmless text.

The initializer refuses to replace existing settings. It creates private `.env` and `.simple-comment/` files with independent random passwords and a token signing key. Keep them together, out of source control and away from your web root. Anyone with Docker or administrative access can read service secrets. Avoid sharing full Compose configuration, environment dumps, request logs and backups.

## Connect your website

For example, with the comment service and a blog on sibling HTTPS domains, set these values in `.env`.

```dotenv
PUBLIC_URL=https://comments.example.org
ALLOW_ORIGIN=https://blog.example.org
PARTITIONED_COOKIES=false
```

Apply changes with `docker compose up -d --no-deps --force-recreate --wait app`. Use this command after editing any runtime settings or terms file. A simple restart can retain the old environment or a replaced file. Rebuild only for code, policy or bundled appearance changes.

- Use the exact lowercase browser origin, including any non-default port. Omit paths, credentials, trailing slashes, queries and fragments. The service recognizes its own origin. List additional trusted sites separated by commas. Leave the list empty for the service alone.
- Trust only sites whose code you control. A trusted website can use a reader's credentials. A literal `*` grants public, noncredentialed CORS only. Use exact origins unless you need [bounded wildcards or first-visit page restrictions](CONFIGURATION.md#allowed-origins-and-new-discussions). A page restriction requires suitable browser referrer evidence. These controls do not make public discussions private.
- For unrelated top-level sites use HTTPS and `PARTITIONED_COOKIES=true`. Each top-level site has its own sign-in in compatible browsers. Same-site pages can share login and logout. Test actual target browsers. When switching modes, rotate `JWT_SECRET` too, including on rollback. This requires everyone to sign in again.

In Service Home choose **Connect your website**. Copy its three elements to the client site. Place the link in the head, the placeholder where comments belong and the module after it.

```html
<link
  rel="stylesheet"
  href="https://comments.example.org/css/simple-comment-style.css"
/>
<div id="simple-comment"></div>
<script
  type="module"
  src="https://comments.example.org/js/simple-comment.js"
></script>
```

By default, the first visit to an authorized page creates a discussion using the URL pathname. The same pathname on two websites using this installation can share a discussion. Queries and fragments do not select separate discussions. For a deliberate selection, open **Discussions → Create discussion**, enter a title, then copy **Use on website** immediately after the standard module. For an identifier of `spring-festival` it looks like this.

```html
<script type="module">
  window.setSimpleCommentDiscussion("spring-festival")
</script>
```

Keep these modules in order without `async`. See [prepared discussions](create-discussion.md) for external-script alternatives. If your website enforces a Content Security Policy, allow the service origin where needed for scripts, styles, fonts and connections. Review [CSP testing](CSP_TESTING.md) and test with your policy enforced. Never disable browser protections to make an embed work.

In a separate browser profile try posting as a guest, registering, replying, editing and signing out. Check that a reload shows the right thread. The API keeps its existing [public paths](API.md), including `/.netlify/functions`. These requests go directly to your server. The module resolves its final origin and Service Home uses its page origin. No API URL setting or Netlify software is needed at runtime.

## HTTPS and reverse proxies

Compose publishes only `127.0.0.1:3000`. Keep MongoDB and the upstream port private. Terminate TLS at your own proxy. On a private network use local DNS and certificates trusted by every client. HTTP is accepted only for loopback testing. Serve a dedicated origin at its root. If the upstream port is busy, set `APP_PORT` in `.env` and change the proxy target accordingly.

For example, inside an Nginx server block configured for `comments.example.org` with a valid certificate, use the following location.

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header Connection "";
    proxy_cache off;
    client_max_body_size 64k;
}
```

Route all paths unchanged. Keep the upstream URL free of a trailing slash or rewrite. Preserve encoded slashes, queries, Origin, Referer, Sec-Fetch-Site, Authorization, Cookie and Set-Cookie. Reject ambiguous duplicate credentials at the edge. Leave CORS to the application. Avoid redirects for API requests or caching private responses. Use the canonical public Host with any non-default port. The app checks Host and derives cookie security and request origin from `PUBLIC_URL`. It ignores forwarding headers.

Redirect ordinary HTTP visits to HTTPS at the edge. Configure certificate renewal, access controls, reasonable connection and rate limits, particularly on login and registration, and private log retention. Keep credentials, cookies and comment bodies out of access logs. Limit health endpoints to your monitoring network if desired. Set HSTS once TLS works reliably.

## Configuration and accounts

[The template](../.env.example) contains the editable settings. Keep the generated lines at the bottom of `.env`. Use one setting per line. Single quotes preserve literal dollar signs and hashes in Compose. Avoid shell overrides and never source the file as a shell script.

| Setting                                  | How to use it                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SIMPLE_COMMENT_MODERATOR_ID`            | Owner handle of 5–36 lowercase letters, digits, hyphens or underscores. Guest ID patterns are reserved. Keep it stable. Never assign another user's ID.                  |
| `SIMPLE_COMMENT_MODERATOR_PASSWORD`      | Generated for you. If replacing it, use 16–72 printable ASCII characters without surrounding spaces. Changing it affects new logins.                                     |
| `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` | One valid address for the initial profile and optional notifications. No mailbox connection is required. Later changes do not rewrite the stored profile.                |
| `JWT_SECRET`                             | Keep this independent 64-digit hex key stable across restarts. To revoke existing tokens, replace it with a new secret from `openssl rand -hex 32` and recreate the app. |
| `DB_CONNECTION_STRING`, `DATABASE_NAME`  | Leave generated values in place for the supplied database. The application uses a dedicated `readWrite` user.                                                            |
| `TOPIC_CREATION_ALLOWED_PAGES`           | Optional comma-separated patterns limiting automatic creation. Omit the line to allow all pages on authorized sites.                                                     |
| `MODERATION_TERMS_FILE`                  | Native path to the private file. Compose supplies the fixed read-only mount described below.                                                                             |

Change your public display name in Service Home. Use **Discussions** to prepare, find and manage topics. Change participation rules in [src/policy.json](../src/policy.json), then rebuild the application. See [participation policies](POLICY.md). For site-specific styling, add scoped overrides after the default stylesheet or supply your own as described in [Styling](STYLING.md).

## Private moderation terms

Links automatically trigger review. For additional checks, edit `.simple-comment/moderation-terms.txt` as UTF-8 plain text. Put one phrase per line. Blank lines and lines starting with `#` are ignored. Matching is case-insensitive and includes substrings. Leave the file present and empty to disable term matching. Compose mounts only this file, read-only, outside public assets. Keep the parent directory mode 0700. The file inside must be readable by the container's unprivileged user.

Recreate the app after editing. Missing or invalid configured files prevent startup. No token, upload or rebuild is needed. Try a harmless test term in a reply. All authors, including the owner, are subject to moderation. Check that the author sees the hold, a signed-out reader cannot read it, and **Review comments** lets the owner approve it. You can also unpublish and republish comments. See [Moderation](MODERATION.md) for the controls. The Blobs instructions there apply to Netlify only.

## External services and offline use

Email is off by default. For notification delivery, uncomment exactly one complete pair in `.env` and use a verified sender.

- Resend uses `RESEND_API_KEY` and `RESEND_FROM`.
- SendGrid uses `SENDGRID_API_KEY` and `SENDGRID_VERIFIED_SENDER`.

Recreate the app. Check [notification behavior](NOTIFICATIONS.md) and verify delivery. Enabling email discloses comment content, including held text, and author details to the provider and recipient. Remove both lines to turn it off.

Standalone Service Home makes no release checks. Assets, fonts, Markdown, authentication and private terms are local. With local MongoDB and no mail provider, you may block outbound internet access. Provide private DNS, TLS and timekeeping as needed. Readers can still choose to follow external links. Keep a copy of the source, this guide, both images and the private backups. For example, from a directory named `simple-comment` with the default Compose project name, transfer images between compatible machines using the following commands.

```sh
# On the connected build machine
docker image save -o ../simple-comment-images.tar simple-comment-app:latest mongo:8.0
# On the offline host with the same project name and settings
docker image load -i ../simple-comment-images.tar
docker compose up -d --no-build --pull never --wait
```

Adapt the image tag to your actual project. Keep the images if you need to restart without registries. A new source build needs the base images, locked packages and build tools. Keep those or a private mirror if you want to rebuild independently.

## Persistence and monitoring

MongoDB stores comments and accounts in the Compose project’s named `data` volume. The private directory contains the separate MongoDB credentials. Changes to `.simple-comment/mongo.env` alone cannot rotate database passwords on an existing volume. Use MongoDB account management, then update all matching private files and recreate the affected services.

Run `docker compose ps` and `docker compose logs --tail 50 app`. On every startup the app checks and prepares all five required indexes before listening. It refuses incompatible indexes or malformed stored IDs. Large databases can take longer. `/healthz` checks the HTTP process. `/readyz` additionally checks a database ping and returns 503 during outages. Both are GET or HEAD requests. Readiness does not test every permission or email delivery.

Both services restart unless stopped. Enable Docker at boot. Use `docker compose stop` and `docker compose up -d --wait` to stop and resume. Preserve the directory or Compose project name. A new project gets a different volume. **Do not run `docker compose down -v` or prune the data volume.**

## Backup and restore

Schedule backups according to how much discussion history you can lose. Use encrypted storage with restricted access outside this checkout. With the bundled database and app running, stop any other writers and run this command from the project directory.

```sh
sh standalone/backup.sh
```

The helper creates a private directory under `..` by default. To choose another existing parent directory, use `sh standalone/backup.sh /path/to/backups`. It stops the app, dumps MongoDB, archives the settings, checks both files and writes a `COMPLETE` marker. Ignore directories without this marker. It attempts to restart the app after a successful stop even if the backup fails.

Monitor the exit status. A backup or restart failure returns a nonzero status. If the restart alone failed, the completed backup remains available. Check `docker compose ps` and the logs, fix the cause and run `docker compose up -d --no-build --wait`. Rehearse recovery to check the contents. Protect the settings archive like an owner password. Back up your exact software version, local customizations, proxy settings and certificates separately.

**Rehearse recovery in a fresh directory, with a different Compose project and an empty volume.** Use compatible code and database versions. For example, unpack the source in a sibling directory called `restored`. Leave public traffic disconnected. Adjust the backup path and local port below. Use only a trusted settings archive. Preserve its permissions so the app can still read the terms file inside the private directory.

```sh
cd ../restored
tar -xzpf ../sc-backup.XXXXXXXX/settings.tar.gz
export APP_PORT=3100
# In .env disable real mail and set PUBLIC_URL=http://127.0.0.1:3100
# For this HTTP trial set PARTITIONED_COOKIES=false and rotate the copied JWT_SECRET
# Alternatively, use an isolated HTTPS proxy and keep the original cookie mode
docker compose up -d mongo
docker compose logs -f mongo
# After "MongoDB init process complete" and the final "Waiting for connections", press Ctrl+C
sh standalone/database.sh restore < ../sc-backup.XXXXXXXX/comments.archive.gz
docker compose up -d --build --wait
```

For offline recovery tag the saved app image as `restored-app:latest` and use `--no-build --pull never` in place of `--build`. The restore helper refuses a nonempty database and never drops collections. Check the restored counts, sign in, compare published and held replies and try a fresh write. Keep only one live installation accepting writes. Retire old credentials if the backup predates a rotation.

## Updates and rollback

1. Read the release notes and check compatibility with your data, indexes, authentication and local changes. Keep your current revision and image. With the default project name, use `docker image tag simple-comment-app:latest simple-comment-app:rollback`.
2. Test the new source on a restored copy. Take a final backup during a quiet period. Preserve `.env`, `.simple-comment/`, your proxy and the project name. Never rerun initialization during an upgrade.
3. Put the reviewed source in place and run `docker compose build --pull app`, then `docker compose up -d --no-build --wait`. Verify readiness, login, posting and moderation. Manage MongoDB patch updates separately with a backup and test restore. Follow MongoDB's upgrade procedure before changing major versions.
4. To roll back a compatible application, restore the previous source and settings, run `docker image tag simple-comment-app:rollback simple-comment-app:latest` and `docker compose up -d --no-build --force-recreate --wait app`. Keep current secrets if earlier ones were revoked. If data or indexes are incompatible, stop writes and restore the matching backup separately. Reconcile any later writes before cutover. Older code that cannot enforce existing holds could disclose private comments.

## Native Node.js or external MongoDB

You can use an existing authenticated MongoDB server on a protected network. Create a dedicated database and a user with only `readWrite` there. Use a private URI with credentials encoded for MongoDB, the correct authentication database and TLS for non-local connections. Standalone database names allow 1–63 letters, digits, underscores or hyphens. Avoid system databases. Back up this database with your own tools. The supplied dump helper is only for the bundled MongoDB.

- **Compose with an existing database.** Run the initializer, replace `DB_CONNECTION_STRING` and `DATABASE_NAME` in `.env`, then use `docker compose up -d --build --no-deps --wait app`. Keep using `--no-deps app` when recreating that app. Inside a container, localhost refers to the container itself.
- **Native service.** Install Node.js as pinned in [the version file](../.nvmrc) and Yarn Classic 1.22.22. As an unprivileged user in a separate checkout, run the following.

```sh
yarn install --frozen-lockfile --production=false
yarn build:standalone
sh standalone/init.sh
# Edit .env as above, including the authenticated MongoDB URI and owner email
node --env-file=.env standalone/build/server.cjs
```

The native build produces a self-contained `standalone/build/` directory. Deploy the directory together with the private settings outside it. Run the final command under your process manager with the project root as working directory, a dedicated account, automatic restart and 20 seconds to stop. Use the exact Node version on the runtime host. It needs no Yarn, Netlify CLI or development server. Native `HOST` and `PORT` default to `127.0.0.1` and `3000`. Exported process settings take precedence over the environment file.

## Troubleshooting and limits

| Symptom                                    | Action                                                                                                                                                                                                                       |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Startup fails or restarts                  | Check app logs and `docker compose config --quiet`. Correct the named setting, recreate the app and check readiness. Confirm the private terms file is readable UTF-8.                                                       |
| Yarn certificate error in Docker           | If your registry uses a private certificate authority, supply its trusted public certificate using the optional [build secret](SELF_HOSTING_VERIFICATION.md#build-environment-qualification). Keep TLS verification enabled. |
| Database unavailable or index conflict     | Check database logs, free space, credentials and volume identity. Preserve a backup. Resolve the specific conflict on a copy before retrying. Never drop records or indexes to bypass checks.                                |
| HTTP 421 or a login that disappears        | Match the configured public scheme, Host and port. Use the exact URL in your browser and preserve Host through the proxy. Use HTTPS for cross-site sessions.                                                                 |
| Widget cannot connect or first visit fails | Check the module URL, browser console, site CSP, CORS origin, cookie mode, creation policy and page restrictions. Verify that the proxy preserves encoded paths.                                                             |
| Lost password or exposed secrets           | Change the owner password and rotate the signing key to invalidate tokens. Rotate compromised database and mail credentials at their source. Keep the owner handle unchanged.                                                |

This is a single-server design with no automatic failover. Requests have a 64 KiB uncompressed UTF-8 body limit, a 16 KiB HTTP parser limit and at most 128 header fields. Keep these limits in mind if you raise the default 5,000-character policy. Email delivery and arbitrary custom builds need operator verification. Check the [verification record](SELF_HOSTING_VERIFICATION.md) before relying on this experimental branch in production.
