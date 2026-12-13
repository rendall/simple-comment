# Unique user ID index

Status — Approved for implementation

[#294](https://github.com/rendall/simple-comment/issues/294) · [Implementation checklist](../archive/unique-user-id-index-checklist.md) · [Shared database setup](database-index-setup.md)

## Goal

Enforce one MongoDB user record per application ID and preserve the behavior of registration, owner initialization, and reserved IDs.

## Intent

An application ID should identify one account or one deleted-account reservation, even when account operations overlap. If existing data prevents enforcement, setup should tell the installation owner what needs review and preserve every record. The index also lets discussion reads find authors with less database work.

## In Scope

- Register an ascending, unique, visible, full `{ id: 1 }` index on `users` in the canonical setup command. Use the collection's default collation and the default name `id_unique`. Reuse a compatible, ready definition under any name. Start from `master` with the shared command from #368 and use `--only=users.id` for an independent rollout.
- When a unique `users.id` index is missing, permit coexistence with a ready, full, visible, non-unique `{ id: 1 }` index under a distinct name with the same collation. Preserve the legacy index. Keep the shared conflict rules for naming collisions and any other overlapping definition. Let the server decide if its version and topology support the build. Report a rejected build and preserve existing definitions. [MongoDB unique indexes](https://www.mongodb.com/docs/manual/core/index-unique/#basic-and-unique-indexes-with-duplicate-key-patterns)
- Validate stored IDs as nonempty scalar strings in active accounts and deleted-account reservations. Count missing, non-string, and empty IDs as malformed. Check the whole value using MongoDB's aggregation type expression and check the actual string length, including on collections whose collation ignores some characters. An array containing strings is malformed. Existing nonempty strings are eligible regardless of current signup-format rules. Check ID shape when inspecting an eligible missing index and when reusing a compatible unique index. Report the malformed record count without exposing IDs or records.
- Before building a missing unique index, count duplicate ID groups under the collection's default collation once the shape check passes. Report group counts without IDs and block the entire selected index set on a known conflict. A verified unique definition establishes uniqueness. If the server rejects the build for duplicate keys and the index remains unavailable, report the duplicate-key failure even if subsequent inspection sees different data. Use the shared reinspection, safe retry, and creation attribution rules. [Shared command behavior](database-index-setup.md#command-behavior)
- Preserve the existing `409 Conflict` response for an ordinary or guest registration that collides on the user ID. Classify a failed user insert by MongoDB code `11000` and the structured single-field `{ id: 1 }` key pattern. Preserve the existing error path for other constraints and errors without that metadata. [Registration](../../src/lib/MongodbService.ts#L357)
- Recover concurrent configured-owner initialization by re-reading the stored account after an identified user-ID duplicate. Use the existing active-account response path and return the existing unknown-user result for a reservation. Propagate the original insert error if the re-read returns no record. Preserve the existing error path for unrelated insert errors. [Owner initialization](../../src/lib/MongodbService.ts#L475) · [Deleted-account reservation](../../src/lib/MongodbService.ts#L703)
- Document selective setup, the operator-controlled maintenance window, and rollback in the installation guide. Specify that ordinary application rollback retains the unique index. [Shared rollout procedure](database-index-setup.md#staging-and-rollout)

## Out of Scope

- Repairing conflicting IDs, merging accounts, deleting records, or reassigning authored content requires its own reviewed operator procedure.
- Comment indexing, timestamp ordering, wider identity or authorization changes, and a permanent maintenance-mode subsystem are outside this issue's scope.

## Acceptance Criteria

- Apply and check are repeatable on fresh and eligible existing databases. A successful check verifies a usable full unique index and valid stored ID shape. Conflicts report why setup stopped and preserve original records and existing indexes.
- With the verified index, competing ordinary or guest registrations leave one account and return the existing success and conflict responses. Parallel owner initialization resolves to the same stored active account. Reserved IDs and unrelated database failures retain their expected behavior.
- The operator can verify the index, recognize a blocked upgrade, and follow a rollback procedure that preserves uniqueness. Implementation acceptance uses disposable database evidence. Live activation requires separate operator approval.

## Validation Strategy

Use the shared command tests with disposable databases. Verify the default fresh setup, fresh selective apply and rerun, compatible reuse under a custom name, and additive coexistence with a legacy index. Check that an incompatible definition blocks creation even when a legacy coexistence candidate is present. Exercise malformed IDs and collated duplicate groups in check and apply, including arrays containing strings and a duplicate shared by an account and a reservation. Verify the shape check with a compatible index already present. A data conflict preserves records and indexes, blocks other selected builds, and reports counts without account IDs. Simulate a server rejection after preflight to verify the build-failure report and safe reinspection.

A probe on disposable MongoDB 8.2.1 using the repository's driver verified coexistence under an inherited collation and the structured key pattern on a duplicate insert. The unique definition also accepted a stored array containing a new string, so shape validation is needed when reusing an index.

Use existing Mongo-backed account tests for registration and owner initialization. With the verified index in place, make the tests reach the insert-time conflict paths deterministically. Confirm one `201`, one existing `409` response, and one stored account for each registration path. Confirm competing owner initialization calls return the same stored active account. Exercise reservation and no-match outcomes on the owner re-read. Verify that a different key pattern or missing structured metadata preserves the existing database error path.

Rehearse the documented selective check, apply, and verification commands against disposable databases. Include a conflict that leaves the upgrade blocked and verify that the guide retains the unique index on application rollback. Run `yarn run ci:local` for the implementation PR.

The operator's staging rehearsal records build time and incremental storage, checks one representative account write, and compares the reply author join on one wide discussion. Hold the comment indexes and data fixed and record the actual query and index collation. In #360 the author join examined 2,000 documents after indexing, down from 272,000. The application accepts reasonable write and storage costs for that read benefit. Uniqueness and readiness govern release activation. [Index investigation](https://github.com/rendall/simple-comment/issues/360)

## Account Write Gate and Rollback

For fresh installs, run `yarn setup:database` on the configured target before first exposure of account endpoints. Successful setup verifies the index. For an upgrade, verify the target and backup and run `yarn setup:database --check --only=users.id` before the maintenance window. The report can identify an eligible missing index or a conflict while the installation is still serving requests.

During the window, pause writes to `users` and drain requests already in flight. Cover ordinary and guest registration, account updates, deletion into a reservation, and authenticated owner GETs that can create the owner or initialize a missing privilege. Pause any out-of-band writers too. Use the deployment's controls to suspend the account endpoint, including direct routes, or use a short API maintenance window if the endpoint cannot be isolated. [Account endpoint](../../src/functions/user.ts#L69)

Apply with `yarn setup:database --only=users.id` and verify with `yarn setup:database --check --only=users.id`. Deploy or verify the compatible application release and run a controlled account smoke check before reopening public account writes. Keep the gate in force on a conflict or unverified build pending operator review. Monitor build duration, storage, errors, replication lag where applicable, and account latency through the [shared rollout procedure](database-index-setup.md#staging-and-rollout).

Keep the unique index during an application rollback. If the restored release cannot handle a duplicate-key conflict correctly, keep account writes paused until a compatible release or an approved recovery is ready. Removing the constraint requires an explicit integrity decision with writes controlled.

## Review and Handoff

On 2026-12-02, the maintainer confirmed the coexistence rule, ID shape validation on reuse, and the operator-controlled account-write gate with uniqueness retained on rollback. The maintainer also confirmed the registration and owner recovery contracts and approved the plan and [executable checklist](../archive/unique-user-id-index-checklist.md) at [`ca175da`](https://github.com/rendall/simple-comment/commit/ca175da799144b70650cfabdfffa8281089ca7f0). The operator owns staging, the maintenance window, and live database approval. [Plan conventions](../norms/plan.md) · [Checklist conventions](../norms/checklist.md)
