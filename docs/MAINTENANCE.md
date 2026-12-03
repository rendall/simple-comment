# Maintaining your installation

This guide is for installations that already have comments or accounts. For a fresh installation, follow [Installation](INSTALLATION.md).

## Upgrading an existing installation

Verify the target and confirm backup and restore readiness. Use the command from the release checkout. Check the existing indexes, rehearse on a copy, and choose a change window based on build cost and available resources. For a selective rollout of the comment parent index, run these steps in order. Review the first result before applying and run the final check to confirm the new state. [Staging and rollout procedure](plans/database-index-setup.md#staging-and-rollout)

```sh
yarn setup:database --check --only=comments.parentId
yarn setup:database --only=comments.parentId
yarn setup:database --check --only=comments.parentId
```

After the parent index is in place, use the same sequence for the comment and topic ID index. [Comment ID rollout procedure](plans/comment-id-index.md#staging-and-rollout)

```sh
yarn setup:database --check --only=comments.id
yarn setup:database --only=comments.id
yarn setup:database --check --only=comments.id
```

Before a new ID index is built, the command checks for missing or non-string IDs, including arrays, and duplicate IDs under the collection's default collation. If it reports an ID conflict, keep the existing indexes and records in place and review the data on a staging copy before retrying.

For a comment index rollback, use Atlas or your MongoDB administrative tool to remove only the index whose creation you can attribute to this rollout. Preserve reused indexes. A compatible definition reported after a concurrent or interrupted build does not establish who created it. Record any rolled-back index in your rollout notes. Use `--check` for inspection and targeted `--only=collection.field` applies for other requirements until the index is approved again. An unscoped apply would recreate it.

## Upgrading the user ID index

Before the approved maintenance window, confirm the target and backup, rehearse on a copy, and inspect with `yarn setup:database --check --only=users.id`. A missing index gives a nonzero result and can be built if the target has no conflict. Setup validates the stored IDs of active accounts and deleted-account reservations even when it finds a compatible unique index. Resolve reported conflicts through a separate reviewed procedure that preserves account and reservation data during setup. [Account index rollout procedure](plans/unique-user-id-index.md#account-write-gate-and-rollback)

Use the deployment's controls to suspend the account endpoint, including its direct routes, and drain work already in flight. Cover ordinary and guest registration, account updates, deletion into a reservation, and authenticated owner GETs that can create the owner or initialize a missing privilege. Pause other writers that target the accounts collection too. If the account endpoint cannot be isolated, use a short API maintenance window.

```sh
yarn setup:database --only=users.id
yarn setup:database --check --only=users.id
```

Keep account writes paused while setup reports a conflict or an unverified index. Review the report and run check again before retrying. After verification, deploy or confirm the compatible application release and pass a controlled account smoke check before reopening public account writes.

Retain the unique `users.id` index during ordinary application rollback. Keep account writes paused if the restored release cannot handle a duplicate-key conflict correctly. Resume after restoring a compatible release or completing an approved recovery.

## Interpret index results

| Result | What to do |
| --- | --- |
| `compatible` | Record the reported index name. Reuse an existing compatible definition; it need not have the default name. |
| `missing` in check mode | A nonzero exit is expected. Review whether the selected index is eligible to be created before applying it. |
| `conflict`, `unknown`, or still `missing` after apply | Stop. Preserve the existing records and index definitions. Reinspect before retrying; an interrupted build may still be running. Keep account writes paused while the unique user ID index is unverified. |

See the [shared command behavior](plans/database-index-setup.md#command-behavior). Do not use an unscoped apply to recreate an intentionally rolled-back index.

## Pause account writes safely

For a live user ID index upgrade, plan a maintenance window. The application must not accept account writes while uniqueness is being established. Hiding the widget or disabling a signup button is insufficient: the API has direct routes, and an authenticated owner profile read can create or initialize an account.

One approach on Netlify is to [disable the project](https://docs.netlify.com/manage/projects/disable-project/) temporarily using **Project configuration → Configuration → Danger zone → Disable project**. This affects the entire project, including your website if you host both together. This method was exercised on the Simple Comment demo in [#377](https://github.com/rendall/simple-comment/issues/377); it does not prove that every other deployment or alias is disabled.

- Identify every live API address and deploy URL that shares this database. Check signed-out requests to direct account routes such as `/.netlify/functions/user` and `/.netlify/functions/user/TEST-ID`, including known aliases. Confirm that the platform is serving an offline response and that these probes do not invoke the account function. Check [function logs](https://docs.netlify.com/build/functions/logs/). Stop if any route reaches the app.
- Stop scripts, jobs and other services that write accounts. Allow in-flight requests to finish according to the actual deployment's execution limits; verify that no outstanding writes remain. Do not rely on a universal timeout.
- While writes are paused, take the required backup, check, apply only eligible missing indexes, and independently verify the unique `users.id` index.
- Only after verification and confirmation of a compatible application release, re-enable access for a controlled smoke check, keeping unrelated writers paused. If the platform cannot isolate the smoke check from public access, minimize that exposure and disable the project again immediately if it fails. Check account creation, sign-in and reads with test credentials before resuming other writers. The unique index must remain in place.

Record the release, index names, sanitized status lines, exit codes and smoke-check results. Never publish connection strings or account records.
