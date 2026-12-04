# Basic Markdown and Markdown-aware moderation checklist

Status — Approved for implementation

Source plan: [Simple Comment issue #315](https://github.com/rendall/simple-comment/issues/315), revised November 29, 2026, with the intent and validation strategy approved in the implementation thread.

## Scope lock

### Goal

Add basic Markdown formatting and preserve the existing moderation policy.

### Intent

People can use basic formatting in comments and still edit exactly what they wrote. Moderation checks both the original text and what readers see. Older comments get the same formatting while keeping their publication status.

### In Scope

- A shared, restricted `markdown-it` parser. Support emphasis, strikethrough, inline code, blockquotes, lists, and visible HTTP(S) links. Preserve ordinary text, whitespace, escaping, and Unicode emoji.
- Browser rendering for all visible comment bodies, including historical comments. Keep original text in the editor, API, and database. Preserve permissions, validation, and existing visibility and publication state.
- Temporary server-side token extraction for existing term and link holds on create and text-changing edit. Preserve raw checks, moderator exceptions, manual holds, and existing notifications and API responses. Use the approved fail-open policy for unexpected Markdown-analysis failures.

### Out of Scope

- Raw HTML, named links, images, embeds, previews and external fetches, headings, tables, code blocks, and other unsupported syntax.
- Formatting configuration, composer redesign, emoji tooling, retrospective moderation, historical migrations, and encryption changes under [#314](https://github.com/rendall/simple-comment/issues/314).

### Acceptance Criteria

Use [issue #315 §7](https://github.com/rendall/simple-comment/issues/315#7-acceptance-criteria-and-tests) as the acceptance criteria for the items below.

### Validation Strategy

- Unit tests pass when the supported syntax, token extraction, whitespace boundaries, and independent URL checks behave as specified.
- Component tests pass when rendered comments use safe markup, editing preserves source, and historical and currently held comments retain the appropriate visibility. Browser coverage checks keyboard navigation, narrow layouts, and absence of automatic external requests.
- Backend tests pass when create and text-changing edit return the expected hold decisions, including during parser failures, and existing publication, authorization, notification, and response behavior is preserved.
- Regression suites, type checks, and frontend and backend builds must pass. Record baseline and final results together so any failed check can be traced.

## Baseline

- [x] T01 `[validation]` Record baseline results for `yarn test:backend --runInBand`, `yarn test:frontend`, `yarn typecheck`, `yarn build`, and the existing RTL Cypress spec (`yarn test:cypress --spec cypress/e2e/generic/rtl.cy.js`) against the local app. Record the checked-out revision, commands, and any existing failures before changing code.
  - Baseline at `1903d58` with Node 22.22.0 and Yarn 1.22.22. Backend passed 864 tests with the bundled MongoDB binary. Frontend passed 195 unit and 39 component tests. Type check and both builds passed. The RTL Cypress spec passed 3 tests after configuring the local API URL and Xvfb.
  - Trace:
    - “Run relevant frontend unit/component tests, backend moderation tests, type checks, builds and existing regression suites.” (7. Acceptance criteria and tests)
    - “Run relevant tests to understand baseline behavior.” (Implementation Conventions — Start State)

## Atomic implementation items

- [x] C01 `[dependencies]` Add `markdown-it` to `package.json` and `yarn.lock`, with development-only type declarations if needed. Validate by installing from the updated lockfile.
  - Depends on T01.
  - Trace:
    - “Add markdown-it as the selected dependency” (7. Acceptance criteria and tests)
    - “Necessary development-only type declarations are acceptable if required by the TypeScript integration.” (1. Library and architecture)

- [x] C02 `[shared]` Define the restricted parser in `src/lib/comment-markdown.ts`. Enable the supported formatting, preserve visible single newlines in ordinary text (for example, with `breaks: true`), and allow only explicit HTTP(S) URLs as links at the shared token layer. Retain URL validation, disable raw HTML and unsupported rules, and bound parser nesting. Add unit coverage in `src/tests/frontend/comment-markdown.test.ts` for the allowlist, long and complete URL labels, unsupported syntax, inert HTML, unsafe schemes, code, escaping, entities, malformed Markdown, and Unicode emoji. Assert that each emitted anchor comes from a link token. Check that explicit HTTP and HTTPS URLs produce anchors and link tokens, including URLs with query strings, fragments, and percent escapes whose labels must remain complete and match the destination. Check that bare domains, FTP and protocol-relative URLs, bare email addresses, `mailto:`, and unsafe schemes produce neither anchors nor link tokens. Run `yarn test:frontend:unit --runInBand comment-markdown`.
  - Depends on C01.
  - Trace:
    - “Define an explicit allowlist of supported formatting rules in one shared module/configuration” (1. Library and architecture)
    - “Preserve normal paragraphs, line breaks, escaping, whitespace handling and plain text readability” (2. Supported formatting)
    - “The complete URL must remain visible as the link's text” (2. Supported formatting — URL transparency)
    - “The restricted renderer must not produce an anchor that is absent from this shared token-based check.” (4. Moderation — Proposed processing)

- [x] C03 `[frontend]` Render visible comment bodies with the shared parser from `src/components/CommentDisplay.svelte`, including the nested, focused, refreshed, and authorized held-comment paths that use it. Render when source changes into a dedicated comment-content container and keep the original text for editing. Preserve comment-level RTL alignment and automatic direction for text blocks, including in mixed-direction comments. Keep all author names, moderation reasons, and placeholders as plain text. Cover historical URL rendering and publication state, hidden/deleted placeholders, authorized held bodies, replies, and raw-source editing in `src/tests/frontend/components/DiscussionDisplay.markdown.test.ts`. Run `yarn test:frontend:components DiscussionDisplay.markdown`. T02 verifies browser behavior and T04 verifies storage and authorized reads.
  - Depends on C02.
  - Trace:
    - “Render Markdown to HTML **only in the browser**” (1. Library and architecture)
    - “Apply the rendering consistently wherever actual comment bodies are displayed” (3. Frontend and security)
    - “Preserve readability on narrow/mobile screens, existing themes and accessibility.” (3. Frontend and security)
    - “Include a previously published comment containing a URL that becomes clickable without a fresh moderation decision” (7. Acceptance criteria and tests)

- [x] C04 `[frontend]` Add the escaped plain-text fallback to the comment body in `src/components/CommentDisplay.svelte` when rendering throws. Preserve visibility and avoid logging the source. Inject a renderer failure in `src/tests/frontend/components/DiscussionDisplay.markdown.test.ts` and assert readable literal text, no raw markup, and no exposure of hidden bodies. Run `yarn test:frontend:components DiscussionDisplay.markdown`.
  - Depends on C03.
  - Trace:
    - “fall back to displaying the original comment source as safely escaped plain text” (3. Frontend and security)

- [x] C05 `[frontend]` Scope Markdown styles in `src/scss/simple-comment-style.scss` to the rendered content container. Keep paragraphs, lists, and quotations compact and preserve RTL alignment. Leave moderation messages, errors, forms, and action controls under their existing styles. Contain long URLs, unbroken strings, code, and nested content without changing the host page. T03 validates layout, themes, and keyboard access.
  - Depends on C03.
  - Trace:
    - “Ensure all styles are scoped **within the Simple Comment component**.” (3. Frontend and security)
    - “Long URLs, unbroken strings, inline code, nested lists and blockquotes must wrap or otherwise remain contained within the component.” (3. Frontend and security)

- [x] C06 `[backend]` Add transient visible-text extraction in `src/lib/comment-markdown-moderation.ts` using the shared token tree. Keep visible text, inline code, decoded entities and escapes, and meaningful whitespace. Join continuous inline text and separate soft/hard breaks, blocks, and list items. Cover the specified extraction fixtures, nesting, punctuation, and negative boundaries in `src/tests/backend/comment-markdown-moderation.test.ts`. Run `yarn test:backend --runInBand comment-markdown-moderation`.
  - Depends on C02.
  - Trace:
    - “Walk the token tree to extract visible textual content.” (4. Moderation — Proposed processing)
    - “Do not concatenate separate words across those boundaries.” (4. Moderation — Proposed processing)

- [x] C07 `[backend]` Add token-based link detection to `getCommentPublication` in `src/lib/comment-publication.ts`. Preserve the raw URL detector and moderator exceptions. Hold for either detector with one existing link reason. Handle a parser or token inspection exception per submission, retaining raw decisions and logging only a generic diagnostic. Verify token-only, raw-only, dual, neither, moderator, and exception cases in `src/tests/backend/comment-publication.test.ts`. Run `yarn test:backend --runInBand comment-publication`.
  - Depends on C02.
  - Trace:
    - “a positive existing raw URL check OR any generated link token is sufficient to trigger the existing link hold.” (4. Moderation — Proposed processing)
    - “If parsing, token inspection or extraction unexpectedly throws, log a generic error” (4. Moderation — Failure policy)

- [x] C08 `[backend]` Apply the existing literal term matcher to extracted text in `getCommentPublication`, reusing the parsed tokens and the raw term policy. Preserve completed positive checks if extraction fails, including a token-based link hold. Keep extracted text entirely within the check. Extend `src/tests/backend/comment-publication.test.ts` for raw and extracted term hits, whitespace fixtures, clean text, and extraction failure after a positive link check. Run `yarn test:backend --runInBand comment-publication`.
  - Depends on C06 and C07.
  - Trace:
    - “A match in either the original or extracted text is sufficient to trigger the existing moderation policy.” (4. Moderation — Proposed processing)
    - “retain any independently completed positive hold checks.” (4. Moderation — Failure policy)
    - “The extraction is a short-lived local variable in backend memory” (4. Moderation — Proposed processing)

- [x] C09 `[docs]` Document supported comment syntax, visible URLs, the original-text editor, and historical display behavior in `README.md`. Review the examples against the parser and link to the moderation guide for the hold policy.
  - Depends on C03.
  - Trace:
    - “Update user/developer documentation with the supported syntax, absence of raw HTML and named links” (7. Acceptance criteria and tests)

- [x] C10 `[docs]` Describe the Markdown-aware moderation rules in `docs/MODERATION.md`, including independent raw and token link checks, visible-text term matching, transient extraction, failure handling, and the historical-comment policy. Review the guide against the publication tests and the issue.
  - Depends on C08.
  - Trace:
    - “the additional Markdown-aware fail-open policy” (7. Acceptance criteria and tests)
    - “including historical URLs becoming clickable” (7. Acceptance criteria and tests)

## Validation items

- [x] T02 `[tests]` Verify comment Markdown semantics in `cypress/e2e/generic/comment-markdown.cy.js`. Exercise the browser-side create, read, and edit flows with formatted text and compound emoji, checking exact source in the edit field. Use T04 for direct persistence evidence if API responses are intercepted. Verify visible line breaks in a multiline comment with ordinary text, and verify text direction and formatting in Hebrew and Arabic comments containing an HTTP(S) URL. Use the issue's whitespace fixtures to compare actual browser semantics with the expected display, including continuous inline text, soft and hard breaks, paragraphs, and list items. Run `yarn test:cypress --spec cypress/e2e/generic/comment-markdown.cy.js` against the local app.
  - Depends on C03.
  - Trace:
    - “Ordinary plaintext, line breaks, escaped characters and Unicode emoji (including compound emoji) display correctly and survive the normal create/read/edit round trip.” (7. Acceptance criteria and tests)
    - “Test both actual browser rendering semantics and backend extraction/hold outcomes.” (4. Moderation — Whitespace fixtures and expected moderation results)

- [x] T03 `[tests]` Verify the embed boundary in `cypress/e2e/generic/comment-markdown-embed.cy.js`. Check historical and long URLs, unbroken text and inline code, and nested content at desktop and narrow widths with existing themes. Verify keyboard link focus, host-page styles, and absence of automatic requests to comment-supplied URLs. Confirm Markdown spacing and wrapping rules leave moderation messages and controls unaffected. Run `yarn test:cypress --spec cypress/e2e/generic/comment-markdown-embed.cy.js` against the local app.
  - Depends on C04 and C05.
  - Trace:
    - “Rendered content is confined to the component on desktop/mobile” (7. Acceptance criteria and tests)
    - “retain keyboard-accessible links.” (3. Frontend and security)
    - “no unintended resource requests.” (7. Acceptance criteria and tests)

- [x] T04 `[tests]` Verify authoritative create and edit behavior through `MongodbService.commentPOST` and `MongodbService.commentPUT` in `src/tests/backend/comment.moderation.test.ts`. Cover formatted term and link holds, clean submissions, unchanged edits, moderator exceptions, and manual holds. Read the stored MongoDB record after both create and edit to verify that Markdown source, line breaks, and compound emoji are preserved exactly and match the authorized read response. Inject independent parser and extraction failures on both paths with raw link hits, raw term hits, and clean source. Assert eligible publication, preserved holds and reasons, and generic diagnostics. Within the same service instance, follow each injected failure on clean raw text with a functioning check that holds a formatted term, then a functioning check that publishes clean text. Run `yarn test:backend --runInBand comment.moderation MongodbService.notifications api`.
  - Depends on C07 and C08.
  - Trace:
    - “Use this on new submissions and applicable text-changing edits through the authoritative backend moderation path” (4. Moderation — Proposed processing)
    - “Test unexpected parser and extraction failures on both create and text-changing edit paths” (4. Moderation — Failure policy)
    - “Do not globally disable future Markdown checks because a single submission failed.” (4. Moderation — Failure policy)
    - “Store the original submitted source, never the stripped text.” (4. Moderation — Proposed processing)
    - “No regressions in hold/release/manual-hold behavior, moderation reasons, authorization, notifications or API responses.” (7. Acceptance criteria and tests)

- [x] T05 `[validation]` Verify the complete change with `yarn run ci:local`, which runs lint, formatting, type checking, both builds, and the environment, backend, and frontend test suites. Run the existing RTL regression with `yarn test:cypress --spec cypress/e2e/generic/rtl.cy.js` against the local app. Record pass/fail results and the focused T02–T04 evidence, and compare the results with T01 before reporting completion.
  - Depends on C09, C10, T02, T03, and T04.
  - `yarn run ci:local` passed the frozen install, lint, formatting, type checks, both builds, and 1,176 tests (9 environment, 912 backend, 212 frontend unit, and 43 component). Compared with T01, the backend gained 48 passing tests, frontend unit gained 17, and components gained four.
  - The two Markdown Cypress specs, RTL regression, and extra manual-hold regression passed 15 tests. The focused backend command in T04 passed 131 tests, including direct MongoDB reads.
  - Two additional Cypress specs failed identically in kind on the baseline and final build. The edit action detached before the click, and the loading spec exceeded its 2,000 ms comment-render limit. The comparison measured 2,376 ms on `1903d58` and 2,105 ms on the final build.
  - The production comment JavaScript bundle grew from 65.81 kB to 108.10 kB gzip with the Markdown parser.
  - Trace:
    - “Run relevant frontend unit/component tests, backend moderation tests, type checks, builds and existing regression suites.” (7. Acceptance criteria and tests)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Record the pre-change state. | T01 | mechanical |
| Provide one restricted parser for browsers and the server. | C01, C02 | mechanical |
| Show readable and safe formatted comments while preserving source and visibility. | C03, C04, C05, T02, T03 | behavior |
| Preserve link and term hold decisions for formatted comments. | C06, C07, C08, T04 | behavior |
| Explain formatting and moderation to commenters and maintainers. | C09, C10 | mechanical |
| Verify the full change against the baseline. | T05 | mechanical |
