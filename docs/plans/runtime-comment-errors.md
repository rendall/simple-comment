# Runtime database and comment errors (#432)

Draft for collaborative review. This plan covers the ordinary commenting application. Its product intent comes from [issue #432](https://github.com/rendall/simple-comment/issues/432) and [Installation Vision §§10, 13.4 and 16D](../INSTALLATION_VISION.md).

## Goal

Give readers and site owners a useful explanation when commenting fails. Show a newly posted or edited comment only after receiving the expected saved comment from the service.

## Intent

If someone writes a comment and the site loses its database connection, they can see what went wrong and keep the text they wrote. They can look for the comment and choose whether to try again. A site owner can restore database access and use the site again. Visitors and owners both get safe, readable messages.

## Current behavior and local evidence

The following observations were reproduced on master `f6b3834` using Node 24.23.0. These are baseline observations for the plan.

- With synthetic fetch responses, the real API client accepted the expected 201 create and 200 edit. It also accepted a 200 HTML page on create, a 201 with an empty object, and an edit response containing another comment's ID.
- Two local Svelte component probes reproduced the visible effects. The rendered composer cleared the draft after a simulated successful 200 HTML response. The rendered editor passed a different comment ID to its update callback.
- In a clean production-mode Node process, importing the comment Function with a missing database setting threw `EnvContractError` before a handler could respond. Using the real handler and driver against an unreachable loopback address returned HTTP 500 in 264 ms with a fixture-only 250 ms server-selection timeout. This measures the test connection only.
- With synthetic Mongo write results, the real service returned a test marker in the administrator's create and edit error bodies. The insert catch also wrote the marker to the log. No hosted database or real credential was used.
- A screenshot containing a 502 and an object rendered as text illustrates the poor feedback. Its underlying cause remains unverified.

## In Scope

### Database-dependent requests

Place runtime configuration and service creation inside a boundary that can return a normal Function response. Trace the imports shared by the comment, topic, authentication, user and verification handlers, including backend utilities and session cookies. Keep valid preflight requests and other database-independent responses independent of database availability. Apply the existing origin, cookie, identity and authorization rules. A configuration failure must never broaden allowed origins.

Use the existing MongoDB driver and service. Bound the time spent waiting for database availability, including the first connection and a request after a healthy connection is lost. Aim for a five-second local server-selection budget and record measured elapsed time with reasonable test-runner tolerance. Preserve healthy connection reuse and recovery on the next deliberate request. Handle failed in-flight initialization safely. Add a read-only first-use probe only if real driver tests show it is needed. Avoid a ping on every healthy request, readiness polling, automatic application-level retries of writes or a timeout on unrelated successful work.

Return structured HTTP 503 with a stable, safe database-unavailable identifier and the message “Cannot connect to the database.” when a database-dependent operation establishes that its connection is unavailable. Use the existing response conventions for authentication, permissions, moderation and other known errors. Missing runtime settings, an unknown write result and a browser transport failure each get an appropriate safe response or fallback. Do not infer a stopped database from an arbitrary client error. Give operators local-service or hosted connection guidance where appropriate. Log only the affected operation and a safe category when needed. Inspect the concrete insert and edit paths for both returned and thrown failures, including administrator-facing results.

### Create and edit

Apply narrow checks in the existing comment create and edit paths. Create accepts HTTP 201 and a saved comment. Edit accepts HTTP 200 and a saved comment whose ID equals the requested ID. Use the wire representation in the OpenAPI Comment schema, including the required ID, parent ID, creation timestamp and text fields. Check their runtime types and the viewer-appropriate saved representation. Preserve legitimate moderation fields and optional author information. A generic object, a type assertion, or a status code alone cannot establish success.

The compose and edit views show a visible, accessible error on a rejected or unconfirmed write, keep the entered text, leave the displayed saved comment intact, and allow deliberate retry. Handle discussion-load and login failures with the same safe meaning. For an ambiguous response, tell the user that saving could not be confirmed and that they can check the discussion before retrying. Keep the existing stale-viewer protection. Preserve notification behavior after an acknowledged write.

## Out of Scope

Deployment validation and indexing belong to #387 and #386. The installation assistant, publication and embedding have their own issues. General diagnostics belong to #449. This assignment excludes a new status endpoint, general-purpose response validators, a session or API redesign, an automatic resubmission mechanism and unrelated composer changes under #343.

## Acceptance Criteria

1. A first database-dependent request with MongoDB stopped returns a safe, bounded structured 503. A request can recover after connectivity returns. A healthy warm request uses the existing connection. An outage following healthy use also produces understandable feedback.
2. Missing required settings on a cold Function return a controlled response. Existing valid origin restrictions, authentication, moderation, notification behavior and database-independent responses remain intact.
3. Create and edit accept their respective success statuses with valid saved comments. A held comment visible to its author still renders appropriately. A successful edit updates only its intended comment.
4. Wrong statuses, HTML, empty or malformed bodies, incomplete objects, an edit for a different ID, HTTP errors and transport failures leave the draft or edit intact with visible guidance. The UI emits no success event and applies no saved-comment change on those paths. A deliberate successful retry works. Uncertain outcomes are described accurately.
5. The widget and responses for visitors and administrators, along with captured server and browser logs, exclude sentinel credentials, database addresses, raw driver errors and stacks. Discussion load, login and comment operations display useful, context-appropriate messages.
6. On the shared disposable deployment, an induced runtime outage produces the expected 503 on a real request and guidance in the widget. After access is restored, sign-in works and a comment survives reload. Record the deployed SHA, deploy ID, runtime version and sanitized observations.

## Validation Strategy

- **Contract and component tests.** Drive the real API client with fetch fixtures for both valid operations, author-visible held content, wrong 2xx, HTML, malformed JSON, empty/wrong-shaped JSON, mismatched edit identity, rejected POST/PUT and network rejection. Exercise the Svelte forms through submission. Check draft/edit contents, visible status, emitted event, saved display and deliberate retry. Include discussion-load and sign-in errors and retain the existing auth/viewer tests. Verify the affected OpenAPI routes describe the structured failure and both existing successes.
- **Function and driver integration.** Import each affected Function cold with a representative missing or invalid runtime setting. Exercise the actual request path with valid settings on disposable MongoDB, stop it, measure both cold and warm outage behavior, restore access and repeat a request in the same process. Verify a successful write/read and session across requests. Check allowed-origin and preflight behavior. Inject sentinel write failures using local fixtures for both roles and inspect the response, logs and UI. Separate a confirmed database unavailability from a generic failure on each surface.
- **Non-functional checks.** Run the repository's affected tests, normal CI and existing widget asset budgets on its pinned Node version. Record the outage timings and confirm ordinary healthy requests incur no repeated readiness calls.
- **Hosted rehearsal.** Coordinate a time with #386 and #400 to use their disposable Netlify and Atlas infrastructure. Start with a published healthy service, induce a reversible runtime outage for that service during this rehearsal, then restore it. Record the network response, widget messages and post-recovery sign-in/post/reload. Keep this rehearsal separate from #386's candidate-only failing build, which requires the published service to stay healthy. Hosted verification is pending and independent of local work.

## Review and sequencing

The proposed five-second runtime budget applies to database availability waiting. The disposable driver tests will establish the actual response time and any practical tolerance. The separate build-time process under #386 has its own retry policy. This is a draft for review of outcomes, boundaries, acceptance, and timing. Final conformance QC and checklist authoring follow collaborative plan approval.
