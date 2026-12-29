# Maintaining your installation

This guide covers existing Netlify installations. For Compose or native Node.js, use [Independent hosting](INSTALLATION_SELF_HOSTED.md), including offline updates and local backups. For a fresh installation, follow [Installation](INSTALLATION.md).

## Keep your installation healthy

You own the installation, including its provider accounts and data. Periodically check your Netlify and Atlas usage, availability and billing, your moderation queue and your backups. Review the [configuration reference](CONFIGURATION.md) before changing settings and [Installation security](INSTALLATION_SECURITY.md) for advice on protecting credentials and backups, and keep a private record of the deployed revision, project, cluster, database name, website addresses and where credentials are stored. Do not put credential values in that record.

## Back up your data

Your GitHub fork contains the application, not the comments and accounts in MongoDB. A Netlify deploy is not a database backup.

Choose a backup method for your Atlas tier and the amount of data you are willing to lose if something goes wrong. See [Atlas backup and restore options](https://www.mongodb.com/docs/atlas/backup-restore-cluster/). Some tiers offer managed snapshots. Atlas also describes [an optional paid backup subscription for Free clusters](https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/) as a limited-availability preview; do not assume it is enabled or available in your account.

For a small installation without managed backups, use MongoDB Database Tools, including `mongodump` and `mongorestore`. These produce and restore BSON data and index metadata, rather than a spreadsheet or JSON export of visible comments.

1. Install the [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/installation/). In Atlas, open the intended cluster's [Command Line Tools instructions](https://www.mongodb.com/docs/atlas/command-line-tools/) and follow the binary export instructions. Choose your actual `DATABASE_NAME`, including both the `comments` and `users` collections. Check the [mongodump documentation](https://www.mongodb.com/docs/database-tools/mongodump/) for options such as a compressed archive.
2. Use suitable backup credentials and restrict network access where possible. Prefer a password prompt or the tool's protected configuration mechanism to embedding credentials in commands, shell history or filenames. Keep any administrative restore credentials separate from the deployed application's credentials.
3. For a consistent manual backup, pause all writers and let in-flight requests finish before dumping. Free and Flex clusters do not support the oplog options for a consistent live-write dump and replay; see [Atlas command limitations](https://www.mongodb.com/docs/atlas/unsupported-commands/). For a planned index upgrade, take the backup during the maintenance window after writes have drained.
4. Check that the backup command finished successfully. Keep the archive in encrypted, access-controlled storage, separate from the live database and your repository. Record the date, release and target database without recording secrets.
5. Rehearse restoring the backup using [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/) or the [Atlas restore instructions](https://www.mongodb.com/docs/atlas/import/mongorestore/). Choose an isolated, compatible cluster or database, never your live target for a rehearsal. For an Atlas destination, its [command-line tools instructions](https://www.mongodb.com/docs/atlas/command-line-tools/#connect-with-mongorestore) specify the `Atlas admin` database user role for `mongorestore`. Use a separate, temporary restore credential in the isolated project, not the live application's database user, and remove that access after the rehearsal. Verify the destination carefully, check record counts and indexes, and test the matching application against the restored data. Protect this copy as you would production data; keep it private and do not send real moderation emails from it.

A backup is useful only if you can restore it. Repeat the rehearsal after material changes to your backup process. Schedule regular backups and take a fresh recoverable one before a significant upgrade. Database Tools commands and privileges vary by provider and tier; this guide does not prescribe a universal restore command.

## Check for updates

Service Home shows the package version declared by your build. A **development build** label means that the package version has no matching stable release number in the checkout. Even a matching number cannot identify local changes to a fork. Keep the exact revision in your own deployment records.

When you open Service Home as an administrator or owner, your browser checks the [public release file](https://raw.githubusercontent.com/rendall/simple-comment/master/releases/latest.json). It saves a successful result locally for 24 hours. **Check for updates** requests the file again, even if you dismissed an update. A failed check leaves the installed version unchanged. No update installs automatically.

**Dismiss** remembers the available major and minor version in this browser on this site. Dismissing 1.3.2 also hides automatic notices for 1.3.3 and other 1.3.x patches. A newer 1.4.0 or 2.0.0 can prompt again. Manual checks keep that preference. Clearing site data removes it. If browser storage is blocked, dismissal lasts only until you reload or leave Service Home.

The browser requests one public file without cookies, a referrer, an installed version or account details. Normal network information, including the browser's origin and IP address, can reach GitHub. Sites with restrictive Content Security Policy must allow connections to `https://raw.githubusercontent.com` for this check to work. A blocked request leaves other Service Home features usable. The embedded widget does not perform this check.

### Publish a stable version (project maintainers)

Keep [the release marker](../releases/latest.json) at `{"version":null}` until the first stable release. When publishing a stable release, set its `version` to the new stable number from [package.json](../package.json), for example `{"version":"1.0.1"}`. Include the matching files in the release checkout and publish the marker on upstream `master`. Keep the marker unchanged on development commits, prereleases and routine redeploys. The next development cycle should use a development package version.

Verify the [canonical HTTPS file](https://raw.githubusercontent.com/rendall/simple-comment/master/releases/latest.json) returns the published number and permits anonymous cross-origin reads. Check it from an independent installation using **Check for updates**. This publication step belongs to the upstream release. Operators updating a fork only need to take the matching source files and rebuild.

## Update your installation

1. Review the changes you intend to deploy, including any [moderation upgrade guidance](MODERATION.md#upgrading-an-existing-installation) and database requirements below. Record the current deployed commit and keep the matching widget files.
2. Confirm backup and restore readiness. Test the new release on an isolated installation, with its own database and credentials, before introducing it to your community. Do not run first-time setup against an existing live database indiscriminately.
3. Update your fork deliberately. GitHub explains [how to sync a fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork). Review incoming changes and retain your own customization. If your production branch is linked to Netlify, updating that branch may trigger a live deploy; plan the timing and [lock or control production publishing](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#locked-deploys) if needed. Do not discard local customizations to resolve a conflict.
4. Apply only the required database changes using the matching release checkout. For the unique user ID index, follow the account-write gate below.
5. Publish the compatible release and verify your Service Home and website. If you publish widget files separately on your website, replace the whole generated asset set with files from the same build. Check a fresh discussion, guest or ordinary-user posting, owner login and moderation visibility using the [installation checks](INSTALLATION.md#try-your-comment-service) and [moderation checks](MODERATION.md#verify-a-deployment). If notifications are enabled, check delivery as well.

The widget sends the guest profile to `POST /gauth`, which creates the account before issuing the session. Publish the matching widget files with the API and reload open demo tabs before testing guest sign-in. Older widget builds may send a request without the required profile. [Guest authentication API](API.md#gauth)

### Upgrade the demo's account sessions

For the Simple Comment demo's account-session upgrade, the operator deploys the matching API and widget builds with a one-time `JWT_SECRET` rotation in an approved window. Record the deployed revision and use the [signing-key procedure](CONFIGURATION.md#generate-a-signing-key). Visitors sign in again and Bearer API clients obtain fresh tokens. Preserve browser storage for returning guests. On the demonstration page, check the configured owner sign-in, a new guest sign-in and recovery of a previously saved guest under the same ID. [Account session rollout](https://github.com/rendall/simple-comment/issues/400)

## If an update goes wrong

**Application rollback is not data rollback.** Netlify can [republish a previous successful deploy](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#rollbacks). It does not undo changes made to your external MongoDB database. Review the older release's compatibility with the current data and indexes, and restore matching widget assets on your website. Check the active configuration too, particularly after credential changes. A later automatic deploy can overwrite the rolled-back version.

**Do not roll back across the moderation release casually.** Older versions do not respect moderation holds and may expose unpublished comments. See [the moderation rollback warning](MODERATION.md#upgrading-an-existing-installation). Keep the required unique user ID index in place and keep account writes paused if the restored version cannot safely handle duplicate IDs.

Restoring a database can discard newer comments and account changes. Isolate writers, preserve the current data if safe to do so, and verify a recovery copy before choosing whether to restore or repair the live data. Follow the provider's recovery instructions for your actual tier, and confirm the application is compatible with the restored data before reopening access. Do not delete records, indexes or reservations as a generic recovery step.

### Change or roll back the cookie mode

To change `PARTITIONED_COOKIES`, deploy the chosen mode with a fresh `JWT_SECRET`. Visitors sign in again and Bearer API clients obtain fresh tokens. Keep the current key for routine deployments in the same mode.

For an authentication rollback, rebuild a compatible release with a fresh key, trusted session-origin checks and matching widget files. Netlify retains each deploy’s Functions settings. Verify that former deployments still holding a retired key are out of service or access-restricted. Check sign-in, reply and logout before reopening participation. [Configuration](CONFIGURATION.md#partitioned-sessions) · [Netlify Functions settings](https://docs.netlify.com/build/functions/environment-variables/#overrides-and-limitations)

## Upgrading an existing installation

For the [held comments queue](held-comments.md#database-setup), use the same check, apply and final check sequence below with `--only=comments.isApproved`. This non-unique index speeds up filtering and leaves existing comments unchanged.

Verify the target and confirm backup and restore readiness. Use the command from the release checkout. Check the existing indexes, rehearse on a copy, and choose a change window based on build cost and available resources. For a selective rollout of the comment parent index, run these steps in order. Review the first result before applying and run the final check to confirm the new state. [Staging and rollout procedure](archive/database-index-setup.md#staging-and-rollout)

```sh
yarn setup:database --check --only=comments.parentId
yarn setup:database --only=comments.parentId
yarn setup:database --check --only=comments.parentId
```

After the parent index is in place, use the same sequence for the comment and topic ID index. [Comment ID rollout procedure](archive/comment-id-index.md#staging-and-rollout)

```sh
yarn setup:database --check --only=comments.id
yarn setup:database --only=comments.id
yarn setup:database --check --only=comments.id
```

Before a new ID index is built, the command checks for missing or non-string IDs, including arrays, and duplicate IDs under the collection's default collation. If it reports an ID conflict, keep the existing indexes and records in place and review the data on a staging copy before retrying.

For a comment index rollback, use Atlas or your MongoDB administrative tool to remove only the index whose creation you can attribute to this rollout. Preserve reused indexes. A compatible definition reported after a concurrent or interrupted build does not establish who created it. Record any rolled-back index in your rollout notes. Use `--check` for inspection and targeted `--only=collection.field` applies for other requirements until the index is approved again. An unscoped apply would recreate it.

## Upgrading the user ID index

Before the approved maintenance window, confirm the target and backup, rehearse on a copy, and inspect with `yarn setup:database --check --only=users.id`. A missing index gives a nonzero result and can be built if the target has no conflict. Setup validates the stored IDs of active accounts and deleted-account reservations even when it finds a compatible unique index. Resolve reported conflicts through a separate reviewed procedure that preserves account and reservation data during setup. [Account index rollout procedure](archive/unique-user-id-index.md#account-write-gate-and-rollback)

Use the deployment's controls to suspend all account-writing routes and drain work already in flight. Cover `POST /user`, account updates and deletion under `/user/{id}`, guest creation in `POST /gauth`, and owner initialization in `POST /auth`. Include authenticated owner profile reads if an older deployment can still initialize the owner that way. Pause scripts and other services that write to the accounts collection. If those API routes cannot be isolated, use a short API maintenance window.

```sh
yarn setup:database --only=users.id
yarn setup:database --check --only=users.id
```

Keep account writes paused while setup reports a conflict or an unverified index. Review the report and run check again before retrying. After verification, deploy or confirm the compatible application release and pass a controlled account smoke check before reopening public account writes.

Retain the unique `users.id` index during ordinary application rollback. Keep account writes paused if the restored release cannot handle a duplicate-key conflict correctly. Resume after restoring a compatible release or completing an approved recovery.

## Interpret index results

| Result                                                | What to do                                                                                                                                                                                                |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compatible`                                          | Record the reported index name. Reuse an existing compatible definition; it need not have the default name.                                                                                               |
| `missing` in check mode                               | A nonzero exit is expected. Review whether the selected index is eligible to be created before applying it.                                                                                               |
| `conflict`, `unknown`, or still `missing` after apply | Stop. Preserve the existing records and index definitions. Reinspect before retrying; an interrupted build may still be running. Keep account writes paused while the unique user ID index is unverified. |

See the [shared command behavior](archive/database-index-setup.md#command-behavior). Do not use an unscoped apply to recreate an intentionally rolled-back index.

## Pause account writes safely

For a live user ID index upgrade, plan a maintenance window. Suspend the direct API routes listed above while uniqueness is being established. A hidden widget or disabled signup button leaves those routes accessible.

One approach on Netlify is to [disable the project](https://docs.netlify.com/manage/projects/disable-project/) temporarily using **Project configuration → Configuration → Danger zone → Disable project**. This affects the entire project, including your website if you host both together. This method was exercised on the Simple Comment demo in [#377](https://github.com/rendall/simple-comment/issues/377); it does not prove that every other deployment or alias is disabled.

- Identify every live API address and deploy URL that shares this database. Check signed-out requests to `/.netlify/functions/user`, `/.netlify/functions/user/TEST-ID`, `/.netlify/functions/gauth` and `/.netlify/functions/auth`, including known aliases. Confirm that the platform is serving an offline response and that these probes do not invoke the functions. Check [function logs](https://docs.netlify.com/build/functions/logs/). Stop if any route reaches the app.
- Stop scripts, jobs and other services that write accounts. Allow in-flight requests to finish according to the actual deployment's execution limits; verify that no outstanding writes remain. Do not rely on a universal timeout.
- While writes are paused, take the required backup, check, apply only eligible missing indexes, and independently verify the unique `users.id` index.
- Only after verification and confirmation of a compatible application release, re-enable access for a controlled smoke check, keeping unrelated writers paused. If the platform cannot isolate the smoke check from public access, minimize that exposure and disable the project again immediately if it fails. Check account creation, sign-in and reads with test credentials before resuming other writers. The unique index must remain in place.

Record the release, index names, sanitized status lines, exit codes and smoke-check results. Never publish connection strings or account records.
