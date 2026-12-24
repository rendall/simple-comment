# Release notices in Service Home

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

This archive covers the integrated version presentation and the controlled checks below. [#527](https://github.com/rendall/simple-comment/issues/527) and [#400](https://github.com/rendall/simple-comment/issues/400) retain F12 and verification from an independent installation at the first stable publication. The stable marker remains unpublished. No live update claim follows from the fixtures.

[Issue #527](https://github.com/rendall/simple-comment/issues/527) belongs to [#530](https://github.com/rendall/simple-comment/issues/530). The delegated feature-branch reviewer approved this plan, then separately approved its checklist on December 17, 2026. Maintainer acceptance and release publication remain separate.

## Goal and scope

Show the installed package version, make stable updates discoverable and respect a browser's decision to dismiss a release series. Compare the package version with the checkout's publication marker at build time. Check the project's fixed HTTPS release resource when an administrator or owner opens Service Home. Use cached successes for a day, avoid credentials and referrers, and keep the release link independent of remote content. Store dismissed major/minor series separately from the cache.

A development checkout has no reliable release baseline. A failed check must leave Home usable. This work excludes automatic installation, telemetry, account preferences, new dependencies and changes to embedded reader behavior. A maintainer publishes the real release number only upon release.

## Acceptance and verification

- **AC1** Use package metadata and a single release file with a documented publication procedure.
- **AC2** Compare stable versions numerically, excluding build metadata, and show a neutral development state when needed.
- **AC3** Verify cached and manual checks, malformed and failed responses, timeout and access loss with controlled responses.
- **AC4** Verify that patch updates stay dismissed across visits and cache expiry. A later minor or major series may notify again.
- **AC5** Use fixed guidance links, keyboard controls, responsive layout and accessible feedback. Verify with the integrated Home.
- **AC6** Compare production assets and check the widget for release code or requests. Use the existing CI and asset budgets.

## Checklist

### Behavior slice C1–T2

- [x] **C1** `[release]` Read the declared package version and local marker from `releases/latest.json`. Document initial state, publication and CORS verification in `docs/MAINTENANCE.md`. AC1, T1/T2.
- [x] **C2** `[frontend]` Implement stable parsing and comparison, bounded fetch, independent cache and dismissal in `src/entry/release-updates.ts`. AC2–4, T1.
- [x] **C3** `[frontend]` Implement `src/entry/ReleaseUpdates.svelte` with installed version, authorized checks, cancellation, update guidance and focus after dismissal. AC1, AC3–5, T1/T2.
- [x] **T1** `[test]` Run `src/tests/frontend/components/ReleaseUpdates.test.ts` with the component test runner for AC1–5. Verify the dismissal matrix, automatic and manual behavior, privacy and error handling.
- [x] **T2** `[integration]` Inspect production assets and requests, run repository checks and verify mobile/keyboard behavior with #502. Record evidence or remaining acceptance work. AC5–6.

### Evidence

The focused Vitest file passed 22 cases on Node 24.23.0. Together with the Service Home tests, 49 cases passed. A review probe showed that session rechecks could revive a dismissed notice when storage was blocked. The added regression test failed before and passed after retaining dismissed series for the current visit. ESLint passed on the component, helper and tests. An isolated frontend type check passed. A production comparison with and without the footer in the same working snapshot showed byte-identical widget JS and CSS. Only the Home entry contained the release URL. The four application asset budgets passed.

The compiled entries ran in jsdom with controlled fetch responses. The widget requested its topic and verification only. Signed-out Home requested verification only. The authorized Home issued one release request and another on explicit check. Both Home states displayed the declared version as a development build. No live release file or deployment was changed.

A separate local production build set the installed marker to 1.0.0 for a browser test. Chromium 138 at 375 × 812 and 1280 × 812 verified keyboard dismissal of 1.3.2, a cached reload, manual display of 1.3.5 without losing the dismissal, automatic suppression of 1.3.9 after cache expiry, and fresh notices for 1.4.0 and 2.0.0. Each run observed five anonymous requests to a controlled copy of the release endpoint with no credentials or referrer. The branch marker remains null.

The integrated branch checks and browser assessment are recorded under [#502](service-home-502.md). The upstream maintainer verifies the canonical file from another origin when publishing the first stable release. An unpublished release marker is intentional for the development build.

### Mechanical slice R1

- [x] **R1** `[governance]` Archive the plan and checklist together after maintainer acceptance. Preserve approvals, evidence, exceptions and deferrals, repair links and mark complete in the archived copy.
