# Lazy-load comment Markdown checklist

Status — Approved for implementation

Source plan: [Lazy-load comment Markdown](lazy-load-comment-markdown.md)

## Scope lock

- Retain `markdown-it` and the parser, rendering, and moderation behavior covered by [PR #317](https://github.com/rendall/simple-comment/pull/317). Keep commit `8680fc5` as the historical reference. Measure the actual eager-loading starting revision against the follow-up. Carry out the follow-up separately from PR #317 once its implementation is available on the target branch.
- Move browser Markdown code behind a shared import that starts at the first visible comment body, including plain text. Use the existing escaped-text fallback while the parser is pending or unavailable. Preserve current visibility, editing, and moderation behavior.
- Add one focused download spec in Cypress. Use unit and component tests for shared loading, rendering parity, and pending-state changes. Use a separate production smoke check for cross-origin hosting and rerun the existing regression specs.
- Exclude syntax detection before loading, parser replacement, syntax changes, renderer hints and registries, API or storage changes, server moderation changes, composer or fetching changes, preload, and background retries.

## Baseline

- [x] T01 `[validation]` Record the actual starting commit and confirm it includes the implementation from PR #317. Before changing code, build it with `yarn build:frontend`, measure the full eager initial JavaScript graph for each embed, and record the existing Markdown unit and component results. Use the same environment and gzip method in T03. Keep the earlier size and known regression results in `docs/archive/comment-markdown-checklist.md` as historical evidence.
  - Eager implementation base `8680fc5` (PR #317). With Node 22.22.0, the production Vite manifest, and per-file gzip for each reachable JS file, the initial regular and legacy secondary page graphs were 108,790 and 109,496 bytes respectively. The direct comment entry was 108,101 bytes. The existing Markdown suites passed 17 unit and 4 component tests.
  - Trace:
    - “Use the actual eager-loading starting revision for the controlled before-and-after comparison.” (Historical reference)
    - “Measure the complete initial and incremental deferred gzipped JavaScript graphs from the same starting revision and follow-up build.” (Validation Strategy)
    - “Record the existing edit and load-time Cypress failures from PR #317 as baseline evidence if those specs are rerun.” (Validation Strategy)

## Atomic implementation items

- [x] C03 `[frontend]` Add `loadCommentMarkdown` in `src/lib/comment-markdown-loader.ts` with a dynamic import of `src/lib/comment-markdown.ts`. Cache the first request at module scope and return the renderer. Keep import success or rejection settled for the page visit. Keep individual render exceptions out of the loader’s state. Test a pending import shared by callers, a successful reuse, and a rejected import in `src/tests/frontend/comment-markdown-loader.test.ts`. Run `yarn test:frontend:unit --runInBand comment-markdown-loader`.
  - Depends on T01.
  - Trace:
    - “Reuse the same in-flight download and loaded renderer across comments and widget instances on the page.” (In Scope)
    - “A failed import does not cause a request loop during that page visit” (Acceptance Criteria 4)
    - “A renderer exception affects only that comment.” (Acceptance Criteria 4)

- [x] C04 `[frontend]` Use the shared loader in `src/components/CommentDisplay.svelte` and remove its eager renderer import. Begin loading when the displayed body branch first renders source for the current viewer, including plain text. Exclude the edit view, deletion skeleton (`isDeleting`), deleted and redacted bodies, and metadata. During loading or failure, reuse the existing escaped fallback in that branch with readable line breaks and direction. Derive markup reactively from the current eligible source and shared renderer availability. Keep import completion independent of individual comment content and component lifetime, and keep each renderer exception local to its body. Preserve focus and controls as formatting arrives. Verify through T02 and T04.
  - Depends on C03.
  - Trace:
    - “The first visible comment body starts one parser download, including when its source is entirely plain text.” (Acceptance Criteria 2)
    - “While a download is pending or after a failure, readable, escaped source is sufficient for affected bodies.” (Acceptance Criteria 4)
    - “Derive the rendered body from the latest source, visibility, editing and deletion state, and renderer availability.” (Acceptance Criteria 3)
    - “A late result cannot restore obsolete or private text.” (Acceptance Criteria 3)
    - “Keep the comment and controls in place and avoid taking keyboard focus.” (Risks and Mitigations)

- [x] C05 `[build]` Ensure the deferred chunk and its imports resolve from the asset origin for both production embeds. Inspect the URLs emitted by `vite.config.ts` after C04. Adjust that configuration only if the emitted URLs require it, preserving the existing public entry URLs. Verify through T03.
  - Depends on C04.
  - The production comment entry emits a relative import of the hashed chunk in `dist/assets`. Both public script URLs are preserved and the secondary page imports the same comment entry. The existing Vite configuration satisfies this layout.
  - Trace:
    - “Keep the current public entry script URLs and deliver the chunk with the rest of the build.” (In Scope)

## Validation items

- [x] T02 `[tests]` Verify asynchronous comment-body states in `src/tests/frontend/components/DiscussionDisplay.markdown.test.ts` with a controlled loader promise. Assert that plain and formatted bodies can each initiate loading and that ineligible bodies, including a deletion skeleton, skip it. Check readable, escaped multiline and mixed-direction source while the load is pending and after rejection, and confirm that editing still works. Compare loaded plain and formatted bodies with the eager renderer. Resolve pending imports after an edit, the start or completion of deletion, a viewer change, and component destruction, and check that only current authorized bodies render. Retain the renderer-exception test and verify successful formatting for a later comment. Run `yarn test:frontend:components DiscussionDisplay.markdown`.
  - Depends on C04.
  - Trace:
    - “Resolve and reject a controlled loader promise.” (Validation Strategy)
    - “Verify current source and permissions after edits, deletion, viewer changes, and component destruction during loading.” (Validation Strategy)
    - “Retain the renderer-exception test and confirm that a later comment still formats after an exception.” (Validation Strategy)

- [x] T03 `[validation]` Build the production widget with `yarn build:frontend`. For each of the regular and legacy secondary entries, verify its public filename and test at runtime that a second-origin host can load its parser chunk from the asset origin. Inventory all initial JS imports and preloads and all deferred parser chunks under `dist`, including separately emitted dependencies. Sum the gzipped size of each distinct initial file and each additional deferred file once per embed. Compare the totals against T01 and confirm that the initial graph shrinks and contains no parser or parser-only dependency.
  - Depends on C05.
  - The initial production graphs dropped to 67,505 bytes gzipped for the regular page and 68,211 for the secondary page, saving 41,285 bytes at startup on each. The additional deferred graph is one 42,163-byte parser chunk, adding 878 total gzipped bytes on a cold visit that displays a body. Both embeds rendered and requested the hashed chunk from the asset origin in separate cold-cache Chromium visits from a second origin.
  - Trace:
    - “The production build emits a separate parser chunk.” (Acceptance Criteria 5)
    - “The regular and legacy secondary embeds can fetch it from the script’s asset origin” (Acceptance Criteria 5)
    - “Count each distinct file once per graph and count a deferred dependency only if it is absent from the initial graph.” (Validation Strategy)

- [x] T04 `[tests]` Add one download spec at `cypress/e2e/generic/comment-markdown-loading.cy.js`. Serve the production build and observe the emitted parser asset using a cold cache and controlled discussion fixtures. Assert zero requests before the first visible body, including while discussion data is pending and with an empty or placeholder-only discussion. Use plain text as the first visible body and assert one request. Confirm that regular and legacy secondary widgets mounted on one host page from the same build and asset origin share that load, including for later visible bodies. Delay or block the chunk to check escaped fallback and absence of a retry loop, then verify that a fresh page can request it again. Run `yarn test:cypress --spec cypress/e2e/generic/comment-markdown-loading.cy.js`.
  - Depends on T03.
  - Trace:
    - “Add one focused Cypress spec against the production build.” (Validation Strategy)
    - “With a cold cache, the browser must make zero parser requests before any visible body appears.” (Validation Strategy)
    - “Use plain text as the first visible body to confirm that its appearance starts one download.” (Validation Strategy)
    - “Two widget instances on one host page and later visible bodies must reuse the load.” (Validation Strategy)
    - “Delay or block the request to confirm readable fallback and no retry loop.” (Validation Strategy)

- [x] T05 `[validation]` Run `yarn run ci:local` and rerun the existing `comment-markdown.cy.js`, `comment-markdown-embed.cy.js`, `rtl.cy.js`, and `manual-hold.cy.js` specs against the final production build. Record the download, cross-origin, and size evidence. Confirm URL labels, raw-source edits, and moderation visibility. For each failed required check, record the result and its disposition against the eager baseline. Investigate new failures and material worsening before completion. Compare timing failures under the same conditions if the load-time spec is rerun.
  - Depends on T02, T03, and T04.
  - `yarn run ci:local` passed the frozen install, lint, formatting, type checks, both builds, and 1,181 tests (9 environment, 912 backend, 214 frontend unit, and 46 component). The new download spec and the four required regression specs passed all 19 Cypress tests against the final production build. T03 records the cross-origin and size results.
  - Trace:
    - “Run `yarn run ci:local` and the existing Markdown, RTL, and manual-hold Cypress specs.” (Validation Strategy)
    - “Investigate new failures and material worsening of existing failures before completion.” (Validation Strategy)
    - “A slow or failed browser download has no effect on publication or hold decisions.” (Acceptance Criteria 6)

## Behavior Slices

| Goal                                                                  | Items         | Type       |
| --------------------------------------------------------------------- | ------------- | ---------- |
| Record the eager-loading comparison.                                  | T01           | mechanical |
| Load the parser at the first visible body and keep rendering current. | C03, C04, T02 | behavior   |
| Preserve production chunk delivery and verify browser request counts. | C05, T03, T04 | behavior   |
| Verify the final follow-up against the existing behavior.             | T05           | mechanical |
