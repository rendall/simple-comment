# Installation journey · #435

[Walkthrough and evidence](https://github.com/rendall/simple-comment/issues/435#issuecomment-8002657954) · [Checklist](#checklist)

The maintainer requested implementation of the proposed end-to-end guide, Assistant improvements and acceptance checks in one review PR after the independent walkthrough on 23 December 2026. Preserve the four steps and the existing nine-setting contract. Review and hosted acceptance remain open.

## Outcomes

- **A.** A website owner can go from a fork to a saved comment on their own website. They can reuse a Free cluster, recover from paid-only templates without deleting data and grant only the needed database privileges. Explain project-wide network access before asking for a decision.
- **B.** The Database step can assemble an Atlas connection string from the copied template and raw database credentials in the browser. Preserve the host and options, encode once, keep the database name separate and support completed strings. No new storage, outbound requests, settings, dependencies or changes to deployment, server authorization or the embedded widget.
- **C.** Screenshots and links match the steps. Verify with synthetic data. A real user's independent success requires a separate hosted trial.

## Checklist

### Assistant behavior · C01–C02

- [x] C01 [Assistant, B] Implement guided and completed entry in `src/deployment-pages/installation-assistant/`. Check validation, masking, edits, mode switching, preview and copy with the installed driver, dotenv and browser.
- [x] C02 [Tests, B] Cover invalid templates, reserved characters, inactive fields and the nine-setting export in `scripts/installation-assistant.test.mjs`. Run the local PR gates.

The 20 Assistant tests passed. Chromium exercised the unconfigured build at 1050, 390 and 320 CSS pixels, including both entry methods, edits, invalid input, masked preview, clipboard and manual fallback. The public snippet contained no credentials. No settings were sent or stored by the Assistant.

`yarn run ci:local` passed on Node 24.23.0 and Yarn 1.22.22. All 1,928 tests and the asset budgets passed. A local launcher supplied missing CPU topology information to MongoDB 8.2.1 and used loopback TCP in this workspace. The launcher is external to the repository.

### Installer guidance · C03–C04

- [x] C03 [Docs, A] Walk the four stages and recovery paths in `docs/INSTALLATION.md` and `docs/MONGODB_ATLAS.md`. Compare the labels and permissions against the walkthrough and shipped UI.
- [x] C04 [Docs, C] Align supporting instructions. Inspect screenshots for secrets, check the desktop and narrow layouts, and verify links and anchors.

The [installation guide](../INSTALLATION.md) and [Atlas walkthrough](../MONGODB_ATLAS.md) include eight sanitized Atlas screenshots and nine screenshots from the local application with fictitious data. Checked the images, links, section targets and manual alternatives. The Atlas walkthrough reached the firewall decision. The remaining hosted instructions use the linked provider documentation.

On a fresh local MongoDB instance, `simple-comment-user` with only `readWrite` on `simple-comment-db` could prepare both collections, verify all four required indexes and read and write a comment. An unrelated database denied access. Chromium exercised compiled assets and function handlers with local request routing. The owner signed in, posted and reloaded. In a separate signed-out session, the copied embed displayed a visitor’s saved comment after reload. This exercise did not verify hosted routing or cross-site session isolation.

### Acceptance and closeout · C05–C06

- [ ] C05 [Acceptance, A–C] Maintainer / #435 — observe an unaided installer recover an existing Free cluster, configure approved network access, copy from Drivers, publish and verify a saved comment on the service and client. Keep credentials private.
- [ ] C06 [Governance] After acceptance archive this plan and checklist together in `docs/archive/`, retaining evidence and decisions and repairing affected links.
