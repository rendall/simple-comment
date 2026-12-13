# Configure server and client sites checklist

Status: completed and archived

Source plan: [Configure server and client sites during installation](configure-installation-sites.md)

Issue: [#470](https://github.com/rendall/simple-comment/issues/470)

The approved plan covers the fresh Installation Assistant and the single configured Netlify deploy. Preserve the existing four steps, visual patterns, deployment handoff and secret handling. Keep existing-installation administration, cookie migration, automatic page-pattern generation and hosted compatibility work in their existing assignments. Follow `docs/norms/implementation.md` after checklist approval. Implement on `configure-installation-sites`, the branch holding this checklist and plan. Complete each item in its own commit and record test evidence with the applicable verification item.

Implementation approval: The maintainer approved implementation of [the revised checklist](https://github.com/rendall/simple-comment/blob/caa4e5c28d9aa65232cd5ecc650d93d1d074e99f/docs/plans/configure-installation-sites-checklist.md) in the implementation thread.

## Implementation

- [x] C01 `[validation]` Add the shared HTTPS origin normalizer in `src/deployment-pages/installation-assistant/settings.js`. Normalize surrounding whitespace, case, IDNs, default ports and an optional root slash. Retain nondefault ports. Reject credentials, non-root paths, queries, fragments and authority syntax that can introduce separators or patterns. Validate the entered syntax before URL normalization can hide invalid components. Use the same normalizer for server and client addresses.
  - Verify with T01.
  - Trace:
    - “Parse complete HTTPS origins with the URL API.” (Configure addresses)
    - “Reject credentials, paths, query strings, fragments and host syntax that could be interpreted as a list separator or pattern.” (Configure addresses)

- [x] C02 `[configure]` Wire the editable Server site field in `src/deployment-pages/installation-assistant/index.html` and `assistant.js` to C01 and the existing `productionOrigin` helper in `settings.js`. Explain the service address, keep custom-domain edits and preserve the existing focus and field-help patterns. Keep dashboard links derived from the detected Netlify project even after editing the server field.
  - Depends on: C01.
  - Verify with T01 and T03.
  - Trace:
    - “Use the existing editable production address as the **Server site**, with a short explanation of what it runs.” (Configure addresses)
    - “Keep Netlify dashboard links based on the detected project, independent of the chosen service domain.” (Configure addresses)

- [x] C03 `[configure]` Add the optional client address list in `src/deployment-pages/installation-assistant/index.html`, `assistant.js` and `styles.css` where needed. Use the existing field and error treatments. Maintain one trailing empty entry, make populated rows removable and keep keyboard focus predictable when a row is removed. Give every control an accessible name. Include dynamic rows in Configure readiness and first-invalid-field focus for Continue and copying settings. Whitespace-only rows are blank.
  - Depends on: C01, C02.
  - Verify with T03.
  - Trace:
    - “Start with one empty client field, provide another empty field as the last one is filled, and allow populated fields to be removed.” (Configure addresses)
    - “Invalid nonblank client fields prevent completion and configuration copying.” (Configure addresses)

- [x] C04 `[assistant asset]` Vendor the pinned upstream `tldts` browser ES module under `src/deployment-pages/installation-assistant/vendor/`. Include the applicable upstream license and notices, plus the exact source version, checksum and refresh steps. Check that the release recognizes both required private suffixes. Keep the asset in this directory and preserve plain static serving. Scope any necessary formatter or linter exclusion to the generated upstream asset.
  - Verify with T02 and T05.
  - Trace:
    - “Use a pinned, license-accompanied upstream `tldts` browser ES module as a local assistant asset, with private domains enabled.” (Keep classification local to the assistant)
    - “Record the exact upstream version, checksum, license and refresh procedure.” (Keep classification local to the assistant)

- [x] C05 `[classification]` Implement pure origin classification and recommendation in `src/deployment-pages/installation-assistant/site-classification.js`. Compare normalized exact origins before using `tldts` with private domains enabled. Use known ICANN or private registrable domains for distinct origins and return unknown when classification is uncertain. The classifier accepts normalized addresses and produces advice only. Apply these rules in order:
  1. If any valid client is confirmed cross-site, recommend **Cross-site sessions** regardless of other classifications.
  2. Otherwise, if there are no clients or all clients are confirmed same-origin or same-site, recommend **Same-site sessions**.
  3. Otherwise, give no recommendation and indicate uncertainty.
  - Depends on: C01, C04.
  - Verify with T02.
  - Trace:
    - “Compare normalized origins first.” (Recommend a session mode)
    - “Recommend Cross-site sessions when any valid client is known to be cross-site, including a list with unknown classifications.” (Recommend a session mode)
    - “Recommend it when there are no clients or all clients are known to be same-site.” (Recommend a session mode)
    - “Otherwise show uncertainty with neither mode recommended.” (Recommend a session mode)

- [x] C06 `[sessions]` Add the two session radios in `src/deployment-pages/installation-assistant/index.html`, `assistant.js` and `styles.css` where needed. Start on Same-site sessions and follow confident advice until deliberate radio activation, including pointer or keyboard activation of the already selected choice. Explain unknown and mismatch states inline. A warning changes neither the explicit choice nor readiness. Keep the recommendation update callable so the classifier can become available independently of these controls.
  - Depends on: C03, C05.
  - Verify with T03.
  - Trace:
    - “Use two radios labeled **Same-site sessions** and **Cross-site sessions**, with brief explanations and mention of partitioned cookies for the latter.” (Recommend a session mode)
    - “Deliberately activating an already selected radio counts as an explicit selection, even if its value does not change.” (Recommend a session mode)
    - “An advisory mismatch message names the recommended radio and explains why.” (Recommend a session mode)

- [x] C07 `[startup]` Connect `src/deployment-pages/installation-assistant/assistant.js` to `site-classification.js` via a caught dynamic import. Initialize the assistant and the session controls independently of classifier availability. Recompute advice when the import resolves using the current addresses and selection. If it rejects, keep the controls usable with manual selection.
  - Depends on: C05, C06.
  - Verify with T03 and T04.
  - Trace:
    - “Load the classifier independently of assistant initialization.” (Keep classification local to the assistant)
    - “A missing or unloadable module must leave the assistant usable with manual session selection.” (Keep classification local to the assistant)

- [x] C08 `[settings]` Use the current addresses and selected radio to derive the three deployment settings in `src/deployment-pages/installation-assistant/settings.js` and `assistant.js`. Remove the obsolete separately editable API address from `index.html`. Export `ALLOW_ORIGIN` as a comma-separated list with the normalized server first and distinct normalized clients in input order. Append `/.netlify/functions` to the canonical server origin for `SIMPLE_COMMENT_API_URL`. Export the radio choice as lowercase `true` or `false` for `PARTITIONED_COOKIES`. Reuse `serializeSettings` and the existing Connect readiness, preview, redaction and clipboard paths, and preserve the other values across edits.
  - Depends on: C02, C03, C07.
  - Verify with T01 and T03.
  - Trace:
    - “Derive `ALLOW_ORIGIN` from the exact normalized origins, `SIMPLE_COMMENT_API_URL` from the canonical server origin plus `/.netlify/functions`, and `PARTITIONED_COOKIES` from the selected radio as `true` or `false`.” (Generate the installation handoff)
    - “Reuse the existing dotenv serializer, manual-copy fallback and secret masking.” (Generate the installation handoff)

- [x] C09 `[connect]` Render the three-element remote embed and its independent copy control on Connect in `src/deployment-pages/installation-assistant/index.html`, `assistant.js` and `styles.css` where needed. Use the canonical server with `/css/simple-comment-style.css` and `/js/simple-comment.js`, with the existing `simple-comment` mount element. Explain that once the configured service is published, the installer can paste the snippet into the client site's page or template where the discussion should appear. Use the existing copy and manual-fallback patterns. Refresh the snippet when the server changes and withhold it when there is no valid server address. Preserve the Netlify, troubleshooting and owner sign-in guidance.
  - Depends on: C02, C08.
  - Verify with T03.
  - Trace:
    - “Show a copyable #468 embed on Connect once a valid server address is available.” (Generate the installation handoff)
    - “Describe when and where to paste it after deployment.” (Generate the installation handoff)
    - “Keep snippet copying independent of copying the settings.” (Generate the installation handoff)

## Verification

- [x] T01 `[contracts]` Extend `scripts/installation-assistant.test.mjs` and run it using the Node version from `.nvmrc`. Cover production and temporary address defaults, a custom server, empty and multiple clients, normalization, port retention, deduplication and invalid inputs including separators, wildcard syntax and paths that would normalize to root. Compare the nine-setting export with the installed dotenv parser. Confirm normalized origin order, the absolute API URL, both selected cookie values and exact preservation of existing values and exceptions. Keep the current signing-key and database validation coverage.
  - Depends on: C01, C02, C08.
  - Evidence — All 15 assistant contract tests passed on Node 24.23.0. The installed dotenv parser recovered all nine settings, including a custom origin with a port and both explicit session modes. Existing secret and database cases passed.
  - Trace:
    - “Extend `scripts/installation-assistant.test.mjs` for normalized origins, exact list serialization, configured API address and selected mode.” (Validation Strategy)
    - “The output contains each normalized origin once, with the server always authorized and no generated patterns.” (Acceptance Criteria)

- [x] T02 `[classification]` Exercise the actual pinned PSL asset through `scripts/installation-assistant.test.mjs`. Cover exact origin, sibling hosts on `example.com` and `example.co.uk`, separate `netlify.app` and `github.io` projects, missing or uncertain site information, and no clients. Assert uncertainty with no recommendation for unknown-only and same-site plus unknown. Assert **Cross-site sessions** for cross-site plus unknown and same-site plus cross-site plus unknown. Record the pinned version and result.
  - Depends on: C04, C05.
  - Evidence — All 17 assistant tests passed on Node 24.23.0. Tests used the shipped `tldts` 6.1.86 ES module and checked both private suffixes, both uncertain combinations and both cross-site plus unknown combinations.
  - Trace:
    - “Identical origins and sibling sites under `example.com` and `example.co.uk` recommend Same-site sessions.” (Acceptance Criteria)
    - “Independent Netlify projects and GitHub Pages projects recommend Cross-site sessions.” (Acceptance Criteria)
    - “A confirmed cross-site client still determines the recommendation in a mixed list.” (Acceptance Criteria)

- [x] T03 `[browser]` Serve `src/deployment-pages/installation-assistant/` using the command in `docs/DEVELOPMENT.md` and exercise Configure → Database → Connect at desktop and mobile widths. Check labels, keyboard navigation, add and remove behavior, focus after removal, invalid-field focus and readiness. Check that adding and removing clients changes the recommendation and the automatic choice before explicit selection. With Same-site already selected, activate it by pointer and repeat on a fresh page using the keyboard. In each case add a cross-site client and verify the advisory, retained Same-site choice and matching `false` export. Check the reverse mismatch and switch to Cross-site to verify the `true` export. Navigate through Database and Connect and return to Configure. Confirm the client addresses and explicit session selection are preserved on return and in the Connect export. Compare the Settings preview, settings clipboard and manual fallback using fictitious inputs. Check that a custom server changes the API and both asset URLs while preserving the database, signing key and project links. Exercise embed copying separately. Force the embed clipboard write to fail and verify that its manual fallback provides only the current snippet while leaving the settings copy control and payload intact. Record the browser, viewport and result.
  - Depends on: C02, C03, C06, C07, C08, C09.
  - Evidence — Chromium 158.0.8127.0 passed at 1280 × 900 and touch-emulated 375 × 812. Pointer and Space activation of the checked radio preserved the explicit mode. Tested automatic recommendations, invalid-field and removal focus, the preserved client list and mode across steps, the two real clipboard payloads and both independent manual fallbacks. Tested production and preview URL fixtures over local static serving and confirmed project links remain tied to the detected project.
  - Trace:
    - “Use the existing local static-server procedure to exercise Configure → Database → Connect at desktop and mobile widths.” (Validation Strategy)
    - “Activate an already selected radio by pointer and keyboard before adding a cross-site client, then check that the choice stays selected.” (Validation Strategy)
    - “preserves entries across step navigation.” (Acceptance Criteria)
    - “Keep snippet copying independent of copying the settings.” (Generate the installation handoff)

- [x] T04 `[browser failure]` Remove or block the classifier asset before loading a fresh served assistant, for example by making the local server return HTTP 404 for the module. Enter two different valid origins. Verify that Configure initializes with the recommended-mode status uncertain, the radios work, the address validator still rejects invalid input, and Database → Connect produces valid dotenv for the manually selected mode. Verify the embed remains copyable. Record the failed asset request and the observed behavior.
  - Depends on: C07, C08, C09.
  - Evidence — Intercepted the local classifier module request with HTTP 404 before startup in Chromium 158.0.8127.0. The assistant initialized without an uncaught error, stayed uncertain for distinct sites, accepted a manual mode, rejected an invalid address, and exposed both the valid dotenv and embed through their manual-copy controls.
  - Trace:
    - “Deliberately make the classifier module unavailable before page load.” (Validation Strategy)
    - “Verify that initialization, address validation, manual mode selection, and copying all work.” (Validation Strategy)

- [x] T05 `[build boundary]` Run the existing `scripts/build-netlify.test.mjs` tests and extend their publish-output assertion for the vendor asset. Exercise the real unconfigured `scripts/build-netlify.mjs` entry point from a disposable checkout with no installation settings, then serve its output and confirm the classifier loads from that static output. Run the configured production build on pinned Node. Inspect widget assets and source-map module lists, the publish tree and Functions output for any `tldts` module or public-suffix payload. Run the existing asset budget check without changing its thresholds. Record `yarn run ci:local` results or any specific blockers. Include in the PR evidence the existing full-referrer limitation and its #435 and #388 follow-up.
  - Depends on: C04, C07, C08, C09, T01–T04.
  - Evidence — All 12 build-entry tests passed. A clean-environment run of the real launcher emitted only the static assistant and an empty Functions directory. Chromium loaded the shipped classifier from that output and applied Cross-site advice. The configured run used the real launcher and a synthetic absolute API URL, which was present in the widget. Checked 54 emitted files and six source maps across `dist` and `functions` for the vendor file, its checksum and classifier identifiers. All were absent. Pinned Node 24.23.0 passed the original budgets with 221,681 raw and 71,048 gzip bytes at startup, and 323,379 raw and 113,211 gzip bytes combined. `yarn run ci:local` passed on the final retry with one Jest worker and a disposable MongoDB 7.0.24 fixture. Earlier runs in this executor hit backend timing limits and a terminated Jest worker.
  - Integrated-base recheck — Synced with master at `19bc7a2`, preserved its Netlify handoff, and removed the former hardcoded count of other variables because this update adds `PARTITIONED_COOKIES`. The 29 assistant and launcher tests, both browser viewports and classifier-404 walkthrough, and full `yarn run ci:local` passed again. The configured output contained no classifier artifacts. The integrated widget still passed the existing budget with both relative and absolute API URL fixtures.
  - Trace:
    - “Exercise the real unconfigured build entry point and verify that the published assistant includes its local classifier and retains its separate static layout.” (Validation Strategy)
    - “The configured production build excludes the classifier and passes the widget asset budgets.” (Acceptance Criteria)
    - “Retain that limitation in the #435 documentation refresh and the #388 hosted verification.” (Out of Scope)

## Delivery cleanup

- [x] R01 `[archive]` As the final implementation commit on `configure-installation-sites`, move the completed `configure-installation-sites.md` and `configure-installation-sites-checklist.md` from `docs/plans/` to `docs/archive/`. Preserve the approval and verified evidence, resolve any affected relative links, and verify that the PR links to both archived files. Submit the PR for review.
  - Depends on: T05 and completion of the implementation items.
  - Trace:
    - “After you implement, have the final step be to archive the checklist and plan.” (Maintainer instruction in the checklist review thread)
    - “Active plans are held in `docs/plans` and non-normative historical artifacts are held in `docs/archive`” (`AGENTS.md`, Execution Model)

## Behavior Slices

| Goal                                                                                             | Items                   | Type       |
| ------------------------------------------------------------------------------------------------ | ----------------------- | ---------- |
| Enter and validate the service and client addresses in the existing Configure panel              | C01, C02, C03           | behavior   |
| Distribute the pinned Public Suffix List classifier with the assistant                           | C04                     | mechanical |
| Calculate and present session advice while preserving explicit selection                         | C05, C06, C07, T02      | behavior   |
| Copy the full configuration and embed from Connect, including when the classifier is unavailable | C08, C09, T01, T03, T04 | behavior   |
| Verify the real build boundary, asset budgets and PR gates                                       | T05                     | mechanical |
| Archive the completed plan and checklist on the implementation branch                            | R01                     | mechanical |

## Checklist conformance QC

- **Missing from plan** — None. Each acceptance criterion has implementation and verification coverage.
- **Extra beyond plan** — No product scope changes. R01 records the maintainer's explicit delivery instruction to archive both documents on the implementation branch.
- **Atomicity fixes needed** — None. Each implementation item delivers one bounded behavior or asset. Tests capture distinct evidence. T04 is placed with the Connect handoff it exercises, after C08 and C09.
- **Validation mapping gaps** — None. T02 states the expected outcome for each mixed or unknown case. T03 covers navigation state and the independent embed fallback. T04 verifies startup and the handoff with the classifier unavailable.
- **Pass/Fail** — Pass. Ready for checklist review and approval.
