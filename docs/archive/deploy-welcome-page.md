# Deploy a welcome page before core installation setup

Revised with maintainer decisions for checklist authoring. [Issue #425](https://github.com/rendall/simple-comment/issues/425)

**Archive note** — [PR #428](https://github.com/rendall/simple-comment/pull/428) delivered the original welcome page. [PR #461](https://github.com/rendall/simple-comment/pull/461) replaced that page with the Installation Assistant. The original hosted check remains unchecked as [T07](deploy-welcome-page-checklist.md#atomic-validation-items). The shared hosted rehearsal in [#400](https://github.com/rendall/simple-comment/issues/400) carries forward verification of the deployed successor, including zero Functions, a credential-free `404` from the verify route, and the configured redeploy.

## Goal

Let a first-time installer import their fork into Netlify with the repository defaults and see a successful first deployment before setting up the comment service.

## Intent

The first published page welcomes the installer and confirms that Netlify deployed their fork. It explains that comments are unavailable until setup is complete. It shows where to enter the settings, links to the installation guide and its Netlify scope instructions, and asks the installer to redeploy when they finish. Netlify’s usual application build runs as soon as the current build receives a core installation setting. An installer who has configured only email notifications or private moderation terms still sees the setup page.

## Engineering assessment

- Netlify’s current build runs the environment checks, the optional private moderation terms fetch, and the application build in that order. The owner-ID test requires an ID when `NETLIFY=true`. With Node 22.22.0 and Yarn 1.22.22, the targeted test reproduced the missing-ID failure with a clean environment and passed when given a valid synthetic owner ID. [Build command](../../netlify.toml) · [Owner-ID test](../../src/tests/environment/owner-id.environment.test.ts)
- Netlify publishes `dist` and packages the compiled `functions` directory. Vite empties `dist` during an application build. The current build preparation removes old Function bundles. A build that skips those steps must clear both output directories itself. The offline Netlify packager also writes `.netlify/functions` and can skip packaging when there are zero Functions, leaving archives from an earlier local build. The private terms file is an input at the repository root and is included in selected Functions by Netlify. [Netlify output paths](../../netlify.toml) · [Vite output](../../vite.config.ts) · [Function output](../../webpack.netlify.functions.cjs) · [Build scripts](../../package.json)

## In Scope

### Select the build by setting presence

Set `[build].command` in `netlify.toml` to `node scripts/build-netlify.mjs`. The launcher is specific to Netlify deployment builds. Select welcome mode when zero core installation settings are visible in the build process environment for the current deploy context. Match exact setting names. A single core key selects the configured build, including an empty value or `false`. Run `yarn test:environment`, `node scripts/fetch-moderation-terms.mjs`, and `yarn build` in that order. Stop on the first failure and propagate it to Netlify. Pass the environment through to the configured commands to preserve existing notification validation, private terms fetching and Functions packaging. [Current entry point](../../netlify.toml) · [Existing private fetch](../../scripts/fetch-moderation-terms.mjs)

| Core installation settings | Trigger names |
| --- | --- |
| Database, owner and authentication | `DB_CONNECTION_STRING`, `DATABASE_NAME`, `JWT_SECRET`, `SIMPLE_COMMENT_MODERATOR_ID`, `SIMPLE_COMMENT_MODERATOR_PASSWORD`, `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`, `ALLOW_ORIGIN`, `PARTITIONED_COOKIES` |
| Widget API address | `SIMPLE_COMMENT_API_URL`, `SIMPLE_COMMENT_API_URL` |

The core list includes `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` as an owner setting. Match the API URL names supported by the build that ships. Keep both names while Vite accepts both. If #419 ships first, use its canonical name in the launcher and its tests. If #425 ships first, update the trigger list and tests when #419 retires the alias. Netlify and build metadata such as `SITE_ID`, `NETLIFY`, `CI`, `NODE_ENV` and `YARN_FLAGS` do not select the configured build. `DATABASE_ADMIN_PASSWORD` is a test fixture. The launcher checks the environment it receives without loading dotenv files or test fixtures. [Configuration reference](../CONFIGURATION.md) · [Backend settings](../../src/lib/env.ts) · [Frontend settings](../../vite.config.ts) · [API URL cleanup #419](https://github.com/rendall/simple-comment/issues/419)

Email notification variables (`RESEND_API_KEY`, `RESEND_FROM`, `RESEND_DEBUG`, `SENDGRID_API_KEY`, `SENDGRID_VERIFIED_SENDER`, and the legacy `NOTIFICATION_SERVICE_API_KEY`) and private moderation terms variables (`SIMPLE_COMMENT_FETCH_MODERATION_TERMS` and `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN`) are outside the trigger list. Settings limited to email notifications, private moderation terms, or both still select welcome mode. These settings retain their existing behavior in the configured build. [Notification settings](../CONFIGURATION.md#email-notifications) · [Legacy key](../../src/lib/env.ts) · [Private moderation terms](../CONFIGURATION.md#private-moderation-terms)

Settings scoped only to Functions or assigned to another deploy context are invisible to this build. If those are the only settings, the build shows the welcome page. The owner ID and API URL already belong in Builds for a working installation. Keep existing secret scopes and use the build process environment as the sole input for the launcher’s decision. [Netlify scopes](../CONFIGURATION.md#on-netlify) · [Required settings](../CONFIGURATION.md#required-settings)

### Publish a static first-deploy page

When no core setting is visible to the build, recreate the generated `dist` and `functions` directories and clear the checkout’s generated `.netlify/functions` archives when present. Keep the rest of the project’s local Netlify state. Copy a standalone `src/deployment-pages/welcome.html` to `dist/index.html` and leave `functions` empty. Fail the build if cleanup or copying fails. Use the same publish and Functions paths in both modes. Keep the welcome source outside the Vite inputs and public directory. This branch performs filesystem work only and leaves any private root-level terms file intact. [Publish and Functions paths](../../netlify.toml) · [Application build inputs](../../vite.config.ts)

Use one accessible HTML page with the message “Welcome to Simple Comment! Your first deployment succeeded.” State that comments are unavailable until setup is complete. Explain that an environment variable is a named setting the service reads. Direct installers to **Project configuration → Environment variables**, link to **Prepare your settings** and the **On Netlify** scope instructions, and ask them to redeploy after setup. Replace the first-import failure note with a brief welcome-page checkpoint and retain the configured deployment checkpoint. [Installation guide](../INSTALLATION.md#create-a-project) · [Next step](../INSTALLATION.md#prepare-your-settings) · [Scope instructions](../CONFIGURATION.md#on-netlify)

Keep contributor builds, Netlify Dev and CI on the usual application build path. Use the existing Node test runner for `scripts/build-netlify.test.mjs` in `ci:build`, shared by local CI and GitHub’s `build-gate`. [Development mode](../../netlify.toml) · [CI parity](../norms/ci-parity.md)

## Out of Scope

- A separate page for incomplete configuration, setup forms, generated secrets, new services or dependencies, database provisioning and broader preflight diagnostics. [Broader preflight #387](https://github.com/rendall/simple-comment/issues/387)
- Configuration policy and API URL renaming, runtime and widget changes, changes to Netlify site settings, and a rewrite of the installation guide. [API URL cleanup #419](https://github.com/rendall/simple-comment/issues/419)

## Acceptance Criteria

- A new Netlify project imported from a fork with the repository defaults and no core installation settings visible to Builds serves the welcome page at `/`. The page confirms deployment, explains why comments are unavailable, and links to the installation and scope instructions.
- In a configured → welcome → configured sequence in one checkout, welcome mode leaves only `dist/index.html` for publishing, clears stale widget files and packaged Functions, and preserves the private moderation terms input. The final configured build restores the usual demo, widget and Functions. The welcome page contains no sample credentials, private configuration or moderation terms.
- Any core installation setting visible to Builds selects the configured sequence. An empty `SIMPLE_COMMENT_MODERATOR_ID` fails through existing owner-ID validation. Email notification settings alone, private moderation terms settings alone, and unrelated Netlify and Node variables alone each yield the welcome page without running any configured build commands.
- The focused tests, `yarn run ci:local` and required GitHub checks pass. The configured widget artifacts match the base by relative path and SHA-256 under matched build conditions. Investigate and record any difference. Keep the four existing asset budgets in force.
- In the shared hosted rehearsal, the welcome deployment lists zero Functions and `GET /.netlify/functions/verify` returns HTTP `404`. The same project serves the normal demo after setup and redeployment. [Budgets](../PERFORMANCE.md) · [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Validation Strategy

- **Build-entry regressions.** Exercise the real entry point in temporary directories using controlled environments and the existing Node test runner. Cover a clean environment and unrelated Netlify and Node variables. Test email notification settings alone and private moderation terms settings alone as separate welcome cases. Assert that neither case runs configured build commands. Use notification-provider settings for Resend, SendGrid and the legacy key, with the core owner contact email absent. Exercise an empty owner ID, `PARTITIONED_COOKIES=false`, and each supported API URL name as configured cases. Seed old public assets, a compiled Function, packaged Function archives and a private terms fixture. The welcome run should replace the public tree with only the page, clear the generated Function outputs and leave the private input untouched. Confirm the configured command order and stop-on-failure behavior without relying on hosted services.
- **Offline packaging.** Run configured → welcome → configured with `yarn netlify build --offline` in one disposable, unlinked checkout. Use valid synthetic settings and a harmless terms fixture for the configured runs. Keep the checkout and generated artifacts between runs. Inspect `dist` and Netlify’s packaged Function output each time. Check that the configured package includes the fixture only in its intended Functions and that the welcome run leaves the private input byte-for-byte intact. Separately, run the launcher with an empty `SIMPLE_COMMENT_MODERATOR_ID` through the real owner-ID validation. Require a nonzero exit from the existing check before terms retrieval or compilation. [Previous offline packaging check](../archive/reject-objectionable-display-names-checklist.md#atomic-validation-items)
- **Parity and assets.** Run the shared local CI command and all required hosted checks. Build the recorded `master` base and the candidate in configured mode with the same Node version, lockfile, build flags and API URL. Compare sorted SHA-256 manifests keyed by relative path for the public output, including widget entries, shared and deferred JavaScript, CSS and emitted source maps. Investigate any missing, added or changed file before reporting identical output. Aggregate asset sizes alone cannot establish byte equality. [CI parity](../norms/ci-parity.md) · [Asset measurements](../PERFORMANCE.md#production-asset-report)
- **Hosted rehearsal.** Use the fresh fork and Netlify project already planned for #400. Record the deployed revision, the welcome page and its guide and scope links, zero Functions listed for that welcome deployment, and HTTP `404` from `GET /.netlify/functions/verify` on the same deployment. Verify the switch to the normal demo after adding the documented settings and redeploying. If the rehearsal is pending at PR review, record the remaining check in #400 as pending. [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Conformance QC

- **Intent clarity issues** — None.
- **Missing required sections** — None.
- **Ambiguities and assumptions to resolve** — Only core settings visible to the current build select the configured path. The owner contact email is core and email provider settings are optional. Use the supported API URL names from the shipping revision, with the transition owned by #419.
- **Validation strategy gaps** — None. Local packaging covers both modes and their transition. #400 covers the genuine fresh import.
- **Traceability readiness** — The build entry, output contract, installation checkpoint and shared validation each have a source reference.
- **Readiness for checklist authoring** — Pass. The maintainer authorized checklist drafting with these refinements. Implementation requires checklist approval. [Plan conventions](../norms/plan.md)
