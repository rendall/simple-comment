# Simplify Service Home and the moderation queue

Combined plan and checklist · Proposed for Rendall’s approval · [Service Home #530](https://github.com/rendall/simple-comment/issues/530) · [Moderation #537](https://github.com/rendall/simple-comment/issues/537)

## Goal and scope

Make the signed-in account easier to read, show just the destinations available to that viewer and give moderators one ordered queue. Limit changes to Service Home presentation, its existing combined query, tests and current guides.

Base this separate draft on [#611](https://github.com/rendall/simple-comment/pull/611) at `a19bb0e` to retain the current Connect experience without including its changes in the review diff. Preserve routes, permissions, session handling, API options, moderation policy and the visitor widget. Exclude #612, discussion management, webpage associations in listings, further Help work and [unifying the actions under #576](https://github.com/rendall/simple-comment/issues/576).

## Acceptance criteria

- **A1** Show **Username**, **Role**, **Public display name** in three rows at all widths for viewers who can see account details today. Place **Sign out** beside the username and the owner’s **Edit display name** beside the public name. Allow wrapping without clipping or horizontal scroll. Preserve keyboard access, editing, validation, cancellation and focus return.
- **A2** Hide **Your comment service** visually only on the signed-in dashboard. Keep a meaningful heading and navigation focus. Preserve the icons and remove descriptions. Owners and administrators see, in order, **Moderate comments**, **View discussions**, **Help and documentation**, **Connect your website**, **Test your installation**. Moderators see only the first two. Keep all access checks, including on direct links. Use **Moderate comments** for the queue heading and **Back to Moderate comments** on return. Keep **Discussions** and **Connect a webpage** inside those destinations.
- **A3** Remove **Show** and all three choices. Always combine **Awaiting moderation** with **Unpublished**. Retain reasons and **Approve** for automatic holds, **Publish** for manual holds. Default to **Oldest posted**. Keep **Newest posted**, **Refresh**, pagination and context navigation. Returning restores the order, page, scroll position and row focus, with the existing fallback if the row has gone.
- **A4** Current guidance and illustrations match the controls. Preserve links, including existing heading anchors, and leave historical records untouched.

## Executable checklist and validation

### Behavior · Identify the account and navigate

- [ ] C1 `[account]` A1. Arrange the account rows in `src/entry/ServiceHome.svelte`. Extend `ServiceHome.test.ts` for visibility and owner-only editing. Check save, cancel, errors, focus and sign-out in C6.
- [ ] C2 `[navigation]` A2. Update the destination lists, markup and dashboard heading in `ServiceHome.svelte`, the queue heading in `ReviewComments.svelte` and the return link in `Breadcrumbs.svelte`. Test exact order, accessible names, restricted routes and `navigate` focus on return. Keep the signed-out heading visible.

### Behavior · Moderate both kinds of holds

- [ ] C3 `[queue]` A3. Remove filter state, choices and filter-specific empty text from `ReviewComments.svelte`. Simplify `restart` to reset pagination on order changes. Pass `held: "all"` through `getHeldComments` in both `loadPage` and `next`. Verify with C4 and C6.
- [ ] C4 `[tests]` A2–A3. Update `ReviewComments.test.ts` and `cypress/e2e/generic/review-comments.cy.js`. Assert combined requests, both actions, stale responses, changed-text conflicts, empty pages and context return. Exercise the delayed-request race by switching order instead of filtering.

### Mechanical · Reconcile the guides and verify the candidate

- [ ] C5 `[docs]` A2–A4. Replace instructions to filter by **Show** in `docs/MODERATION.md`, including revision and troubleshooting examples. Correct dashboard wording in `docs/create-discussion.md` and the UI description in `docs/held-comments.md`. Keep the API filters documented. Follow the updated steps and check old links and heading anchors.
- [ ] C5a `[illustrations]` A4. Recapture `images/moderation/review.png` and `images/installation/service-home.jpg` under `docs/` with sample data. Update alt text in `MODERATION.md` and `INSTALLATION.md`. Compare both rendered guides with the running UI.
- [ ] C6 `[browser]` A1–A3. Reuse local HTTPS and disposable data at desktop and phone widths. Test long unbroken names, keyboard and touch, all three roles and denied access. Use mixed holds spanning two pages. Verify both orders, Refresh, both actions, **Open in context**, **Next review item** across a page boundary and return. Confirm Connect still pairs code and screenshot on desktop, stacks on mobile and keeps listening through troubleshooting.
- [ ] C7 `[engineering]` A1–A4. Run affected component and Cypress checks, full local CI against the refreshed target and hosted CI. Compare matched widget assets, budgets and one initial script. Record independent review, results and gaps in the PR.
- [ ] C8 `[acceptance]` A1–A4. Coordinate shared hosting first. Provide a candidate to Rendall and Nora for staging acceptance. Keep the PR unmerged and production untouched pending [release review](../norms/implementation.md#release-readiness-before-merging-into-master).
- [ ] `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

— Linnea, Technical Director
