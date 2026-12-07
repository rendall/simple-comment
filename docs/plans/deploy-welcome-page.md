# Deploy a welcome page for an unconfigured installation

Draft for maintainer review. [Issue #425](https://github.com/rendall/simple-comment/issues/425)

## Goal

Let a first-time installer import their fork into Netlify with the repository defaults and see a successful first deployment before setting up the comment service.

## Intent

The first published page welcomes the installer and confirms that Netlify deployed their fork. It explains that comments become available after setup. It tells the installer where to enter the settings, links to the installation guide, and asks them to redeploy when they finish. Installations that have started configuring Simple Comment continue through the usual build checks.

## Engineering assessment

- Netlify’s current build runs the environment checks, the optional private moderation terms fetch, and the application build in that order. The owner-ID test requires an ID when `NETLIFY=true`. With Node 22.22.0 and Yarn 1.22.22, the targeted test reproduced the missing-ID failure with a clean environment and passed when given a valid synthetic owner ID. [Build command](../../netlify.toml) · [Owner-ID test](../../src/tests/environment/owner-id.environment.test.ts)
- Netlify publishes `dist` and packages the compiled `functions` directory. Vite empties `dist` during an application build. The current build preparation removes old Function bundles. A build that skips those steps must clear both output directories itself. The offline Netlify packager also writes `.netlify/functions` and can skip packaging when there are zero Functions, leaving archives from an earlier local build. The private terms file is an input at the repository root and is included in selected Functions by Netlify. [Netlify output paths](../../netlify.toml) · [Vite output](../../vite.config.ts) · [Function output](../../webpack.netlify.functions.cjs) · [Build scripts](../../package.json)

## In Scope

### Select the build by setting presence

Have `netlify.toml` call a small Node entry point in `scripts/build-netlify.mjs`. Check for the presence of exact setting names in the build process environment for the current deploy context. A defined empty value, a false-like value, or a single optional setting selects the configured build. Run `yarn test:environment`, `node scripts/fetch-moderation-terms.mjs`, and `yarn build` in their current order. Stop after the first failed command and propagate failure to Netlify. Keep the existing configured validation and terms packaging. [Current entry point](../../netlify.toml) · [Existing private fetch](../../scripts/fetch-moderation-terms.mjs)

| Settings | Recognized names |
| --- | --- |
| Database, owner and authentication | `DB_CONNECTION_STRING`, `DATABASE_NAME`, `JWT_SECRET`, `SIMPLE_COMMENT_MODERATOR_ID`, `SIMPLE_COMMENT_MODERATOR_PASSWORD`, `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`, `ALLOW_ORIGIN`, `PARTITIONED_COOKIES` |
| Widget API address | `VITE_SIMPLE_COMMENT_API_URL`, `SIMPLE_COMMENT_API_URL` |
| Notifications and diagnostics | `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_DEBUG`, `SENDGRID_API_KEY`, `SENDGRID_VERIFIED_SENDER`, `NOTIFICATION_SERVICE_API_KEY` |
| Private moderation terms | `SIMPLE_COMMENT_FETCH_MODERATION_TERMS`, `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN` |

The list comes from the current configuration reference, readers and supported aliases. Keep it aligned with changes to those settings, including the canonical API URL change in #419. Netlify and build metadata such as `SITE_ID`, `NETLIFY`, `CI`, `NODE_ENV` and `YARN_FLAGS` do not select the configured build. `DATABASE_ADMIN_PASSWORD` is a test fixture. The launcher checks the environment it receives without loading dotenv files or test fixtures. [Configuration reference](../CONFIGURATION.md) · [Backend settings and legacy notification key](../../src/lib/env.ts) · [Frontend settings](../../vite.config.ts) · [API URL cleanup #419](https://github.com/rendall/simple-comment/issues/419)

Netlify passes only settings available to Builds in that deploy context. A site with settings confined to Functions, or to a different deploy context, can still get the welcome page because those values are invisible to the build. A working installation already makes the owner ID and API URL available to Builds. Checking the build’s own environment avoids needing a Netlify API token or expanding the scope of any secret. [Netlify scopes](../CONFIGURATION.md#on-netlify) · [Required settings](../CONFIGURATION.md#required-settings)

### Publish a static first-deploy page

When no recognized setting is present, recreate the generated `dist` and `functions` directories and clear the checkout’s generated `.netlify/functions` archives when present. Keep the rest of the project’s local Netlify state. Copy a standalone `src/deployment-pages/welcome.html` to `dist/index.html` and leave `functions` empty. Fail the build if cleanup or copying fails. Use the same publish and Functions paths in both modes. Keep the welcome source outside the Vite inputs and public directory. This branch performs filesystem work only and leaves any private root-level terms file intact. [Publish and Functions paths](../../netlify.toml) · [Application build inputs](../../vite.config.ts)

Use one accessible HTML page with the message “Welcome to Simple Comment! Your first deployment succeeded.” Explain that an environment variable is a named setting the service reads. Direct installers to **Project configuration → Environment variables** and link to **Prepare your settings** in the existing guide before asking them to redeploy. Replace the first-import failure note with a brief welcome-page checkpoint and retain the configured deployment checkpoint. [Installation guide](../INSTALLATION.md#create-a-project) · [Next step](../INSTALLATION.md#prepare-your-settings)

Keep contributor builds, Netlify Dev and CI on the usual application build path. Use the existing Node test runner for `scripts/build-netlify.test.mjs` in `ci:build`, shared by local CI and GitHub’s `build-gate`. [Development mode](../../netlify.toml) · [CI parity](../norms/ci-parity.md)

## Out of Scope

- Setup forms, generated secrets, new services or dependencies, database provisioning and broader preflight diagnostics. [Broader preflight #387](https://github.com/rendall/simple-comment/issues/387)
- Configuration policy and API URL renaming, runtime and widget changes, changes to Netlify site settings, and a rewrite of the installation guide. [API URL cleanup #419](https://github.com/rendall/simple-comment/issues/419)

## Acceptance Criteria

- A new Netlify project imported from a fork with the repository defaults and no Simple Comment configuration serves the welcome page at `/`. The page gives the next step and links to the installation guide.
- Welcome mode leaves a public directory containing only `index.html` and packages zero operational Functions, including after a configured build in the same checkout. The deployment contains no application assets, sample credentials or private moderation terms.
- Any recognized setting in the build context selects the normal sequence. Representative invalid input fails through the current validation, and unrelated build variables alone yield the welcome page. A valid configured build publishes the usual demo, widget and Functions again.
- The focused tests, `yarn run ci:local` and required GitHub checks pass. Matched production widget artifacts have identical bytes or identical measured sizes under the four existing budgets. Confirm the fresh hosted import in the shared release rehearsal. [Budgets](../PERFORMANCE.md) · [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Validation Strategy

- **Build-entry regressions.** Exercise the real entry point in temporary directories using controlled environments and the existing Node test runner. Cover no recognized names, unrelated Netlify and Node names, an empty setting, the current aliases, and a single optional setting. Seed old public assets, a compiled Function, packaged Function archives and a private terms fixture. The welcome run should replace the public tree with only the page, clear the generated Function outputs and leave the private input untouched. Confirm the configured command order and stop-on-failure behavior without relying on hosted services.
- **Offline packaging.** Use `yarn netlify build --offline` in a disposable, unlinked checkout. Build with valid synthetic settings and a harmless terms fixture, switch to an environment with no recognized settings in the same checkout, then build configured again. Inspect `dist` and Netlify’s packaged Function output each time. Check that the normal package includes the fixture only in its intended Functions. Run a partial configuration through the real validation and confirm the failing build exits before terms retrieval or compilation. [Previous offline packaging check](reject-objectionable-display-names-checklist.md#atomic-validation-items)
- **Parity and assets.** Run the shared local CI command and all required hosted checks. Compare matching configured Vite outputs against current `master` using the same dependency versions, Node version and API URL. Compare widget artifact hashes or record all four matched asset totals. [CI parity](../norms/ci-parity.md) · [Asset measurements](../PERFORMANCE.md#production-asset-report)
- **Hosted rehearsal.** Use the fresh fork and Netlify project already planned for #400. Record the deployed revision, welcome page and guide link, an empty deployed Functions list, and the switch to the normal demo after adding the documented settings. Record hosted verification there if it remains pending during PR review. [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Conformance QC

- **Intent clarity issues** — None.
- **Missing required sections** — None.
- **Ambiguities and assumptions to resolve** — Confirm the current-build-context boundary for settings scoped to Functions or other deploy contexts. Align the name list with #419 at integration.
- **Validation strategy gaps** — None. Local packaging covers both modes and their transition. #400 covers the genuine fresh import.
- **Traceability readiness** — The build entry, output contract, installation checkpoint and shared validation each have a source reference.
- **Readiness for checklist authoring** — Pass on conformance. Maintainer approval is the checklist gate. [Plan conventions](../norms/plan.md)
