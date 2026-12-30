# Check a webpage address while listening

[Issue #610](https://github.com/rendall/simple-comment/issues/610) · Combined plan and checklist · Approved by Rendall on 30 December 2026 after review with Nora

## Goal and scope

Help the owner recognize a domain mismatch while Connect keeps listening. Use [draft PR #611](https://github.com/rendall/simple-comment/pull/611) against [#608](https://github.com/rendall/simple-comment/pull/608) at `b8d8ddf`. Carry the requested first-connection greeting (`063a9be`) as a distinct commit on the follow-up. Leave #608 unchanged.

This bounded enhancement replaces the empty manual outcome in [the original plan](connect-webpage.md) (A5). It uses the existing owner snapshot. The server alone grants access. No change to enforcement, API contract, dependencies, storage, widget or settings. Stop before configuration help, inspection, rejected-request detection, logging (#609) or further troubleshooting.

## Approved amendments

During acceptance, Rendall and Nora requested a steady waiting message, top alignment and deliberate input focus. Rendall approved these changes within #610. They supersede the original troubleshooting copy and focus behavior. Keep the local address check separate from [#612](https://github.com/rendall/simple-comment/issues/612).

## Acceptance

- **A1** Keep the opening and immediate manual check. Only a successful empty manual check reveals #610’s question, editable **Webpage address** and **Check address**. A failed check never opens the form or implies a negative result. On a miss, move lost button focus to “Let’s figure out what’s going on.” Leave the input next in Tab order.
- **A2** Check the HTTP(S) origin locally against the latest authorized origins. Ignore path, query and fragment. Never send, log, fetch or persist the address. Give inline guidance for invalid input, the specified accessible amber **Almost there!** for a mismatch, or “✓ This domain has permission to connect.” Edits clear stale feedback.
- **A3** Keep one four-second watcher and its original baseline. Keep the yellow waiting message above the form during normal checks. Use a warning triangle for amber. Replace waiting with retry feedback during outages. Top-align the example and status on desktop and keep them stacked on narrow screens. Ordinary polls preserve typing, focus and feedback without repeated announcements. Pause when hidden, check on return and stop on success, exit or lost access. Real detection always wins, even for a different page. Show its title, link and appropriate first or later success message.
- **A4** Deliver a reviewed candidate with unchanged visitor behavior.

## Executable checklist

### Behavior · Check the entered origin

- [x] C1 `[origins]` A2. Extract the pure matcher from `src/lib/backend-utilities.ts` unchanged. Run existing trusted-origin and session tests. Stop for review if enforcement must change.
- [x] C2 `[snapshot]` A2. In `connectionOrigins`, shorten the sample wildcard label. Reproduce the omitted valid 63-character label and verify it appears while invalid grants remain excluded.
- [x] C3 `[form]` A1–A2. In `src/entry/Connect.svelte`, validate absolute HTTP(S) addresses, reject credentials, reuse C1 on demand and show the issue’s wording. Test editing, keyboard use and announcements. Compare both callers for own, exact, www, scheme, port, international, single-label and prefix wildcards, private suffixes and bare `*`.

### Behavior · Keep listening

- [x] C4 `[watcher]` A1–A3. Replace the terminal miss in `src/entry/connection.ts` (`watchConnection`). Keep C3 mounted during empty polls and transient failures. Test manual hits and misses, retries, stale results, focus, visibility, cleanup and both success variants.
- [x] C5 `[browser]` A1–A3. Verify desktop and mobile over separate HTTPS origins. Check the happy path and invalid, amber and authorized outcomes. Observe several polls while typing and in amber. Connect a fresh page signed out during entry and again from amber in another tab. Verify automatic green on return, real details, stopped polling and no address disclosure in network traffic.
- [ ] C5a `[amendments]` A1–A3. Measure image and status positions during entry and both address outcomes. Verify manual input focus, Tab order, quiet waiting, recovery from outages and automatic success. Repeat the browser checks and C7 verification on the amended candidate.

### Mechanical · Review and handoff

- [x] C6 `[docs]` A1–A3. Check `docs/INSTALLATION.md` against the working flow and align the guidance through amber.
- [x] C7 `[verification]` A1–A4. Compare matched builds for widget bytes, budgets, initial request count and Service Home loading cost. Run full local CI against the refreshed target, obtain independent engineering review and record hosted CI, evidence and gaps in the draft PR.
- [ ] C8 `[acceptance]` A4. Coordinate shared changes first. Provide a working preview for Rendall and Nora. Keep production untouched and the PR unmerged pending acceptance. Record staging and release evidence under [release readiness](../norms/implementation.md#release-readiness-before-merging-into-master).
- [ ] `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Evidence

- C1–C2. The new snapshot assertion failed before the sample label change. After extraction and correction, all 239 initial connection, utility and session-origin tests passed, including the 63-character boundary and exclusion of longer labels.
- Independent review identified a private-suffix collision with a single sample. Kept the original sample and added the short fallback. All 240 focused backend tests passed, including a real private child under an otherwise valid wildcard.
- C3–C4. The new cadence assertion failed on the previous terminal outcome. Both component suites passed (79 tests). Covered origin matching, feedback and form submission, unchanged live regions, retry, return and cancellation, first and subsequent connections. See C5 for browser verification.
- C6. Checked the installation guide against both success messages and the browser flow through the amber result. The guide now distinguishes address permission from confirmation.
- C5, C7. Initial candidate `93c95c9` passed two-tab Firefox and desktop and mobile Chromium tests, independent review, local verification and [hosted CI](https://github.com/rendall/simple-comment/actions/runs/52747105583). The widget was byte-identical to #608. C8 remains open for acceptance.

— Linnea, Technical Director
