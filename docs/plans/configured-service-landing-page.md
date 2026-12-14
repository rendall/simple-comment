# Configured-service landing page

**Status** · Proposed for collaborative review · December 15, 2026

**Decision** · [#466, agreed product direction of December 14](https://github.com/rendall/simple-comment/issues/466)

**Inspected baseline** · [master at fb27cb6](https://github.com/rendall/simple-comment/tree/fb27cb60473d414f7a4bd3bc04be13f4b2b24344) · [Plan conventions](../norms/plan.md)

## Goal

Give every configured Simple Comment installation the same small administrative entrance at its server address. Preserve the standalone first deployment and the widget used by client websites.

## Intent

After publishing the settings, the installer opens their server site and signs in with the owner account they chose. They can post a test comment, reload the page to see it again, and copy the HTML for their website. They can return to the same private discussion after an upgrade. Only authorized operators can see or add test comments.

Someone who arrives at the server address can identify the service, get help or visit the official website. Visitors participate in ordinary discussions on client websites, including the official demonstration.

## Decisions for collaborative review

1. **Who has access?** Use the existing administrator and owner roles for the home and the shared test discussion. Owner-only access would narrow visibility but prevent administrators from diagnosing the installation.
2. **What does Test prove?** Store test comments in a separate collection in the same database. Share the posting logic and support reading and top-level posting only. Show the latest 20 posts and retain older records. Verify ordinary public commenting separately on an external website.
3. **Which address and instructions?** Sign in on the canonical service origin, guide nonstandard setups separately and change only the final handoff copy in the assistant. Confirm the hosted review responsibilities under [Phase Closeout](#phase-closeout).

## Current behavior and design constraints

- [The launcher](../../scripts/build-netlify.mjs) copies the standalone assistant with zero core settings. A configured production build validates its environment, prepares MongoDB, fetches moderation terms and builds the application. The [root entry](../../src/entry/index.ts) currently mounts a public widget using the page URL or `?topicId`.
- [The auth service](../../src/lib/auth-service.ts) already owns login, logout and verification. [The API client](../../src/apiClient.ts) obtains `{user, exp}` from `GET /verify`, then the role from `GET /user/{id}`. The [server](../../src/lib/backend-utilities.ts) derives owner privilege 3 from the configured ID, even when the stored value is 2.
- [MongodbService](../../src/lib/MongodbService.ts) uses `comments` for topics, direct comment reads, recursive replies, moderation and cascading deletes. Comment IDs can omit earlier ancestors. A guard in `topicGET` alone would leave other paths open. Public posting can also email comment text to notification recipients.

## In Scope

### One root and three destinations

Keep the Simple Comment logo, name, existing colors, local typography and restrained form styling. Give the service a short identifying line such as “Your comment service.” Retain visible keyboard focus, form labels, accessible errors and a layout that fits narrow screens.

| State                           | What the visitor sees                                                                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checking session                | Neutral progress with help available. No login flash, private text or discussion requests.                                                                                  |
| Signed out                      | Username, password, **Sign in**, documentation and the official website. Invalid credentials give a clear retry message without repeating the password.                     |
| Signed in without access        | Explain who can sign in and offer **Sign out** to switch accounts.                                                                                                          |
| Authorized                      | **Test your installation**, **Connect your website**, **Help and documentation**, and **Sign out**. Give a first-time owner the short sign-in, test, then connect sequence. |
| Verification or service failure | A readable error, retry and recovery links. Avoid presenting a failed check as a successful logout or an empty discussion.                                                  |

Omit registration, guest sign-in and public commenting from the entrance. Use simple in-page destinations with a way back home. A fragment such as `#test` allows a reload to restore Test after fresh verification. Ignore URL-supplied topic and account IDs. Test stays available permanently. Link to [the official client](https://simple-comment-org.netlify.app/) until `https://simplecomment.org/` has working DNS and HTTPS. The server at `simple-comment.netlify.app` runs the same page as every other installation.

### Access by operation

Use the existing administrator capability for service-wide tasks. Moderators retain their public discussion duties. Anyone may download the static interface. Its visibility rules guide navigation. Only the server can authorize access to private data.

| Operation                                                                     | Signed out  | Guest, ordinary user (0) or moderator (1) | Administrator (2) or owner (3)  |
| ----------------------------------------------------------------------------- | ----------- | ----------------------------------------- | ------------------------------- |
| Identify service, reach help or official site                                 | Yes         | Yes                                       | Yes                             |
| Enter the service home and retrieve the public embed instructions there       | Sign in     | Denied                                    | Yes                             |
| Read or post to the private test discussion                                   | 401         | 403                                       | Yes, after a fresh server check |
| Reply to a test comment, edit, delete, hold, approve or manage the test topic | Unavailable | Unavailable                               | Unavailable                     |
| Sign out of the current session                                               | —           | Yes                                       | Yes                             |

The snippet contains public asset URLs and requires no private configuration lookup. Missing, invalid, expired or deleted-account sessions confer no access. The role table applies to valid requests on the service origin.

### Session ownership and cleanup

- Mount one `createAuthService` with an in-memory implementation of its persistence interface and no `initialUser`. Use `init()`, manual login via `POST /auth`, the normal verification sequence, `DELETE /auth` and `destroy()`. Ignore stored profiles and guest credentials. Leave first-login owner creation to `authPOST`. Preserve the active HttpOnly cookie and its logout scope in both modes. A partitioned session on an unrelated client website is independent of the service tab.
- Treat a 401 from `/verify` as signed out. Require a valid, unexpired claim and a successful, fresh profile response for that identity. `getSelf` currently casts the body without checking success, and profiles can be public. Check status, shape, matching ID and effective role before showing the home. Handle a verified guest denied profile access as unauthorized. Expose expiry through a narrow hook in the existing `verifySelf` sequence. Keep `/verify` unchanged and prevent caching of authenticated profile responses in `src/functions/user.ts`.
- Use the existing configured API base only on the service origin. If an alias differs from the canonical HTTPS API origin, direct the visitor to the canonical service before collecting credentials. Keep relative API paths for local development and same-origin proxies. Never take the sign-in destination from a query parameter or client-site input.
- On sign-out, expiry, a changed identity or role, or a protected 401/403, immediately clear private views, drafts and pending UI state. Invalidate outstanding operations using the auth service's operation ownership and the existing [viewer revision](../../src/components/SimpleComment.svelte) pattern. Ignore late responses, including an old read arriving after a post. If logout fails, keep content hidden and offer retry.
- Schedule against the verified `exp` in seconds, rechecking in bounded intervals for long sessions. Clear protected content before history caching and reverify on restoration or return to the tab. Signal account changes to other open service tabs without sending personal data. A revoked role takes effect on the next protected request. Live revocation push is outside this phase.

### One private discussion in the configured database

Add `src/functions/test-discussion.ts` through the existing [Functions build](../../webpack.netlify.functions.cjs). Keep the two operations within the [database service interface](../../src/lib/AbstractDbService.ts) and `MongodbService`. Store its comments in a dedicated `testComments` collection in the configured database. The discussion has a fixed, server-owned logical root. Tell operators that other administrators can read saved test posts and to use harmless sample text. The first read returns an empty thread without writing. Only the server chooses the parent, author and collection.

| Operation                                  | Contract                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /.netlify/functions/test-discussion`  | Return 200 with the fixed discussion ID and up to 20 recent comments, newest first. Show an empty list on a fresh install.                                                      |
| `POST /.netlify/functions/test-discussion` | Accept only JSON `{text}`. Return 201 and the saved comment after an acknowledged insert. Reject blank or malformed input (400), oversize text (413) and duplicate posts (409). |
| Other paths and methods                    | Reject unsupported subpaths and operations with 404 or 405. A preflight returns no private data or cross-origin grant.                                                          |

**Authorize every request.**

- Require the active session cookie in the selected mode. Use `getCookieToken` and the existing token verification path. Return 401 for a missing, duplicate, malformed or expired cookie, or an inactive account. Keep Bearer behavior on existing routes. A Bearer token alone cannot open the private resource.
- Resolve the current account using `findActiveUser` on the primary and require `getUserRole(actor).isAdmin` before any test access. Return 403 for guests and all other active accounts below administrator. Neither a client-provided role nor public-read or first-visit policy can grant access. Apply this guard inside both service operations.
- Restrict the Function to the service origin. `getCookieWriteError` also trusts `ALLOW_ORIGIN` clients. Retain it and require same-origin evidence for private requests, including reads. Accept the browser’s `Sec-Fetch-Site: same-origin` or a matching Origin or Referer when that header is absent. Reject missing or contradictory evidence and foreign widget origins with 403. Account for the local Vite proxy rewriting the target host. Treat these checks as additional browser protections. Always verify identity and role independently. Grant no cross-origin access. Check actual Function responses alongside [the static headers](../../src/static/_headers).
- Document the narrow contract and failures in [OpenAPI](../../src/schema/simple-comment-openapi3.json) and [the API guide](../API.md). Return `Cache-Control: private, no-store` on private responses, including failures. Keep responses and logs free of credentials, raw driver errors and stack traces.

**Share posting behavior.** Extract the posting rules and acknowledged insert from `MongodbService.commentPOST` into an internal helper taking the server-selected collection and resolved actor. Share posting policy, length and duplicate checks, IDs, timestamps and publication rules. Public parent validation, notifications and public return shapes stay in the public path. Private comments never trigger notifications. Return only the ID, fixed parent, text, date and minimal author identity. Render text safely and keep it out of logs and browser storage.

The first insert creates the collection under the existing database-scoped account. Use MongoDB’s `_id` to break timestamp ties without exposing it. There is no separate root to race to create, migration, extra deployment step or new required setup index.

**Tradeoff.** A separate collection costs one additional storage location. A shared visibility flag would require consistent filtering in every public traversal, mutation, notification and future query. Isolation keeps public queries simple. The private test proves authenticated storage and retrieval. A separate client-site check proves public topic creation and embedding.

### Frontend and build boundary

- Replace the [root HTML](../../src/entry/index.html), demo metadata and showcase initialization with a small Svelte service-home entry. Build the service home as the distinct `index` entry in the existing Vite command. Keep administrative UI, styles, private transport and navigation in a dedicated source directory outside the widget import graph.
- Use a focused test composer and list. The [widget entry](../../src/simple-comment.ts) auto-mounts, `SimpleComment.svelte` creates its own auth service, `DiscussionDisplay.svelte` can create public topics and `CommentInput.svelte` includes public login choices. Reuse the underlying services and presentational primitives. Load test data only when an authorized operator opens Test.
- Accept creation only for a valid 201 comment with the expected parent and author. Keep the draft on invalid responses or uncertain saves while the same operator is authorized. Tell the operator to check the thread before retrying an uncertain submission. Reuse #432's narrow response checks where available. A successful reload must read the stored comment again.
- Preserve the [custom config selector](../../vite.config.ts), [default Vite entries](../../vite.default.config.ts), icebreakers, fonts, deferred Markdown and public asset paths. Avoid colliding with the existing `/css/index.css`. Shared chunks may contain common dependencies only. Measure new requests caused by chunk splitting. Keep credentials and private records out of all generated assets and source maps.
- Keep [the assistant](../../src/deployment-pages/installation-assistant/index.html) independently usable through a plain static server. Limit its change to directing owners to **Sign in** and **Test your installation** in the final paragraph. Preserve settings, session recommendations, embed and copy behavior. With zero core settings, the launcher must still publish only assistant assets and zero Functions, including after a configured build. Preserve the existing failure path for incomplete settings.

### Connect, help and release coordination

**Connect (#470, #385, #448).** The merged assistant already generates an absolute API address. Supersede #448’s earlier relative demo default. Derive the embed from the HTTPS origin of a standard `SIMPLE_COMMENT_API_URL` ending in `/.netlify/functions`. Match [the assistant snippet](../../src/deployment-pages/installation-assistant/assistant.js) exactly, with the remote `/css/simple-comment-style.css`, `#simple-comment` and module `/js/simple-comment.js`. Put the stylesheet in the client’s head, the container where comments belong and the script after it. Provide copy and manual selection. For a relative base, localhost, a preview or nonstandard routing, explain the required production setup before offering a remote snippet.

**Client configuration (#387, #388, #448).** Link to guidance on exact trusted origins, session mode and page patterns for full referrers. Preserve existing origins and keys. No automatic wildcard or routine rotation. A deliberate [cookie-mode migration](../MAINTENANCE.md#change-or-roll-back-the-cookie-mode) requires key rotation and signing in again. Copying the snippet cannot confirm a connection.

**Help (#447, #435).** Make recovery links usable when signed out or when the API fails. Use version-matched static help when shipped. Until then link to tested revision-pinned installation, configuration and troubleshooting pages. Avoid dead `/help/` links and fresh setup on a working service. Keep one canonical set of instructions.

**Installation (#445, #400).** The December 14 decision replaces the demo-at-root directions in [Installation Vision §§9.6–11](../INSTALLATION_VISION.md#96-successful-deployment). Align README, the vision, [hosted](../INSTALLATION.md) and [local](../INSTALLATION_LOCAL.md) guides and the assistant handoff. Preserve official demo links. The PM should reconcile older demo checkpoints in #400, #435, #447 and #448.

**Database and errors (#386, #432).** [Automatic production preparation](https://github.com/rendall/simple-comment/pull/442) has landed. Reuse the hosted rehearsal. Coordinate the shared `commentPOST` extraction and response checks with #432. Keep wider runtime error handling there. Private failures must be safe even if #432 lands later.

## Out of Scope

Marketing content, official-host detection, public demo variants, completion flags, dismissal storage, onboarding state, directory gating, server-side rendering and a new router. Defer account management, role assignment, site-wide moderation, settings editing, status APIs, searchable help, interactive API docs and the single-script embed to their own work (#241, #275, #285, #449, #483). Preserve existing public discussions and their IDs under current policies. Never repurpose old demo records as private test data.

## Acceptance Criteria

1. A clean deployment still opens the assistant. One configured deployment opens the service entrance. The default root never mounts a public discussion, even with `?topicId`. Desktop and mobile show the intended loading, sign-in, denied, retry and signed-in states.
2. Owner and administrator can sign in, use all three destinations and sign out. A valid lower-privilege account can leave the denied state safely. An unverifiable profile cannot open the home. Account transitions clear private material and invalidate outstanding results.
3. An operator can post and find the same ID in a freshly fetched test discussion after a hard reload and a subsequent deployment. Unauthorized API calls cannot disclose or change private records. Public discussions and notifications continue to work.
4. Connect supplies the correct installation-specific embed for a supported production setup. Its HTML loads the service's assets and sends requests to that API. A real external page can create a discussion, post, reload and reply. The official website consumes the same widget as other clients.
5. The configured build honors custom Vite inputs, the widget stays within its current budgets, and help and recovery are usable independently of API availability.

## Validation Strategy

- **Unit and parity tests.** Cover role decisions, claim and profile validation, expiry, stale operations, the 20-post limit and ordering. The generated snippet must match the assistant for the same production address. Local and preview hosts must never be silently promoted. Compare handler results with OpenAPI and preserve public response contracts.
- **Server and contract tests.** Exercise actual Function handlers and disposable MongoDB with anonymous, guest, user, moderator, administrator and owner sessions. Cover malformed, expired or duplicate cookies, Bearer alone, deleted accounts, role downgrade, missing or conflicting provenance, an allowed client origin and an untrusted origin. Check exact success and denial statuses, redacted errors, cache headers, empty first read, concurrent first posts, duplicate handling and the persisted records. Verify that disabled privileged operations are rejected even for the owner.
- **Public-path isolation.** Seed distinct private and public sentinels. Check public topic enumeration, single topic, direct comment and nested reads. Attempt public creation against the same target, reply, edit, delete, approve, hold, topic update and cascading topic deletion. Compare private records before and after each denied or unrelated operation. Assert zero private data in responses and zero test notifications. Include identical ID fixtures in the two collections to prove separation. Run the existing public moderation and session regressions.
- **Browser and session tests.** Exercise invalid credentials, owner first login, existing sessions, denied accounts, sign-out failure, expiry while idle, back/forward restoration, another tab changing account, and late reads, posts and verification results. Check that private content disappears and stays cleared. Exercise a failed save, HTML fallback, malformed success and recovery. Confirm a fresh reload fetches the same saved comment ID. Test the local proxy and a canonical domain with an alias. Check both cookie modes with representative desktop and narrow mobile layouts, keyboard navigation and readable errors.
- **Build and regression tests.** Exercise configured → zero settings → configured using the real launcher and inspect the outputs. Use distinctive dummy secrets to check generated assets for leaks. Run the assistant tests and custom config example. [The smoke script](../../scripts/smoke-frontend-embed.sh) and several [Cypress tests](../../cypress/e2e/generic/) currently treat `/` as a widget host. Move those expectations to a test-only widget host that preserves topic selection, retain real auto-mount coverage, and assert the entrance at `/`. Keep [artifact checks](../../scripts/validate-frontend-artifacts.sh) accurate. Run `yarn run ci:local` on pinned Node and the affected browser tests.
- **Performance and integration.** Compare matched production builds before and after with `yarn run perf:assets dist --check-budget` and the [performance policy](../PERFORMANCE_POLICY.md). Inspect initial and deferred modules, stylesheet requests and source maps for admin or assistant code. Compare browser startup when shared chunking changes. On a fresh nested HTTPS client, verify the CSS, fonts, lazy Markdown, API destination, topic creation, guest and owner posting, reply, reload and logout. Include same-site and partitioned arrangements with #388. Recheck prior public discussion access and verify the official client loads the ordinary service assets and API.

## Phase Closeout

The implementation PR records the tested commit, browser versions, cookie modes, sanitized request results, asset comparison and maintainer review. The engineer and maintainer share the disposable Netlify and Atlas rehearsal with #386, #388 and #400. Record deployment IDs and match public and private comment IDs to separate collections in the same database. Keep credentials and private text out of evidence. The maintainer verifies the official client and the default server landing after the matching production deployment through a read-only check.

Keep both documents active until hosted verification and maintainer review are recorded or explicitly deferred by the maintainer. If production verification follows merge, leave closeout open with the owner and evidence above. Then archive both records together under `docs/archive/` and repair references. The wider help library, advanced Connect workflows and extended browser matrix continue independently.

## Conformance QC

- **Intent clarity issues** — None identified. The installer signs in, tests privately and connects a website.
- **Missing required sections** — None.
- **Ambiguities/assumptions to resolve** — The three [review decisions](#decisions-for-collaborative-review) await maintainer and PM review.
- **Validation strategy gaps** — The plan assigns local, hosted and production evidence. Those checks belong to implementation.
- **Traceability readiness** — Scope headings, the operation matrix, acceptance criteria and validation strategy provide directly citable statements.
- **Pass/Fail: ready for checklist authoring** — Fail (collaborative approval pending). Repeat QC once the maintainer and PM confirm intent, scope, acceptance and open decisions.
