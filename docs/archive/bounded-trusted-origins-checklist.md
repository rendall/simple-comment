# Trusted embed origins and automatic discussion creation — implementation checklist

Source plan: [Bounded trusted origins](bounded-trusted-origins.md) · [Approved scope at ce485b1](https://github.com/rendall/simple-comment/blob/ce485b1d4ac05f3992e12f8802acd8f9c78848b3/docs/plans/bounded-trusted-origins.md) · [#494](https://github.com/rendall/simple-comment/issues/494)

**Plan approved December 15, 2026. Checklist [1a6e64b](https://github.com/rendall/simple-comment/commit/1a6e64bc3e79713588ddd29aecd91694c2a1713c) approved for implementation by the maintainer on December 15, 2026.** The maintainer explicitly requested evidence for a defined, empty `ALLOW_ORIGIN` from validation through deployment. [Approval record](https://github.com/rendall/simple-comment/commit/a8615d8bdbb7c260e96f0db1e1b41930a051fb93).

**Accepted and archived December 15, 2026.** See [hosted evidence](https://github.com/rendall/simple-comment/pull/504#issuecomment-7749723094) and [phase closeout](#phase-closeout).

## Scope and execution

- Implement the plan’s origin, participation and optional page rules together. Preserve authentication, cookie modes, stored data, existing discussions and installer defaults. No policy UI, compatibility syntax, deployment infrastructure or live configuration edits. Leave #485 and #495 independent.
- Acceptance requires the plan’s five criteria, including a redacted review of actual grants, working nested discussions, safe denials, browser evidence and passing CI within existing budgets. Use the approved [validation strategy](bounded-trusted-origins.md#validation-strategy).
- Follow [implementation conventions](../norms/implementation.md) on `support-bounded-origins`. Capture the clean baseline first. Link revision-specific evidence to the separate #494 PR after local CI. For each behavior change, reproduce the failing case, include its focused tests in the same commit, then check regressions. Commit one checked item at a time in the order below. Record tested SHA, commands, results and unresolved evidence without secrets. T items verify outcomes across the completed changes.

## Configuration baseline

- [x] T01 `[review]` Inventory effective origin grants and creation limits with the maintainer before changing their interpretation. Compare the project API and `simplecomment.org` demo by context. Record a redacted current/proposed table of exact clients, creation-only patterns, newly meaningful wildcards and effective creation rights. Identify any missing evidence or grant change explicitly. Never infer live values from examples or copy a creation-only host into trust.
  - Trace
    - “Before replacing the mixed syntax, inventory the actual project and official demo settings with the maintainer.” (Configuration review and rollout)

## Grant inventory (T01)

| Context | Evidence before #494 | Proposed interpretation |
| --- | --- | --- |
| Local example | Exact localhost plus redundant all-page glob | Same exact client. Omit optional list. |
| Installer | Exact server and client origins only | Keep exact output. Check that creation on nested pages is intended. |
| [#495 pilot](https://github.com/rendall/simple-comment/issues/495#issuecomment-7746612063) | PR and branch primary hosts listed exactly. Permalinks recognized their own origin. Nested creation returned 403. | Defined empty list for the isolated same-origin check. No wildcard or production client added. Verify in [T10 handoff](https://github.com/rendall/simple-comment/issues/495#issuecomment-7748243872). |
| Production API and official demo | Maintainer supplied six entries on December 15. Four exact HTTPS clients (including the server itself) and two equivalent forms of one page-only glob. No bare hostname wildcard or global star. | Retain the same four exact clients. Remove both path entries. Leave the optional page list absent. The maintainer confirmed unrestricted first visits on authorized sites. Full nested referrers previously outside the glob now qualify intentionally. No additional origin gains session access. |

The initial inventory preceded the isolated implementation. The maintainer supplied live values during validation. A local replay through the built verify handler gave exactly four credentialed origins with both lists. Sibling hosts, lookalikes and page patterns were denied. No production settings changed. The production list cleanup remains a deployment step.

## Automatic creation

- [x] C01 `[backend]` Expose `TOPIC_CREATION_ALLOWED_PAGES` in `src/lib/env.ts` (`BackendEnv`, `getBackendEnv`). Preserve the distinction between absent and empty for both variables. A missing required `ALLOW_ORIGIN` remains an error. Verify with isolated environment cases and T02.
  - Depends on T01.
  - Trace
    - “Optional backend setting. Omit for all authorized origins.” (Operator contract)
- [x] C02 `[backend]` Define the optional page check alongside `isAllowedReferer` in `src/lib/backend-utilities.ts` using explicit normalized patterns. Cover omitted, empty, whitespace, malformed, mixed invalid, host-only and path lists in `src/tests/backend/utilities.test.ts`. A root or origin-only referrer cannot satisfy a path rule, even `/**`. Verify in T03.
  - Depends on C01.
  - Trace
    - “Require a non-root path for path rules.” (First-visit decisions)
- [x] C03 `[backend]` Replace mixed-list creation checks in `src/functions/topic.ts` (`handler`) and `src/lib/MongodbService.ts` (`topicPOST`) with the approved first-visit decision. Pass validated header evidence separately from `NewTopic` in `src/lib/simple-comment-types.ts`. Remove the implicit `getAllowedOrigins` fallback in `isAllowedReferer`. Require trusted provenance and the optional page check for every non-admin. Reject malformed, repeated or conflicting referrers even without page restrictions. Preserve the existing policy, role checks and cookie guard. Verify in T02 and T03.
  - Depends on C02.
  - Trace
    - “Never accept trust or a referrer from the request body or persist request evidence.” (First-visit decisions)
    - “When `TOPIC_CREATION_ALLOWED_PAGES` is absent, trusted evidence alone suffices.” (First-visit decisions)

## Browser trust

- [x] C04 `[backend]` Implement a pure configured-origin matcher in `src/lib/backend-utilities.ts`. Apply the plan’s canonical exact and two single-label forms. Declare locked `tldts` 6.1.86 directly in `package.json` with only necessary `yarn.lock` changes. Check both names against ICANN and private suffix data only for wildcards. Verify in `src/tests/backend/utilities.test.ts` and T04.
  - Depends on C03 so topic creation no longer consumes the origin list as globs.
  - Trace
    - “Accept exact HTTP(S) origins and two bounded forms without a prefix.” (Trusted origins)
    - “Reject wildcards on public suffixes, under known private suffixes or on unknown suffixes.” (Trusted origins)
- [x] C05 `[backend]` Apply the same matcher in `getRequestProvenance` and `getAllowOriginHeaders` in `src/lib/backend-utilities.ts`. Reuse `readProvenanceHeader` with both header maps. Route `getAllowHeaders` in `src/functions/{auth,gauth,verify,comment,topic,user}.ts` through that decision and remove unconditional credentials. Explicit matches echo the validated origin with credentials. Other valid origins get public `*` only if configured. Preserve same-origin and local proxy evidence, Origin priority and strict absent-Origin fallback. Verify in T02–T05.
  - Depends on C04.
  - Trace
    - “In mixed lists an explicit match wins regardless of order” (Browser requests and authorization)
    - “Use one pure matcher” (Trusted origins)
- [x] C06 `[backend]` Merge `Vary: Origin` through `getAllowOriginHeaders` and `addHeaders` in `src/lib/backend-utilities.ts` for all outcomes. Preserve unrelated fields and `Vary: *` without case-duplicate tokens. Verify in T04.
  - Depends on C05.
  - Trace
    - “Merge `Origin` into `Vary` case-insensitively on allowed, denied and absent-Origin responses.” (Browser requests and authorization)
- [x] C07 `[backend]` Handle valid preflight before the credential guard in `src/functions/verify.ts` (`handler`). Preserve path checks, route limits, signed-out GET 401 and no-store behavior. Verify in T04 and T07.
  - Depends on C06.
  - Trace
    - “Handle valid `OPTIONS /verify` before the missing-credential rejection.” (Browser requests and authorization)

## Operator experience

- [x] C08 `[backend]` Return distinct safe creation-denial messages from `src/lib/MongodbService.ts` (`topicPOST`) using `src/lib/messages.ts`. Keep the approved status codes and omit raw referrers and configured lists. Verify in T03.
  - Depends on C03.
  - Trace
    - “Distinguish invalid origin, page restriction and disabled creation without exposing full referrers or configured lists.” (Configuration review and rollout)
- [x] C09 `[widget]` Correct `errorStateHandler` in `src/components/DiscussionDisplay.svelte` so page restrictions and disabled first visits never prompt users to broaden trust. Verify all three denials in T06 and measure in T08.
  - Depends on C08.
  - Trace
    - “Operators receive consistent examples and diagnostics.” (Acceptance criteria)
- [x] C10 `[installation]` Align `example.env`, `docs/INSTALLATION_LOCAL.md` and `docs/DEVELOPMENT.md` with the single local origin. Correct the obsolete glob guidance in `src/deployment-pages/installation-assistant/settings.js` (`normalizeOrigin`). Preserve exact-only `deploymentSettings` output and the welcome build. Verify in T02 and T06.
  - Depends on C03.
  - Trace
    - “replace `http://localhost:5000,localhost:5000/**` with `http://localhost:5000`” (Configuration review and rollout)
- [x] C11 `[docs]` Document the three settings and the pre-1.0 transition in `docs/CONFIGURATION.md`, `docs/POLICY.md`, `docs/INSTALLATION_SECURITY.md` and `docs/TROUBLESHOOTING.md`. Cover explicit versus global grants, exact-only Netlify hosts, delegated code, equivalent page spellings, referrer limitations and cookie modes. Explain the T01 review process without publishing live settings. Verify in T06.
  - Depends on C05, C09 and C10.
  - Trace
    - “Explain conditional Referer requirements, wildcard risks, the breaking change and cookie limitations.” (Configuration review and rollout)
- [x] C12 `[contract]` Align `docs/API.md` and `src/schema/simple-comment-openapi3.json` with actual CORS, provenance and `POST /topic` decisions, including conditional Referer, administrator exceptions and error statuses. Verify in T06.
  - Depends on C07 and C08.
  - Trace
    - “Verify installer output, environment fixtures, diagnostics and API/schema parity.” (Validation strategy)

## Validation and release evidence

- [x] T02 `[environment]` Verify the environment and build rows of the empty-origin contract below using `src/tests/backend/setup-env.contract.test.ts`, `scripts/build-netlify.test.mjs` and a fresh configured build with real Functions. Distinguish launcher fixtures from runtime proof.
  - Evidence — Node 24.23.0. Empty ALLOW_ORIGIN and relative API with disposable settings passed 10 environment checks and 8 bootstrap tests. All 41 launcher/assistant checks passed, including both preview contexts and the welcome case. Built production Functions and widget with the empty key. Hosted proof is recorded in T10.
  - Depends on C05 and C10.
  - Trace
    - “The API still recognizes same-origin requests.” (Operator contract)
    - “explicit verification of a defined, empty `ALLOW_ORIGIN` through validation and deployment” (Conformance review)
- [x] T03 `[topics]` Verify `POST /topic` and persistence with `src/tests/backend/{MongodbService,policyEnforcement,utilities}.test.ts` and handler cases. Exercise first visits on/off, anonymous, guest, member, Bearer and administrator callers, fresh root/nested pages, omitted/invalid/restrictive lists, missing/duplicate/conflicting evidence, body spoofing and a matching page on an untrusted site. Confirm 401/403 distinctions, safe messages, no denied inserts, explicit IDs and unchanged existing discussions.
  - Evidence — On [a8bc86a](https://github.com/rendall/simple-comment/commit/a8bc86ae7bec7ebc095b18fd04a383cb66f1382b), the handler and MongoDB service suites cover 201 inserts with explicit IDs, no persisted evidence, empty external trust, malformed and conflicting inputs, page denials with no inserts, disabled 401/403 and administrator cookie/Bearer behavior. The focused service and topic run passed 140 tests. MongoDB 7.0.24 was used locally because 8.2.1 could not initialize its CPU topology in this sandbox.
  - Depends on C08 and C05.
  - Trace
    - “Page rules only narrow creation.” (Acceptance criteria)
    - “Include fresh and existing topics, explicit IDs, disabled creation and a matching page on an unauthorized host.” (Validation strategy)
- [x] T04 `[CORS]` Verify matcher and six handler responses for exact and wildcard siblings, bounded prefixes, apex, empty/deeper labels, lookalikes, scheme/port, malformed inputs, private/public/unknown suffixes, exact-only hosts, duplicate versus mirrored headers and both mixed-star orders. Compare preflight, success, 401 and 403 grants and cache headers in both allowed/denied request orders, including absent Origin.
  - Evidence — The 275-test focused run included all six handler preflights, cache ordering, header mirrors and duplicates, global and explicit precedence and the hostname matrix. The verify OPTIONS case failed with 401 before the fix and passed with 200 afterward while GET stayed 401.
  - Depends on C07.
  - Trace
    - “Check OPTIONS, success, 401 and 403 responses and cache behavior in both origin orders.” (Validation strategy)
- [x] T05 `[security]` Verify `src/tests/backend/{session-cookie-origin,cookie-write-origin,policyEnforcement}.test.ts` for both cookie modes. Exercise login, guest issuance/replacement, logout, post/edit/delete and moderation, cookie precedence, Bearer-only permissions, the token-only guest exception and same-origin proxy. Confirm rejected sessions and writes have no side effects.
  - Evidence — Both session modes passed the session and cookie-write suites. Untrusted siblings were denied on every write route with no service call. Existing authorization, token-only, role and moderation cases remain covered. The browser check below also exercised a disallowed sibling with a live cookie.
  - Depends on C05.
  - Trace
    - “Verify denied writes leave storage and cookies unchanged.” (Validation strategy)
- [x] T06 `[parity]` Compare installer output from `node --test scripts/installation-assistant.test.mjs`, local examples, observed widget denials and API/schema descriptions with the documented defaults and T03–T04 results. Confirm page errors never recommend expanding session trust.
  - Evidence — The 41 launcher and assistant checks and 14 discussion component tests passed. Verified local example and exact-only installer output, parsed OpenAPI JSON and compared POST /topic requirements and 401/403 responses with the handler cases. The new diagnostic checks failed before updating the widget.
  - Depends on C11, C12, T03 and T04.
  - Trace
    - “Verify installer output, environment fixtures, diagnostics and API/schema parity.” (Validation strategy)
- [x] T07 `[browser]` Rehearse the production widget and real Functions on controlled HTTPS origins with disposable storage in both cookie modes. Record browser, tested revision, preflight, readable signed-out 401, sign-in, nested creation, comment/reply IDs after reload and logout. Confirm restricted and untrusted failures in storage as well as the browser.
  - Evidence — Chromium 158.0.8127.0, local HTTPS adapter, compiled Functions and production widget at a8bc86a. Signed-out own root and nested pages returned 201 with an empty list. Restricting to /blog/** gave 403 and 201 respectively. Both Strict and Partitioned runs showed a readable 401, auth preflight 200, login, post and reply 201, persisted parent links after reload, logout 202 and cookie removal. Strict parent/reply IDs were https-a-preview-examp_ipp-4rms-c29kr and ipp-4rms-c29kr_vii-4rms-c29kr. Partitioned IDs were https-a-preview-examp_o98-4rmv-c29kr and o98-4rmv-c29kr_r0z-4rmw-c29kr. Each disallowed sibling sent the active cookie on guest replacement and comment POST. Both returned 403 without a grant. Session unchanged, no extra comment. A separate denied topic POST left no record. These are local results only.
  - Depends on T02–T05.
  - Trace
    - “Verify denials independently of browser CORS errors.” (Validation strategy)
- [x] T08 `[performance]` Compare matching master and candidate production builds using `yarn run perf:assets dist --check-budget` and browser request traces. Record widget transfer and request deltas, backend bundle cost and diagnostic copy impact. Confirm no suffix data in widget assets, extra widget request or raised budget.
  - Evidence — Matched relative-API builds on Node 24.23.0, master 58e1336 versus a8bc86a. Initial JS/CSS went from 221,446 to 221,164 raw bytes and 70,939 to 70,796 gzip. Combined gzip went from 113,102 to 112,959. Chromium requested one initial widget script on both builds. CSS and deferred Markdown were byte-identical. No suffix modules in the widget source map. Six compiled Functions totaled 6,277,342 versus 6,892,744 raw bytes (+615,402 across the six files). Existing budgets passed.
  - Depends on C09 and T07.
  - Trace
    - “Keep suffix data out of widget assets and budgets unchanged.” (Validation strategy)
- [x] T09 `[CI]` Run `yarn run ci:local` on the pinned toolchain for the final candidate. Record the tested revision, results and any concrete blocker. Repeat affected checks after changes.
  - Evidence — The full yarn run ci:local passed on a8bc86a using Node 24.23.0, Yarn 1.22.22 and four CPUs. All 51 build, 10 environment, 1,190 backend, 284 frontend unit and 75 component checks passed. Earlier workers received SIGKILL and two unrelated array-ID checks failed in a separate run. Both passed in isolation on master and candidate, then in the complete run. The sandbox required a process-only loopback interface fallback and MongoDB 7.0.24 with Unix sockets disabled. No project test or budget was relaxed.
  - Depends on T06 and T08.
  - Trace
    - “The engineer records evidence against the tested revision in a separate PR.” (Closeout)
    - “Revision-linked tests, browser evidence and local CI pass within existing performance budgets.” (Acceptance criteria)
- [x] T10 `[hosted]` Confirm the deployed candidate row below against a revision containing the shared rules. Link the result or a specific outstanding hosted check and its owner in the separate #494 PR. Keep this item open until verified or explicitly dispositioned by the maintainer.
  - **Accepted by the maintainer on December 15, 2026.** [Hosted report on PR #504](https://github.com/rendall/simple-comment/pull/504#issuecomment-7749723094) · [#495 acceptance matrix](https://github.com/rendall/simple-comment/issues/495#issuecomment-7746612063) · [Tested revision 5f81077](https://github.com/rendall/simple-comment/commit/5f8107784f27a4fab8f31efd7274d9460e2cb62a).
  - Chrome 159 loaded the deployed widget on fresh browser-local test pages. The [branch deploy](https://app.netlify.com/projects/simple-comment/deploys/6b21a99d6487675ed56dc149) and [PR preview](https://app.netlify.com/projects/simple-comment/deploys/6b21aa94611b6addfc09b81e) used their own relative API, a defined empty origin list and no page restriction. Both skipped database preparation. On both primary and immutable URLs, signed-out root and nested creation returned 201, then 200 on readback. This supersedes the earlier nested-page 403.
  - The [restricted branch](https://app.netlify.com/projects/simple-comment/deploys/6b21ab3468b6f0693e12eb88) denied the root and allowed the matching nested page. The unlisted sibling received no CORS grant. Each denied creation returned 403 followed by 404 on readback. An explicitly authorized client could read the signed-out 401. The temporary restriction was removed.
  - Guest sign-in, post, reply, reload, sign-out and persistence across deploys passed. The linked report records the saved IDs and parent relation. Disabled first visits are covered by T03.
  - Depends on T09. Use the #495 engineer’s nonproduction deployment evidence where applicable.
  - Trace
    - “explicit verification of a defined, empty `ALLOW_ORIGIN` through validation and deployment” (Conformance review)
    - “The engineer records evidence against the tested revision in a separate PR.” (Closeout)

## Empty-origin deployment contract for T02 and T10

Use `ALLOW_ORIGIN=` and `SIMPLE_COMMENT_API_URL=/.netlify/functions` with otherwise complete disposable settings. Omit `TOPIC_CREATION_ALLOWED_PAGES` for the baseline.

| Boundary | Required evidence |
| --- | --- |
| Environment | Compare missing and explicitly empty keys in `getBackendEnv` using otherwise identical inputs independently of Jest defaults. Missing fails. Empty survives fixture setup and `yarn test:environment` without example substitution, and `getAllowedOrigins()` yields no external entries. |
| Build | Exercise `scripts/build-netlify.mjs` for both branch and preview contexts. Confirm an empty key counts as present, configured builds reach the app, no preview database preparation runs and an entirely unconfigured build still serves the assistant. |
| Deployed candidate | On an isolated deployment, confirm the relative client uses its own Functions. Test fresh signed-out root and nested creation with independent IDs and no configured client. Expect 201 for both. Confirm an applicable page restriction still returns 403 on that same origin. An unlisted external site receives no credentialed grant or automatic creation. Do not rely on an administrator session. |

The [#495 rehearsal](https://github.com/rendall/simple-comment/issues/495#issuecomment-7746612063) supplied the hosted results in T10. The local results in T02 and T07 are independent evidence.

## Phase closeout

- [x] G01 `[governance]` Archive the completed plan and checklist together in `docs/archive/` after final acceptance. Preserve approvals, evidence, explicit deferments and links. Repair references and check this item only in the archived copy.
  - **Final acceptance recorded December 15, 2026.** The maintainer accepted the hosted evidence and requested closeout of [PR #504](https://github.com/rendall/simple-comment/pull/504). All 12 implementation items and 10 verification items are complete. No phase requirements remain deferred. The production rollout is a separate operator action.
  - Depends on T01–T10 or explicit maintainer dispositions, confirmed project/demo grant comparison and maintainer acceptance of the security boundaries. Keep both documents active until then.
  - Trace
    - “Archive the plan and checklist together only after final acceptance” (Closeout)

## PR review correction — comma-bearing referrers

The maintainer authorized a narrow correction to [PR #504’s referrer validation](https://github.com/rendall/simple-comment/pull/504#discussion_r4936946240) after the original acceptance. [Runtime fix](https://github.com/rendall/simple-comment/commit/cee2982d1e06646dfd95b0c9b97e3071cfc53ebe) · [Tested revision](https://github.com/rendall/simple-comment/commit/3d2fb3c6df9d23d9592c539bafc9923daa7d7635) · [Configuration guidance](../CONFIGURATION.md#allowed-origins-and-new-discussions).

- **T03 and T05.** Four positive regression cases failed with 403 before the fix. All 289 focused tests across five suites passed afterward. Coverage includes Origin and Referer agreement, trusted Referer fallback, same-origin metadata, malformed authorities, repeated or conflicting headers and apparent joined URLs. The comma-separated configuration syntax is unchanged.
- **T06 and T07.** Local Chromium 158 sent full referrers containing literal commas in the path, query and both. The production widget and compiled Functions over HTTPS returned 201 for all three cases both without restrictions and under a matching blog rule. A path outside that rule returned 403 and left no MongoDB record. Both cookie modes passed the sign-in, reply, persistence, sibling denial and logout checks.
- **T08 and T09.** The initial widget script, stylesheet and deferred Markdown were byte-identical to the previous candidate. Initial JS/CSS remained 70,796 gzip bytes with a single initial script. `yarn run ci:local` passed on Node 24.23.0 and Yarn 1.22.22 with the T09 sandbox setup, including local MongoDB 7.0.24. All 51 build, 10 environment, 1,196 backend, 284 frontend unit and 75 component checks passed, along with lint, formatting, types and asset budgets.

The earlier hosted T10 evidence applies to its recorded revision. These additional comma cases used local HTTPS and disposable storage. No deployment configuration changed.

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Identify changes to effective project and demo grants | T01 | mechanical |
| Authorize first visits using independent page rules | C01, C02, C03 | behavior |
| Apply bounded trust consistently across browser requests | C04, C05, C06, C07 | behavior |
| Explain creation denials without exposing settings | C08, C09 | behavior |
| Align installer examples and published contracts | C10, C11, C12 | mechanical |
| Establish environment and server-side behavior | T02, T03, T04, T05 | behavior |
| Confirm operator guidance matches observed responses | T06 | mechanical |
| Establish browser behavior and delivery cost | T07, T08 | behavior |
| Record final local CI | T09 | mechanical |
| Confirm same-origin behavior on the hosted candidate | T10 | behavior |
| Preserve the accepted record | G01 | mechanical |

## Conformance QC

| Check | Result |
| --- | --- |
| Missing from plan | None identified. The maintainer’s empty-origin verification is explicit in T02 and T10. |
| Extra beyond plan | None. Preview infrastructure and production edits remain excluded. |
| Atomicity fixes needed | None identified. Each item has a separate commit and completion condition. |
| Validation mapping gaps | None identified. Each C item names its T coverage. |
| Pass/Fail for plan goals | **Pass.** Implementation authorized. |
