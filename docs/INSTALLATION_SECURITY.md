# Keeping your Simple Comment installation secure

Running Simple Comment yourself gives you control over your community's data. It also gives you responsibility for keeping that data and your installation safe. You don't need to be a security specialist to get started. The [installation guide](INSTALLATION.md) includes the essential precautions; this guide explains them in more depth and helps you respond if something goes wrong.

## What you are protecting

Your installation is made up of accounts and services you control: GitHub for the software, Netlify for the running comment service, MongoDB Atlas for the database, and optionally an email provider. Each has its own access controls. Someone who gains access to one service may be able to access another, change the software your visitors receive, or read or alter comments and account information.

Use HTTPS on your website and comment service. HTTPS encrypts traffic between the browser and the service; it is not end-to-end encryption of the stored comments. The server must read ordinary comment text to serve discussions and perform moderation. The database and authorized operators can access that text. If notifications are enabled, comment content and author details also pass through your email provider and the recipient's mailbox.

Simple Comment enforces account and moderation permissions on the server. Ordinary account passwords are hashed using bcrypt rather than stored as readable passwords. The service signs login tokens and uses HttpOnly cookies for browser sessions. It checks request origin when creating or expiring the session cookie and when the browser uses the cookie for writes. These protections do not replace safe account management, private credentials, software updates or careful hosting configuration. [Origin configuration](CONFIGURATION.md#allowed-origins-and-new-discussions)

## Protect your accounts

- Use a strong, distinct password or another secure sign-in method for each service, including your email account. Enable multifactor authentication wherever available. Keep recovery codes in a safe place.
- Limit GitHub repository access, Netlify project access and Atlas project access to people who need it. Review permissions and integrations periodically; revoke unused access and tokens.
- Create a [dedicated database user](MONGODB_ATLAS.md#create-a-database-user) with only `readWrite` on the Simple Comment database. Keep maintenance and restore credentials separate.
- [Network access in Atlas](MONGODB_ATLAS.md#allow-netlify-to-connect) applies to every cluster in a project. Prefer fixed outgoing addresses for builds and functions where available. If you permit connection attempts from any IPv4 address, use a project dedicated to Simple Comment and check every database user’s credentials and privileges.
- Keep your own website and comment service on the recommended same-site arrangement. Prefer exact entries in [`ALLOW_ORIGIN`](CONFIGURATION.md#allowed-origins-and-new-discussions). A hostname wildcard trusts every matching site with browser sessions. Exclude unreviewed code and third-party subdomains. Page restrictions cannot protect a session or make an existing discussion private. See the [configuration reference](CONFIGURATION.md#allowed-origins-and-new-discussions).

### Installing with AI assistance

Sign in to your service accounts yourself. Never paste passwords, verification codes, database connection strings or other secrets into an AI conversation. If your agent needs a secret to complete a task, use a secure credential-entry mechanism, such as Cloud Vault, a secrets manager or a secure environment variable binding, where available.

Some agents also support private terminal input, where you can enter a secret without displaying it. Ask your agent to investigate the available mechanisms. Ensure that secrets are not recorded in conversation history, terminal logs or command arguments, and that temporary copies are removed when no longer needed. If no suitable mechanism exists, perform the credential-dependent step yourself.

## Keep secrets separate from software

Simple Comment is open source. It is normal for your fork and your browser's widget files to be public. Your credentials, however, must remain private.

| Keep private                                                      | Configuration that need not be secret     |
| ----------------------------------------------------------------- | ----------------------------------------- |
| The complete database connection string and database password     | The database name                         |
| The owner password and JWT signing key                            | The owner username                        |
| Email provider API keys and private moderation-list access tokens | The website origin and public API address |

Contact email addresses and moderation data are also personal or private information, even though they are not necessarily credentials.

Keep local secrets in a private `.env` file or another protected credential store. Supply hosted secrets through the appropriate service's private environment-variable settings. Do not copy production credentials into `example.env`, `netlify.toml`, source code, frontend variables, public assets or screenshots. Variables exposed to the browser must not contain secrets. A Git ignore rule helps prevent accidental commits; it does not encrypt a file or undo a previous commit.

Do not share secrets in a support request, a chat with an assistant, or a full environment dump. Be especially careful with logs and network captures: they may contain cookies, authorization headers, private URIs, user emails or held comment text. See [safe error reporting](TROUBLESHOOTING.md#ask-for-help).

## Look after your data

Make [regular recoverable backups](MAINTENANCE.md#back-up-your-data), protect them with encryption and access controls, and rehearse a restore on an isolated database. Treat a database backup as sensitive as the live database; it may include password hashes, account records and unpublished comments.

Review who has access to moderation notices and private term lists. If you enable [email notifications](NOTIFICATIONS.md), use authorized recipients and disable debug logging after troubleshooting. Choose service locations, retention practices and access arrangements appropriate for your community.

Review and [deploy updates deliberately](MAINTENANCE.md#update-your-installation). Test changes with separate credentials and data where practical. Do not roll back to a release that exposes previously held comments or cannot safely handle unique account IDs.

## If a secret gets out

If a password, token or private connection string is accidentally committed, printed in a log, sent to someone or otherwise exposed, treat it as compromised. Deleting the message or file does not make the credential safe again.

1. **Contain the problem.** Identify the affected credential and service. If there is a risk of ongoing unauthorized access, take the affected service offline or restrict access using the provider's controls. Preserve enough private information to investigate, without circulating the exposed secret. Check other deployments and aliases that use the same credentials.
2. **Replace or revoke the credential.** Follow the guidance below. Generate a new independent value through the service or locally as appropriate. Never reuse the exposed value. Revoke the old credential promptly; if you need to stop the service to do that safely, do so.
3. **Update the affected settings.** Replace the value wherever it is legitimately used, including the correct Netlify deploy context, local maintenance configuration and any other authorized service. Redeploy or restart as needed. Ensure previous deploys cannot still use compromised settings; do not restore an old deploy as a way to undo rotation.
4. **Verify and investigate.** Confirm the relevant checkpoint works with the new credential, the old credential no longer grants access, and any affected account or data changes have been reviewed. Do not test a compromised credential in public or put it into a diagnostic. Check provider activity and access logs, and seek appropriate help if private information may have been accessed.

### Which credential was exposed?

| Credential                                                      | What to replace or revoke                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atlas database URI or password                                  | Change or revoke the affected database user's credential in [Atlas](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/). Copy or construct the updated URI using Atlas's instructions and update `DB_CONNECTION_STRING` in the relevant environments. Verify connectivity and the intended database.                 |
| Simple Comment owner password                                   | Set a new `SIMPLE_COMMENT_MODERATOR_PASSWORD` in Netlify and redeploy. New owner sign-ins use the new password, but old sessions remain valid unless their tokens cease to be valid. If the owner account may have been accessed, also rotate the signing key to invalidate old tokens and review moderation/account changes.    |
| JWT signing key                                                 | Generate a new independent `JWT_SECRET` using the [local generation command](CONFIGURATION.md#generate-a-signing-key). Replace it and deploy. Tokens signed with the old key will stop working on the updated service, so users must sign in again. Make sure older reachable deployments cannot continue accepting the old key. |
| Resend or SendGrid API key                                      | Revoke the key with the provider and create a replacement with only the required sending permission. Update the provider settings in Builds and Functions as appropriate, then deploy and verify delivery. See [Notifications](NOTIFICATIONS.md).                                                                                |
| GitHub or Netlify access token, or provider-account credentials | Revoke affected tokens/sessions and secure the provider account, including recovery methods. Review changes made with that access, then reauthorize only the integrations you need. Replace any other secrets the compromised account could access.                                                                              |

If a secret was committed to GitHub, [GitHub's sensitive-data guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) explains revocation and cleanup. Older commits, forks and copies may still contain it. Rotate first; do not rely on rewriting history to revoke access.

For the owner password and signing key, see [Owner sign-in and password changes](CONFIGURATION.md#owner-sign-in-and-password-changes). For a planned database restore or upgrade, follow [Maintenance](MAINTENANCE.md) rather than deleting records to recover access.

## Where to get help

If your installation is not working, use [Troubleshooting](TROUBLESHOOTING.md). If you believe you have found a security vulnerability in Simple Comment itself, use the project's [security policy](../SECURITY.md) to arrange private contact. Do not post exploit details, account data or credentials in a public issue.

Security is an ongoing responsibility, not another installation step. Keep your accounts protected, your secrets private and your backups recoverable.
