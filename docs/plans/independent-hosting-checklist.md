# Independent hosting checklist

[Plan and acceptance criteria](independent-hosting.md) · [Issue 480](https://github.com/rendall/simple-comment/issues/480)

## S1 · Reuse the application (behavior)

- [x] C1 [database] Share the index preparation code from scripts/setup-database.ts and the MongoDB service used by src/functions. AC1, AC2, AC5. Verify with setup and handler tests plus a fresh database.
- [ ] C2 [runtime] Validate runtime settings and preload private terms in standalone/server.ts. AC1, AC2. Run invalid configuration and moderation tests.
- [ ] C2b [runtime] Prepare indexes before listening and close cleanly in standalone/server.ts. AC1. Repeat startup and probe database readiness.
- [ ] C3 [http] Dispatch existing handlers and serve only public assets in standalone/http.ts. AC2, AC3. Run focused request, response, path, cookie, origin and static tests.
- [ ] C4 [home] Adapt ServiceHome.svelte to independent operation. AC3, AC5. Check offline help, version behavior and generated embed in browser and run existing component tests.

## S2 · Distribute and exercise S1 (behavior)

- [ ] C5 [packaging] Build one Node artifact and a Compose stack in Dockerfile and compose.yaml with an internal authenticated database, private configuration and persistent storage. AC1, AC4. Verify build context, clean start, privileges, bindings, health and invalid settings.
- [ ] C6 [browser] Exercise actual Home, same-site and partitioned cross-site sessions and discussions using scripts/test-self-hosted.ts. AC2, AC3. Check moderation, editing, posting, login/logout, API destinations and initial requests.
- [ ] C7 [operations] Rehearse offline use with disposable data. AC3. Check connectivity and actual operations.
- [ ] C7b [operations] Restart both processes and rebuild the image. AC4. Verify data and sessions.
- [ ] C7c [operations] Back up and restore separately. AC4. Verify records and private configuration.
- [ ] C7d [operations] Measure application and database resources separately. AC4. Record conditions and results.
- [ ] C8 [regression] Compare widget assets to master with automatic routing, verify budgets. AC3. Record sizes and requests.
- [ ] C8b [regression] Run full local parity against refreshed master. AC5. Record results and gaps.

## S3 · Handoff (mechanical)

- [ ] C9 [documentation] Write and cross-link docs/INSTALLATION_SELF_HOSTED.md, including the verified commands, risks and limitations. AC1–AC5. Check references and repeat the walkthrough.
- [ ] C10 [review] Obtain independent engineering review of the diff and evidence. Resolve findings and record limitations for #480. AC1–AC5.
- [ ] C11 [acceptance] Maintainer and tech lead to review the draft, current hosted engineering results and required hosted evidence before any integration. AC5.
- [ ] [governance] Archive the accepted plan and checklist together in docs/archive/. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.
