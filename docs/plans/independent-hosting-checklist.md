# Independent hosting checklist

[Plan and acceptance criteria](independent-hosting.md) · [Issue 480](https://github.com/rendall/simple-comment/issues/480)

## S1 · Reuse the application (behavior)

- [ ] C1 [database] Share the index preparation code from scripts/setup-database.ts and the MongoDB service used by src/functions. AC1, AC2, AC5. Verify with setup and handler tests plus a fresh database.
- [ ] C2 [runtime] Validate runtime settings, preload private terms, prepare indexes before listening and close cleanly in standalone/server.ts. AC1, AC2. Run configuration tests, repeat startup and probe database readiness.
- [ ] C3 [http] Dispatch existing handlers and serve only public assets in standalone/http.ts. AC2, AC3. Run focused request, response, path, cookie, origin and static tests.
- [ ] C4 [home] Adapt ServiceHome.svelte to independent operation. AC3, AC5. Check offline help, version behavior and generated embed in browser and run existing component tests.

## S2 · Distribute and exercise S1 (behavior)

- [ ] C5 [packaging] Build one Node artifact and a Compose stack with an internal authenticated database, private configuration and persistent storage. AC1, AC4. Verify build context, clean start, privileges, bindings, health and invalid settings.
- [ ] C6 [browser] Exercise actual Home and separate website sessions and discussions using scripts/test-self-hosted.ts. AC2, AC3. Check moderation, editing, posting, login/logout, API destinations and initial requests.
- [ ] C7 [operations] Rehearse offline use, restart, rebuild, backup and restore with disposable data. AC3, AC4. Record results and separate resource measurements.
- [ ] C8 [regression] Compare widget assets to master with automatic routing, run budgets and full local parity against refreshed master. AC3, AC5. Record results and any gaps.

## S3 · Handoff (mechanical)

- [ ] C9 [documentation] Write and cross-link docs/INSTALLATION_SELF_HOSTED.md, including the verified commands, risks and limitations. AC1–AC5. Check references and repeat the walkthrough.
- [ ] C10 [review] Obtain independent engineering review of the diff and evidence. Resolve findings and record limitations for #480. AC1–AC5.
- [ ] C11 [acceptance] Maintainer and tech lead to review the draft, current hosted engineering results and required hosted evidence before any integration. AC5.
- [ ] [governance] Archive the accepted plan and checklist together in docs/archive/. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.
