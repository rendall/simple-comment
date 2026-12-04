# Database index setup and comment parent index

Status — Approved for implementation

[#361](https://github.com/rendall/simple-comment/issues/361) · [Investigation #360](https://github.com/rendall/simple-comment/issues/360)

## Goal

Give new and existing installations one database setup command and use it to establish the MongoDB index for comment parents.

## Intent

An installation owner can run the same command after connecting a new database or before upgrading an existing one. The command explains which indexes are present, adds missing ones, and reports conflicts the owner can act on. Readers get the same discussion with less database work. Reasonable storage and write costs are acceptable when the read improvement is meaningful.

## Existing Setup

`start:db` starts a local MongoDB service. The Jest bootstrap supplies a disposable MongoDB instance for tests. The Netlify functions connect through `MongodbService`, and its owner-account bootstrap can run during an authenticated user read. These paths provide a driver, configuration, and test harness that the setup command can reuse. Database index provisioning has no existing entry point. [Package scripts](../../package.json) · [Test bootstrap](../../jest-mongodb-config.js) · [Database service](../../src/lib/MongodbService.ts) · [Netlify build](../../netlify.toml)

## In Scope

- Add `yarn setup:database` as an explicit Node.js 22 command, with the existing MongoDB driver and `.env` loading convention. Read `DB_CONNECTION_STRING` and `DATABASE_NAME` from the process environment or the root `.env`, with process values taking precedence. Require both to be nonempty and connect to the named database. The command needs database credentials only. Use `scripts/setup-database.ts` with one small, version-controlled list of index definitions in `scripts/database-indexes.ts`.
- `yarn setup:database` establishes the requirements shipped in the checked-out release. `--check` inspects them without creating collections or indexes. `--only=collection.field` selects one shipped index for independent verification, apply, and rollout. Validate arguments and configuration before connecting. Index administration belongs to the explicit command and its operator credentials. App startup, Netlify build, and request handling continue to use their existing database access.
- Add the ascending, non-unique `{ parentId: 1 }` definition on `comments`, conventionally `parentId_1`. Use a visible, full index and the collection's default collation. Repeated parent IDs, legacy roots with null or missing parent IDs, and deleted and held replies stay eligible for their existing queries.
- Use one shared command and compatibility policy for [#362](https://github.com/rendall/simple-comment/issues/362) and [#294](https://github.com/rendall/simple-comment/issues/294). Add each definition only in the change that owns it. Update the [installation and upgrade guide](../INSTALLATION.md#database-setup) and [Atlas guide](../MONGODB_ATLAS.md#simple-comment-database-setup) with the release's supported workflow.

## Out of Scope

- Index definitions for [comment and topic IDs](https://github.com/rendall/simple-comment/issues/362) and [unique account IDs](https://github.com/rendall/simple-comment/issues/294) belong to their own plans and approvals.
- [Timestamp ties in reply ordering](https://github.com/rendall/simple-comment/issues/363) and [incremental discussion loading](https://github.com/rendall/simple-comment/issues/282) have separate scopes.
- General migration tracking, application data rewrites, and automated production deployment are separate decisions.

## Command Behavior

Inventory the selected collections and index options. A missing collection is a normal fresh-install case. Authentication, permission, and connection errors are failures. Reuse an exact compatible definition under any name when key order, uniqueness, effective collation, visibility, and full coverage match. Treat hidden, partial, sparse, expiring, and conflicting same-name definitions as conflicts when they are the candidate for the requirement. Flag a potentially covering compound or differently ordered index for operator review before adding redundant coverage. Document any specific, proven coexistence case in the plan that needs it. Run the relevant read-only data checks for missing definitions in both check and apply modes.

Show the database name and, for each selected index, the key, existing name when available, and resulting status. A check exits successfully when every selected index is compatible. Missing definitions, conflicts, and inspection failures give a nonzero exit with distinct actionable messages. In apply mode, a known conflict in the selected set stops before any build. Create missing indexes sequentially and verify each against `listIndexes`. Report which indexes exist after a partial failure. Re-running verifies compatible results and resumes remaining work. Restrict command diagnostics to safe error details and omit connection strings, credentials, and raw documents.

If another invocation establishes the requirement or a connection drops during a build, re-inspect before reporting the result. A compatible definition that is now visible satisfies the requirement. Report it as verified present with creation unattributed whenever responsibility is uncertain. If inspection remains unavailable, report the state as unknown and exit nonzero. Command output describing a verified definition provides no rollback ownership by itself.

## Acceptance Criteria

- On an empty database, check mode reports a missing index without creating a collection. Apply establishes the expected index. A repeated apply and check reuse it, including a compatible definition with a custom name.
- Apply on a populated database keeps documents and existing indexes intact. An incompatible definition produces a clear conflict and leaves the target unchanged. A retry after a staged failure converges to the intended definitions. Concurrent or interrupted builds report verified presence or unknown state without assigning creation to an invocation when attribution is uncertain.
- A disposable-database explain confirms that a representative deep topic read benefits from the parent index. The response preserves membership, ancestry, viewer visibility, and distinct-timestamp presentation order. The topic list retains the same set of topics, and a normal new reply and edit still work.
- An empty installation can run `yarn setup:database` once after configuration and deploy when it succeeds. Check mode is available for inspection. The upgrade instructions cover independent apply, conflict handling, operator rollback, and keeping a rolled-back index withheld.
- Disposable-database validation and local CI establish implementation acceptance. Live rollout approval is a separate operator decision, based on the target installation and its staging evidence.

## Validation Strategy

Use the existing MongoDB Jest harness for command contract smoke tests on a fresh and populated database. Cover a compatible custom name, an incompatible definition, and retry after a simulated or disposable failure. Check concurrent creation and a lost build acknowledgement for conservative attribution and correct exit status. Run `yarn run ci:local` for the implementation PR.

Use one disposable deep-thread explain and compare topic output with and without the index on matched data. Check public and privileged visibility with legacy roots, held comments and tombstones. Verify topic discovery, a new reply, and an edit through existing smoke coverage or a focused fixture. In #360 the chained case went from 496,892 to 106,978 documents examined and from 165.5 to 57.9 ms median HTTP. That fixture used 64 KiB for the index, and the 1,000-document insert batch median moved from 6.4 to 6.8 ms. Use that result as the performance evidence for choosing the index. [Measurement record](https://github.com/rendall/simple-comment/issues/360)

## Staging and Rollout

For a fresh, empty database, configure the target and run `yarn setup:database` before deploying. A successful apply verifies the required indexes. Use the staging and change-window procedure below for established databases.

For an established database, the operator records the current indexes, MongoDB version and topology, collection collation, storage, and resource headroom. The hosted inventory remains unverified and is part of the rollout decision. Verify the target with check mode, confirm backup and restore readiness, and rehearse on a representative copy. Record one deep topic GET and a small or wide control, with data, application, and other indexes fixed. Compare explains, warm read times, and one representative reply write. Record the state of `comments.id` and `users.id`, build duration, and resulting index size. Use those observations to set go and rollback criteria for the target installation.

Apply the selected index during the approved window and verify its definition and read plan. Watch errors, read and write latency, disk usage, and replication lag where applicable. Record the before-and-after inventory and any competing changes. If rollback is warranted, remove only the specific performance index whose creation the operator can attribute to this rollout. An index with uncertain attribution stays in place pending review. [MongoDB index builds](https://www.mongodb.com/docs/manual/core/index-creation/)

Record a withheld index in the operator's rollout notes. Use `yarn setup:database --check` to inspect. Apply with `--only=collection.field` for each other required index that needs work. An unscoped apply would recreate the withheld index, so reserve it until rollout is approved again. The operator's record is sufficient to manage the hold.

## Decisions for Maintainer Review

1. The maintainer approved the standalone release-scoped command, the proposed files, read-only `--check`, selective `--only`, definition matching, conflict reporting, and safe retries. Reuse the current driver, environment configuration, and test harness.
2. #361 owns the shared tool. If #294 is ready sooner, land the reviewed shared tooling from #361 as a small prerequisite so #294 can ship independently. The first index PR to ship exposes and documents the command with its first requirement. #362 reuses the tool and follows #361 for the comment rollout.
3. Unique-user index specifics remain for the [#294 plan review](https://github.com/rendall/simple-comment/issues/294). The hosted inventory and change window are the operator's responsibility before live rollout.

## Checklist Handoff

The recorded refinements resolve the #361 plan review. Implementation and disposable validation are covered by the [approved checklist](../archive/database-index-setup-checklist.md). The live rollout procedure remains in **Staging and Rollout** for separate operator approval. [Plan conventions](../norms/plan.md) · [Checklist conventions](../norms/checklist.md)
