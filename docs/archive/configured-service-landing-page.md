# Configured-service landing page

**Status** · Accepted and archived on December 16, 2026 · Approved for implementation on December 15, 2026

[Issue #466](https://github.com/rendall/simple-comment/issues/466) · [Inspected master at fb27cb6](https://github.com/rendall/simple-comment/tree/fb27cb60473d414f7a4bd3bc04be13f4b2b24344) · [Plan conventions](../norms/plan.md)

**Approval record.** On December 15, 2026 the maintainer approved the [revised plan](https://github.com/rendall/simple-comment/blob/68deca0ed1bae4da5359279fc22bdd1ca90caab0/docs/plans/configured-service-landing-page.md) with the final warning below. Approval covers the intent, boundaries, acceptance criteria, validation strategy, deferrals and closeout responsibilities. Administrators (2) and the configured owner (3) may enter the home. The stable topic `simple-comment-installation-test` uses ordinary discussion behavior and API policies. This supersedes the December 14 privacy requirement.

The engineer records verification evidence. The maintainer owns visual review, hosted acceptance and the post-deployment check described in [Phase Closeout](#phase-closeout). The [checklist](configured-service-landing-page-checklist.md) records implementation approval. On December 15, 2026 the maintainer also approved the independent bundle correction for [PR #485](https://github.com/rendall/simple-comment/pull/485) and its verification below.

## Goal

Replace the configured server’s public showcase with a small administrative entrance. Preserve the Installation Assistant for new installations and the existing widget for client websites.

## Intent

After publishing their settings, the installer signs in with the owner account, posts a harmless test comment and reloads to see that it was saved. They can then copy the HTML for their website or open help. They can return to the same test discussion after an upgrade.

Anyone visiting the server address can identify the service, get help and find the official website. Before anyone types a test comment, the page explains that other people may be able to read it.

## In Scope

### The configured entrance

Replace the showcase in [the root HTML](../../src/entry/index.html) and its [automatic widget startup](../../src/entry/index.ts) with a small Svelte home. Keep the Simple Comment name, logo, colors, local typography and a short line such as “Your comment service.” Use labeled fields, visible focus, readable errors and a layout that works on narrow screens.

| State                          | Experience                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Checking session               | Show neutral progress and help. Wait for verification before showing sign-in or administrative controls.                                  |
| Signed out                     | Username, password, **Sign in**, help and the [official website](https://simplecomment.org/). No guest login, registration or discussion. |
| Signed in without access       | Explain that an administrator or owner account is required. Offer **Sign out** to switch accounts.                                        |
| Administrator (2) or owner (3) | **Test your installation**, **Connect your website**, **Help and documentation** and **Sign out**.                                        |
| Verification failed            | Explain that the session could not be checked. Offer retry and recovery guidance without exposing raw errors.                             |

Use simple in-page navigation and a way home. A fragment such as `#test` can reopen Test after a reload and successful verification. Neither a fragment nor `?topicId` can grant access or select a different discussion. The official server uses this same entrance.

### One existing session

Use one [`createAuthService`](../../src/lib/auth-service.ts) instance for the home and its discussion. Initialize without a preselected user. Use the existing login and logout actions, cookie handling and [API client](../../src/apiClient.ts). Leave first-login owner creation to the server. Use the existing `InputField` and `PasswordInput` components for the two-field form. The widget’s full [Login component](../../src/components/Login.svelte) also offers guest access and signup. Preserve those choices on client websites.

- Follow `GET /verify` with the matching user profile. The claim supplies identity and expiry. The server supplies the effective role. Only a successful verification and matching administrator or owner profile open the home. A stored profile, public user lookup or URL alone cannot establish access.
- A missing or expired session leads to sign-in. If sign-out fails, keep the administrative view hidden and offer retry. Guests, ordinary users and moderators can sign out of a denied session. Give invalid credentials a clear retry message. Keep the existing API destination and both cookie modes. Never accept a sign-in destination from page parameters.
- On sign-out, expiry or an observed account or role change, remove the administrative view, drafts and privileged data. Use the existing viewer revision and component teardown behavior to discard late results. Recheck the session on return from browser history or a different tab. The service currently receives expiry in the `verifySelf` callback. If needed, pass that value through the same verification flow for the home’s expiry check. Avoid a second authentication lifecycle.

### Test your installation

Use one ordinary topic with the stable ID `simple-comment-installation-test` and title “Test your installation”. The ID stays the same across hosts, reloads and deployments of the installation. It has no special server meaning. Reuse an existing topic at that ID without replacing its records or changing its settings. Keep earlier demo discussions intact.

Display this guidance above the existing composer whenever Test opens.

> This is a regular Simple Comment discussion. By default, anyone can read it, and posts may trigger email notifications. Try posting “Hello, world!” Please don't include sensitive information.

Mount [DiscussionDisplay](../../src/components/DiscussionDisplay.svelte) with the existing widget stylesheet and `.simple-comment` wrapper only while an authorized operator is viewing Test. Pass the fixed topic ID, title, current user, auth service and viewer revision as [SimpleComment](../../src/components/SimpleComment.svelte) already does. That wrapper creates its own session, so use the discussion component directly. This keeps the existing composer, thread, replies, editing, deletion, moderation and loading behavior.

On first use the component reads the topic, creates it through the ordinary missing-topic flow if needed, then reloads it. Subsequent visits read the same topic. Posts use the existing comment API, [MongoDB service](../../src/lib/MongodbService.ts) and `comments` collection. Keep normal retrieval, sorting, notifications and [access policies](../../src/policy.json). The topic needs no extra setup or migration.

The default policy permits public reads. The topic may appear in topic listings and people outside the home may participate as policy allows. Server checks for authenticated writes, ownership and moderation remain in force. The home must never claim confidentiality or assume that every post came from an administrator.

### Connect and help

Match the [Installation Assistant’s embed](../../src/deployment-pages/installation-assistant/assistant.js) for the configured production service. Use the HTTPS origin of the standard absolute `SIMPLE_COMMENT_API_URL`. Place the stylesheet in the client’s head, the container where comments should appear and the module script after it. Offer copy and manual selection. For a relative API path or an uncertain production address, link to the existing configuration instructions before offering a remote snippet. Never silently substitute localhost or a preview address.

Keep help and recovery available even when signed out or the API is unavailable. Use working version-appropriate documentation links until #447 supplies the corresponding hosted help.

### Build and installation boundaries

Keep the administrative UI in the existing [Vite](../../vite.default.config.ts) `index` entry. It can import shared components. The [embedded widget](../../src/simple-comment.ts) must never import the home, its navigation or its test topic configuration. Preserve widget auto-mounting, public URLs, fonts, deferred Markdown, the former secondary page and [custom build configuration](../../vite.config.ts). Keep credentials and user data out of static output.

**Bundle the widget and Service Home independently.** At `3df2a21`, sharing one Vite graph made readers wait for a second JavaScript request before discussion retrieval. Keep one frontend build command and configuration. Compile shared authentication, API validation and discussion sources into each application. Accept the extra distributed bytes to keep the reader path fast. Keep widget auto-start in the widget graph. Service Home must never run that startup code.

Preserve [the launcher](../../scripts/build-netlify.mjs). With no core settings it publishes the standalone assistant and no Functions. Configured deployments keep their current validation and preparation steps. Limit [assistant changes](../../src/deployment-pages/installation-assistant/index.html) to the final handoff directing owners to **Sign in → Test your installation**. Preserve local inspection, configuration, session recommendations and both copy actions.

## Dependencies and conflicts

- **#466 and #445.** The administrative entrance and the ordinary test topic have different access rules. Keep this distinction in installation guidance and release checks.
- **#435, #447 and #400.** The [vision](../INSTALLATION_VISION.md#96-successful-deployment), [hosted guide](../INSTALLATION.md), [local guide](../INSTALLATION_LOCAL.md) and older release checks refer to the demo at the server root. Align the affected handoffs and README with the entrance and official website. Leave the wider documentation refresh with its owners.
- **#448, #470 and #388.** The assistant already generates an absolute API address. Reuse its embed contract and link to guidance on exact origins, referrers and session mode. Coordinate an external posting check. Advanced connection guidance can proceed independently.
- **#432 and #386.** Use the existing comment flow and deployed database preparation. Keep general error-handling changes in #432. Verify a save by retrieving the same comment after reload. Share disposable hosted infrastructure where available.

## Out of Scope

No new commenting endpoint, collection, data model, composer, retrieval limit or test-specific permissions. No new authentication system, routing framework, onboarding state, official-host detection, marketing, settings editor, dashboard or status API. If reuse fails an agreed acceptance criterion, document the failing case and review the smallest remedy before expanding scope.

### Future enhancement candidate — restricted topics

The PM can evaluate per-topic visibility and participation rules in a separate planning phase, including whether the referring website should influence access. No topic-specific or referrer-based restriction is added in #466. Any future confidentiality promise would require server enforcement across listing, direct reads and mutations. This work can proceed independently of #466.

## Acceptance Criteria

1. An unconfigured build still serves the assistant. The configured root opens the entrance without loading or creating a discussion until an authorized user opens Test.
2. Owners and administrators can sign in, reach all three destinations and sign out. Other roles see the denied state. Expired sessions and late responses cannot restore privileged controls or data.
3. Test explains visibility before posting. The usual commenting UI saves a post and a reply. A hard reload and a subsequent deployment retrieve the same records from the same topic. Other topics remain intact.
4. Requests to the test topic and an ordinary topic obey the same policies, including permitted public reads and denied unauthorized mutations.
5. Connect produces the expected embed for a supported installation. A separate website can load it and post successfully. Help links work without a session. Existing widget budgets and custom builds still pass.
6. The regular embed starts with one JavaScript request. Neither initial nor deferred widget assets include administrative code or styles. Retain the improved authentication and API checks. Target 71,159 initial gzip bytes with the relative API on the pinned runtime. Keep all four budgets unchanged.

## Validation Strategy

- **Unit and component tests.** Check role decisions, invalid credentials, mismatched profiles, verification errors, expiry, sign-out failure and late results after a viewer change. Confirm the warning precedes the composer. Opening Test must reuse the signed-in session. Compare copied HTML with the assistant for the same production address.
- **API and database parity.** On disposable MongoDB, compare equivalent requests against Test and a normal topic using the existing handlers. Check anonymous listing and reads under the default policy, authenticated posting, replies, author edits and deletion, denied edits by other users and role-based moderation. Verify the same policy outcomes and field visibility for both topics. Confirm stored IDs and parents after reload.
- **Browser and build regressions.** Exercise the real launcher with configured, empty and configured settings in sequence. Check output and assistant behavior. Move [smoke](../../scripts/smoke-frontend-embed.sh) and [Cypress](../../cypress/e2e/generic/) expectations that use `/` as a widget host to a test fixture. Retain topic selection and auto-mount coverage. Test the new root separately, including keyboard use, mobile layout, hard reload, history navigation and account changes.
- **Performance and integration.** Run `yarn run ci:local`, affected browser suites and `yarn run perf:assets dist --check-budget` on pinned Node. Compare production widget imports and requests with the baseline under the [performance policy](../PERFORMANCE_POLICY.md). Confirm that initial and deferred widget assets exclude administrative code. Verify remote CSS, fonts, Markdown, API destination, posting, reload and logout on an external HTTPS client. Cover both supported session modes.
- **Independent bundles.** Check the initial JavaScript count in the production asset gate. Compare matched builds and cold browser requests before and after the correction. Verify deferred Markdown, stylesheet and font requests, sign-in without widget startup or topic traffic, and the documented custom build. Compare the widget files with master plus the revised authentication and API sources. Record the distributed size trade-off.

## Phase Closeout

The maintainer confirmed production acceptance after [PR #485](https://github.com/rendall/simple-comment/pull/485) merged. See the [completed review](configured-service-landing-page-checklist.md#review-and-phase-closeout) for deployment evidence and [#502](https://github.com/rendall/simple-comment/issues/502) for later polish.

The engineer records the tested revision, build and browser results, asset comparison and sanitized hosted evidence in the implementation PR. The maintainer reviews desktop and mobile, verifies test persistence across disposable deployments and confirms external commenting. After the corresponding production deployment, the maintainer checks the default server entrance and [official client](https://simplecomment.org/) as an ordinary embed. Keep this review open until evidence is recorded or the maintainer explicitly defers it with an owner. Then archive the plan and checklist together under `docs/archive/`.

## Conformance QC

- **Intent clarity issues** — None identified. Operators test with an ordinary discussion whose visibility is explained before posting.
- **Missing required sections** — None.
- **Ambiguities/assumptions to resolve** — None outstanding for #466. The access threshold, fixed ID, warning and acceptance ownership are approved. Restricted topics remain deferred.
- **Validation strategy gaps** — None identified for the revised scope. Hosted evidence is due during delivery.
- **Traceability readiness** — The scope headings, acceptance criteria and validation categories provide direct references.
- **Pass/Fail: ready for checklist authoring** — Pass. Collaborative approval and final conformance review recorded December 15, 2026.
