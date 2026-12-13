# Comment and topic ID index

Status — Approved for implementation

[#362](https://github.com/rendall/simple-comment/issues/362) · [Shared database setup in #368](https://github.com/rendall/simple-comment/pull/368)

## Goal

Reduce the MongoDB work for finding a comment or topic by its application ID.

## Intent

Reading an individual comment or topic should require less database work as the collection grows. The index also helps find the right record when posting a reply, editing, deleting, or moderating. The existing operation should return the same result and make the same changes to the same records.

## In Scope

- Register an ascending, non-unique, visible, full `{ id: 1 }` definition for `comments`, conventionally `id_1`, in the shared command. Follow the [shared compatibility and retry rules](https://github.com/rendall/simple-comment/blob/b4343918f8c6804e4ed3cd79ca4bfcad126da8c6/docs/plans/database-index-setup.md#command-behavior). Validate and apply this index independently with `--only=comments.id`, after the parent index in the comment rollout.
- Before building an eligible missing index on a populated collection, run the same read-only ID checks in `--check` and apply preflight. Check for missing or non-string application IDs, including arrays, and duplicate IDs across topics, live comments, and deleted records. Compare IDs using the collection's default collation. Report the conflict category without printing affected records or IDs. A new query plan may change which matching record a first-match lookup returns when IDs are ambiguous. Leave all stored records intact.
- Check effective collation against existing predicates. Ordinary reads use the collection default and the approval command specifies simple collation. On a customized deployment, verify which paths use the proposed index and confirm that matches and visibility stay equivalent before rollout. [Lookup code](../../src/lib/MongodbService.ts#L875) · [Approval code](../../src/lib/MongodbService.ts#L1212)
- Extend the shared upgrade instructions with selective check and apply for `comments.id` and the response to an ID conflict.

## Out of Scope

- Unique comment IDs, ID generation, data remediation, and new index families have separate decisions. The shared collection and existing edit, delete, and moderation behavior remain in place.
- [Unique account IDs](https://github.com/rendall/simple-comment/issues/294) and [timestamp tie ordering](https://github.com/rendall/simple-comment/issues/363) have independent scopes.

## Acceptance Criteria

- A fresh or eligible existing database establishes or reuses the compatible ID index through the canonical command. Check and repeated apply report the resulting definition. Ambiguous IDs or incompatible definitions produce actionable diagnostics with the records and pre-existing indexes intact.
- A matched comment GET returns the same content and visibility and reduces document examination for the application ID lookup. Existing edit, delete, and moderation smoke checks pass.
- Disposable validation and local CI establish implementation acceptance. The live rollout decision uses target-specific staging evidence on incremental storage, build cost, and representative write latency weighed against read gains.

## Validation Strategy

Use the shared command tests with disposable databases for fresh setup, reuse under a custom name, and populated data conflicts. Verify that an ID conflict blocks writes to the selected index set. Compare the real GET for an individual comment, one existing-ID lookup used by edit and delete, and one guarded moderation query. Hold the app, data, `parentId`, and actual `users.id` state fixed. Verify read and permission parity and run the existing write smoke tests. Run `yarn run ci:local` for the implementation PR.

On the disposable #230 workload, the real comment GET examined 273 documents after adding the ID index, down from 6,282 with the parent index alone. The edit and delete lookup went from 3,953 documents to one, and the approval predicate went from 1,754 to one. The index occupied 84 KiB on that fixture. Median time for the synthetic 1,000-document insert batch moved from 6.8 to 10.0 ms with the additional index. Staging should establish the target installation's read and write costs. [Evidence #362](https://github.com/rendall/simple-comment/issues/362)

## Staging and Rollout

Reuse the [shared rollout procedure](https://github.com/rendall/simple-comment/blob/b4343918f8c6804e4ed3cd79ca4bfcad126da8c6/docs/plans/database-index-setup.md#staging-and-rollout) for this selection. Confirm the target collation and sample the approval query on staging, since its explicit simple collation may limit index use on a customized deployment. Record index eligibility, build and disk cost, and one representative write while watching read latency and errors. Keep the parent index in place and independently verify or roll back the added ID index. The ID check describes the data observed during preflight. Ongoing uniqueness is outside the scope of this non-unique index.

## Checklist Handoff

The maintainer approved the data conflict handling and collation checks at `3609130`. The [implementation checklist](../archive/comment-id-index-checklist.md) uses the command delivered by #361. The implementation starts from `master` at `bb5e8c5`, which includes #368. [Plan conventions](../norms/plan.md)
