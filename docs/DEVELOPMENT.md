# Development

This guide explains how to set up, run, build, and test Simple Comment locally, whether you are working on your own customization or contributing to the project. For deploying an instance on your website, see the [installation guide](INSTALLATION.md). That hosted installation uses Atlas and does not require running the application or a MongoDB server locally. Use this development guide when you want to run, customize or test the software on your computer. See the [configuration reference](CONFIGURATION.md) for local and hosted settings. For submitting changes upstream, see the [contribution guide](../CONTRIBUTING.md).

## Production build dependencies

Code that runs during a Netlify production build can read credentials available to that build, including the MongoDB connection string. This includes dependency install scripts and transitive dependencies that execute during install or build.

Prefer existing dependencies and Node built-ins in build scripts. When reviewing a build dependency change, check why the dependency is needed, what code runs during install or build, and what the lockfile adds or changes.

## Local development

Assumes a unix-like environment, like Ubuntu.

### Contributor quick-start (canonical)

- Use this section as the canonical contributor entry point for install, run, and validation commands.
- Use deeper docs as secondary references when needed:
  - [CI parity norms](norms/ci-parity.md) for CI/local parity governance details.
  - [Cypress guide](CYPRESS.md) for Cypress configuration and troubleshooting specifics.

### Installation

Use the exact Node.js 24 release in [`.nvmrc`](../.nvmrc) and Yarn Classic 1.22.22. The required GitHub jobs use the same versions.

1. Install [nvm](https://github.com/nvm-sh/nvm#installing-and-updating)
1. `nvm install`
1. `npm install --global yarn@1.22.22`
1. `yarn install --frozen-lockfile --production=false`
1. `yarn run build`
1. Install and run [MongoDB Community Edition](https://www.mongodb.com/docs/manual/administration/install-community/)
   - This is for local application runtime/development workflows such as `yarn run start`.
   - Backend Jest tests use the repo's `@shelf/jest-mongodb` + `mongodb-memory-server` bootstrap and do not require a separately running local `mongod`.

### Test

`yarn run test:environment` checks notification settings directly in `process.env`. For local development, it also loads an optional `.env` file. It does not supply test defaults. The check runs as part of `yarn test` in local and GitHub CI, and Netlify runs it explicitly before building. Leaving every provider unconfigured is valid; notifications stay off. This check does not send email.

After changing local notification settings, run this check before starting or restarting the backend. Notification settings are checked here rather than revalidated when the function starts. In Netlify, give **Builds** and **Functions** the same notification settings for each deployment, as described in the [notification guide](NOTIFICATIONS.md).

1. `yarn run test:backend`
   - Backend tests do not require `.env` on disk. Test env values are injected from `example.env` during Jest setup.
   - Backend tests use the repo-managed Mongo test harness via `@shelf/jest-mongodb` and `jest-mongodb-config.js`; contributors do not need to export the old `MONGOMS_*` workaround variables.
   - The repo is intentionally staying on the modernized memory-server path for now while the broader "should tests later move to an actual local replica set?" question remains open in [issue #167](https://github.com/rendall/simple-comment/issues/167).
2. `yarn run test:frontend`
   - Frontend locale/date tests run under `TZ=UTC` for deterministic output while preserving full locale matrix coverage.
3. `yarn run test`
4. `yarn run ci:local`
   - Canonical parity reference for contributors: this command mirrors the required PR-gate validation path in `.github/workflows/netlify-api-test.yml`.
   - CI bootstraps the same tool versions using `actions/setup-node` and `npm install --global yarn@1.22.22`. CodeQL runs as a separate workflow.
5. `yarn run test:cypress`

### Validation matrix

- **Required PR gate (parity path):**
  - `yarn run ci:local`
- **Deeper optional checks:**
  - `yarn run test:cypress`
- **Intentionally excluded from parity path:**
  - CodeQL/security-analysis workflows.
  - CI runner/bootstrap setup steps, including checkout, Node setup, and global Yarn installation.

### Usage

1. `sudo systemctl start mongod` (q.v. [Linux](https://www.mongodb.com/docs/manual/tutorial/install-mongodb-on-ubuntu/#run-mongodb-community-edition))
1. `yarn run start`
1. open http://localhost:5000/

### Installation Assistant

The [Installation Assistant](../src/deployment-pages/installation-assistant/) is a standalone page. To review it, run this command from the repository root with Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory src/deployment-pages/installation-assistant
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). The page runs with a static server and a browser. You can skip dependency installation, the application build, Netlify, and MongoDB.

Use fictitious values. Keep the suggested owner username and database name, enter a test password, and use `owner@example.test` for the contact email. The production site address starts blank on localhost. Enter `https://my-comments.example.test` there and try `mongodb+srv://review:fake-password@cluster.example.test/?retryWrites=true` as the connection string.

Try each step at desktop and mobile widths. Check that values survive moving between steps and that the copied settings match the revealed preview. Paste the result into a local text editor to inspect it.

### Frontend build/dev workflow

- Current frontend stack:
  - `svelte@^5.55.0`
  - `@sveltejs/vite-plugin-svelte@^4.0.0`
  - `vite@^6.4.5`
  - `svelte-preprocess@^6.0.3`
- `yarn run build:frontend` uses Vite (`vite.config.ts`) and emits frontend artifacts to `dist`.
- `yarn run start:backend` builds the backend functions once and then serves them at `http://localhost:9999/.netlify/functions/`.
- `yarn run start:frontend` rebuilds the frontend and serves the built `dist` artifacts at `http://localhost:5000/` via `vite preview`.
- `yarn run start` runs `start:backend` and `start:frontend` concurrently, so it serves the built `dist` frontend on `http://localhost:5000/` and proxies backend function requests to `http://localhost:9999/` without HMR.
- `yarn run dev` runs the backend webpack bundle watcher together with Netlify Dev at `http://localhost:5000/`; Netlify Dev starts the Vite dev server on `http://localhost:5173/`, so frontend HMR remains enabled while backend function bundles rebuild on change.
- Vite-managed HTML entry pages now live under `src/entry`; `src/static` is reserved for copied public assets.
- For local first-visit topic creation, `ALLOW_ORIGIN` must include the frontend origin you are using, for example `http://localhost:5000` for both `start` and `dev`.
- Embed integration paths remain unchanged for host pages:
  - `./js/simple-comment.js`
  - `/js/simple-comment.js`
  - `/js/simple-comment-icebreakers.js`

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

If your comment service serves embeds, keep `/js/simple-comment.js`, `/css/simple-comment-style.css`, `/font/`, and the supporting chunks under `/assets/` available together. Keep `/js/simple-comment-icebreakers.js` if you use icebreakers. Preserve the `SIMPLE_COMMENT_API_URL` build setting and use the correct service URL for your embeds and local proxies. Keep these paths compatible with any published embed snippets.

The reserved files avoid conflicts caused by editing upstream configuration or pages. After syncing an upstream release, rebuild and verify your pages and embeds. Update the custom config if the upstream build contracts you depend on change.

## House style

Simple Comment favors a functional style and pragmatic use of TypeScript.

- **Arrow functions over function declarations.** Prefer `const foo = (a, b) => { ... }` over `function foo(a, b) { ... }`.
- **Array methods over loops.** Prefer `map`, `filter`, `find`, `some`, and other array methods over imperative loops where they express the intent clearly.
- **Pragmatic typing.** Use types to clarify intent, establish contracts, and make future changes safer. Let TypeScript infer types where explicit annotations would add nothing.

These are preferences, not absolute rules. Depart from them when doing so makes the code clearer.
