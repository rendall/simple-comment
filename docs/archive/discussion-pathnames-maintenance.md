# simplecomment.org · pathname maintenance

[PR #590](https://github.com/rendall/simple-comment/pull/590) · [Plan](discussion-pathnames.md#identity-storage-and-api) · [Checklist R04 and R06](discussion-pathnames-checklist.md)

**Archived procedure.** See the [release record](discussion-pathnames-checklist.md#release-record--27-december-2026) for the approved exceptions and actual outcome. Production maintenance, deployment and release each require explicit authorization. This sequence applies only to the demonstration database. Keep credentials, backups and record identifiers private.

## Before changing data

1. Confirm the target database, current deploy, matching widget and candidate revision. Pause publishing and all writers, including other deployments, direct API requests and scripts. Drain pending requests. If isolation is uncertain, stop.
2. [Back up the entire database](../MAINTENANCE.md#back-up-your-data), including users and index metadata. Restore to an isolated target. Verify records, counts, indexes and the original homepage conversation with the previous release. Run its `yarn setup:database --check`. Rehearse the remaining steps on that copy first.
3. Identify the homepage root by its MongoDB `_id`, permanent `id` and known conversation. Check all permanent IDs independently for nonempty strings and exact uniqueness. A same-name index conflict can mask duplicate IDs in setup. Confirm every child has a valid parent chain and no public name.
4. List the intended public names. Keep existing names and use each unnamed root’s exact `id`. Assign `/` directly to the confirmed homepage root. **Stop before any write if another record owns `/`**, the homepage or its prior name differs from the reviewed record, or any proposed name fails the [validator](../../src/lib/discussion-id.ts) or duplicates another. Compare case and escapes exactly.

## Maintenance order

1. Run the candidate’s `yarn setup:database --check`. Expect conflicts for the non-unique `comments.id_1` and missing root names. Stop on unexpected results.
2. Set only `discussionId` on roots needing changes. Match each by `_id`, permanent `id`, absent `parentId` and the exact expected old name or its absence. Require one match per change. Compare all records to the backup, allowing only the reviewed new names.
3. Recheck. Expect the `comments.id` conflict and a missing `comments.discussionId` index. Verify that `comments.id_1` is exactly the recorded ordinary ascending `{ id: 1 }` index. Remove only that index in the authorized window. Run `yarn setup:database --check` again. Expect nonzero exit with exactly those two indexes missing and no conflicts or unknowns.
4. Run `yarn setup:database`, then `yarn setup:database --check`. Require zero exit and [five compatible requirements](../../scripts/database-indexes.ts). Verify unique `comments.id_1` across all records and unique `comments.discussionId_1` only where that field exists. Both use simple collation. Repeat both commands and confirm unchanged records and indexes.
5. After separate approval, deploy the matching API and widget. Verify that `GET /topic/%2F` and the standard homepage embed return the original conversation, including replies. Check the other names. Reopen writes only after verification.

## Rollback

Keep writes and publishing paused. If nothing changed, verify the previous deployment. Otherwise preserve the failed state. If new writes reached the database, stop for reconciliation before restoring over them. Recover the verified backup, including the original non-unique index, together with the previous API and widget. Compare all records and indexes against the baseline. Require the previous release’s setup check and original conversation reads to pass before reopening.

## Disposable evidence

On 27 December 2026, [master a20f426](https://github.com/rendall/simple-comment/commit/a20f4263d75c64f284da5891bca2b5035ee18492) initialized local MongoDB 7.0.26. Its service created three threads, each with a comment and nested reply, using two synthetic accounts. One root had a previously assigned public name and a lock. A cold backup restored the records, indexes and homepage read in isolation.

- An occupied `/`, a conflicting proposed name and a duplicate historical ID each stopped preparation without changes. [Candidate 95dd071](https://github.com/rendall/simple-comment/commit/95dd0710ff69c841c99c5cf8740976b6bed83c0a) refused setup on the original state without changing data or indexes.
- The homepage received `/`, one root copied its ID and the named root retained its name and lock. All other fields matched. The candidate read all three threads. Exact duplicate IDs and names failed and case variants succeeded. Repeated setup passed without changes.
- A second restore recovered all nine discussion records, two users and the original indexes. Master’s setup check and all three original reads passed. The maintainer subsequently waived the live backup and recovery check for this installation.
