# Trusted embed origins and automatic discussion creation

**Accepted and archived December 15, 2026** · [Approved revision ce485b1](https://github.com/rendall/simple-comment/commit/ce485b1d4ac05f3992e12f8802acd8f9c78848b3) · [#494 scope decision](https://github.com/rendall/simple-comment/issues/494#issuecomment-7732733232) · [Inspected master](https://github.com/rendall/simple-comment/tree/58e13366f72383f9c0a5afcbf9991984a4e79fb0)

## Final acceptance

The maintainer accepted all five criteria and the [hosted #495 evidence](https://github.com/rendall/simple-comment/pull/504#issuecomment-7749723094) for [PR #504](https://github.com/rendall/simple-comment/pull/504) at [5f81077](https://github.com/rendall/simple-comment/commit/5f8107784f27a4fab8f31efd7274d9460e2cb62a). The [completed checklist](bounded-trusted-origins-checklist.md) preserves the approvals, configuration review, local and hosted results, and closeout. No implementation or verification items remain open. No production settings were changed during this phase.

## Goal

Let operators authorize a family of websites they control once. Separate browser trust, permission to start discussions and optional page restrictions in this phase.

## Intent

An operator lists a website once. With the default settings, a visitor can start a discussion on a new article there. The operator can limit new discussions to the blog or reserve creation for administrators. Changing where discussions may start must never give another website access to a visitor’s session.

## In scope

### Operator contract

| Question | Setting | Default and effect |
| --- | --- | --- |
| Which sites may use browser sessions? | `ALLOW_ORIGIN` | Required. The installer supplies exact origins. Operators can add bounded hostname wildcards. The API still recognizes same-origin requests. |
| Who may start discussions? | [`src/policy.json`](../../src/policy.json) → `canFirstVisitCreateTopic` | Existing default `true` allows non-administrators to start discussions subject to the checks below. With `false` only administrators can create them. |
| Which pages may start them automatically? | `TOPIC_CREATION_ALLOWED_PAGES` | Optional backend setting. Omit for all authorized origins. A configured list can only narrow automatic creation. |

A normal installation needs no second list of sites. For example, to include controlled review hosts alongside the main site, use just this origin list.

```dotenv
ALLOW_ORIGIN=https://www.example.com,https://*.preview.example.com
```

To limit automatic creation to articles on the main site, add this optional rule.

```dotenv
TOPIC_CREATION_ALLOWED_PAGES=www.example.com/blog/**
```

With both settings, a matching blog article with sufficient referrer information can start a discussion. Other pages and preview hosts retain their session access and ordinary access to existing discussions. The restriction applies to all non-administrators, including visitors on the server’s own site.

### Trusted origins

Use one pure matcher in [backend utilities](../../src/lib/backend-utilities.ts) for configured CORS and request provenance. Split on commas and trim entries. Accept exact HTTP(S) origins and two bounded forms without a prefix.

- `https://*.preview.example.com` matches exactly one nonempty leftmost DNS label. Exclude the parent, deeper hosts and lookalike suffixes.
- `https://*--review.preview.example.com` requires a nonempty valid label prefix followed by the literal `--review` in that same label. Allow only one leading star and a literal DNS label after the delimiter.
- Require the same scheme and effective port. Use canonical lowercase ASCII origins, including ASCII IDNs, omitted default ports and decimal nondefault ports from 1 to 65535. DNS labels contain 1–63 letters, digits or internal hyphens, with at most 253 hostname characters. Preserve canonical IP literals, localhost, single-label and trailing-dot names as exact-only. Never strip a trailing dot to grant trust.
- Reject `null`, credentials, escapes, paths (even a slash), query, fragment, noncanonical rewrites and ambiguous inputs. Invalid entries confer no grant and never become page patterns. Retain the standalone public CORS special case below.

Require a fixed parent with a registrable domain under a known ICANN suffix. Check both parent and candidate using the already locked `tldts` 6.1.86 as a direct backend dependency with private rules enabled. Require the same registrable domain. Reject wildcards on public suffixes, under known private suffixes or on unknown suffixes. Keep lookups local and off the exact-only path. Operators must control all matched hosts, delegations and code.

**Netlify remains exact-only.** [Deploy names](https://docs.netlify.com/manage/domains/domains-fundamentals/understand-domains/) and [alias syntax](https://cli.netlify.com/commands/deploy/) do not establish exclusive control across tenants, renames and reassignment. The [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat) includes `netlify.app`. Reject both `https://*.netlify.app` and `https://*--example-site.netlify.app`. Use reviewed exact origins or an [operator-controlled subdomain](https://docs.netlify.com/manage/domains/configure-domains/configure-an-automatic-subdomain-for-deploys/). Never entrust privileged sessions to unreviewed preview code.

### Browser requests and authorization

- Reuse the single/multi-value header reader. Count identical Netlify mirrors once. Reject duplicate, combined, conflicting or invalid Origin values before fallback. Preserve valid same-origin evidence, including `Sec-Fetch-Site: same-origin` through the local proxy. Otherwise use Origin first and derive an origin from a single valid HTTP(S) Referer only when Origin is absent. Validate the authority before normalization. Page rules never participate in this decision.
- For auth, gauth, verify, comment, topic and user, return the concrete validated Origin and credentials permission for explicit exact or bounded matches. In mixed lists an explicit match wins regardless of order, replacing master’s global-star priority. For other valid origins a literal `*` permits public CORS only, without credentials permission. It grants no session, write or creation rights. Otherwise omit both grants.
- Merge `Origin` into `Vary` case-insensitively on allowed, denied and absent-Origin responses. Preserve other values and `Vary: *`. Apply the same rules to preflights, successes and errors. Handle valid `OPTIONS /verify` before the missing-credential rejection. Retain the signed-out GET 401, no-store behavior and route method/header limits.
- Enforce server-side authorization independently of CORS. Preserve [#297](https://github.com/rendall/simple-comment/issues/297), [#299](https://github.com/rendall/simple-comment/issues/299), cookie precedence, the token-only guest exception, Bearer-only resource authorization, identity, roles, moderation and both cookie modes.

### First-visit decisions

Derive evidence from request headers in [the topic handler](../../src/functions/topic.ts). Pass the result separately from client-supplied topic data into [`topicPOST`](../../src/lib/MongodbService.ts), which already knows the caller’s role. Never accept trust or a referrer from the request body or persist request evidence.

1. Preserve administrator creation without a page or first-visit check. Cookie-authenticated administrators still pass the existing write guard. With creation disabled, retain 401 for unauthenticated callers and 403 for authenticated non-administrators.
2. With creation enabled, every non-administrator, including an anonymous or Bearer-only caller, needs trusted same-origin or configured origin evidence. Missing evidence, an untrusted source or a conflicting Origin and Referer denies creation with 403. A valid Referer cannot rescue a rejected Origin. Reject malformed or repeated referrers on this path.
3. When `TOPIC_CREATION_ALLOWED_PAGES` is absent, trusted evidence alone suffices. A valid trusted Origin can establish eligibility even if the browser omits Referer or sends only the origin. Nested pages need no extra glob.
4. When present, require a single valid Referer from the authorized source and a matching page rule. Split and trim comma-separated patterns. Reuse existing normalized `isAllowedReferer` glob matching with the new list supplied explicitly. Keep normalization, including removal of scheme, `www.`, query and directory index, confined to this second check. Document equivalent spellings. An empty, whitespace-only or malformed list must fail closed for automatic creation, never fall back to unrestricted creation.
5. An origin-only referrer looks like a visit to `/`. It can satisfy a host-only rule but cannot establish a path, even if a glob could match an empty suffix. Require a non-root path for path rules. Missing or insufficient referrer evidence denies restricted creation. Explain that browsers may withhold paths and that referrers cannot prove identity, page location or the relationship between a page and a topic ID.

Apply these rules only when creating a topic. Preserve explicit IDs and validation, existing discussions, stored data, reads, comments and ordinary account permissions. A page restriction provides no privacy boundary for an existing discussion.

### Configuration review and rollout

**Breaking pre-1.0 change.** Master uses `ALLOW_ORIGIN` both for exact session trust and normalized creation globs. A bare `https://*.preview.example.com` formerly used for creation could now grant sessions. Removing a page pattern without replacing an intended restriction could also open creation across a trusted site.

- Before replacing the mixed syntax, inventory the actual project and official demo settings with the maintainer. Record the intended browser clients and creation restrictions per deployment context, including the API used by `simplecomment.org`. [#495](https://github.com/rendall/simple-comment/issues/495) records the preview’s production API dependency. [`netlify.toml`](../../netlify.toml) contains no live allowlist. Hosted values were unverified at planning time. The [grant inventory](bounded-trusted-origins-checklist.md#grant-inventory-t01) records the completed review. Require a redacted before/after comparison and maintainer confirmation before rollout. Leave production settings untouched without separate approval.
- Retain reviewed exact clients. Remove redundant all-page globs. Move intended page limits to the optional setting and include every intended site when that list is present. Never promote a creation-only host to session trust automatically. If that host lacks authorization, flag the changed behavior for the maintainer. No automatic migration or compatibility syntax.
- In [`example.env`](../../example.env) and [local setup](../INSTALLATION_LOCAL.md), replace `http://localhost:5000,localhost:5000/**` with `http://localhost:5000`. Read the optional setting in [`env.ts`](../../src/lib/env.ts). Keep the [assistant](../../src/deployment-pages/installation-assistant/settings.js) exact-only and the welcome build unchanged. Correct obsolete guidance and verify generated settings and fixtures.
- Align [configuration](../CONFIGURATION.md), [policy](../POLICY.md), [API](../API.md), [OpenAPI](../../src/schema/simple-comment-openapi3.json), installation, security, development and troubleshooting guidance. Explain conditional Referer requirements, wildcard risks, the breaking change and cookie limitations. Replace the [widget’s misleading origin advice](../../src/components/DiscussionDisplay.svelte) for page denials. Distinguish invalid origin, page restriction and disabled creation without exposing full referrers or configured lists.

## Out of scope

No new policy engine or UI, broader authentication changes, cookie or JWT changes, embed redesign, deployment infrastructure, live configuration edits, data migration or compatibility prefix. Keep [#485](https://github.com/rendall/simple-comment/pull/485) and #495 independent.

## Acceptance criteria

1. A default exact-origin installation and eligible wildcard siblings can start nested discussions without a page list. Invalid and untrusted origins gain no credentialed access or automatic creation.
2. Page rules only narrow creation. Disabled first visits, administrator exceptions, explicit IDs, existing discussions and ordinary permissions behave as specified above. Denied requests have no side effects.
3. Preflights and actual responses agree on CORS and cache variation. A permitted browser can read a signed-out 401. Disallowed sites cannot issue, replace or expire sessions or perform cookie-authenticated writes.
4. Operators receive consistent examples and diagnostics. The project/demo configuration review accounts for every change in effective permissions. No unapproved live grant expands.
5. Revision-linked tests, browser evidence and local CI pass within existing performance budgets.

## Validation strategy

- Start with failing matcher and handler tests. Exercise exact and mixed lists, valid siblings and prefixes, apex, extra labels, lookalikes, scheme, ports, invalid syntax, private suffixes, duplicate headers, same-origin proxy and absent or contradictory evidence. Check OPTIONS, success, 401 and 403 responses and cache behavior in both origin orders.
- Extend existing session, cookie-write, policy, utility and MongoDB tests. Cover owner, member, guest, anonymous, logout, Bearer, privilege and moderation cases. Test omitted, empty, invalid and restrictive page lists with missing, origin-only, full-path and conflicting headers. Include fresh and existing topics, explicit IDs, disabled creation and a matching page on an unauthorized host. Verify denied writes leave storage and cookies unchanged.
- Verify installer output, environment fixtures, diagnostics and API/schema parity. Exercise the production widget and real Functions on controlled HTTPS origins with disposable storage in Strict same-site and Partitioned cross-site modes. Check allowed and denied sites, nested creation, preflight, sign-in, post and reply IDs after reload, and logout. Verify denials independently of browser CORS errors. Record browser and limitations.
- Run `yarn run ci:local` on pinned Node and Yarn. Compare matched production asset reports and initial requests against master. Record backend bundle impact and any diagnostic copy delta under the [performance policy](../PERFORMANCE_POLICY.md). Keep suffix data out of widget assets and budgets unchanged.

## Closeout

The engineer records evidence against the tested revision in a separate PR. The maintainer confirms the project/demo permission comparison and security boundaries before acceptance. Hosted preview isolation belongs to #495. Archive the plan and checklist together only after final acceptance under the [phase conventions](../norms/plan.md).

## Conformance review at plan approval

| Check | Result |
| --- | --- |
| Intent clarity issues | None identified. Operators configure sites once by default. |
| Missing required sections | None. |
| Ambiguities and assumptions | The maintainer approved the proposed contract and requested explicit verification of a defined, empty `ALLOW_ORIGIN` through validation and deployment. Hosted settings require maintainer verification. |
| Validation strategy gaps | None identified in the planned coverage. No implementation evidence claimed. |
| Traceability readiness | Stable sections and numbered acceptance criteria map to [the revised issue](https://github.com/rendall/simple-comment/issues/494#issuecomment-7732733232). |
| Pass/Fail for checklist authoring | **Pass.** The maintainer confirmed the intent, scope, acceptance criteria and deferments on December 15, 2026. Implementation requires checklist approval. |
