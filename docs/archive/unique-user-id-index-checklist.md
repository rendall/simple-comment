# Unique user ID index checklist

Status — Approved for implementation

Source plan: [Unique user ID index](../plans/unique-user-id-index.md) · [Issue #294](https://github.com/rendall/simple-comment/issues/294)

The maintainer approved the plan and checklist at [`ca175da`](https://github.com/rendall/simple-comment/commit/ca175da799144b70650cfabdfffa8281089ca7f0) on 2026-12-02.

## Scope Lock

- Start from `master` with the shared setup command from [#368](https://github.com/rendall/simple-comment/pull/368). Select `--only=users.id` for independent verification and rollout.
- Implement the unique index, non-destructive preflight, registration conflict handling, configured-owner recovery, and installation guidance. Preserve existing account records, reservations, and authorization rules.
- Use disposable databases for implementation validation. The operator owns staging, live rollout, and rollback under the [account-write procedure](../plans/unique-user-id-index.md#account-write-gate-and-rollback).

## Implementation Items

- [x] C01 `[tooling]` Register the full, visible, unique ascending `users.id` index named `id_unique` in `requiredDatabaseIndexes` in `scripts/database-indexes.ts`. Use the shared command's selection and collection-default collation.
  - Validation: T01.
  - Trace:
    - “Register an ascending, unique, visible, full `{ id: 1 }` index on `users` in the canonical setup command.” (In Scope)
    - “Use the collection's default collation and the default name `id_unique`.” (In Scope)

- [x] C02 `[tooling]` Extend `inspectRequiredIndex` in `scripts/setup-database.ts` to allow a ready non-unique legacy index beside a missing unique `users.id` requirement. Exempt only a full, visible ascending `{ id: 1 }` definition with the same collation and a distinct name. Keep a naming collision or any other incompatible overlapping definition blocking. Use the existing readiness and reinspection rules and preserve the legacy definition.
  - Depends on: C01.
  - Validation: T01, T03.
  - Trace:
    - “When a unique `users.id` index is missing, permit coexistence with a ready, full, visible, non-unique `{ id: 1 }` index under a distinct name with the same collation.” (In Scope)
    - “Keep the shared conflict rules for naming collisions and any other overlapping definition.” (In Scope)
    - “Report a rejected build and preserve existing definitions.” (In Scope)

- [x] C03 `[tooling]` Add the stored user ID shape check to `inspectRequiredIndex` in `scripts/setup-database.ts` for eligible missing and reusable unique `users.id` indexes. Inspect active records and reservations together. Test the whole value with the aggregation type expression and check string length only for scalar strings. Return a conflict and the malformed record count with no account IDs.
  - Depends on: C01.
  - Validation: T02.
  - Trace:
    - “Validate stored IDs as nonempty scalar strings in active accounts and deleted-account reservations.” (In Scope)
    - “Check ID shape when inspecting an eligible missing index and when reusing a compatible unique index.” (In Scope)
    - “Report the malformed record count without exposing IDs or records.” (In Scope)

- [x] C04 `[tooling]` Count duplicate stored user IDs in `inspectRequiredIndex` in `scripts/setup-database.ts`. After the shape check passes for a missing unique `users.id` index, count duplicate groups under the collection's default collation. Report the group count without IDs and let a conflict block all selected builds.
  - Depends on: C03.
  - Validation: T02.
  - Trace:
    - “Before building a missing unique index, count duplicate ID groups under the collection's default collation once the shape check passes.” (In Scope)
    - “Report group counts without IDs and block the entire selected index set on a known conflict.” (In Scope)

- [x] C05 `[tooling]` Report a duplicate-key rejection of the unique `users.id` build in `applyRequiredIndexes` in `scripts/setup-database.ts`. If reinspection cannot verify the index, retain a sanitized duplicate-key diagnostic even when a subsequent scan sees different data. Use the existing reinspection and attribution rules.
  - Depends on: C04.
  - Validation: T03.
  - Trace:
    - “If the server rejects the build for duplicate keys and the index remains unavailable, report the duplicate-key failure even if subsequent inspection sees different data.” (In Scope)
    - “Use the shared reinspection, safe retry, and creation attribution rules.” (In Scope)

- [x] C06 `[backend]` Handle an ID collision from `users.insertOne` in `MongodbService.userPOST` in `src/lib/MongodbService.ts`. Match a MongoDB duplicate-key error with code `11000` and exact structured key pattern `{ id: 1 }`. Return the existing registration conflict response for ordinary and guest accounts. Propagate other errors through the existing error path.
  - Validation: T04.
  - Trace:
    - “Preserve the existing `409 Conflict` response for an ordinary or guest registration that collides on the user ID.” (In Scope)
    - “Classify a failed user insert by MongoDB code `11000` and the structured single-field `{ id: 1 }` key pattern.” (In Scope)
    - “Preserve the existing error path for other constraints and errors without that metadata.” (In Scope)

- [x] C07 `[backend]` Recover from a user-ID duplicate during configured-owner creation in `MongodbService.userGET` in `src/lib/MongodbService.ts`. Reuse the classifier from C06 and re-read the account using its current lookup. Route the active result through the existing response rules, return the existing unknown-user response for a reservation, and propagate the original insert error if the record is absent. Preserve the existing path for unrelated insert errors.
  - Depends on: C06.
  - Validation: T05.
  - Trace:
    - “Recover concurrent configured-owner initialization by re-reading the stored account after an identified user-ID duplicate.” (In Scope)
    - “Use the existing active-account response path and return the existing unknown-user result for a reservation.” (In Scope)
    - “Propagate the original insert error if the re-read returns no record.” (In Scope)

- [x] C08 `[docs]` Document the account index rollout in `docs/INSTALLATION.md`. Cover fresh setup, selective check and apply, and the upgrade window that pauses and drains all account writers, including owner GETs and out-of-band writers. Verify readiness and run a controlled smoke check before reopening writes. Describe the response to a blocked build and keep the unique index during ordinary application rollback.
  - Depends on: C02, C05, C07.
  - Validation: T06.
  - Trace:
    - “Document selective setup, the operator-controlled maintenance window, and rollback in the installation guide.” (In Scope)
    - “During the window, pause writes to `users` and drain requests already in flight.” (Account Write Gate and Rollback)
    - “Deploy or verify the compatible application release and run a controlled account smoke check before reopening public account writes.” (Account Write Gate and Rollback)
    - “Keep the unique index during an application rollback.” (Account Write Gate and Rollback)

## Validation Items

- [x] T01 `[tests]` Cover index establishment and definition matching in `src/tests/backend/setup-database.test.ts`. On disposable MongoDB, verify default fresh setup, fresh selective apply and rerun, compatible unique reuse under a custom name, and legacy coexistence with the inherited collation. Verify a conflicting name or overlapping definition blocks a build, including when a compatible legacy index is also present. Check the existing index inventory after each case.
  - Depends on: C01, C02.
  - Evidence: Six focused CLI cases passed on disposable MongoDB 8.2.1, covering default and selective setup, custom-name reuse, legacy coexistence, and blocking name and key conflicts.
  - Trace:
    - “Verify the default fresh setup, fresh selective apply and rerun, compatible reuse under a custom name, and additive coexistence with a legacy index.” (Validation Strategy)
    - “Check that an incompatible definition blocks creation even when a legacy coexistence candidate is present.” (Validation Strategy)

- [x] T02 `[tests]` Verify stored-data conflicts in `src/tests/backend/setup-database.test.ts` with check and apply. Include missing, empty, non-string, and string-array IDs, including a malformed reservation. Verify shape rejection with a ready unique index in place. Seed an active account and reservation whose IDs compare equal under a custom collation. Assert the reported counts, absence of account IDs in diagnostics, preservation of records and indexes, and that conflicts block other selected builds.
  - Depends on: C03, C04.
  - Evidence: The CLI reported five malformed records, rejected an array-valued reservation under an existing unique index, and counted two duplicate groups under an inherited collation. Check and apply preserved every record and index and blocked the other selections.
  - Trace:
    - “Exercise malformed IDs and collated duplicate groups in check and apply, including arrays containing strings and a duplicate shared by an account and a reservation.” (Validation Strategy)
    - “Verify the shape check with a compatible index already present.” (Validation Strategy)
    - “A data conflict preserves records and indexes, blocks other selected builds, and reports counts without account IDs.” (Validation Strategy)

- [x] T03 `[tests]` Verify rejected builds in `src/tests/backend/setup-database.test.ts` using the existing recovery harness. Simulate an unsupported coexistence build and a late duplicate-key rejection after clean preflight. Assert actionable, sanitized output, preserved existing definitions and records, and safe reinspection before retry.
  - Depends on: C02, C05.
  - Evidence: All 38 setup tests passed. Simulated unsupported coexistence and late duplicate-key failures preserved records and indexes, reported sanitized diagnostics, and allowed reinspection followed by safe retry.
  - Trace:
    - “Simulate a server rejection after preflight to verify the build-failure report and safe reinspection.” (Validation Strategy)
    - “Report a rejected build and preserve existing definitions.” (In Scope)

- [x] T04 `[tests]` Verify ordinary and guest insert-time conflicts in `src/tests/backend/MongodbService.test.ts` with a verified unique index on disposable MongoDB. Make both competing calls reach the insert. Assert one `201`, one response matching the existing `409` contract, and one stored account for each path. Verify that an unrelated key pattern and ambiguous duplicate-key metadata follow the existing database error path.
  - Depends on: C01, C06.
  - Evidence: Two calls reached the actual insert for each ordinary and guest case. Each pair returned one 201 and one existing 409 with one stored record. Unrelated or ambiguous duplicate-key errors propagated unchanged.
  - Trace:
    - “With the verified index in place, make the tests reach the insert-time conflict paths deterministically.” (Validation Strategy)
    - “Confirm one `201`, one existing `409` response, and one stored account for each registration path.” (Validation Strategy)
    - “Verify that a different key pattern or missing structured metadata preserves the existing database error path.” (Validation Strategy)

- [x] T05 `[tests]` Verify configured-owner insert recovery in `src/tests/backend/MongodbService.test.ts` using a verified unique index. Make competing owner initialization calls reach the insert and verify both return the same active account and only one record is stored. Exercise reservation and no-match results on the re-read and an unrelated duplicate-key error. Confirm the existing reservation response and that an absent record or unrelated error preserves the original insert error.
  - Depends on: C01, C07.
  - Evidence: Two owner initializations reached MongoDB and returned the same stored account. A distinct stored profile and a winning reservation retained their existing responses. No-match and unrelated errors propagated. The three focused suites passed all 159 tests.
  - Trace:
    - “Confirm competing owner initialization calls return the same stored active account.” (Validation Strategy)
    - “Exercise reservation and no-match outcomes on the owner re-read.” (Validation Strategy)
    - “Verify that a different key pattern or missing structured metadata preserves the existing database error path.” (Validation Strategy)

- [x] T06 `[validation]` Rehearse the documented selective check, apply, and verification commands against disposable databases. Confirm the missing-to-ready path and a conflict that leaves the upgrade blocked. Verify that the guide covers all account writers, verifies the index before restoring writes, and retains uniqueness during application rollback.
  - Depends on: C08, T01, T02.
  - Evidence: The documented selective check reported missing, apply established the unique index, and the final check verified it on populated disposable MongoDB. A conflicting upgrade preserved the accounts, reservations, and index inventory. The guide covers the write gate and retention on application rollback.
  - Trace:
    - “Rehearse the documented selective check, apply, and verification commands against disposable databases.” (Validation Strategy)
    - “Include a conflict that leaves the upgrade blocked and verify that the guide retains the unique index on application rollback.” (Validation Strategy)

- [x] T07 `[validation]` Run `yarn run ci:local` and record the result and disposable evidence in the #294 implementation PR.
  - Depends on: T01, T02, T03, T04, T05, T06.
  - Evidence: `yarn run ci:local` passed lint, formatting, type checks, both builds, and all 1,240 tests. Database validation used disposable MongoDB 8.2.1.
  - Trace:
    - “Run `yarn run ci:local` for the implementation PR.” (Validation Strategy)
    - “Implementation acceptance uses disposable database evidence.” (Acceptance Criteria)

## Behavior Slices

| Goal                                                      | Items                   | Type       |
| --------------------------------------------------------- | ----------------------- | ---------- |
| Establish or reuse the verified unique definition.        | C01, C02, T01           | behavior   |
| Detect stored-data conflicts and handle a rejected build. | C03, C04, C05, T02, T03 | behavior   |
| Preserve registration conflict responses.                 | C06, T04                | behavior   |
| Resolve a competing owner initialization.                 | C07, T05                | behavior   |
| Document and rehearse independent rollout and rollback.   | C08, T06                | mechanical |
| Record implementation readiness.                          | T07                     | mechanical |
