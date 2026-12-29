# Development

Start by [installing Simple Comment locally](INSTALLATION_LOCAL.md). That guide covers obtaining the source code, installing dependencies, configuring your database and running the application on your computer.

This guide covers development, testing and customization. If you want to contribute changes upstream, see the [contribution guide](../CONTRIBUTING.md). For individual settings, see the [configuration reference](CONFIGURATION.md).

For staging promotions, intentional rebuilds and optional production filtering, see [Deployment operations](DEPLOYMENT.md).

## Production build dependencies

Code that runs during a Netlify production build can read credentials available to that build, including the MongoDB connection string. This includes dependency install scripts and transitive dependencies that execute during install or build.

Prefer existing dependencies and Node built-ins in build scripts. When reviewing a build dependency change, check why the dependency is needed, what code runs during install or build, and what the lockfile adds or changes.

## Local development

### Contributor quick-start (canonical)

Once your local installation is working, use the commands below to develop and validate your changes. The required GitHub checks use the same Node.js and Yarn versions specified in the local installation guide.

For CI requirements, see the [CI parity norms](norms/ci-parity.md). For browser testing, see the [Cypress guide](CYPRESS.md).

### Test

Start with:

```sh
yarn test
```

This runs the environment, backend and frontend test suites in order.

To run a particular suite on its own:

