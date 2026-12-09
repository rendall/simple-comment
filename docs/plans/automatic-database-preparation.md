# Automatic MongoDB preparation on Netlify

Status: scope confirmed in the maintainer's handoff. The executable checklist is submitted separately for approval. Tracks [#386](https://github.com/rendall/simple-comment/issues/386).

Baseline: [rollback #439](https://github.com/rendall/simple-comment/pull/439) and current master at [`04f41ee`](https://github.com/rendall/simple-comment/commit/04f41eee66cc0ac1cc22327c82568845f91f923a), which includes the single API URL setting from #440. The rollback restored the standalone welcome page and the normal Function build.

## Goal

Remove the local database setup command from the standard Netlify and Atlas installation. Prepare the required MongoDB indexes before a configured production deploy goes live.

## Intent

The installer sets up Atlas, saves the settings in their Netlify project, and triggers a deploy. Netlify checks the connection and prepares the database on each configured production deploy. A failed check gives the installer a useful message in the deploy log and leaves the last successful version live.

## In Scope

### S1. Select the production build and validate settings

Extend `scripts/build-netlify.mjs`, the entry point referenced by `netlify.toml`. Preserve the existing standalone welcome build when no core settings are visible to the build. Recognize actual Netlify production builds using the platform-provided `NETLIFY=true` and `CONTEXT=production`. Preserve the existing command flow for previews, branch deploys, and local builds. After the existing environment check, run `yarn setup:database` once before the Function and frontend build on the configured production path.

Require both `DB_CONNECTION_STRING` and `DATABASE_NAME` to be nonempty in the production build environment before invoking the command. If one or both are missing from a build that has entered the configured path, stop with instructions to make them visible to the production build. A Functions-only value looks exactly like an absent value to the build. Include a link to the Netlify scope and secret-setting guidance in the missing-settings diagnostic. This rule protects an existing deployment and keeps a previously published welcome page available while setup is incomplete. A fresh project can reach the welcome page today by first deploying with no core settings.

### S2. Check connectivity before touching indexes

In `scripts/setup-database.ts`, ping the resolved MongoDB target before inspecting or writing indexes. Allow up to three attempts with a five-second deadline per attempt and short backoff (250 ms, then 500 ms). Bound server selection, connection, and the ping itself with the driver version pinned on the implementation base. Close failed attempts and avoid leaving operations running after a deadline. Keep the short ping limits from shortening index builds. Retry only transient connection failures. Surface definitive credential or configuration errors immediately when the driver can distinguish them.

If the ping cannot succeed, skip index work, exit nonzero, and tell the operator to check production Builds scope, Atlas credentials, and network access. Emit only sanitized messages. Keep the URI, credentials, raw errors, and stack traces out of logs and build output.

### S3. Reuse and verify the current index setup

A successful ping permits the existing index setup to proceed. Use the existing registry and compatibility checks to verify `comments.parentId`, `comments.id`, and unique `users.id`. Let MongoDB create a missing collection as part of creating its required index. Reuse compatible indexes, stop on a conflict or unverified result, and preserve existing records and index definitions. Treat the command's successful exit as the publish gate. Keep the manual `--check` and `--only` options available for operators.

### S4. Document how the two environments receive database settings

Use the current database-scoped Atlas user for the standard path. On a Netlify plan with scopes, make both database settings available to Builds and Functions in Production. On the recommended plan with default scopes, verify that both the build and the deployed Functions receive the variables, restricted by deploy context. Use the existing import flow. For installations with Functions-only values, explain how to add Builds scope after confirming the database target and role. Keep any separate maintenance credential out of the running service. A separate automated credential key and target-matching contract are deferred. If an existing narrower role cannot pass the required check without extra privilege, record the affected configuration and bring the migration choice back to the maintainer.

Update the current welcome page's Netlify handoff, `docs/INSTALLATION.md`, `docs/CONFIGURATION.md`, and `docs/MONGODB_ATLAS.md` where the setup steps or scopes change. In the welcome handoff and configuration reference, recommend marking `DB_CONNECTION_STRING` and `SIMPLE_COMMENT_MODERATOR_PASSWORD` as **Contains secret values** where available. Explain how to do it after importing settings. Tell installers to save the URI and owner password in a password manager first, because Netlify hides the existing production values in the UI, CLI, and API after they are marked. If the owner password is lost, document replacing `SIMPLE_COMMENT_MODERATOR_PASSWORD` and redeploying. In `docs/DEVELOPMENT.md`, explain that production build code can read the URI, including dependency install scripts and transitive dependencies that execute during the build. Prefer existing dependencies and Node built-ins. Review why a build dependency change is needed, what code runs during install or build, and what the lockfile adds or changes. Keep the manual database setup instructions for operator-managed deployments. Publish claims about the browser-only path after hosted verification.

## Out of Scope

Staged installer restoration, runtime `/status`, runtime retry behavior, public API error contracts, #432's HTTP 503 and UI error, a MongoDB driver upgrade, and changes to the production project or database. Reuse the same disposable Netlify and Atlas projects for the separate #432 runtime rehearsal.

## Acceptance Criteria

- A build without core settings produces the same standalone welcome page and no Functions. A preview with fixture database settings never invokes database setup. A configured production build without build-visible database settings fails with scope guidance before invoking the command.
- A configured production build invokes setup once. A fresh database gets all three verified indexes, and the next deploy uses the existing compatible indexes.
- A transient ping failure can recover within the attempt budget. Persistent failure reaches no index operation, logs safe guidance, and blocks the app build. Permission failures and index conflicts fail cleanly.
- On disposable Netlify and Atlas infrastructure, a successful production deploy can sign in as owner and save a comment that survives reload. A subsequent failed build-time ping leaves the same previously published deploy and comment accessible.
- Installer guidance recommends marking credentials as secrets and tells the installer to save the owner password before Netlify hides it. If the flag is available, a hosted build and the deployed Functions work with the database URI marked secret.
- Existing runtime Function entry points still serve a hosted discussion on Node 24. Record the deployed SHA, build runtime, and observed results before requesting review.

## Validation Strategy

- **Build-launcher tests.** Extend `scripts/build-netlify.test.mjs` to invoke the real launcher with its fixture commands. Assert static welcome output, nonproduction isolation even with both DB variables present, absent and blank build-scoped settings, exactly one setup invocation in order, and failure short-circuiting before the application build.
- **Database integration.** Extend `src/tests/backend/setup-database.test.ts` with deterministic transient and permanent ping failures, bounded attempt evidence, and output redaction. Reuse disposable MongoDB coverage for first apply, reuse, and index conflicts. Exercise insufficient permissions with a role that can ping but cannot complete the required writes. Use the actual command and disposable targets to establish that failed pings reach no index inspection or write. Keep manual check behavior and existing safeguards covered.
- **Real build entry point.** Run `node scripts/build-netlify.mjs` with the actual setup command and fixture settings against isolated targets. Record exit codes and sanitized output for welcome, first setup, repeat, transient recovery, persistent failure, permission failure, and conflicts. Run `yarn run ci:local` on the version in `.nvmrc`; require all GitHub gates and existing widget budgets on the proposed head.
- **Hosted proof.** Use a disposable Netlify project and Atlas database. Record the first and repeat deploys, a hosted discussion read and saved comment after reload, and the production deploy ID before and after a deliberately failed build-time ping. To isolate the failure from runtime, use an invalid build-only credential on a scoped test project when available, or apply invalid settings only to the candidate deploy on the disposable project. Verify that representative minimum-plan success is covered. Where the secret flag is available, mark `DB_CONNECTION_STRING` and the owner password as secrets for the rehearsal. Verify that the production build and Functions still connect and that the owner can sign in. Use synthetic values to check that credentials are absent from the logs and published files. Restore the disposable setting after recording the failure. Keep the comment, deploy identity, and HTTP results as evidence of last-good availability. Report missing access as a blocker if the hosted proof cannot be completed.
- **Review.** Review the actual PR diff and evidence against the approved checklist. Send concrete findings to the engineer, verify corrections on the resulting revision, and record results and blockers on #386 and the PR.

## Design Decisions

1. Keep the restored welcome page for zero-core builds. Fail configured production builds with missing build-visible database settings to protect the current live deploy. The separate staged installer can later improve the partial-setup experience.
2. Use the existing database-scoped Atlas credential for the standard hosted path. Defer separate automatic build/runtime credential configuration until its target and scoping contract is agreed. Preserve manual operator setup in the meantime.
3. Use up to three five-second ping attempts with bounded backoff. Measure the behavior in the tests against the driver's actual timeouts.

## References

- [Current Netlify build entry](https://github.com/rendall/simple-comment/blob/04f41eee66cc0ac1cc22327c82568845f91f923a/scripts/build-netlify.mjs)
- [Setup command](https://github.com/rendall/simple-comment/blob/04f41eee66cc0ac1cc22327c82568845f91f923a/scripts/setup-database.ts)
- [Netlify build variables](https://docs.netlify.com/build/configure-builds/environment-variables/#read-only-variables)
- [Netlify scopes and deploy contexts](https://docs.netlify.com/build/environment-variables/overview/#configuration-options-and-limitations)
