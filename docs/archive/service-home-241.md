# Review comments across discussions

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The original review queue passed the [moderation walkthrough](https://github.com/rendall/simple-comment/issues/537#issuecomment-7873870876). [F32](https://github.com/rendall/simple-comment/issues/530#issuecomment-7988442678) confirmed Both states, Oldest posted and filter and focus restoration after returning from context.

[Issue #241](https://github.com/rendall/simple-comment/issues/241) is part of [Service Home #530](https://github.com/rendall/simple-comment/issues/530). The delegated feature-branch lead reviewed and approved the technical plan and then the separate checklist on 17 December 2026. Final maintainer acceptance remains open.

## Goal and scope

Existing moderators, administrators and the owner can review the complete text of held comments, act on the list or in the full conversation and continue to the next item without losing their place.

Use #526's bounded query and deterministic continuation, the existing reviewed-text approval operation and #528's conversation. Keep the queue in Service Home, scoped to the current viewer. Store no private review data in browser storage. The existing permission checks and moderation rules stay in force. Role appointments, bulk operations, new settings and website URL associations remain outside this phase.

## Acceptance and evidence strategy

The acceptance IDs follow #241. Check filters, ordering and cursor paging (AC1), distinct loading, failure and empty states (AC2), and direct approval, conflicts and failures (AC3). Verify that a nested selection is highlighted (AC4), next-item traversal uses the selected record's creation time and ID even after removal, and returning restores the original list (AC5). Check account changes and access denial, reusing shared write and draft tests (AC6). Exercise keyboard and narrow views and verify bundle independence in the integrated #502 pass (AC7).

## Checklist

### Behavior slice Q1–Q3

- [x] **Q1** [Home] Build the viewer-scoped list in `src/entry/ReviewComments.svelte`. Verify AC1, AC2 and AC6 with deferred loads, errors, empty results, authorization changes, filtering and paging.
- [x] **Q2** [Home] Approve exact text once and retain failed rows. On conflict, require review of refreshed content. Verify AC3 with approved, pending, rejected and changed-text responses.
- [x] **Q3** [Home] Link the selected nested comment to the shared conversation. Verify AC4–AC6 with context, cursor traversal, access loss and return-position tests.

### Mechanical slice Q4–Q5

- [x] **Q4** [Documentation and verification] Update `docs/MODERATION.md`, run focused tests and check the integrated browser flow and widget isolation with #502. Report outstanding evidence for AC1–AC7.
- [x] **Q5** [Governance] After maintainer acceptance archive this plan and checklist together, preserve decisions and evidence, repair links and mark complete in the archived copy.

## Verification on the feature branch

- AC1–AC6 passed in focused component tests. The review, conversation and discussion browser suites passed together (24 tests), including a denied nested approval that clears the queue and requests a session check. ESLint passed on the queue, component tests and Cypress spec.
- AC7 passed a production-build check in Chromium 138 with intercepted requests at 375 × 812 and 1280 × 812. Keyboard entry, nested highlighting, browser Back focus, exact-text approval in context, the next discussion and explicit return worked without horizontal overflow. The production source maps included the queue, held client and conversation only in Home.
- The mobile keyboard scenario is in `cypress/e2e/generic/review-comments.cy.js`. The Cypress binary download returned HTTP 403, so the Chromium check used Playwright. The umbrella integration pass covers repository-wide checks and widget performance budgets. Maintainer acceptance remains open.
