# Database index setup and comment parent index checklist

Status — Approved for implementation

Source plan: [Database index setup and comment parent index](../plans/database-index-setup.md) · [Issue #361](https://github.com/rendall/simple-comment/issues/361)

The maintainer approved the plan and checklist at [`70491db`](https://github.com/rendall/simple-comment/commit/70491db) and approved synthetic requirements for multi-index tests.

## Scope Lock

- Deliver the explicit setup command and the `comments.parentId` requirement. Reuse the current Node.js, MongoDB, environment, and testing infrastructure.
- Preserve existing data, index definitions, request handling, and distinct-timestamp reply order. Track the other index definitions and timestamp ties under their own issues.
- Use disposable databases and local CI for implementation acceptance. The operator owns live approval and the [production procedure](../plans/database-index-setup.md#staging-and-rollout).
- If #294 is ready sooner, coordinate delivery of the shared tooling as described in the [approved plan](../plans/database-index-setup.md#decisions-for-maintainer-review).

## Implementation Items

- [x] C01 `[tooling]` Register `comments.parentId` in `requiredDatabaseIndexes` in `scripts/database-indexes.ts` as a full, visible, non-unique ascending index named `parentId_1` with the collection's default collation.
  - Validation: T01, T03.
  - Trace:
    - “Add the ascending, non-unique `{ parentId: 1 }` definition on `comments`, conventionally `parentId_1`.” (In Scope)
    - “Use a visible, full index and the collection's default collation.” (In Scope)

- [x] C02 `[tooling]` Implement `inspectRequiredIndexes` and the read-only CLI path in `scripts/setup-database.ts`. Validate the database configuration and `--only` selection before connecting, inspect the selected definitions, and report missing requirements, compatible names, conflicts, and inspection failures with the specified exit status and redacted diagnostics.
  - Depends on: C01.
  - Validation: T01.
  - Trace:
    - “Read `DB_CONNECTION_STRING` and `DATABASE_NAME` from the process environment or the root `.env`, with process values taking precedence.” (In Scope)
    - “Validate arguments and configuration before connecting.” (In Scope)
    - “Reuse an exact compatible definition under any name when key order, uniqueness, effective collation, visibility, and full coverage match.” (Command Behavior)
    - “Missing definitions, conflicts, and inspection failures give a nonzero exit with distinct actionable messages.” (Command Behavior)

- [x] C03 `[tooling]` Implement `applyRequiredIndexes` in `scripts/setup-database.ts`. Use the same inspection to preflight the full selection, then establish missing indexes sequentially and verify each definition. Re-inspect concurrent or interrupted builds and report verified presence, actionable failure, or unknown state. Leave creation unattributed whenever responsibility is uncertain. Preserve existing indexes and records across retries.
  - Depends on: C02.
  - Validation: T01, T02.
  - Trace:
    - “In apply mode, a known conflict in the selected set stops before any build.” (Command Behavior)
    - “Create missing indexes sequentially and verify each against `listIndexes`.” (Command Behavior)
    - “Report it as verified present with creation unattributed whenever responsibility is uncertain.” (Command Behavior)
    - “If inspection remains unavailable, report the state as unknown and exit nonzero.” (Command Behavior)

- [x] C04 `[tooling]` Expose the standalone `yarn setup:database` command in `package.json` using the existing Node.js runner for `scripts/setup-database.ts`.
  - Depends on: C03.
  - Validation: T01, T05.
  - Trace:
    - “Add `yarn setup:database` as an explicit Node.js 22 command, with the existing MongoDB driver and `.env` loading convention.” (In Scope)
    - “Index administration belongs to the explicit command and its operator credentials.” (In Scope)

- [x] C05 `[docs]` Finalize the supported setup procedure in `docs/INSTALLATION.md` and `docs/MONGODB_ATLAS.md`. Document one apply on an empty database, check and selective apply for upgrades, and how to verify attribution before rollback and keep a rolled-back index withheld.
  - Depends on: C04.
  - Validation: T04.
  - Trace:
    - “An empty installation can run `yarn setup:database` once after configuration and deploy when it succeeds.” (Acceptance Criteria)
    - “The upgrade instructions cover independent apply, conflict handling, operator rollback, and keeping a rolled-back index withheld.” (Acceptance Criteria)
    - “Apply with `--only=collection.field` for each other required index that needs work.” (Staging and Rollout)

## Validation Items

- [x] T01 `[tests]` Verify the CLI contract in `src/tests/backend/setup-database.test.ts` with the existing MongoDB Jest harness. Cover argument and configuration failures, read-only inspection of a missing collection, initial and repeated apply, a compatible custom name, and a conflicting definition. Check the actual Yarn entry point with an explicit target and a selected index, and verify that diagnostics omit secrets.
  - Depends on: C04.
  - Evidence: All 14 CLI contract cases passed on MongoDB 8.2.1 using the Yarn entry point, including effective collation, conflicts, and credential redaction.
  - Trace:
    - “Use the existing MongoDB Jest harness for command contract smoke tests on a fresh and populated database.” (Validation Strategy)
    - “On an empty database, check mode reports a missing index without creating a collection.” (Acceptance Criteria)
    - “An incompatible definition produces a clear conflict and leaves the target unchanged.” (Acceptance Criteria)

- [x] T02 `[tests]` Verify failure recovery in `src/tests/backend/setup-database.test.ts`. Exercise preflight with a conflicting selection, a simulated partial apply followed by retry, an index established concurrently or after a lost acknowledgement, and an unavailable verification. Check return status, attribution, and preservation of existing definitions and documents.
  - Depends on: C03.
  - Evidence: Five synthetic-requirement cases passed for whole-selection preflight, partial retry, concurrent creation, lost acknowledgement, and unavailable verification. A separate disposable MongoDB 8.2.1 probe paused a real index build after its metadata appeared. Check returned unknown until the query planner could use the index.
  - Trace:
    - “A retry after a staged failure converges to the intended definitions.” (Acceptance Criteria)
    - “Check concurrent creation and a lost build acknowledgement for conservative attribution and correct exit status.” (Validation Strategy)

- [x] T03 `[validation]` Run one matched, disposable deep-topic comparison and record the explain evidence and response parity. Check public and privileged visibility, legacy roots, held comments, tombstones, and distinct-timestamp order. Reuse existing smoke coverage or a focused fixture to verify topic discovery, reply creation, and edit.
  - Depends on: C03.
  - Evidence: On disposable MongoDB 8.2.1, the compiled topic aggregation examined 498,157 documents before setup and 107,723 after setup on the 736-reply chain case. Index keys examined rose from zero to 1,470. Normalized payloads, distinct-timestamp presentation order, public and privileged visibility, and topic discovery matched. The fixture included held replies, tombstones, and legacy roots with missing and null parent IDs. Reply creation and edit succeeded and appeared in the indexed topic read.
  - Trace:
    - “Use one disposable deep-thread explain and compare topic output with and without the index on matched data.” (Validation Strategy)
    - “Verify topic discovery, a new reply, and an edit through existing smoke coverage or a focused fixture.” (Validation Strategy)

- [x] T04 `[validation]` Verify the installation and upgrade examples against the CLI contract and the operator procedure. Check the fresh-install instructions on a disposable empty target. Review the rollback instructions for attribution and withholding.
  - Depends on: C05, T01, T02.
  - Evidence: Ran the documented initial apply on an empty disposable database using a temporary root `.env`. Shell settings selected a separate upgrade database for the check, apply, and check sequence. After a disposable rollback, inspection reported the missing index and the records remained intact. The guide covers attribution and selective apply while the index is withheld.
  - Trace:
    - “An empty installation can run `yarn setup:database` once after configuration and deploy when it succeeds.” (Acceptance Criteria)
    - “An index with uncertain attribution stays in place pending review.” (Staging and Rollout)
    - “An unscoped apply would recreate the withheld index, so reserve it until rollout is approved again.” (Staging and Rollout)

- [x] T05 `[validation]` Run `yarn run ci:local` and record the result for the implementation PR together with the disposable validation evidence.
  - Depends on: T01, T02, T03, T04.
  - Evidence: `yarn run ci:local` passed the frozen install, lint, formatting, type checks, builds, and all 1,202 tests on Node.js 22.22.0 with disposable MongoDB 8.2.1. A prior attempt hit the existing randomized edit test, which can select a deleted author. The full retry passed without test changes. The setup scripts also passed standalone strict TypeScript checking.
  - Trace:
    - “Run `yarn run ci:local` for the implementation PR.” (Validation Strategy)
    - “Disposable-database validation and local CI establish implementation acceptance.” (Acceptance Criteria)

## Behavior Slices

| Goal                                                                        | Items                        | Type       |
| --------------------------------------------------------------------------- | ---------------------------- | ---------- |
| Inspect and establish the parent index safely through the shared command.   | C01, C02, C03, C04, T01, T02 | behavior   |
| Verify the index improves the deep read and preserves application behavior. | T03                          | behavior   |
| Verify setup, upgrade, and rollback instructions.                           | C05, T04                     | mechanical |
| Record implementation readiness.                                            | T05                          | mechanical |
