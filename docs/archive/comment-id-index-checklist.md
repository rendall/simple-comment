# Comment and topic ID index checklist

Status — Approved for implementation

Source plan: [Comment and topic ID index](../plans/comment-id-index.md) · [Issue #362](https://github.com/rendall/simple-comment/issues/362)

The maintainer approved this scope at [`3609130`](https://github.com/rendall/simple-comment/commit/3609130) and confirmed that array-valued IDs containing strings are malformed.

## Scope Lock

- Start from `master` after [#368](https://github.com/rendall/simple-comment/pull/368) merges. The standalone fixture correction landed through [#372](https://github.com/rendall/simple-comment/pull/372).
- Extend `yarn setup:database` with the non-unique `comments.id` definition and its read-only preflight. Preserve existing records, indexes, IDs, and API responses. The `users.id` definition and timestamp tie ordering belong to their own issues.
- Use disposable databases for implementation validation. The operator owns staging, live rollout, and rollback under the [shared procedure](https://github.com/rendall/simple-comment/blob/b4343918f8c6804e4ed3cd79ca4bfcad126da8c6/docs/plans/database-index-setup.md#staging-and-rollout).

## Implementation Items

- [x] C01 `[tooling]` Register the full, visible, non-unique ascending `comments.id` index named `id_1` in `requiredDatabaseIndexes` in `scripts/database-indexes.ts`. Reuse the shared matching and verification logic for `--only=comments.id`.
  - Validation: T01, T02.
  - Trace:
    - “Register an ascending, non-unique, visible, full `{ id: 1 }` definition for `comments`, conventionally `id_1`, in the shared command.” (In Scope)

- [x] C02 `[tooling]` Add the ID preflight in `scripts/setup-database.ts` to `inspectRequiredIndex` for an eligible missing `comments.id` definition on an existing collection. Detect missing or non-string IDs, including arrays, and duplicate strings using the collection's default collation. Return a data conflict before apply can create any selected index. Keep diagnostic results bounded and report the conflict category. Preserve the shared handling of inspection errors, compatible indexes, and missing collections.
  - Depends on: C01.
  - Validation: T01.
  - Trace:
    - “Before building an eligible missing index on a populated collection, run the same read-only ID checks in `--check` and apply preflight.” (In Scope)
    - “Compare IDs using the collection's default collation.” (In Scope)
    - “Report the conflict category without printing affected records or IDs.” (In Scope)
    - “Leave all stored records intact.” (In Scope)

- [x] C03 `[docs]` Extend `docs/INSTALLATION.md` with the selective `comments.id` upgrade and verification commands. Describe ID conflict review and refer operators to the existing rollback and withholding procedure.
  - Depends on: C02.
  - Validation: T03.
  - Trace:
    - “Extend the shared upgrade instructions with selective check and apply for `comments.id` and the response to an ID conflict.” (In Scope)

## Validation Items

- [x] T01 `[tests]` Extend `src/tests/backend/setup-database.test.ts` to cover fresh selective setup, repeated apply, and reuse under a compatible custom name. Use disposable fixtures to verify that missing and non-string IDs, duplicate IDs across topics, live comments, and deleted records, and IDs equivalent under a custom collation report a conflict. Check that failed preflight preserves data and existing indexes, leaves the entire selection unwritten, and omits the conflicting IDs from diagnostics.
  - Depends on: C02.
  - Evidence: The CLI, service, and moderation suites passed all 174 tests on disposable MongoDB 8.2.1. The setup suite included arrays containing strings, custom collation, compatible reuse, and whole-selection rejection without changes to data or indexes.
  - Trace:
    - “Use the shared command tests with disposable databases for fresh setup, reuse under a custom name, and populated data conflicts.” (Validation Strategy)
    - “Verify that an ID conflict blocks writes to the selected index set.” (Validation Strategy)

- [x] T02 `[validation]` Run one matched disposable comparison using the real individual comment GET, the ID lookup shared by edit and delete, and one guarded moderation query. Hold the data and other indexes fixed. Check documents examined and response and permission parity. Use existing edit, delete, and moderation smoke coverage for the write paths.
  - Depends on: C02.
  - Evidence: On the matched disposable 6,010-document fixture, the compiled comment GET examined 275 documents after setup, down from 6,284. The edit and delete lookup went from 3,953 to one, and the guarded moderation predicate went from 1,754 to one. Public and owner visibility matched, including for a held comment. Existing edit, delete, and moderation tests passed.
  - Trace:
    - “Compare the real GET for an individual comment, one existing-ID lookup used by edit and delete, and one guarded moderation query.” (Validation Strategy)
    - “Verify read and permission parity and run the existing write smoke tests.” (Validation Strategy)

- [x] T03 `[validation]` Verify the documented selective check, apply, and verification commands on disposable MongoDB. Confirm the parent index stays in place and the documentation identifies what to do when the ID preflight reports a conflict.
  - Depends on: C03, T01.
  - Evidence: The documented selective check, apply, and check sequence passed on disposable MongoDB, with the original parent index in place. The command reported missing before apply and verified the compatible ID index afterward. The guide covers conflict review and reuses the shared rollback procedure.
  - Trace:
    - “Keep the parent index in place and independently verify or roll back the added ID index.” (Staging and Rollout)
    - “Extend the shared upgrade instructions with selective check and apply for `comments.id` and the response to an ID conflict.” (In Scope)

- [x] T04 `[validation]` Run `yarn run ci:local` and record the result and disposable evidence in the #362 implementation PR.
  - Depends on: T01, T02, T03.
  - Evidence: `yarn run ci:local` passed lint, formatting, type checks, both builds, and all 1,211 tests. The database validation used disposable MongoDB 8.2.1.
  - Trace:
    - “Run `yarn run ci:local` for the implementation PR.” (Validation Strategy)

## Behavior Slices

| Goal                                                       | Items         | Type       |
| ---------------------------------------------------------- | ------------- | ---------- |
| Establish the ID index with the approved preflight checks. | C01, C02, T01 | behavior   |
| Verify application behavior and read work with the index.  | T02           | behavior   |
| Document and verify the selective upgrade path.            | C03, T03      | mechanical |
| Record implementation readiness.                           | T04           | mechanical |
