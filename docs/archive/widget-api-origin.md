# Resolve the API on the widget’s deployment

[Issue #534](https://github.com/rendall/simple-comment/issues/534) · [Implementation checklist](widget-api-origin-checklist.md)

**Accepted.** The maintainer accepted the hosted rehearsal and chose to retain the branch overrides through #533 acceptance. See the [verification and configuration decisions](widget-api-origin-checklist.md#maintainer-acceptance).

The maintainer approved the revised plan and its three qualifications in the project conversation on 17 December 2026. This record includes the clarification on slash redirects and actionable errors. The maintainer subsequently approved the implementation checklist as written. The setup default belongs to [#535](https://github.com/rendall/simple-comment/issues/535).

## Goal and intent

An operator should be able to test two deployments from the same external website by changing only the stylesheet and module URLs in the existing three-element embed. A comment, login or guest request must reach the deployment the operator chose. No one should have to hardcode a PR number into a setting shared by all previews.

This is a separate change from [#530](https://github.com/rendall/simple-comment/issues/530). After checklist approval and implementation, open a focused PR against `530-umbrella-complete-service-home-for-10`, the source branch of [#533](https://github.com/rendall/simple-comment/pull/533). Merging that PR would refresh the [#533](https://github.com/rendall/simple-comment/pull/533) preview and include the change in its eventual diff against master. Keep [#533](https://github.com/rendall/simple-comment/pull/533) unmerged until separate maintainer acceptance. If its branch closes, revisit the target with the maintainer.

## Why the current embed behaves this way

[Service Home on [#533](https://github.com/rendall/simple-comment/pull/533)](https://deploy-preview-533--simple-comment.netlify.app/#test) calls Functions on its own site. On the [external rehearsal site](https://gentle-paprenjak-38d0b4.netlify.app/), an absolute script URL downloads the right widget, but the [API client](https://github.com/rendall/simple-comment/blob/920fa696314a3bd4a7cb09cfbe38ea67eac9391e/src/apiClient.ts#L29) passes the configured API address to fetch. The browser resolves a relative address against the hosting document. That sends requests to the publisher unless it deliberately proxies them. Authorizing an origin cannot redirect a request.

## Approved routing contract

Incorporates the [path and session review](https://github.com/rendall/simple-comment/issues/534#issuecomment-7803265042) and the [superseding syntax request](https://github.com/rendall/simple-comment/issues/534#issuecomment-7803616859). The maintainer approved the revised plan in the project conversation, including all three safeguards.

### R1. Select the origin and keep the operator’s path

Keep one build setting, `SIMPLE_COMMENT_API_URL`. In the `*/path` form, **the star means “use this deployment’s origin.”** It replaces exactly one origin. It never means “allow any site,” grants no trust and has no effect on `ALLOW_ORIGIN`.

| Setting | Embedded widget | Service Home |
| --- | --- | --- |
| `*/.netlify/functions` | Widget module origin + `/.netlify/functions` | Home origin + `/.netlify/functions` |
| `*/api/v1` | Widget module origin + `/api/v1` | Home origin + `/api/v1` |
| `/api/v1` | Existing page-relative behavior, including a deliberate publisher proxy | Existing page-relative behavior |
| `https://comments.example.org/api/v1` | Exact configured API base | Exact configured API base |

The explicit path lets an operator move the API without fixing every deployment to one hostname. The only automatic form is `*/path`. Reject bare `*`, `*/`, `auto` and `auto:/path`. There is no implicit provider path. [#535](https://github.com/rendall/simple-comment/issues/535) separately owns supplying `*/.netlify/functions` during standard new installations. Keep missing-setting errors and existing explicit configurations on upgrade.

**Example.** On the [rehearsal site](https://gentle-paprenjak-38d0b4.netlify.app/), load the existing three elements from a deployment built with `*/api/v1`.

```html
<link rel="stylesheet" href="https://deploy-preview-533--simple-comment.netlify.app/css/simple-comment-style.css">
<div id="simple-comment"></div>
<script type="module" src="https://deploy-preview-533--simple-comment.netlify.app/js/simple-comment.js"></script>
```

With a working custom route, verification would go to `https://deploy-preview-533--simple-comment.netlify.app/api/v1/verify`. Switching the two asset URLs to a second similarly configured deployment changes the API origin and retains `/api/v1`. The real [#533](https://github.com/rendall/simple-comment/pull/533) rehearsal should use the existing Netlify route. The example does not imply a custom route exists there.

### R2. Define safe resolution and its limits

- Resolve the widget base once from the delivered entry module’s `import.meta.url`. Home independently uses its own page origin. Preserve scheme, host and effective port. Require HTTPS except for supported local development. Use the same resolved base for every API operation, including verification, authentication, guest sessions, discussions, comments and moderation. Preserve independent bundles and discussion identity.
- Validate the automatic path before URL normalization. Require exactly one leading slash after the star and a nonempty base path without a trailing slash. Reject authority overrides, backslashes, whitespace or controls, queries, fragments, dot segments and encoded equivalents that can change routing. Verify that the resolved origin equals the selected origin. Reject invalid configuration with actionable guidance before sending API traffic. Never fall back to another destination.
- **Approved redirect safeguard.** In automatic mode set `redirect: "error"` on API fetches. Reject all HTTP redirects, including changes to the path on the same origin and automatic addition or removal of a trailing slash. Browser fetch otherwise [follows redirects by default](https://developer.mozilla.org/en-US/docs/Web/API/Request/redirect). A check on the initial URL alone cannot guarantee the destination. Require a direct route or internal rewrite, including for custom paths. Preserve existing behavior for explicit absolute and page-relative settings. Explain internal routing versus browser redirects in configuration and troubleshooting guidance. Give an actionable diagnostic when the browser supplies sufficient evidence. If it only reports a network failure, suggest checking the route and trailing slash without claiming a redirect was detected.
- A module served through a CDN, mirror or redirect can have a different final origin. Use automatic mode only when that host also serves the intended API. Use an absolute API URL for a split installation.
- **Routing limit.** The setting selects an existing public API base. It cannot create a route. Some [topic](https://github.com/rendall/simple-comment/blob/920fa696314a3bd4a7cb09cfbe38ea67eac9391e/src/functions/topic.ts#L47-L56) and [comment](https://github.com/rendall/simple-comment/blob/920fa696314a3bd4a7cb09cfbe38ea67eac9391e/src/functions/comment.ts#L45-L51) handlers check path depth. Use a fixture that maps the public prefix to the expected handler paths. Prove a nested action works. Do not promise arbitrary backend prefixes or modify the handlers in this issue.

### R3. Keep Connect independent of the API path

For automatic mode, generate stylesheet and script links from the established public service asset origin. Neither asset URL should include the API prefix. Do not assume a Netlify suffix or derive an asset host from an arbitrary external API. Preserve the [current protection against presenting a temporary deployment as a production embed](https://github.com/rendall/simple-comment/blob/920fa696314a3bd4a7cb09cfbe38ea67eac9391e/src/entry/ServiceHome.svelte#L30-L45). Where a permanent address is uncertain, provide guidance. Use explicit temporary embed HTML for the hosted test. No change to the embed format.

### R4. Verify mixed use without changing session policy

Use one unchanged build, one API host and one session configuration on a deployment serving these four contexts. Use HTTPS, exact authorized publisher origins, compatible page restrictions and `PARTITIONED_COOKIES=true` for the cross-site exercise. Record browser versions and privacy prerequisites.

| Context | Expected session behavior to verify |
| --- | --- |
| Service Home | Sign in and complete a privileged action. Verify a fresh privileged action after cross-site logout. |
| Widget on that origin | Verify the same browser session against the same API. |
| Authorized same-site, cross-origin publisher | Exercise sibling HTTPS hosts under one registrable domain. Check actual sharing with Home, including logout and re-verification. |
| Authorized unrelated publisher | In a browser supporting partitioned sessions, sign in independently, post, reload and sign out. Verify Home remains usable. |

[Partitioned cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies/Partitioned_cookies) use the top-level site and cookie host. Different origins alone do not ensure isolated sessions. Use the same browser profile and distinguishable test accounts, then check server-verified identity after each transition. Record any mismatch and bring it to the maintainer before proposing changes to cookie scope, trust or account behavior.

## Acceptance criteria and validation

| ID | Observable outcome and evidence |
| --- | --- |
| AC1 | For both automatic paths, built widget and Home requests reach the expected origin and path. Switch between two deployments without changing the configured path. Inspect network traces for the actual hosts and ports, including nested publisher pages. No API requests reach unintended hosts, even if databases are shared. |
| AC2 | Exercise all four R4 contexts under one configuration. Verify sign-in, posting where permitted, reload, sign-out, privileged Home actions and cross-site logout isolation. Check guest posting where enabled and preserve publisher-page and explicit discussion IDs. |
| AC3 | Built artifacts exercise the Netlify route and a working custom route through a nested moderation action. Cover local development, nondefault ports, custom builds, explicit CDN/API splits and publisher proxies. Invalid automatic forms, missing configuration and unusable origins fail safely. |
| AC4 | Existing policy rejects unauthorized credentialed writes and restricted first visits. Verify unchanged saved state. Test an API redirect and a denial with request tracing. No automatic request follows a redirect or retries elsewhere. |
| AC5 | Copy Connect snippets from a known public service for both paths and verify the assets and actual API requests. Verify safe guidance on temporary or uncertain hosts. Document the three modes, shell quoting, route prerequisites, origin permissions, observed session behavior and rollback. |
| AC6 | Retain one initial widget script, deferred Markdown and existing budgets. No discovery request or Home code enters the widget. Provide matched asset reports and browser request counts, local CI and relevant hosted checks under the [performance policy](https://github.com/rendall/simple-comment/blob/master/docs/PERFORMANCE_POLICY.md). |

Use resolver tests, built applications and local HTTPS fixtures for controlled path, port and session combinations. Reuse matching evidence. Keep the hosted external rehearsal on the refreshed [#533](https://github.com/rendall/simple-comment/pull/533) preview and a second test deployment using the standard path. Authorize the exact rehearsal origin on each participating service. Use isolated synthetic data and record deployment IDs and sanitized observations. Obtain maintainer coordination before changing shared settings. Follow the existing signing-key migration procedure if cookie mode changes. Restore temporary configuration and embeds and rebuild as needed. Never roll back to an old signing secret.

## Boundaries and approval

No production configuration changes, expanded origin grants, new API endpoints, backend routing overhaul, session redesign or per-page overrides. Keep [#483](https://github.com/rendall/simple-comment/issues/483)’s single-script embed deferred and [#535](https://github.com/rendall/simple-comment/issues/535)’s new-install default separate. Preserve [#419](https://github.com/rendall/simple-comment/issues/419)’s single setting and [#495](https://github.com/rendall/simple-comment/issues/495)’s own-origin previews. Coordinate operator guidance with [#448](https://github.com/rendall/simple-comment/issues/448) and [#500](https://github.com/rendall/simple-comment/issues/500). Track release placement with [#400](https://github.com/rendall/simple-comment/issues/400).

**Conformance review.** The revised plan covers custom paths and mixed use. The star can be mistaken for a permission wildcard, so examples must name the selected origin. The maintainer accepted the requirement for a functioning route through nested moderation, the exclusion of redirect-only setups in automatic mode and observation of existing session behavior without adding isolation mechanisms.

Follow [AGENTS.md](https://github.com/rendall/simple-comment/blob/master/AGENTS.md#authorization) and the [separate approval sequence](https://github.com/rendall/simple-comment/blob/master/docs/norms/plan.md#approval-sequence). Plan approval covers the scope above. The executable checklist requires separate approval before implementation. The implementing engineer owns technical evidence and the maintainer owns hosted acceptance. Keep the issue open through verification, then archive the accepted plan and checklist with decisions and evidence.
