# Design the static installation assistant

**Status** — Approved by the maintainer and project manager on December 10, 2026. Final plan conformance QC passed. Phase 4 begins after separate approval of the executable checklist.

**Archive note** — The maintainer accepted the local design delivered in [PR #458](https://github.com/rendall/simple-comment/pull/458). The [archived checklist](static-installation-assistant-checklist.md) and [closing decision](https://github.com/rendall/simple-comment/issues/446#issuecomment-7660869775) record the R01 exception and the remaining follow-up work.

**Assignment** — [#446](https://github.com/rendall/simple-comment/issues/446) under [#445](https://github.com/rendall/simple-comment/issues/445).

**Baseline** — [`f6b3834`](https://github.com/rendall/simple-comment/commit/f6b3834187c8e54c7ddd6f422201c363d8ee366e), including the approved [Installation Vision](../INSTALLATION_VISION.md) and current welcome page. The maintainer clarifications in #445 and #446 govern this assignment.

## Goal

Give first-time installers a welcoming, usable way to prepare all the settings for their own Simple Comment service. Give the maintainer and PM an interactive local page they can use to judge the design before it is integrated into a deployment.

## Intent

The first screen welcomes the installer to their own copy of Simple Comment and shows that Deploy is complete. They enter their owner details in Configure, then learn how to get a database and enter its details in Store. They can go back and change an answer without re-entering the rest. Once both forms are ready, they review and copy one set of settings to save in Netlify. They continue to Connect to apply the settings, redeploy and try a first comment on the demo. The page tells them what they have done and what still needs to happen. [Installation Vision §§2–9](../INSTALLATION_VISION.md#2-design-principles)

## In Scope

### Local page and visual review

Develop the assistant under `src/deployment-pages/installation-assistant/`, outside Vite's public asset tree. Use an HTML entry page, a small stylesheet, browser-native JavaScript and locally available visual assets. Keep asset paths relative to the entry point. Keep test fixtures and review materials outside the files intended for eventual publication. Review the actual pages over loopback HTTP. A standard static server, such as the following, is sufficient.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory src/deployment-pages/installation-assistant
```

Open `http://127.0.0.1:8000/`. A reviewer should only need the page files, a static server and a browser. Use synthetic input and supply an explicit fictitious service address such as `https://my-comments.example.test`.

Use the demo's logo, blue accents, pale background, typefaces and type scale. Use Comfortaa for the wordmark, IBM Plex Sans for the interface and a matching monospace face for settings where useful. Draw on #443's compact header, rounded controls, visible labels and restrained handoff. Keep the current task and primary action easy to find, including on a phone. Keep secondary explanations and advanced fields available close to the fields they explain. Use only the local artwork, font faces and icons the page needs, with their applicable attribution. [Demo source](../../src/entry/index.html) · [Previous welcome page](https://github.com/rendall/simple-comment/blob/e7e8d92/src/deployment-pages/welcome.html) · [Database-page reference #438](https://github.com/rendall/simple-comment/pull/438)

### Navigation and progress

Use one page with four navigable sections and one in-memory set of field values. Use the Lucide `cloud-upload`, `settings`, `database` and `globe` icons for Deploy, Configure, Store and Connect. Give each icon a visible step label and separate status text. Mark the current step for assistive technology and support keyboard navigation and visible focus. Show only the selected section and move focus to the relevant heading or invalid input when users navigate or try to proceed.

| Step      | What the installer sees and can do                                                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy    | Complete on entry to the welcome experience. Reopen it for a short account of what was published and an action back to Configure.                                |
| Configure | Selected on first visit. Prepare owner and service settings, then continue to Database once valid. |
| Database  | Read Atlas provisioning guidance, enter the database name and connection string, then continue to Connect once valid. |
| Connect   | Selectable from the start. Review and copy the combined settings, import them into Netlify, and redeploy. After deployment, sign in and try a demo comment before connecting a website. |

Navigation and completion are independent. Complete steps are green. An unfinished selected step is blue, an unfinished earlier step is amber, and an unfinished later step is gray. Incomplete uses text `#b45309` and a bar accent of `#d97706`. Reserve red for field errors. Derive preparation status from the current input and clear a stale copy confirmation when values change. Backtracking keeps both forms and the signing key intact. Copying production settings requires valid input from both forms. If a copy attempt finds an invalid field, take the installer to that field with nearby guidance. [Installation Vision §§2.6, 3, 10–11](../INSTALLATION_VISION.md#3-the-four-step-installation-narrative)

### Configure and Store fields

| Setting                                  | Form behavior                                                                                                                                                                                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SIMPLE_COMMENT_MODERATOR_ID`            | Suggest `site-owner`. Match the current 5–36 character owner ID rule and reject the reserved guest ID format.                                                                                                                                                          |
| `SIMPLE_COMMENT_MODERATOR_PASSWORD`      | Start empty. Use a standard new-password input with a labelled Show/Hide control. Guide the installer to a strong, unique password supported by the current demo sign-in, which expects printable ASCII. Preserve the accepted value exactly.                          |
| `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` | Request one contact address. Explain that it is part of owner setup even when notifications are off.                                                                                                                                                                   |
| `JWT_SECRET`                             | Generate 32 cryptographically random bytes as 64 hexadecimal characters once per page session. Offer editing, explicit regeneration and Show/Hide under advanced settings. Keep the key stable across navigation, unrelated edits and repeat copies.                   |
| `ALLOW_ORIGIN`                           | Use the canonical production service origin. Prefill it where the production address is known. Request a confirmed HTTPS origin on localhost, temporary deployment URLs and any host where production identity is uncertain. Show the resulting origin before copying. |
| `SIMPLE_COMMENT_API_URL`                 | Use `/.netlify/functions` for the first demo. Keep the API address visible under advanced settings and follow the current address contract for any edit.                                                                                                               |
| `DATABASE_NAME`                          | Suggest `simple-comment-db`. Explain that this names the database where comments and accounts will live. Validate against the supported MongoDB name constraints.                                                                                                      |
| `DB_CONNECTION_STRING`                   | Use a masked input with a labelled Show/Hide control. Explain where to obtain the string and recognize unfinished placeholders and obvious format errors. Preserve the entered connection string and percent-encoded credentials exactly.                              |

Recommend the cryptographically secure Generate action. In the fresh-install form, require exactly 64 hexadecimal characters for a manually entered key. Check format only and preserve the entered key. Runtime signing-key requirements belong to #387. Keep default cookie behavior and optional provider settings out of this form. [Owner validation](../../src/tests/environment/owner-id.environment.test.ts) · [Demo sign-in](../../src/apiClient.ts) · [Configuration reference](../CONFIGURATION.md)

Use the supported `mongodb+srv://` and `mongodb://` forms, including comma-separated hosts. A format check should catch common mistakes without excluding connection strings the pinned driver accepts. Use driver-accepted fixtures to check browser validation. Keep the driver out of the browser and keep the original string as the value to export. Open the Atlas provisioning guidance separately so the installer can return to the same setup tab. State that connection and permissions are checked during the configured deployment. [Atlas guide](../MONGODB_ATLAS.md#get-your-connection-string) · [Installation Vision §7](../INSTALLATION_VISION.md#7-store--your-data)

### Configuration preview and handoff

Show the full read-only `.env` preview only in Connect. Identify any unfinished preceding steps beside the preview. Configure and Database contain only their respective preparation forms and guidance. Mask the password, key and connection string by default, with a Show secrets / Hide secrets control. The revealed export and the clipboard or manual copy must come from the same serialization of the current values. Explain that the copy includes the real values even while the preview is masked.

Reuse the current welcome serializer where it preserves exact values. If an accepted value cannot be represented losslessly, identify the specific setting omitted from the export and explain how to enter its original value individually in Netlify. Keep one complete bulk import for the ordinary case. Provide a deliberate manual copy control when the clipboard is unavailable or denied. Report **Copied** only on a successful clipboard write for the current values. [Previous serializer and copy behavior](https://github.com/rendall/simple-comment/blob/e7e8d92/src/deployment-pages/welcome.html) · [Installation Vision §8](../INSTALLATION_VISION.md#8-the-environment-variable-preview)

Keep values in page memory. Make copying or consciously revealing values the installer's action. Keep the setup tab open through the provider handoff and advise the installer to save private values before applying Netlify's secret protections. The assistant makes no configuration requests, sends no form values to an external site and keeps values out of storage, URLs and logs. A missing script or unavailable secure key generator must leave a clear way to get instructions without submitting the form or claiming that it is ready.

In Connect, place the preview and copy controls immediately before the import and redeploy instructions. Guide the installer to import once into their project's Production settings, trigger one configured redeploy and return to the demo. Offer settings and deploy-history links when the project can be identified reliably. Otherwise give the short manual path. If a deployment fails, direct the installer to its build log. Keep the copy clear about the distinction between prepared, copied, saved, deployed, working and connected. #387, #386, #447 and #435 own the final scope guidance, publication and hosted evidence. [Installation Vision §§9–10, 13](../INSTALLATION_VISION.md#9-save-configuration-and-deploy)

## Out of Scope

- Publication, routing, `dist` or Functions packaging, changes to `src/static/`, the shipping welcome page, the application build or its dependencies. The approved assistant goes to [#447](https://github.com/rendall/simple-comment/issues/447) for integration.
- Database provisioning or preparation, deployment preflight, API or widget changes, runtime diagnostics, setup or status routes, and automatic discovery of Netlify settings. Those responsibilities belong to [#386](https://github.com/rendall/simple-comment/issues/386), [#387](https://github.com/rendall/simple-comment/issues/387) and [#432](https://github.com/rendall/simple-comment/issues/432).
- Connecting an external website, editing an established installation, importing existing settings, editing raw `.env` text, managing paid-plan scopes or building recovery tooling. Website connection belongs to [#448](https://github.com/rendall/simple-comment/issues/448), and installation documentation to [#435](https://github.com/rendall/simple-comment/issues/435).

## Acceptance Criteria

1. The maintainer and PM can open and use the proposed assistant over local HTTP without Netlify, MongoDB, operational Functions, real credentials or an application build. The implementation is isolated in the local source tree and the existing deployment and app inputs are preserved.
2. The page starts at Configure, with Deploy complete. All four steps are accessible by keyboard and show distinct current and preparation states. Connect opens even with both forms empty, identifies unfinished preceding steps and describes deployment and later website connection without claiming the service works or a website is connected. Labels, focus and errors remain usable at desktop and mobile sizes. Returning to a step restores the values entered there. Clearing or invalidating a required value removes the corresponding readiness state.
3. Configure and Store prepare exactly the initial settings described above. A known canonical production address needs no additional confirmation. When the canonical origin is uncertain, production export requires an explicitly supplied HTTPS origin. A local or temporary page address must never silently become `ALLOW_ORIGIN`. A manually entered signing key must contain exactly 64 hexadecimal characters. The generated key retains its value across the session until explicitly edited or regenerated. Valid driver-accepted MongoDB URI fixtures pass without rewriting credentials or options.
4. Connect contains the complete preview, copy controls and Netlify handoff. The preview is masked by default. The revealed export, clipboard output and manual copy agree, and each serialized value round-trips exactly. A value that needs individual entry is named with the required action. A clipboard rejection offers manual copying and leaves the copy confirmation unset.
5. Browser inspection using synthetic sentinels shows the assistant issues no data requests carrying the values, keeps values out of persistent storage, URLs and logs, and loads only local assets until the installer follows an explicit documentation or dashboard link. With JavaScript unavailable, the page still points to manual instructions and cannot submit the form.
6. The review records revision, browser and viewport, the completed interaction walkthrough, and maintainer and PM feedback. The handoff describes one import and one configured redeploy and makes clear that deployment, a saved comment and website connection are verified separately.

## Validation Strategy

- **Value and state tests.** Exercise plain inputs and validation boundaries with the repository's Node version and built-in test runner. Cover owner ID and reserved guest IDs, prepared-state invalidation, generated and manual key format (including mixed case, wrong length and non-hex characters), key stability, canonical address cases and accepted MongoDB URI shapes. Include synthetic Atlas SRV and multi-host fixtures. Assert exact exported values for `#`, `=`, quotes, spaces, dollar signs, backslashes, percent-encoded credentials and a form requiring individual entry. Compare serialized values with the existing dotenv parser and kept fixtures for the Netlify import format. The later hosted rehearsal verifies the actual Netlify import.
- **Local browser walkthrough.** Serve the actual files. Test a desktop and a narrow mobile viewport, keyboard-only navigation, focus, backtracking and help in a separate tab. Exercise invalid fields, key regeneration, secret visibility, real clipboard copy where available and a denied clipboard. Check the revealed and actual copied values with synthetic inputs. Exercise a supported production-host fixture and local, preview, branch and custom-domain cases. Record exact widths and browser, screenshots as useful, and any issue found in the interactive review.
- **Privacy and scope checks.** Inspect the browser network, storage and console with synthetic sentinels. Check the no-JavaScript and denied-key-generation paths. Review the diff for the source boundary and check the existing welcome build regressions with the pinned Node version. Run the repository's normal implementation PR checks. A local pass covers the prototype only. [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Collaborative approval and handoffs

- On December 10, 2026, the maintainer and PM explicitly approved the intent, scope, acceptance criteria, validation strategy and architectural boundaries of the [reviewed draft](https://github.com/rendall/simple-comment/blob/bd10ba8d79bebb7f0bc172956960de04e95e9995/docs/plans/static-installation-assistant.md). They approved the fresh-form signing-key rule, conditional production-address confirmation and freely navigable Connect handoff as recorded above.
- The next design decisions will be made by trying the working local page together in Phase 4. Checklist approval is the entry condition for implementation.
- #387 can settle the ordinary Production import recipe independently. Its verified scope and secret-marking wording can be fitted into the approved handoff before #447 publishes it. #386 verifies database preparation in the hosted path. #447 receives the reviewed static assistant and decides its final public paths. #448 receives the transition from the demo once the installer has tried a comment.
- Record visual feedback against the local page in Phase 4. Broader documentation and hosted evidence stay with #435 and #400.

## Final conformance QC

Reviewed against the [plan conventions](../norms/plan.md), #446 and [Installation Vision §20](../INSTALLATION_VISION.md#20-implementation-strategy) on December 10, 2026.

- **Intent clarity issues** — None. The installer prepares one set of settings locally, then receives instructions for one import and one configured redeploy.
- **Missing required sections** — None. Goal, Intent, In Scope, Out of Scope, Acceptance Criteria and Validation Strategy are present.
- **Ambiguities/assumptions to resolve** — None outstanding for checklist authoring. The three design decisions have explicit acceptance criteria. Phase 4 owns interactive refinement, #387 owns the production configuration contract, #447 owns publication and #448 owns website integration.
- **Validation strategy gaps** — None for this assignment. Value and state tests, exact export round trips, desktop/mobile browser inspection, privacy checks and the existing welcome build regressions cover the stated criteria. Hosted proof has separate owners.
- **Traceability readiness** — Each field, navigation rule, handoff and evidence requirement appears under a stable heading with checkable acceptance criteria.
- **Pass/Fail: ready for checklist authoring** — **Pass.**
