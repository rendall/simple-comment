# Cypress Testing Module

Simple Comment uses <https://cypress.io> for frontend browser validation.

- Canonical script name: `yarn run test:cypress`
- Primary contributor quick-start lives in [the development guide](DEVELOPMENT.md#contributor-quick-start-canonical); this page is a deeper Cypress-specific reference.

## Current Layout

- Cypress config: [cypress.config.ts](../cypress.config.ts)
- Generic/embed specs: [generic](../cypress/e2e/generic)

The generic/embed specs are written against the public embed contract and current host-page conventions:

- embed host element: `#simple-comment`
- spec file naming: `*.cy.js`
- E2E spec root: `cypress/e2e`

## Writing Tests

Writing tests is an entire discipline in itself, but this page has a good introduction:
<https://docs.cypress.io/guides/getting-started/writing-your-first-test.html#Write-a-real-test>

## Create a Frontend Client

Simple Comment has a robust backend and is designed to accommodate different frontend clients.

Tests in `cypress/e2e/generic` are intended to validate browser-visible embed behavior with minimal assumptions. If you build another client and want to reuse the generic suite, align the host page and interactive elements with the current public contract rather than the older `#simple-comment-display` scaffolding.

## Adding a New Feature to the Frontend

Add new browser specs under `cypress/e2e/`, either in an existing folder or in a new one that matches the feature area. Keep generic/embed coverage under `cypress/e2e/generic` focused on shared browser-boundary behavior that should remain stable across frontend changes.

## Config

The Cypress config file for this repository is [cypress.config.ts](../cypress.config.ts).

Current conventions include:

- `baseUrl: "http://localhost:5000"`
- `supportFile: false` (the specs need no shared setup)
- `excludeSpecPattern: "**/examples/*.spec.js"`

## Code Completion

To enable code completion for Cypress test files, add this line to the top of the file:

`/// <reference types="cypress" />`

## Ignoring Examples

Cypress example specs are excluded through `excludeSpecPattern` in [cypress.config.ts](../cypress.config.ts).

## Performance diagnostics

Run the production asset report separately from Cypress and the required CI checks. The guide documents the command and how to compare two builds. [Performance guide](PERFORMANCE.md)

The retired `performance.cy.js` used a 2,500 ms page-load limit and a 2,000 ms rendering limit. The render interval included time spent running Cypress commands. These values are historical, and the spec has been removed from default discovery. [Cypress audit](https://github.com/rendall/simple-comment/issues/259) · [Performance follow-up](https://github.com/rendall/simple-comment/issues/260)

## Spec Files

- `basic.cy.js` covers the embed auto-init and configured bootstrap baseline.
- `public-comment.cy.js` covers deterministic guest top-level comment submission.
- `reply.cy.js` covers deterministic reply submission.
- `login.cy.js` covers authenticated login/verify plus an authenticated action.

## Widget initialization

Use the [development setup](DEVELOPMENT.md#contributor-quick-start-canonical) with the repository's pinned Node version, Yarn 1 and frozen dependencies. From the repository root, serve the production frontend in one terminal.

```sh
CI=true TZ=UTC NODE_ENV=production SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run start:frontend
```

Once the preview is listening on `http://localhost:5000`, run the focused spec in another terminal.

```sh
yarn run test:cypress --spec cypress/e2e/generic/widget-initialization.cy.js
```

The spec serves synthetic host HTML at the root inside Cypress, loads the built stylesheet and widget, and intercepts the API locally. It uses actual browser events to distinguish the two sides of `DOMContentLoaded` while the document is `interactive`. It also covers placement, configuration, cancellation and repeated or independent mounts. Rebuild the preview after changing the widget.

Run the companion specs for ordinary startup, explicit options, manual loading and deferred Markdown with the same setup.

```sh
yarn run test:cypress --spec 'cypress/e2e/generic/{basic,embed-options,manual-init,comment-markdown-loading}.cy.js'
```

Record the tested revision, browser and results separately from `yarn run ci:local`. The required CI jobs do not run Cypress.