- `yarn test:environment` — Checks the actual environment, including owner ID and notification settings, with an optional local `.env` file. No test defaults are supplied. Run it after changing notification settings and before restarting the backend. Leaving notifications unconfigured is valid; this check does not send email. See [Notifications](NOTIFICATIONS.md) for deployment scope requirements.
- `yarn test:backend` — Runs the backend tests with synthetic environment values supplied during Jest setup from `example.env` and the repository-managed MongoDB test harness (`@shelf/jest-mongodb` and `jest-mongodb-config.js`). No local `.env` file or separately running MongoDB server is required, and no old `MONGOMS_*` workarounds are needed. See [#167](https://github.com/rendall/simple-comment/issues/167) for the deferred replica-set testing discussion.
- `yarn test:frontend` — Runs frontend unit and component tests. Locale and date tests use `TZ=UTC` for deterministic results.

The full local and GitHub build checks also run `yarn test:standalone`. It builds the standalone production files, starts the compiled server with disposable MongoDB and tests the HTTP and shell helpers. The [browser and Compose rehearsals](SELF_HOSTING_VERIFICATION.md#how-to-repeat-the-checks) run separately.

Before submitting a pull request, commit your changes and refresh the actual base for [local validation](norms/ci-parity.md#local-validation-before-a-pr). Set `remote` to the repository receiving the PR (often `upstream` for forks) and `target` to its destination branch. Fetch the full branch ref to avoid selecting a same-named tag.

```sh
remote=origin
target=master
git fetch "$remote" "refs/heads/$target" && yarn run ci:local --base FETCH_HEAD
```

After a target change, [close and reopen the PR and verify the new run](norms/ci-parity.md#after-changing-the-target-branch).

On a clean branch based on the current target, a repository guide correction runs just the locked Markdown checks on added or modified files. Deletion-only changes report zero surviving files. Review removed references and changed links yourself. Use `yarn run ci:local --base <ref>` for another verified base or `yarn run ci:local --full` to force application validation. The command never fetches Git history.

Changes to website copy, any file in `src/`, mixed changes, dirty trees, missing or outdated comparison evidence and unknown paths select the full install, lint, format, typecheck, production build, asset and test gates. Keep both versions of moved paths in mind. The [PR workflow](../.github/workflows/netlify-api-test.yml) validates the same paths on PRs to all branches. Its final engineering result is independent of Netlify. Review [release readiness](norms/implementation.md#release-readiness-before-merging-into-master) separately before merging into `master`. CodeQL remains independent. Avoid skip directives in commit messages, PR titles and squash messages.

For additional browser testing, run:

```sh
yarn test:cypress
```

Cypress requires a running local instance of Simple Comment. Start it with `yarn run start` in a separate terminal if it is not already running, and make sure both the frontend and backend servers are ready.

If you run `yarn run ci:local` while the local instance is running, the build temporarily replaces the compiled backend functions. Give Netlify time to rediscover them before running Cypress. Running Cypress immediately after local CI may fail even though CI passed. If the backend does not recover, stop and restart the local instance.

See the [Cypress guide](CYPRESS.md). Run `yarn run test:csp` for the separate [widget Content Security Policy matrix](CSP_TESTING.md), which starts its own disposable services.

### Validation matrix

- **Local equivalent of the required PR workflow**
  - `yarn run ci:local`
- **Deeper optional checks:**
  - `yarn run test:cypress`
  - `yarn run test:csp`
- **Intentionally excluded from parity path:**
  - CodeQL/security-analysis workflows.
  - CI runner/bootstrap setup steps, including checkout, Node setup, and global Yarn installation.

### Installation Assistant

The [Installation Assistant](../src/deployment-pages/installation-assistant/) is a standalone page. To review it, run this command from the repository root with Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory src/deployment-pages/installation-assistant
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). The page runs with a static server and a browser. You can skip dependency installation, the application build, Netlify, and MongoDB.

Use fictitious values. Keep the suggested owner username and database name, enter a test password, and use `owner@example.test` for the contact email. The production site address starts blank on localhost. Enter `https://my-comments.example.test` there. For guided Atlas entry, use the suggested database username, a fictitious password containing punctuation and `mongodb+srv://<db_username>:<db_password>@cluster0.example.mongodb.net/?retryWrites=true`. Leave the placeholders intact. This is a format check only. Never deploy the example.

Switch to **I have a complete connection string** and try `mongodb+srv://review:fake-password@cluster.example.test/?retryWrites=true`. Check that the inactive fields never block the current selection or appear as separate settings. In both paths, expect nine settings with the completed database address masked in the preview.

Try each step at desktop and mobile widths. Check that values survive moving between steps and that the copied settings match the revealed preview. Paste the result into a local text editor to inspect it.

### Frontend build/dev workflow

- Current frontend stack:
  - `svelte@^5.55.7`
  - `@sveltejs/vite-plugin-svelte@^4.0.0`
  - `vite@^6.4.5`
  - `svelte-preprocess@^6.0.3`
- `yarn run build:frontend` uses Vite (`vite.config.ts`) and emits frontend artifacts to `dist`.
- `yarn run start:backend` builds the backend functions once and then serves them at `http://localhost:9999/.netlify/functions/`.
- `yarn run start:frontend` rebuilds the frontend and serves the built `dist` artifacts at `http://localhost:5000/` via `vite preview`.
- `yarn run start` runs `start:backend` and `start:frontend` concurrently, so it serves the built `dist` frontend on `http://localhost:5000/` and proxies backend function requests to `http://localhost:9999/` without HMR.
- `yarn run dev` runs the backend webpack bundle watcher together with Netlify Dev at `http://localhost:5000/`; Netlify Dev starts the Vite dev server on `http://localhost:5173/`, so frontend HMR remains enabled while backend function bundles rebuild on change.
- Vite-managed HTML entry pages now live under `src/entry`; `src/static` is reserved for copied public assets.
- For local development, use `ALLOW_ORIGIN=http://localhost:5000`. The relative API URL also works with a defined empty `ALLOW_ORIGIN` through the same-origin proxy. Leave `TOPIC_CREATION_ALLOWED_PAGES` unset for all pages.
- Embed integration paths remain unchanged for host pages:
  - `./js/simple-comment.js`
  - `/js/simple-comment.js`

### Customizing your server site

Forks can own their server-site pages and Vite settings without editing the upstream files they will receive on the next sync. Put your config in `vite.custom.config.ts` at the repository root and keep your pages and supporting files under `custom/`. These paths are reserved for adopters and can be committed to your fork.

The normal build, watch, dev, and preview commands all use `vite.config.ts`. It loads your custom config when present and otherwise uses `vite.default.config.ts`. Vite passes the current command, mode, and preview state to an async config as usual. A broken custom config stops the command with an error. Restart a running Vite process after adding, removing, or editing the custom config.

#### Extend the default

This example publishes a new homepage and a second page at `/admin.html`. It keeps the widget entries, output settings, and upstream `src/static` public assets from the default config. Create `vite.custom.config.ts` with the following content.

```ts
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
import upstreamConfig from "./vite.default.config"

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url))

export default defineConfig(async env => {
  const config = await upstreamConfig(env)
  const inputs = config.build?.rollupOptions?.input
  if (!inputs || typeof inputs === "string" || Array.isArray(inputs)) {
    throw new Error("Expected named entries in the upstream Vite config.")
  }
  const serviceEntries = Object.fromEntries(
    Object.entries(inputs).filter(([, file]) => !file.endsWith(".html"))
  )

  return {
    ...config,
    root: here("./custom"),
    build: {
      ...config.build,
      rollupOptions: {
        ...config.build?.rollupOptions,
        input: {
          ...serviceEntries,
          site: here("./custom/index.html"),
          admin: here("./custom/admin.html"),
        },
      },
    },
  }
})
```

Save the homepage as `custom/index.html`.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Field Notes</title>
  </head>
  <body>
    <h1>Field Notes</h1>
    <p><a href="/admin.html">Site notes</a></p>
  </body>
</html>
```

Save the second page as `custom/admin.html`.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Site notes</title>
  </head>
  <body>
    <h1>Site notes</h1>
    <p><a href="/">Back to Field Notes</a></p>
  </body>
</html>
```

Run `yarn run build:frontend`. Vite emits `dist/index.html` and `dist/admin.html` from their filenames relative to `custom/`, which is the Vite root in this example. The input keys `site` and `admin` label entries. Changing the key leaves the HTML filename tied to the source path. To relocate a page, put its source at the desired path relative to the Vite root and use that file as an input. Run `yarn run dev:frontend` to edit the pages live or `yarn run start:frontend` to rebuild and preview the published output.

#### Replace the default

For a different frontend stack or layout, export a complete Vite config from the same reserved file. The selector uses that config as supplied. Set `root`, the HTML inputs, and the output and public asset paths you need. The Netlify deploy still publishes `dist`. The Installation Assistant and the backend Functions are built separately.

If your comment service serves embeds, keep `/js/simple-comment.js`, `/css/simple-comment-style.css`, `/font/`, and the supporting chunks under `/assets/` available together. Preserve the `SIMPLE_COMMENT_API_URL` build setting and use the correct service URL for your embeds and local proxies. Keep these paths compatible with any published embed snippets.

The reserved files avoid conflicts caused by editing upstream configuration or pages. After syncing an upstream release, rebuild and verify your pages and embeds. Update the custom config if the upstream build contracts you depend on change.

## House style

Simple Comment favors a functional style and pragmatic use of TypeScript.

- **Arrow functions over function declarations.** Prefer `const foo = (a, b) => { ... }` over `function foo(a, b) { ... }`.
- **Array methods over loops.** Prefer `map`, `filter`, `find`, `some`, and other array methods over imperative loops where they express the intent clearly.
- **Pragmatic typing.** Use types to clarify intent, establish contracts, and make future changes safer. Let TypeScript infer types where explicit annotations would add nothing.

These are preferences, not absolute rules. Depart from them when doing so makes the code clearer.
