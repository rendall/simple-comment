# Implement and inspect the local installation assistant

**Status** — Interactive refinement approved under #446. Originally approved by the maintainer and PM at revision `29c38ec` on December 10, 2026. Phase 4 of [Installation Vision §20](../INSTALLATION_VISION.md#20-implementation-strategy) is in progress. R01 requires their interactive review.

**Archive note** — The maintainer accepted the local design delivered in [PR #458](https://github.com/rendall/simple-comment/pull/458) based on the owner's interactive review, the PM's design and source review, and Codex's recorded desktop and mobile verification. R01 remains unchecked because the PM's independent browser walkthrough did not occur. [Acceptance decision](https://github.com/rendall/simple-comment/issues/446#issuecomment-7660869775)

**Source plan:** [Approved static installation assistant plan, revision `a3346da`](https://github.com/rendall/simple-comment/blob/a3346daba22470dc5c952c21d550e50dc46686b9/docs/plans/static-installation-assistant.md). The maintainer and PM approved the plan on December 10, 2026. Its final conformance QC passed. [Assignment #446](https://github.com/rendall/simple-comment/issues/446)

## Execution boundary

Build the four-step fresh-install experience in `src/deployment-pages/installation-assistant/`. Paths to `index.html`, `styles.css`, `assistant.js`, `settings.js` and `assets/` below are relative to that directory. Keep Node tests in `scripts/installation-assistant.test.mjs`; record walkthrough results and reviewer dispositions in the PR. Use fictitious values throughout review.

Leave the shipping welcome page, `src/static/`, build entry point, runtime contracts and dependencies with their existing owners. #387 owns the production configuration matrix, #447 owns publication and #448 owns website integration. No network service, real credentials or application build is needed to open the assistant. Use a single static server from the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory src/deployment-pages/installation-assistant
```

Open `http://127.0.0.1:8000/` and enter a fictitious production origin such as `https://my-comments.example.test`. Use the Node version from `.nvmrc` for repository checks. After approval, follow the [implementation conventions](../norms/implementation.md), including one checked item per commit. Each C item includes its own immediate check; T items record repeatable evidence or independent review.

## Implementation items

- [x] C01 `[static]` Create the local `index.html` entry with its welcome and a manual-instructions fallback. Keep submission inert when scripting is unavailable. Verify by serving this directory alone with JavaScript disabled.
  - Depends on: none.
  - Trace:
    - “A reviewer should only need the page files, a static server and a browser.” (Local page and visual review)
    - “With JavaScript unavailable, the page still points to manual instructions and cannot submit the form.” (Acceptance Criteria)

- [x] C02 `[presentation]` Apply the demo identity in `index.html`, `styles.css` and `assets/`. Use the local logo and required fonts with their attribution, blue accents, pale background, demo type scale and compact responsive controls. Inspect at a desktop and a phone width with no remote assets.
  - Depends on: C01.
  - Trace:
    - “Use the demo's logo, blue accents, pale background, typefaces and type scale.” (Local page and visual review)
    - “Use only the local artwork, font faces and icons the page needs, with their applicable attribution.” (Local page and visual review)

- [x] C03 `[navigation]` Implement the four-panel navigator in `index.html` and `assistant.js`. Pair each named Lucide icon with its step name and separate status. Start at Configure with Deploy complete. Reopen Deploy for its explanation and return action. Keyboard-select each panel, verify focus moves visibly to its heading and the current step is announced, and confirm selecting it alone never completes a step.
  - Depends on: C01.
  - Trace:
    - “Use the Lucide `cloud-upload`, `settings`, `database` and `globe` icons for Deploy, Configure, Store and Connect.” (Navigation and progress)
    - “Viewing a section only changes the current step.” (Navigation and progress)

- [x] C04 `[handoff]` Write the Connect panel in `index.html` as the sole settings handoff. Open it by keyboard before entering anything and identify unfinished preceding steps. Explain redeploying, testing a demo comment and later connecting a website without claiming success.
  - Depends on: C03.
  - Trace:
    - Connect remains freely navigable and identifies unfinished preceding steps. (Acceptance Criteria)

- [x] C05 `[configure]` Implement owner identity in `index.html`, `assistant.js` and `settings.js`. Bind the ID, new password and contact email to in-memory values with labelled inputs and specific inline errors. Default to `site-owner`, reject IDs outside the owner contract and reserved guest IDs, start the masked password empty, allow Show/Hide and preserve accepted printable ASCII exactly. Encourage a strong, unique password. Explain that owner setup uses the contact email even with notifications off. Try valid and invalid inputs and navigate away and back.
  - Depends on: C03.
  - Trace:
    - “Match the current 5–36 character owner ID rule and reject the reserved guest ID format.” (Configure and Store fields)
    - “Use a standard new-password input with a labelled Show/Hide control.” (Configure and Store fields)
    - “Request one contact address.” (Configure and Store fields)

- [x] C06 `[configure]` Implement the advanced signing-key control in `index.html`, `assistant.js` and `settings.js`. Generate 32 secure random bytes once on fresh entry. Recommend Generate, allow explicit regeneration, editing and Show/Hide. Accept exactly 64 hex characters in either case without rewriting a manual key. Use the instructions fallback if generation is unavailable. Try a valid mixed-case key, invalid length and non-hex input, navigate back, and deliberately regenerate.
  - Depends on: C01, C03.
  - Trace:
    - “Recommend the cryptographically secure Generate action.” (Configure and Store fields)
    - “Check format only and preserve the entered key.” (Configure and Store fields)
    - “A manually entered signing key must contain exactly 64 hexadecimal characters.” (Acceptance Criteria)

- [x] C07 `[configure]` Implement service-address fields in `index.html`, `assistant.js` and `settings.js`. Prefill a reliably known canonical origin with no extra action. Otherwise require an explicit HTTPS production origin before export. Show the resulting origin and default the advanced API field to `/.netlify/functions`. Try a known production origin, local, preview, branch and uncertain custom-host cases and valid/invalid API edits against the current welcome rule.
  - Depends on: C03.
  - Trace:
    - “A known canonical production address needs no additional confirmation.” (Acceptance Criteria)
    - “When the canonical origin is uncertain, production export requires an explicitly supplied HTTPS origin.” (Acceptance Criteria)
    - “Keep the API address visible under advanced settings and follow the current address contract for any edit.” (Configure and Store fields)

- [x] C08 `[store]` Implement database setup guidance and inputs in `index.html`, `assistant.js` and `settings.js`. Explain how to provision Atlas before the form, open the guide separately, suggest `simple-comment-db`, and explain both fields. Validate the name and URI format locally, mask the URI with a labelled Show/Hide control, flag unfinished placeholders and keep valid input verbatim. Try SRV and standard multi-host fixtures with options and encoded credentials. Explain that the deployment checks connectivity and permissions.
  - Depends on: C03.
  - Trace:
    - “Find Atlas provisioning guidance before the form” (Navigation and progress)
    - “Use the supported `mongodb+srv://` and `mongodb://` forms, including comma-separated hosts.” (Configure and Store fields)
    - “Keep the driver out of the browser and keep the original string as the value to export.” (Configure and Store fields)

- [x] C09 `[state]` Derive form readiness and progression from current values in `assistant.js`. Valid Configure input enables continuing to Database. Valid Database input enables continuing to Connect. Derive Complete, Current step, Incomplete and Upcoming from current validity and navigation. On an unsuccessful attempt to proceed, expose the first invalid field (including advanced fields), focus it and explain the fix. Invalidate a previously valid value and check its step status changes; revisit both panels and confirm the other inputs and signing key survive.
  - Depends on: C05–C08.
  - Trace:
    - “Derive preparation status from the current input” (Navigation and progress)
    - “Backtracking keeps both forms and the signing key intact.” (Navigation and progress)

- [x] C10 `[export]` Implement one lossless export in `settings.js`, reusing the shipping welcome page's `dotenvValue` logic where it preserves the value. Return the exportable lines and the names of individual-entry exceptions. Check normal and exceptional fixtures by parsing the result and comparing each included value with the original input.
  - Depends on: C05–C08.
  - Trace:
    - “Reuse the current welcome serializer where it preserves exact values.” (Configuration preview and handoff)
    - “identify the specific setting omitted from the export and explain how to enter its original value individually in Netlify.” (Configuration preview and handoff)

- [x] C11 `[preview]` Render the complete read-only preview exclusively in Connect using `index.html` and `assistant.js`. Mask password, signing key and URI by default. Label the reveal control, explain that copying includes real values, and visibly identify individual-entry exceptions. Toggle masking and change an input to check that the revealed export matches C10.
  - Depends on: C10.
  - Trace:
    - “Show the full read-only `.env` preview only in Connect.” (Configuration preview and handoff)
    - “Mask the password, key and connection string by default, with a Show secrets / Hide secrets control.” (Configuration preview and handoff)

- [x] C12 `[clipboard]` Wire Connect's combined copy action in `index.html` and `assistant.js`. Gate it on both valid forms and route invalid attempts to the field. Copy C10's current output, with original-value individual-entry instructions when needed. Offer deliberate manual copying after failure. Verify that an edit clears confirmation and an earlier clipboard promise cannot reassert it after the edit.
  - Depends on: C09–C11.
  - Trace:
    - “Copying production settings requires valid input from both forms.” (Navigation and progress)
    - “The revealed export and the clipboard or manual copy must come from the same serialization of the current values.” (Configuration preview and handoff)
    - “Report **Copied** only on a successful clipboard write for the current values.” (Configuration preview and handoff)

- [x] C13 `[handoff]` Place the Netlify instructions immediately after the Connect copy controls in `index.html` and `assistant.js`. Keep the setup tab available. Explain saving private values, importing once into Netlify Production, triggering one configured redeploy, then returning to sign in and post on the demo. Verify persistence by reloading during engineering validation. Direct failures to the candidate build log. Check project-specific settings/deploy-history links on a reliably identified project and manual directions on an unidentified host. Keep form values out of the links.
  - Depends on: C07, C12.
  - Trace:
    - “advise the installer to save private values before applying Netlify's secret protections.” (Configuration preview and handoff)
    - “Offer settings and deploy-history links when the project can be identified reliably. Otherwise give the short manual path.” (Configuration preview and handoff)
    - “If a deployment fails, direct the installer to its build log.” (Configuration preview and handoff)

## Verification and interactive acceptance

- [x] T01 `[contracts]` Consolidate and run the pinned-Node field, address, readiness and signing-key cases in `scripts/installation-assistant.test.mjs`. Include valid/invalid owner IDs and a reserved guest ID, invalidation after edits, generated and manually entered keys, trusted and uncertain host fixtures, database-name boundaries, valid SRV and driver-accepted multi-host fixtures plus an unfinished URI. Run `node --test scripts/installation-assistant.test.mjs`; record fixture coverage and the result.
  - Depends on: C05–C09.
  - Trace:
    - “Exercise plain inputs and validation boundaries with the repository's Node version and built-in test runner.” (Validation Strategy)
    - “Use driver-accepted fixtures to check browser validation.” (Configure and Store fields)

- [x] T02 `[export parity]` Exercise exact export round trips in `scripts/installation-assistant.test.mjs`. Cover all eight keys, hashes, equals signs, quotes, spaces, dollar signs, backslashes, encoded URI credentials and an individual-entry exception. Compare expected key/value pairs with the installed dotenv parser and the Netlify import-format fixtures. Assert the exception is named and omitted while the remaining settings survive exactly.
  - Depends on: C10.
  - Trace:
    - “Compare serialized values with the existing dotenv parser and kept fixtures for the Netlify import format.” (Validation Strategy)
    - “A value that needs individual entry is named with the required action.” (Acceptance Criteria)

- [x] T03 `[browser]` Walk the served files at desktop and narrow mobile widths using synthetic inputs. Confirm that only Connect contains the preview and Netlify handoff, and that both continuation buttons validate their own steps. Exercise keyboard/focus, all four steps including Connect first, backtracking, invalidation, Show/Hide, regeneration, separate-tab guidance, production/uncertain-host cases and one import/redeploy handoff. Compare a successful real clipboard readback where available and manual copy after clipboard denial against the revealed current export. Record revision, browser, widths, observed results and any unavailable evidence.
  - Depends on: C01–C13.
  - Verified [reviewed source `362e832`](https://github.com/rendall/simple-comment/commit/362e832ef972d8271d0327f6829eed2f62a04b92) in Chromium 158.0.8127.0 at 1280 × 900 and a touch-emulated 375 × 812. Each viewport passed 42 checks. Native clipboard readback and the permission-denied manual copy matched the eight-setting revealed export. The exceptional password was named for individual entry. Rechecked heading and error focus, first-tap validation, and visible current and ready states after the review fixes. Provider links were exercised with local fixtures.
  - Trace:
    - “Serve the actual files. Test a desktop and a narrow mobile viewport, keyboard-only navigation, focus, backtracking and help in a separate tab.” (Validation Strategy)
    - “Check the revealed and actual copied values with synthetic inputs.” (Validation Strategy)

- [x] T04 `[privacy]` Inspect the running assistant with synthetic secret markers. Check network requests, URLs, console and browser storage across entry, navigation, reveal and copy. Verify that only relative local assets load before a deliberate provider/documentation link, and that disabled JavaScript or unavailable secure generation leaves manual instructions and no false readiness or form transmission. Record observations without real credentials.
  - Depends on: C01–C13.
  - Verified on the T03 revision and viewports. Chromium requested only nine local static resources. Synthetic values stayed out of request traffic, URLs, links, console and browser storage. Disabling JavaScript, or removing or disabling secure key generation, left the manual instructions available and the form inert.
  - Trace:
    - “Inspect the browser network, storage and console with synthetic sentinels. Check the no-JavaScript and denied-key-generation paths.” (Validation Strategy)

- [x] T05 `[regression]` Review the diff against the source boundary and record `node --test scripts/build-netlify.test.mjs` on pinned Node plus the normal `yarn run ci:local` result or a specific blocker. Confirm the current launcher still selects the shipping welcome, and that the assistant and fixtures were not added to a public tree, build input or published assets. This regression check is separate from launching the review page.
  - Depends on: C01–C13.
  - Verified on the T03 revision. Node 24.23.0 passed all 12 launcher tests and 12 assistant tests. With no settings the real launcher emitted only the exact shipping welcome page. All 54 files in the configured app and Functions outputs matched the baseline in path and SHA-256. `yarn run ci:local` passed on Yarn 1.22.22 with disposable MongoDB 7.0.24 for backend tests. The default 8.2.1 binary could not read the CPU metadata in this test environment. The local assistant itself used no database.
  - Trace:
    - “Review the diff for the source boundary and check the existing welcome build regressions with the pinned Node version. Run the repository's normal implementation PR checks.” (Validation Strategy)

- [ ] R01 `[design review]` Give the maintainer and PM the exact revision, local server command and fictitious walkthrough. Have them inspect the working assistant, record their feedback and its disposition in the PR, and capture any in-scope adjustments and rechecks before handing the reviewed design to #447. Keep this item open until the interactive review occurs.
  - Depends on: T01–T05.
  - Refinement recheck on the local working copy: Electron 138 over loopback HTTP at 1280 × 900 and 375 × 812 passed both walkthroughs. Checked preview placement, field focus, retained values and signing key, masking, matching clipboard payload and manual copy with simulated clipboard responses, progress transitions, and page width. All 12 assistant contract tests passed.
  - Trace:
    - “The review records revision, browser and viewport, the completed interaction walkthrough, and maintainer and PM feedback.” (Acceptance Criteria)
    - “The next design decisions will be made by trying the working local page together in Phase 4.” (Collaborative approval and handoffs)

## Behavior Slices

| Goal                                                               | Items                        | Type       |
| ------------------------------------------------------------------ | ---------------------------- | ---------- |
| Open a recognizable local assistant and explore its four steps     | C01, C02, C03, C04           | behavior   |
| Prepare and validate the owner, service and database settings      | C05, C06, C07, C08, C09, T01 | behavior   |
| Inspect and transfer the right settings, then follow the handoff   | C10, C11, C12, C13, T02      | behavior   |
| Demonstrate the local user experience and its privacy properties   | T03, T04                     | behavior   |
| Verify the shipping build boundary and collect regression evidence | T05                          | mechanical |
| Inspect and refine the working design with the maintainer and PM   | R01                          | behavior   |

## Checklist conformance QC

- **Missing from plan** — None. All six acceptance criteria and all three evidence groups have checks above.
- **Extra beyond plan** — None. The executable items cover the local fresh-install assistant and its review.
- **Atomicity fixes needed** — None. Each item has a separate completion condition, with field behavior checked as it is introduced. T and R items record separate evidence.
- **Validation mapping gaps** — None. Each C item includes an immediate check, with T01–T05 and R01 covering contract, browser, privacy, regression and collaborative review evidence.
- **Pass/Fail: checklist achieves plan goals** — **Pass.** Implementation was authorized on December 10, 2026.
