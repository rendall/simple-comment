# Service Home integration for 1.0

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [integration record](https://github.com/rendall/simple-comment/issues/530#issuecomment-7791428567) verifies both squash merges in #531 and #532 and the independent reviews (S4). The [original Home acceptance](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384) covers navigation, Test and Help. The subsequent F16 work remains with [#502](https://github.com/rendall/simple-comment/issues/502) and #435.

[Umbrella #530](https://github.com/rendall/simple-comment/issues/530) · [Integration #502](https://github.com/rendall/simple-comment/issues/502)

## Plan

Integrate the six approved assignments on `530-umbrella-complete-service-home-for-10`. The maintainer delegated engineering, review and feature-branch integration. The integration lead reviewed the technical plans and then their separate checklists. A second engineer reviewed this integration plan and checklist in that order. This record leaves product acceptance and any merge to master with the maintainer.

Reuse Service Home's single authentication service and existing session checks. Add Review comments and Discussions for active moderators, administrators and the owner. Preserve the existing administrative destinations and enforce manual creation on the server. Keep each workspace mounted across its detail routes and discard private data when the viewer or their authority changes. Use an ordinary saved discussion for Test, task-oriented documentation for Help and a compact release panel. Exclude settings, role appointment, topic URLs, recent activity and changes to the embedding format.

Use the issue criteria as the acceptance contract. The API work covers #526 AC1–7, #528 AC2 and #529 AC1–4. The workspace covers #241, #528 and #529. Release comparison and dismissal are #527. Verify integration against #502 AC1–6 with production builds, access and navigation tests, keyboard and narrow-width checks, and matched widget asset reports. Use disposable data only. Do not publish a release or trigger production writes.

## Checklist

### Behavior

- [x] S1 [API] Integrate the clients, service contracts, OpenAPI and operator references for held comments, discussion summaries and manual preparation. Check route mapping, response shapes and authoritative access through focused suites.
- [x] S2 [Home] Wire hash navigation, role gates, Test guidance, Connect, Help and the update footer in ServiceHome.svelte. Verify #502 AC1–4 with component tests including a moderator following an administration link.
- [x] S3 [verification] Check public recovery links, same-viewer drafts, session loss, keyboard navigation and narrow layouts. Run local CI and compare both production bundles with the feature base. Verify #502 AC5–6 and record limitations.

### Mechanical

- [x] S4 [review] Record both merges and independent review results on [#530](https://github.com/rendall/simple-comment/issues/530) after the UI merge. The integration lead records completion there with remaining acceptance work.
- [x] S5 [governance] After final maintainer acceptance archive the plans and checklists together, preserve decisions and evidence, repair links and mark closeout only in the archive.

## Integration evidence on 17 December 2026

The release engineer separately reviewed the Home shell, permissions and tests. The API engineer reviewed the OpenAPI contract and examples. The contract now specifies the query length in UTF-16 code units, the private response headers and the page bounds. Service Home tests also check that signed-out, error and moderator sessions do not request the release file.

The before and after comparisons used Chromium 138 at 375 × 812 and 1280 × 812. The original owner view had three links. The integrated version adds the review queue and discussion browser, keeps all five destinations in a single column and explains each action. At phone width the reduced header spacing keeps the five rows and sign-out control in the first viewport. The version and controls wrap below the links. The long title, conflict feedback, code sample, open queue, selected discussion, Test, Connect and Help fit both widths without horizontal page scrolling.

A local browser harness served the built files and routed browser requests to the compiled Netlify handlers backed by disposable MongoDB 8.2.1. At each width it exercised owner sign-in, keyboard entry, approval of a nested reply in context, advancing to a different discussion, direct list approval, title search and browser Back with focus, a duplicate ID and successful creation with punctuation, the saved test topic, Connect, Help and sign-out. It checked the saved rows. Each run issued 22 local API requests. A controlled release response allowed automatic and manual checks without contacting a live site. The [release checks](service-home-527.md) used a separate stable-version fixture.

Two further runs at both widths checked boundary behavior. With 27 equally dated holds, approving item 25 in context and advancing selected item 26 in a different discussion. Returning and paging reached item 27 without a gap. The real Test discussion retained a formatted post and nested reply after reload. A moderator could see only the two permitted destinations. After the database role was reduced to ordinary membership mid-review, approval returned 403, the held row remained unpublished and the screen discarded its private data. Neither the moderator nor the signed-out state initiated a release check.

All 59 relative documentation links and anchors checked across the changed guides and plans resolve locally. The Home links target the existing installation, moderation, configuration and operator guides. The [API phase](https://github.com/rendall/simple-comment/pull/531) merged into the feature branch with all its database setup tests passing.

The widget still starts with one script. Compared with the feature base, the initial JS and CSS increased from 224,847 to 224,984 bytes raw and from 72,237 to 72,293 bytes gzip. Including deferred Markdown the new totals are 326,682 raw and 114,456 gzip. All budgets passed unchanged. The stylesheet and deferred Markdown module were byte-identical. Shared comment controls now notify Home of denied writes. Home routes and release checks stay out of the widget.

The Cypress binary download returned HTTP 403. The browser evidence above and the focused UI checks used Playwright. No live database, release publication or deployment was used. Maintainer acceptance, the publication check for the first stable release, and subsequent archival remain open under #530 and #400.


### Local CI

The complete integration passed `yarn run ci:local` on a clean copy with Node 24.23.0, Yarn 1.22.22 and two CPUs. The locked install, lint, formatting, types, builds and asset checks passed. The run covered 53 build tests, 10 environment tests, 1,235 backend tests, 314 frontend unit tests and 171 component tests. The resulting widget and Home scripts matched the browser-tested files byte for byte. The optional Cypress binary download was disabled.

Earlier attempts encountered resource pressure and intermittent empty output in existing database setup subprocesses. All six focused index and collation checks passed on rerun. The entire database setup suite passed in both the API phase and the final integration run. No assertions, timeout values or performance budgets were relaxed.
