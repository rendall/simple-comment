# Bounded trusted embed origins

**Proposed for maintainer approval** · [#494](https://github.com/rendall/simple-comment/issues/494) · [Inspected master](https://github.com/rendall/simple-comment/tree/58e13366f72383f9c0a5afcbf9991984a4e79fb0)

## Goal

Let operators authorize a family of websites they control without listing every new host. Preserve existing installations’ session protections and discussion rules.

## Intent

An operator can let reviewers sign in and comment from several staging sites. Adding a rule for where a discussion may start must never silently authorize a site to use a visitor’s session.

## In scope

### Explicit trust in ALLOW_ORIGIN

Keep comma separation, trimming around entries and existing canonical exact origins. Reserve `trust:` for two wildcard forms. The following example permits sessions on matching sites and allows new discussions under the existing, separate referrer policy.

```dotenv
ALLOW_ORIGIN=https://comments.example.com,trust:https://*.preview.example.com,*.preview.example.com/**
```

- `trust:https://*.preview.example.com` matches one complete, nonempty leftmost label such as `review-42`. It excludes the parent and deeper names.
- `trust:https://*--review.preview.example.com` additionally requires the literal ending `--review` on that same label. The part before the delimiter must itself be a valid nonempty DNS label. Allow only one leading star and a literal DNS label after the delimiter.
- Require explicit HTTP or HTTPS and matching effective port. Use lowercase ASCII DNS labels of 1–63 letters, digits or internal hyphens, at most 253 hostname characters. Require canonical origin serialization for requests and configuration, including lowercase scheme and host, canonical ASCII IDNs and omission of default ports. Spell nondefault ports in decimal, 1–65535. Keep IP literals, localhost, single-label names and trailing-dot names exact-only. A trailing dot is never stripped to gain trust.
- Reject ambiguous or invalid origins, including `null`, multiple values, credentials, escapes, paths (even a slash), query, fragment and parser rewrites. Ignore invalid trust entries individually. Never treat a malformed trust entry as a referrer glob.

**Why a marker?** [The session tests](../../src/tests/backend/session-cookie-origin.test.ts) explicitly deny trust to bare `https://*.example.test`. Old glob entries already affect topic creation. Reinterpreting them would grant cookie privileges on upgrade. Keep those entries unchanged. Exclude marked entries from both referrer matching and its normalized error list in [topic creation](../../src/lib/MongodbService.ts). Preserve existing unmarked exact and glob semantics. A trust entry alone grants no new discussion creation rights.

The example’s final glob grants broad referrer coverage, including deeper hosts. For narrower creation rights, list only the required page patterns. A browser sending only the origin cannot prove a path. Test origin-only and full-page referrers separately.

### Namespace boundary

Require a fixed parent with a registrable domain under a known ICANN suffix. Reject wildcard use on public suffixes, under known private suffixes and on unknown suffixes. Check both fixed parent and candidate, including private rules, and require the same registrable domain. Use the existing locked `tldts` 6.1.86 release as a declared backend dependency with private suffixes enabled. Avoid importing the installer or adding a second parser. Keep lookups local and off the exact-only path. Suffix data cannot prove who controls site content. Operators must control every matched host and its code, review delegations and remove obsolete grants.

**Netlify remains exact-only.** [Netlify’s naming guide](https://docs.netlify.com/manage/domains/domains-fundamentals/understand-domains/) and [alias documentation](https://cli.netlify.com/commands/deploy/) describe URL construction. They do not establish exclusive control of every matching name across tenants, aliases, renames and reassignment. The [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat) includes `netlify.app`. Reject `trust:https://*--example-site.netlify.app` and `trust:https://*.netlify.app`. Use a reviewed exact origin or an [operator-controlled deploy subdomain](https://docs.netlify.com/manage/domains/configure-domains/configure-an-automatic-subdomain-for-deploys/). Never trust unreviewed preview code with a privileged session.

### Shared decision and existing controls

- Use one pure configured-origin matcher in [backend utilities](../../src/lib/backend-utilities.ts) for CORS and request provenance. Reuse the current single/multi-value header reader. Accept a mirrored header once. Reject duplicates, combined or conflicting Origin values before fallback. Preserve valid same-origin and local proxy evidence, Origin precedence, absent-Origin Referer fallback and the token-only guest exception. Strictly validate the authority before deriving an origin from a page URL.
- Across auth, gauth, verify, comment, topic and user, valid explicit matches receive their concrete Origin and credentials permission. A literal `*` alone never authorizes session changes or cookie writes. In mixed lists an explicit match wins, irrespective of order. Other valid origins get public `*` only when configured, without credentials permission. Document that master currently returns `*` even for explicit matches in mixed lists. Otherwise omit both grants. Never reflect malformed input.
- Merge `Origin` into `Vary` case-insensitively on allowed, denied and absent-Origin responses, preserving other fields and `Vary: *`. Apply the same rules to preflights, successes and errors. Handle valid `OPTIONS /verify` before the current missing-credential rejection. Retain the signed-out GET 401 and no-store behavior. Preserve route method and header limits.
- Preserve server-side CSRF checks from [#297](https://github.com/rendall/simple-comment/issues/297) and [#299](https://github.com/rendall/simple-comment/issues/299), cookie precedence, Bearer-only resource authorization, identity, roles, moderation and both cookie modes. CORS controls response visibility independently of server authorization.
- Update configuration, API, OpenAPI, installation and security guidance, including examples, approval risks, browser cookie limitations and migration behavior. Keep the assistant exact-only.

## Out of scope

No #485 or #495 changes, production settings, new environment variable, provider APIs, general glob engine, authentication redesign, cookie or JWT changes, installer redesign, frontend work or broader first-visit policy.

## Acceptance criteria

1. Only opted-in, bounded families and existing exact matches gain configured credentialed trust. Unmodified glob-only lists cannot gain session privileges.
2. Actual requests and preflights use consistent CORS and cache handling. A trusted site can read a signed-out 401. Denied origins cannot issue, replace or expire a session or make cookie-authenticated changes.
3. Supported sites can create a permitted nested discussion, post, reply, reload and sign out. Narrower creation rules and ordinary permissions remain effective.
4. Documentation, focused tests, browser evidence and local CI support the tested revision. No widget cost or budget increase.

## Validation strategy

- Start with failing matcher and handler cases. Cover exact and mixed lists, valid siblings and prefixes, apex, extra labels, lookalikes, scheme, ports, invalid syntax, private suffixes, local cases, duplicate headers, same-origin proxy and missing or contradictory evidence. Check actual and OPTIONS headers, 401/403 responses and cache variation in both request orders.
- Extend existing session-cookie, cookie-write and topic coverage. Verify owner, member, guest, logout, cookie versus Bearer, privilege and moderation outcomes. Assert denied calls have no side effects. Include origin-only, full-path, missing and restricted referrers, fresh and existing topics and explicit IDs.
- Exercise the production widget and real Functions on controlled HTTPS origins with disposable storage. Check Strict same-site and Partitioned cross-site sessions, allowed and denied pages, preflight, sign-in, post and reply IDs after reload, and logout. Verify denied writes independently of browser CORS errors. Record browser and limitations.
- Run `yarn run ci:local` on pinned Node and Yarn, compare matched production asset reports and initial requests against master, and record backend bundle impact. Follow the [performance policy](../PERFORMANCE_POLICY.md). No budget changes.

## Closeout and conformance

The engineer records revision-linked evidence in a separate PR. The maintainer reviews security boundaries and accepts or explicitly disposes of outstanding items. Keep plan and checklist active until then and archive them together after acceptance. Hosted preview infrastructure remains with #495.

Intent, boundaries, acceptance criteria, validation and traceable sections are present. The grammar, dependency declaration and mixed-list behavior above await maintainer approval. Checklist authoring follows that decision under the [plan conventions](../norms/plan.md).
