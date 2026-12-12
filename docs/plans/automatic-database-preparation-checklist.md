# Automatic MongoDB preparation checklist

The maintainer approved the original checklist and T02 clarification. On December 10, 2026, the maintainer and PM confirmed the greenfield and hosted verification refinements recorded below. Tracks [#386](https://github.com/rendall/simple-comment/issues/386).

Source plan: [Automatic MongoDB preparation on Netlify](https://github.com/rendall/simple-comment/blob/26a583fe1a059740e75484dd863820dfad74b328/docs/plans/automatic-database-preparation.md) at `26a583f`. The [original approved plan](https://github.com/rendall/simple-comment/blob/b0dfa4d07ffa1e8b5c39fb04d3abb5aee69abf19/docs/plans/automatic-database-preparation.md) and [reviewed implementation and evidence](https://github.com/rendall/simple-comment/pull/442) remain the baseline.

Rollback #439 is the implementation baseline. Integrate the #443 welcome page intact. Keep the existing MongoDB driver pin, database setup implementation and T01–T03 evidence. #387 owns the broader scope matrix and production preflight. #446/#447 own the new assistant and publication. #435 owns the full guide rewrite. Verify the pinned Node and MongoDB driver on the implementation base if it moves. Keep staged installer restoration, runtime `/status`, and [#432](https://github.com/rendall/simple-comment/issues/432) outside this PR. Use disposable targets for all hosted changes. If hosted evidence is blocked, record the missing access or capability on #386 and the PR.

## Atomic checklist

- [x] C01 `[build]` In `scripts/build-netlify.mjs`, recognize Netlify production using `NETLIFY=true` and `CONTEXT=production` after the existing welcome selection. Leave the existing command flow in place for preview, branch, and local builds.
  - Validation: T01.
  - Trace:
    - “Preserve the existing standalone welcome build when no core settings are visible to the build.” (S1. Select the production build and validate settings)
    - “Preserve the existing command flow for previews, branch deploys, and local builds.” (S1. Select the production build and validate settings)
- [x] C02 `[build]` In `scripts/build-netlify.mjs`, fail the configured production path when either `DB_CONNECTION_STRING` or `DATABASE_NAME` is absent, empty, or whitespace-only. Name missing variables and link to Builds scope and secret-setting guidance. Check the build environment before invoking database setup.
  - Depends on: C01.
  - Validation: T01.
  - Trace:
    - “Require both `DB_CONNECTION_STRING` and `DATABASE_NAME` to be nonempty in the production build environment before invoking the command.” (S1. Select the production build and validate settings)
    - “Include a link to the Netlify scope and secret-setting guidance in the missing-settings diagnostic.” (S1. Select the production build and validate settings)
- [x] C03 `[database]` In `scripts/setup-database.ts` (`main` and any necessary ping helper), ping the resolved database target before index work. Enforce a five-second deadline for each of up to three attempts with 250 ms and 500 ms backoff. Retry only transient failures, close failed attempts, and preserve the time available for legitimate index builds.
  - Validation: T02.
  - Trace:
    - “ping the resolved MongoDB target before inspecting or writing indexes.” (S2. Check connectivity before touching indexes)
    - “Allow up to three attempts with a five-second deadline per attempt and short backoff (250 ms, then 500 ms).” (S2. Check connectivity before touching indexes)
    - “Keep the short ping limits from shortening index builds.” (S2. Check connectivity before touching indexes)
- [x] C04 `[database]` In `scripts/setup-database.ts`, return a nonzero result and emit sanitized scope, credentials, and network guidance for a terminal ping failure. Ensure the failure path reaches no index operation.
  - Depends on: C03.
  - Validation: T02, T05.
  - Trace:
    - “If the ping cannot succeed, skip index work, exit nonzero, and tell the operator to check production Builds scope, Atlas credentials, and network access.” (S2. Check connectivity before touching indexes)
    - “Keep the URI, credentials, raw errors, and stack traces out of logs and build output.” (S2. Check connectivity before touching indexes)
- [x] C05 `[build]` Call `yarn setup:database` once from `scripts/build-netlify.mjs` after the existing environment check and before launching the app and Functions build. Require a zero exit status. Reuse `scripts/database-indexes.ts` and the existing apply and verification path in `scripts/setup-database.ts` for all three required indexes, before publishing a service that accepts account writes. Use the same command for new and prepared targets. Preserve records and index definitions on conflicts.
  - Depends on: C01, C02, C03, C04.
  - Validation: T01, T03, T04, T05.
  - Trace:
    - “After the existing environment check, run `yarn setup:database` once before the Function and frontend build on the configured production path.” (S1. Select the production build and validate settings)
    - “Use one preparation path regardless of which collections already exist.” (S3. Reuse and verify the current index setup)
    - “Treat the command's successful exit as the publish gate.” (S3. Reuse and verify the current index setup)
- [ ] C06 `[docs]` Record the verified database handoff in `docs/INSTALLATION.md`, `docs/CONFIGURATION.md`, and `docs/MONGODB_ATLAS.md` where the setup steps or scopes change. Keep the published #443 welcome page intact and give #387, #446/#447 and #435 the verified handoff needed for their respective assignments. Explain the existing database-scoped Atlas user, production Builds and Functions access, default-scope plan behavior as verified, and how to update a Functions-only configuration. Preserve the manual path for operator-managed deployments.
  - Depends on: T04, T05.
  - Validation: R01.
  - Trace:
    - “Keep the merged #443 welcome page intact.” (S4. Document how the two environments receive database settings)
    - “Use the current database-scoped Atlas user for the standard path.” (S4. Document how the two environments receive database settings)
    - “For installations with Functions-only values, explain how to add Builds scope after confirming the database target and role.” (S4. Document how the two environments receive database settings)
    - “Publish claims about the browser-only path after hosted verification.” (S4. Document how the two environments receive database settings)
- [x] C07 `[docs]` Preserve the #443 welcome handoff's reminder to save a private copy before marking imported variables as secrets. In the configuration reference, tell users to save the URI and owner password in a password manager before enabling the flag. Document replacing `SIMPLE_COMMENT_MODERATOR_PASSWORD` and redeploying if the owner loses access.
  - Validation: R01.
  - Trace:
    - “Tell installers to save the URI and owner password in a password manager first” (S4. Document how the two environments receive database settings)
    - “If the owner password is lost, document replacing `SIMPLE_COMMENT_MODERATOR_PASSWORD` and redeploying.” (S4. Document how the two environments receive database settings)
- [x] C08 `[docs]` In `docs/DEVELOPMENT.md`, document that install scripts and transitive dependencies that execute in production builds can access build-visible credentials. Prefer existing dependencies and Node built-ins. Tell reviewers to check the need, install and build execution, and lockfile impact of changes.
  - Validation: R01.
  - Trace:
    - “Prefer existing dependencies and Node built-ins.” (S4. Document how the two environments receive database settings)
    - “Review why a build dependency change is needed, what code runs during install or build, and what the lockfile adds or changes.” (S4. Document how the two environments receive database settings)
- [x] T01 `[test]` Extend `scripts/build-netlify.test.mjs` to invoke the actual launcher with its fixture commands. Check welcome output against the template and absence of Functions, preview isolation even with both DB settings, branch/local paths, both absent and blank build credentials, one correctly ordered setup invocation, and propagation of a failed child process before app build.
  - Depends on: C05.
  - Trace:
    - “Assert static welcome output, nonproduction isolation even with both DB variables present, absent and blank build-scoped settings, exactly one setup invocation in order, and failure short-circuiting before the application build.” (Validation Strategy)
- [x] T02 `[test]` Extend `src/tests/backend/setup-database.test.ts` to prove transient recovery, exhausted retries, definitive failure without retries, bounded attempts, and redaction before any index operation. Using the pinned MongoDB driver and a deliberately stalled connection or ping, measure elapsed time and verify that the five-second deadline covers the whole attempt. Verify that the stalled attempt has closed before the next retry starts. Verify that the short probe deadline leaves enough time for legitimate index builds. Run the existing manual `--check` and `--only` regression cases.
  - Depends on: C04.
  - Trace:
    - “Use the actual command and disposable targets to establish that failed pings reach no index inspection or write.” (Validation Strategy)
    - “Keep manual check behavior and existing safeguards covered.” (Validation Strategy)
- [x] T03 `[test]` Exercise `node scripts/build-netlify.mjs` with the real setup command on the pinned Node version against disposable targets. Record sanitized results and exit codes for the welcome build, first setup, index reuse, transient recovery, persistent failure, ping success with insufficient permissions, and index conflicts. Confirm index preservation and that required failures prevent the app build.
  - Depends on: T01, T02.
  - Trace:
    - “Run `node scripts/build-netlify.mjs` with the actual setup command and fixture settings against isolated targets.” (Validation Strategy)
    - “Record exit codes and sanitized output for welcome, first setup, repeat, transient recovery, persistent failure, permission failure, and conflicts.” (Validation Strategy)
- [ ] T04 `[hosted]` Use one ordinary Production settings import and one configured redeploy on representative disposable Netlify and Atlas infrastructure. Record all three compatible indexes, sign in as owner, post a synthetic comment, reload and match its returned ID to the record in that same Atlas database. Record a repeat deploy that reuses those indexes. Share this evidence with #387. Where available, enable secret marking for the URI and owner password and confirm both build and runtime access. Record the deployed SHA, deploy IDs, Node version, and sanitized HTTP results.
  - Depends on: T03.
  - Trace:
    - “Verify one ordinary Production settings import followed by one configured redeploy.” (S4. Document how the two environments receive database settings)
    - “Match a synthetic saved comment ID from the running app with its record in the disposable Atlas database where the build verified all three indexes.” (Validation Strategy)
    - “Record the first and repeat deploys, a hosted discussion read and saved comment after reload” (Validation Strategy)
    - “Where the secret flag is available, mark `DB_CONNECTION_STRING` and the owner password as secrets for the rehearsal.” (Validation Strategy)
- [ ] T05 `[hosted]` On the same disposable project, induce a failed build-time ping through candidate settings while preserving the previous deploy's runtime access. Record the nonzero build and sanitized warning. Compare published deploy IDs before and after the failure and confirm the same comment is still accessible. Confirm the failed candidate's sanitized build log contains the immediate remedy. Check that fixture credential values are absent from logs and published files, then restore the disposable settings.
  - Depends on: T04.
  - Trace:
    - “Put the immediate remedy in the failed candidate's sanitized build log.” (S1. Select the production build and validate settings)
    - “A subsequent failed build-time ping leaves the same previously published deploy and comment accessible.” (Acceptance Criteria)
    - “Use synthetic values to check that credentials are absent from the logs and published files.” (Validation Strategy)
    - “Restore the disposable setting after recording the failure.” (Validation Strategy)
- [ ] T06 `[test]` Run `yarn run ci:local` on the version pinned in `.nvmrc` and verify all required GitHub gates and existing widget budgets on the proposed PR head.
  - Depends on: T01, T02, C06, C07, C08.
  - Trace:
    - “Run `yarn run ci:local` on the version in `.nvmrc`; require all GitHub gates and existing widget budgets on the proposed head.” (Validation Strategy)
- [ ] T07 `[hosted]` On the disposable setup, exercise a candidate whose application build deliberately exits nonzero after successful database preparation. Record the candidate SHA and deploy ID, the database's before/after index definitions and data state, and the unchanged published deploy ID and readable saved comment. A candidate-only fresh database makes new indexes visible without disturbing the live rehearsal data. Restore the disposable settings.
  - Depends on: T04.
  - Trace:
    - “Use a disposable candidate that completes preparation and then fails the application build.” (Validation Strategy)
    - “Confirm the previous deploy ID and its saved comment are still available.” (Validation Strategy)
- [ ] R01 `[review]` Review the actual proposed-head diff, build dependency and lockfile changes, docs, and validation evidence. Verify any requested corrections against the resulting revision. Keep #432's runtime failure classification and new UI behavior in its own PR using the same disposable infrastructure.
  - Depends on: T06, T04, T05, T07.
  - Trace:
    - “Review the actual PR diff and evidence against the approved checklist.” (Validation Strategy)
    - “Review why a build dependency change is needed, what code runs during install or build, and what the lockfile adds or changes.” (S4. Document how the two environments receive database settings)
    - “Reuse the same disposable Netlify and Atlas projects for the separate #432 runtime rehearsal.” (Out of Scope)
- [ ] R02 `[delivery]` Update #386 and the PR with verified results, the completed checklist or evidence still blocked, and any decisions that remain. Return the PR to the maintainer for review.
  - Depends on: R01.
  - Trace:
    - “record results and blockers on #386 and the PR.” (Validation Strategy)

## Behavior Slices

- Goal: Check the database connection safely before index work.
  - Items: C03, C04, T02.
  - Type: `behavior`.
- Goal: Launch the database setup only from a configured production build.
  - Items: C01, C02, C05, T01.
  - Type: `behavior`.
- Goal: Prove production build behavior and last-good deploy availability.
  - Items: T03, T04, T05, T07.
  - Type: `behavior`.
- Goal: Document the verified installer path and build credential handling.
  - Items: C06, C07, C08.
  - Type: `mechanical`.
- Goal: Verify the complete revision and hand it back for maintainer review.
  - Items: T06, R01, R02.
  - Type: `mechanical`.

## Conformance review

- Missing from plan: none identified.
- Extra beyond plan: none identified.
- Atomicity fixes needed: none identified. Behavior changes and validation are independently checkable.
- Validation mapping gaps: none identified. Each implementation item names its verification item.
- Pass/Fail: Pass. The checklist preserves the approved implementation and evidence, with the confirmed ordinary import, same-database proof and separate post-preparation failure observation. Hosted T04, T05 and T07 still require disposable access.
