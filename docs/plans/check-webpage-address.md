# Check a webpage address while listening

[Issue #610](https://github.com/rendall/simple-comment/issues/610) · Combined plan and checklist · Approved by Rendall on 30 December 2026 after review with Nora

## Goal and scope

Help the owner recognize a domain mismatch while Connect keeps listening. Use a separate draft PR against [#608](https://github.com/rendall/simple-comment/pull/608) at `b8d8ddf`. Carry the requested first-connection greeting (`a550c29`, local) as a distinct commit on the follow-up. Leave #608 unchanged.

This bounded enhancement replaces the empty manual outcome in [the original plan](connect-webpage.md) (A5). It uses the existing owner snapshot. The server alone grants access. No change to enforcement, API contract, dependencies, storage, widget or settings. Stop before configuration help, inspection, rejected-request detection, logging (#609) or further troubleshooting.

## Acceptance

- **A1** Keep the opening and immediate manual check. Only a successful empty manual check reveals #610’s question, editable **Webpage address** and **Check address**. A failed check never opens the form or implies a negative result.
- **A2** Check the HTTP(S) origin locally against the latest authorized origins. Ignore path, query and fragment. Never send, log, fetch or persist the address. Give inline guidance for invalid input, the specified accessible amber **Almost there!** for a mismatch, or “This domain has permission to connect. We’ll keep listening for your webpage.” Edits clear stale feedback.
- **A3** Keep one four-second watcher and its original baseline. Ordinary polls preserve typing, focus and feedback without repeated announcements. Pause when hidden, check on return and stop on success, exit or lost access. Real detection always wins, even for a different page. Show its title, link and appropriate first or later success message.
- **A4** Deliver a reviewed candidate with unchanged visitor behavior.

## Executable checklist

### Behavior · Check the entered origin

- [x] C1 `[origins]` A2. Extract the pure matcher from `src/lib/backend-utilities.ts` unchanged. Run existing trusted-origin and session tests. Stop for review if enforcement must change.
- [x] C2 `[snapshot]` A2. In `connectionOrigins`, shorten the sample wildcard label. Reproduce the omitted valid 63-character label and verify it appears while invalid grants remain excluded.
- [x] C3 `[form]` A1–A2. In `src/entry/Connect.svelte`, validate absolute HTTP(S) addresses, reject credentials, reuse C1 on demand and show the issue’s wording. Test editing, keyboard use and announcements. Compare both callers for own, exact, www, scheme, port, international, single-label and prefix wildcards, private suffixes and bare `*`.

### Behavior · Keep listening

- [x] C4 `[watcher]` A1–A3. Replace the terminal miss in `src/entry/connection.ts` (`watchConnection`). Keep C3 mounted during empty polls and transient failures. Test manual hits and misses, retries, stale results, focus, visibility, cleanup and both success variants.
- [ ] C5 `[browser]` A1–A3. Verify desktop and mobile over separate HTTPS origins. Check the happy path and invalid, amber and authorized outcomes. Observe several polls while typing and in amber. Connect a fresh page signed out during entry and again from amber in another tab. Verify automatic green on return, real details, stopped polling and no address disclosure in network traffic.

### Mechanical · Review and handoff

- [x] C6 `[docs]` A1–A3. Check `docs/INSTALLATION.md` against the working flow and align the guidance through amber.
- [ ] C7 `[verification]` A1–A4. Compare matched builds for widget bytes, budgets, initial request count and Service Home loading cost. Run full local CI against the refreshed target, obtain independent engineering review and record hosted CI, evidence and gaps in the draft PR.
- [ ] C8 `[acceptance]` A4. Coordinate shared changes first. Provide a working preview for Rendall and Nora. Keep production untouched and the PR unmerged pending acceptance. Record staging and release evidence under [release readiness](../norms/implementation.md#release-readiness-before-merging-into-master).
- [ ] `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Evidence

- C1–C2. The new snapshot assertion failed before the sample label change. After extraction and correction, all 239 initial connection, utility and session-origin tests passed, including the 63-character boundary and exclusion of longer labels.
- Independent review identified a private-suffix collision with a single sample. Kept the original sample and added the short fallback. All 240 focused backend tests passed, including a real private child under an otherwise valid wildcard.
- C3–C4. The new cadence assertion failed on the previous terminal outcome. Both component suites passed (79 tests). Covered origin matching, feedback and form submission, unchanged live regions, retry, return and cancellation, first and subsequent connections. See C5 for browser verification.
- C6. Checked the installation guide against both success messages and the browser flow through the amber result. The guide now distinguishes address permission from confirmation.

— Linnea, Technical Director
