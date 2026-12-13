# Netlify welcome deployment checklist

Status — Approved at `cb6d350` · Master base for T04 `e22ade8015f6338b6223ee0a01969a63152d16df` · Node 24.23.0. [Issue #425](https://github.com/rendall/simple-comment/issues/425)

**Archive note** — The original welcome implementation merged in [PR #428](https://github.com/rendall/simple-comment/pull/428) and was superseded by [PR #461](https://github.com/rendall/simple-comment/pull/461). T07 remains unchecked. Its outstanding hosted verification is tracked in [#400](https://github.com/rendall/simple-comment/issues/400) for the successor deployment.

Source plan: [Revised plan at `72507b1`](https://github.com/rendall/simple-comment/blob/72507b16170b70c44ec1ac51238820924927d752/docs/plans/deploy-welcome-page.md)

## Scope Lock

- Publish the welcome page when the current build receives zero core installation settings. A single core key selects the existing application checks and build, including an empty value or `false`. Email notification settings and private moderation terms settings alone leave the welcome page active. Settings scoped only to Functions or another deploy context are invisible to this decision. Keep the existing secret scopes. [Build selection](deploy-welcome-page.md#select-the-build-by-setting-presence)
- Publish `src/deployment-pages/welcome.html` as `dist/index.html` in welcome mode. Clear generated application outputs and preserve the private terms input. Keep the configured demo, widget and Functions on the current build path. [Welcome output](deploy-welcome-page.md#publish-a-static-first-deploy-page)
- Leave a page for incomplete configuration, setup forms, broader diagnostics and configuration policy changes to separate work. Reconcile the supported API URL names with #419 at integration. [Scope boundaries](deploy-welcome-page.md#out-of-scope) · [API URL cleanup #419](https://github.com/rendall/simple-comment/issues/419)

## Start State

After checklist approval, start from current `master` on `deploy-welcome-page` and record the base revision for T04. Confirm the API URL names accepted by `vite.config.ts` on the target revision. Keep both names while it accepts both. If #419 ships first, use its canonical name for the launcher, tests and matched build inputs. If #425 ships first, record the launcher inventory and test update in the #419 handoff. Use an unlinked, disposable checkout with synthetic values for the local deployment tests. [Implementation conventions](../norms/implementation.md) · [API URL cleanup #419](https://github.com/rendall/simple-comment/issues/419)

## Atomic Implementation Items

- [x] C01 `[deployment]` Add the standalone `src/deployment-pages/welcome.html`. Confirm that the first deployment succeeded and that comments are unavailable until setup is complete. Briefly define an environment variable, point to **Project configuration → Environment variables**, and ask the installer to redeploy after setup. Link to the installation guide’s **Prepare your settings** section and the configuration reference’s **On Netlify** scope instructions. Use the canonical GitHub links so both work from a welcome deployment. Keep sample credentials and private configuration out of the page. Validate with T02 and T07. [Installation guide](../INSTALLATION.md#prepare-your-settings) · [Scope instructions](../CONFIGURATION.md#on-netlify)
  - Trace
    - “Copy a standalone `src/deployment-pages/welcome.html` to `dist/index.html`” (In Scope / Publish a static first-deploy page)
    - “State that comments are unavailable until setup is complete.” (In Scope / Publish a static first-deploy page)
    - “link to **Prepare your settings** and the **On Netlify** scope instructions” (In Scope / Publish a static first-deploy page)

- [x] C02 `[build]` Implement `scripts/build-netlify.mjs` as the deployment launcher. Select the configured branch by exact core key presence in the build process environment. Use the core inventory in the plan and the supported API URL names on the target revision. Run `yarn test:environment`, `node scripts/fetch-moderation-terms.mjs`, then `yarn build`. Pass through the environment to retain notification validation and private terms fetching and packaging. Preserve the existing failure reporting and stop on the first failure. With zero core keys visible to the build, replace the generated `dist` directory with the page from C01, leave `functions` empty, and clear any generated `.netlify/functions` archives. Preserve the root `moderation-terms.txt` input and the rest of the checkout’s Netlify state. Report cleanup and copy errors as build failures. Validate with T01, T02 and T03.
  - Depends on C01.
  - Trace
    - “Select welcome mode when zero core installation settings are visible in the build process environment for the current deploy context.” (In Scope / Select the build by setting presence)
    - “A single core key selects the configured build, including an empty value or `false`.” (In Scope / Select the build by setting presence)
    - “Run `yarn test:environment`, `node scripts/fetch-moderation-terms.mjs`, and `yarn build` in that order. Stop on the first failure and propagate it to Netlify.” (In Scope / Select the build by setting presence)
    - “clear the checkout’s generated `.netlify/functions` archives when present” (In Scope / Publish a static first-deploy page)

- [x] C03 `[build]` Set `[build].command` in `netlify.toml` to `node scripts/build-netlify.mjs`. Retain the publish and Functions paths, private terms packaging and Netlify Dev settings. Validate with T02 and T05.
  - Depends on C02.
  - Trace
    - “Set `[build].command` in `netlify.toml` to `node scripts/build-netlify.mjs`.” (In Scope / Select the build by setting presence)
    - “Use the same publish and Functions paths in both modes.” (In Scope / Publish a static first-deploy page)

- [x] C04 `[docs]` Update the **Create a project** checkpoint in `docs/INSTALLATION.md`. Replace the first-import failure note with instructions to open the welcome page, continue to the settings step, and redeploy after setup. Retain the separate check for a working configured installation. Read the updated checkpoint and follow its next-step reference as part of this item.
  - Trace
    - “Replace the first-import failure note with a brief welcome-page checkpoint and retain the configured deployment checkpoint.” (In Scope / Publish a static first-deploy page)

- [x] C05 `[test]` Add `scripts/build-netlify.test.mjs` using Node’s test runner, temporary checkouts and controlled child commands. Cover a clean build environment and one containing only unrelated Netlify and Node variables. Verify that each email-only environment for Resend, SendGrid and the legacy notification key produces the welcome page. Keep `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` out of those fixtures because it is a core key. Verify the welcome page with private moderation terms settings alone, including `SIMPLE_COMMENT_FETCH_MODERATION_TERMS=true` and a synthetic token. Assert that each of these welcome cases runs no configured commands. Check each currently supported API URL name, an empty `SIMPLE_COMMENT_MODERATOR_ID`, and `PARTITIONED_COOKIES=false` as configured cases. Assert that welcome mode removes seeded public and Function outputs and leaves the private input alone. Assert the configured command order and the child failure exit, including that later commands are skipped. Validate with T01.
  - Depends on C02.
  - Trace
    - “Exercise the real entry point in temporary directories using controlled environments and the existing Node test runner.” (Validation Strategy)
    - “Test email notification settings alone and private moderation terms settings alone as separate welcome cases. Assert that neither case runs configured build commands.” (Validation Strategy)
    - “Exercise an empty owner ID, `PARTITIONED_COOKIES=false`, and each supported API URL name as configured cases.” (Validation Strategy)
    - “Confirm the configured command order and stop-on-failure behavior without relying on hosted services.” (Validation Strategy)

- [x] C06 `[ci]` Add `scripts/build-netlify.test.mjs` to the existing `node --test` invocation in `package.json`’s `ci:build`. Validate that local CI and GitHub’s build gate both run it through their shared entry point with T05 and T06.
  - Depends on C05.
  - Trace
    - “Use the existing Node test runner for `scripts/build-netlify.test.mjs` in `ci:build`, shared by local CI and GitHub’s `build-gate`.” (In Scope / Publish a static first-deploy page)

## Atomic Validation Items

- [x] T01 `[validation]` Run `node --test scripts/build-netlify.test.mjs`. Record the passing result for mode selection, including the email-only and moderation-only welcome cases with zero configured commands. Record output cleanup, private input preservation, command order and failure propagation.
  - Depends on C05.
  - Trace
    - “The welcome run should replace the public tree with only the page, clear the generated Function outputs and leave the private input untouched.” (Validation Strategy)
    - “Confirm the configured command order and stop-on-failure behavior without relying on hosted services.” (Validation Strategy)
  - Evidence — All 13 launcher tests passed on Node 24.23.0. Resend-only, SendGrid-only, legacy-key-only and moderation-only fixtures each emitted only the welcome page and ran zero configured commands. Both API URL keys, the empty owner key and `PARTITIONED_COOKIES=false` ran the configured sequence. Each child failure stopped the sequence and returned its exit code.

- [x] T02 `[validation]` Run `yarn netlify build --offline` three times in one disposable, unlinked checkout in configured → welcome → configured order. For both configured runs use the same synthetic settings and a harmless root `moderation-terms.txt` fixture with the Blob fetch inactive. For the middle run remove all core settings from the build environment and keep the checkout and its generated outputs in place. Inspect `dist`, `functions` and Netlify’s packaged Functions after each run. The two configured runs must produce the normal demo, widget and Functions, with the fixture only in the intended `comment`, `gauth` and `user` archives. In the middle run require only the welcome `index.html` in `dist`, zero compiled or packaged Functions, and the same SHA-256 for the root terms input. Record the inventories and input hash.
  - Depends on C03.
  - Trace
    - “Run configured → welcome → configured with `yarn netlify build --offline` in one disposable, unlinked checkout.” (Validation Strategy)
    - “Check that the configured package includes the fixture only in its intended Functions and that the welcome run leaves the private input byte-for-byte intact.” (Validation Strategy)
  - Evidence — One unlinked checkout completed configured → welcome → configured with `yarn netlify build --offline`. Public files and Function archives counted 42/6 → 1/0 → 42/6. Welcome `dist/index.html` matched the source, the compiled Functions directory was empty, and the private root terms digest stayed `111f60d3849b43186c8abdca35dcb3d3f2e8dc1bcc8ac8f931cbfd86bbaaeef3`. Both configured builds packaged the fixture only in `comment`, `gauth` and `user`.

- [x] T03 `[validation]` Run the real launcher in the disposable checkout with `NETLIFY=true` and `SIMPLE_COMMENT_MODERATOR_ID` present but empty. Require a nonzero exit from the existing owner-ID validation before the private fetch or the application build. Record the validation error and which steps ran.
  - Depends on C02.
  - Trace
    - “Separately, run the launcher with an empty `SIMPLE_COMMENT_MODERATOR_ID` through the real owner-ID validation.” (Validation Strategy)
    - “Require a nonzero exit from the existing check before terms retrieval or compilation.” (Validation Strategy)
  - Evidence — The real launcher with `NETLIFY=true` and an empty `SIMPLE_COMMENT_MODERATOR_ID` exited 1 in the existing owner-ID suite. It did not publish the welcome page, enter the terms fetch or start compilation.

- [x] T04 `[performance]` Build the recorded `master` base and the candidate with the configured Netlify command and identical Node and Yarn versions, frozen lockfile, build flags, synthetic inputs and API URL. Reuse the final configured output from T02 when its inputs match. From each `dist` capture a SHA-256 manifest keyed by relative path, including widget entries, shared and deferred JavaScript, CSS and emitted source maps. For example, on Linux run `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum` from `dist` and save the manifest outside `dist`. Compare the manifests with `diff -u` and require identical widget paths and hashes. Record the two revisions, matched inputs and result. Investigate every missing, added or changed file and report the cause of any difference before declaring widget parity.
  - Depends on T02.
  - Trace
    - “Build the recorded `master` base and the candidate in configured mode with the same Node version, lockfile, build flags and API URL.” (Validation Strategy)
    - “Compare sorted SHA-256 manifests keyed by relative path for the public output, including widget entries, shared and deferred JavaScript, CSS and emitted source maps.” (Validation Strategy)
    - “Investigate any missing, added or changed file before reporting identical output.” (Validation Strategy)
  - Evidence — The configured builds at `e22ade8015f6338b6223ee0a01969a63152d16df` and `17166d6c6ac2fc7173c07f0217bb0b73eefff30f` used Node 24.23.0, Yarn 1.22.22, identical lockfile, `NETLIFY=true CI=true TZ=UTC NODE_ENV=production`, the same synthetic owner and terms fixture, and `SIMPLE_COMMENT_API_URL=/.netlify/functions`. All 42 relative paths and SHA-256 digests matched, including JavaScript, CSS, deferred chunks and source maps. Both sorted manifests have SHA-256 `3d7ab12927f74a14731e0a38881fe7f2bf150ca047890b45d5c357c487e0be48`.

- [x] T05 `[validation]` Run `yarn run ci:local` before opening the PR. Record its result, including that the build-entry tests ran and the four existing asset budgets passed.
  - Depends on C06.
  - Trace
    - “The focused tests, `yarn run ci:local` and required GitHub checks pass.” (Acceptance Criteria)
    - “Keep the four existing asset budgets in force.” (Acceptance Criteria)
  - Evidence — On `17166d6`, `yarn run ci:local` passed under Node 24.23.0 with 1,477 application tests and 23 build-gate tests, including all 13 launcher regressions. All four budgets passed. Initial assets measured 220,661 raw and 70,890 gzip bytes. Combined assets measured 322,359 raw and 113,053 gzip bytes.

- [x] T06 `[validation]` Verify all required GitHub checks on the final PR revision. Record the checked SHA and workflow run in the PR evidence. If an evidence commit moves the head, verify the checks on the replacement revision.
  - Depends on T05.
  - Trace
    - “Run the shared local CI command and all required hosted checks.” (Validation Strategy)
  - Evidence — The quality, build, test and legacy Netlify Functions gates passed on PR #428 at `9e2e0c2fe330905f720f0794c290fe51704ed748`. The PR records the final head check after this evidence commit. [GitHub Actions run 47826806797](https://github.com/rendall/simple-comment/actions/runs/47826806797)

- [ ] T07 `[hosted]` Verify a fresh fork import in the operator’s shared #400 rehearsal. Leave the repository build settings at their defaults and start with no core installation settings in the build context. On the welcome deploy’s URL, confirm the root reports successful deployment, explains that comments are unavailable until setup, and includes both guide links. Check that the deploy lists zero Functions and a credential-free `GET /.netlify/functions/verify` returns HTTP `404`. Record the deployed revision, URL and results in #400. After adding the documented settings at their existing scopes, redeploy and confirm the normal demo returns. If the rehearsal is pending at PR review, record the open verification in #400 and leave T07 unchecked.
  - Depends on T02.
  - Trace
    - “zero Functions listed for that welcome deployment, and HTTP `404` from `GET /.netlify/functions/verify` on the same deployment” (Validation Strategy)
    - “Verify the switch to the normal demo after adding the documented settings and redeploying.” (Validation Strategy)
    - “If the rehearsal is pending at PR review, record the remaining check in #400 as pending.” (Validation Strategy)
  - [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Behavior Slices

- **Netlify deployment and installer checkpoint** — Add the conditional build and its welcome page with the matching installation instructions. Items C01, C02, C03 and C04. Type `behavior`.
- **Local and PR validation** — Exercise the modes, configured failure, outputs, artifact parity and CI gates. Items C05, C06, T01, T02, T03, T04, T05 and T06. Type `mechanical`.
- **Hosted rehearsal** — Verify the fresh import and setup transition in #400. Item T07. Type `mechanical`.

## Conformance QC

- **Missing from plan** — None.
- **Extra beyond plan** — None.
- **Atomicity fixes needed** — None. Each item has one commit-sized outcome.
- **Validation mapping gaps** — None. The build, guidance and CI items have explicit checks. Hosted evidence is tracked in #400.
- **Pass/Fail** — Pass. Ready for checklist approval.
