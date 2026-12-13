# Support custom Vite configurations

**Status** · Archived after implementation. [Issue #471](https://github.com/rendall/simple-comment/issues/471) · [Implementation PR #472](https://github.com/rendall/simple-comment/pull/472)

## Goal

Let adopters change the site's frontend build in files they own and commit to their forks.

## Intent

A developer can supply their own homepage or build a different site while retaining the Simple Comment assets they need. The normal site continues to build the same way when the custom file is absent.

## In Scope

- Move the existing config to `vite.default.config.ts` with the same settings and behavior. Reserve `vite.custom.config.ts` at the repository root and `custom/` for adopter-owned files.
- Select an existing custom config with Vite's native loader using the current command's configuration environment. Resolve the file beside the selector and surface load errors. Support replacement and direct imports of the upstream default.
- Put the reason for the reserved config beside the detection code and keep the canonical example and upgrade guidance in `docs/DEVELOPMENT.md`. Link to that section from the installation guide.
- Use disposable files to test the documented extension and an independent replacement.

## Out of Scope

- Landing-page design, new dependencies, a general hook system, and changes to the deployment launcher, Installation Assistant, API, or backend build.

## Acceptance Criteria

- With no override, development and preview serve the usual pages and builds retain existing widget and embedding assets at their existing paths.
- An extension emits a custom `index.html`, an alternative page, and the widget assets. A replacement emits only the entries it defines. An invalid override visibly fails.
- Async custom configurations receive the actual command, mode, and preview state. The repository ships neither reserved customization path.

## Validation Strategy

- Compare production frontend output against the base on the pinned Node and Vite versions using the same build settings. Run `yarn run ci:local` and check all widget budgets.
- Build the documented example as written and inspect HTML and embedding asset paths. Run a different async replacement via build, dev, and preview, including selection from a different working directory and a malformed-config failure.
- Record exact results and limitations in the PR and leave the worktree free of adopter fixtures.
