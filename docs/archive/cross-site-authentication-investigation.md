# Cross-site authentication investigation

## Recommendation

Review a separate, backend-only opt-in for fresh installations on a dedicated API hostname. In the Chromium HTTPS lab, a partitioned cookie let the existing widget sign in and participate across unrelated sites with ordinary third-party cookies blocked. The production frontend files and startup request set were identical across builds. The existing installation guidance should continue to recommend same-origin or different-origin same-site hosting until a hosted opt-in has been verified. [Issue #388](https://github.com/rendall/simple-comment/issues/388) · [Approved plan](../plans/cross-site-authentication-investigation.md) · [Completed checklist](../plans/cross-site-authentication-investigation-checklist.md)

Limit the candidate to fresh installations. In the legacy control, the two cookie forms coexisted and the old session survived logout. A production proposal needs an explicit rollback and sign-out story even for a fresh install once it has issued partitioned sessions. Keep #299 as a prerequisite for broader rollout. [Session-issuance hardening](https://github.com/rendall/simple-comment/issues/299)

## Reference conditions

This investigation ran on December 4, 2026 on Debian 13.6 x86-64, Node 22.22.0, Yarn 1.22.22 and MongoDB 8.2.1. Both builds used source `85b46dcc370ee3a1c53b3c4e381e183d1e71970e`, webpack-built Netlify handlers, Vite production assets and the same absolute API URL, `https://api.auth.test:44488/.netlify/functions`. The local HTTPS adapter called the compiled handlers and served the build's JS and CSS on each publisher page. Its database, credentials and certificate were disposable. Hosted Netlify behavior remains unverified. [Pinned source](https://github.com/rendall/simple-comment/tree/85b46dcc370ee3a1c53b3c4e381e183d1e71970e) · [Redacted browser and build results](cross-site-authentication-evidence.json)

| HTTPS address | Role |
| --- | --- |
| `https://api.auth.test:44488` | API and same-origin demonstration page |
| `https://blog.auth.test:44488` | Different origin on the same site (`https://auth.test`) |
| `https://publisher-a.test:44488` | Unrelated site for the main cross-site comparison |
| `https://publisher-b.test:44488` | Second unrelated site; isolation check |

- `ALLOW_ORIGIN` contained those four exact origins. The scoped topic control added an `/articles/**` pattern alongside each exact origin. The ordinary fixture used `strict-origin-when-cross-origin`. The missing-referrer case used `no-referrer`.
- `IS_CROSS_SITE=false` was the strict same-origin control. The cross-origin controls used `IS_CROSS_SITE=true`, including the two origins that share `auth.test`. The checked-in participation policy enables public reading, first-visit topic creation and guest accounts. The fixture used its default moderation behavior and no email service. [Participation policy](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/policy.json)
- Chromium 156.0.8078.79 ran headless in fresh off-the-record browser contexts. DevTools enabled ordinary third-party-cookie restrictions and disabled heuristics and metadata exemptions. The three-site isolation test shared one context across the sites. The returning-guest baseline and legacy transitions used a different-origin same-site page where the ordinary cookie was accepted.
- The 111 selected auth, API, utility and cookie-origin backend tests and 225 frontend unit tests passed on the pinned base. The functional results below rely on actual credentialed widget requests and report only statuses, test identity outcomes and cookie attributes.

## Session behavior

| Chromium case | Current cookie | Partitioned candidate |
| --- | --- | --- |
| API demonstration page, strict mode | Sign-in, reload, reply and logout passed | Passed with opt-in off |
| Different origin on same site | Sign-in, reload, reply and logout passed | Passed with opt-in off |
| Unrelated site, new ordinary signup | Account creation `201`, issuance `200`, verification `401` | Signup and session lifecycle passed |
| Unrelated site, existing ordinary account | Issuance `200`, verification `401` | Sign-in and session lifecycle passed |
| Unrelated site, first-time owner | Issuance `200`, verification `401` | Owner sign-in and session lifecycle passed |
| Unrelated site, new guest | Bootstrap issuance `200`, verification `401` | Bootstrap, guest profile, post and session lifecycle passed |

For the four clean cross-site candidate flows, verification returned `200` with the intended identity, including after reload and navigation. Authenticated posts and replies returned `201`. Logout returned `202`, removed the partitioned cookie and left verification at `401` after reload. The baseline's cross-site failure was at the browser cookie boundary, with Chromium's `UserPreferences` blocked-cookie reason and no cookie on `/verify`. The seeded discussion read successfully in all those cases. An author could still read their own held comment, while the public discussion excluded its text. A shortened three-second cookie lifetime, applied only by the fixture response adapter, left the browser signed out after expiry. This case exercised cookie expiry with the JWT lifetime held fixed.

**Isolation.** The two unrelated sites and the API demo started signed out independently in one profile. They held separate sessions keyed to `https://publisher-a.test`, `https://publisher-b.test` and `https://auth.test`. Logout from the first site cleared just its session. Reload verified `401` there and `200` with the expected identities on the other two. The boundary is the top-level site. Pages and subdomains within the same schemeful site can share a partition.

**Legacy transition.** With the ordinary cookie present, enabling the candidate left the original identity active. A subsequent sign-in with another synthetic member issued a partitioned cookie of the same name. Both cookies were sent, and verification still used the old account. Logout expired only the partitioned cookie. Reload under the candidate and then under the rolled-back backend still verified the old session. This identifies a migration and cookie-selection issue even on a same-site page. Rollback with an active partitioned-only session was outside this transition. Since logout uses the active cookie mode, a rollback procedure needs to account for already-issued partitioned cookies.

**Returning guests.** On the working baseline and the cross-site candidate, the guest initially had a saved recovery credential and could edit their earlier comment. Removing the session cookie alone caused startup `/verify` to return `401`. Startup then removed the saved credential. Continuing as a guest created a different identity without edit access to the prior comment. When the fixture supplied the retained reusable credential at guest sign-in, the original identity and edit access returned. A rejected credential fell back to a different guest. Explicit logout separately cleared the saved credential in both builds. Recovery after losing the cookie still needs the decision in #213. [Guest recovery issue](https://github.com/rendall/simple-comment/issues/213)

## What the candidate changes

The existing widget makes credentialed requests directly to the configured API. Signup creates a user then signs in through `POST /auth`. That endpoint also issues sessions for existing members, the owner and returning guests with saved credentials. A new guest gets a temporary credential through `GET /gauth`, verifies it, then creates the guest profile. The cookie holds the signed token. The frontend persists a user record, including reusable credentials for a guest, in the embedding origin's local storage. `/verify` checks the token. The application also loads the user and enforces the applicable checks on later requests. `DELETE /auth` uses a past-expiry cookie to sign out the browser, and frontend logout clears the stored user. [Auth handler](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/functions/auth.ts#L60) · [Guest issuer](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/functions/gauth.ts#L81) · [Verification and expiry](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/lib/MongodbService.ts#L1861) · [Frontend session service](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/lib/auth-service.ts#L300)

The disposable patch added `Partitioned` to both session issuers and the expiry response when `IS_CROSS_SITE=true` and a scratch-only switch was on. The host-only cookie name and path `/`, `SameSite=None`, `Secure`, `HttpOnly`, token rules, credentialed CORS, origin checks and participation policies were preserved. The browser keys storage by API host and top-level site. The API still receives a cookie header, and the existing parser picks the first matching session value without partition metadata. A real sign-out guarantee depends on expiring the correct cookie in its context. Account-status validation and revocation remain distinct from that browser operation. [Cookie parser and trusted writes](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/lib/backend-utilities.ts#L364) · [#293](https://github.com/rendall/simple-comment/issues/293)

The complete `dist` trees, `package.json` and `yarn.lock` matched byte for byte. `perf:assets` reported the same initial JS and CSS (218,559 raw and 70,112 bytes gzipped) and deferred Markdown module (101,698 raw and 42,163 bytes gzipped) for each build. This used compression level 6 and zlib `1.3.1-470d3a2`. The startup API requests in all eight clean Chromium lifecycle cases were one `GET /topic` and one `GET /verify`. Their completion order varied. This was an artifact and request comparison under the performance policy. [Performance policy](../PERFORMANCE_POLICY.md)

## Topic selection and first-visit creation

| Widget case | Result |
| --- | --- |
| Load a seeded discussion on the unrelated site | Topic `GET` returned `200` |
| Fresh nested page with default URL-derived ID | Topic `POST` returned `201` from the different-origin same-site page |
| Two distinct nested pages with explicit IDs via `setSimpleCommentDiscussion()` | Each created and loaded its own discussion on the unrelated site |
| Open the first explicit ID at another permitted URL | Existing topic `GET` returned `200` and the widget reused it directly |
| Origin-only referrer, exact trusted origin and first visits enabled | Topic `POST` returned `201` |
| Full referrer, exact origin alone | Topic `POST` returned `403` |
| Full referrer, exact origin plus scoped page pattern | Topic `POST` returned `201` |
| Missing referrer | Topic `POST` returned `403` |

A stable site-provided key can identify a discussion independently of the page address. The URL-based default remains useful, and changing the key on an existing page selects a different discussion. On a fresh topic, permission depends on `canFirstVisitCreateTopic`, the user's privileges and the request's referrer. Current non-admin creation validates the referrer against patterns. The proposed topic ID has separate character validation. A signed-in cookie write also has a separate trusted-origin check. [Widget discussion setter](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/simple-comment.ts#L42) · [Creation policy](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/lib/MongodbService.ts#L1405) · [Referrer matching](https://github.com/rendall/simple-comment/blob/85b46dcc370ee3a1c53b3c4e381e183d1e71970e/src/lib/backend-utilities.ts#L278)

If adopters need simpler first-visit setup, consider a separate explicit whole-site creation option limited to exact trusted origins and subject to the existing participation rules. Keep intentional page-path restrictions as a distinct option. An origin-only referrer cannot prove a particular path. For a path-restricted policy, require the matching referrer or another approved proof of scope. Changing the ID or supplying a path in the request body cannot supply that proof. Preserve current policy for existing installations and keep the missing-referrer decision with the separate policy review. For now the documented remedy is an appropriate scoped pattern alongside the exact origin, or pre-created discussions when the request lacks the required referrer. [Configuration](../CONFIGURATION.md#allowed-origins-and-new-discussions)

## Browser and hosted coverage

| Environment | Result for Simple Comment |
| --- | --- |
| Chromium 156.0.8078.79, Linux headless, controlled third-party-cookie blocking | Verified above in the local HTTPS fixture |
| Firefox ESR 153.8.0, Linux headless | Unverified. The headless browser did not expose a WebDriver endpoint, so neither widget flow was exercised |
| Safari desktop and iOS | Unverified. Actual Apple browser/device environments were unavailable |
| Representative hosted deployment | Unverified. No disposable hosted API and publisher configuration was available |

Vendor documentation establishes why the approach merits compatibility testing. Chromium has shipped CHIPS since Chrome 114. Firefox also provides default third-party state partitioning, so a baseline pass there would not necessarily be a benefit attributable to `Partitioned`. WebKit documents CHIPS in Safari 18.4, its withdrawal in 18.5 and its return in Safari 26.2. These histories cannot substitute for a Simple Comment smoke test or establish minimum supported versions for this widget. [Chrome 114](https://developer.chrome.com/blog/new-in-chrome-114/) · [Firefox state partitioning](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning) · [WebKit Safari 26.2 notes](https://webkit.org/blog/17640/webkit-features-for-safari-26-2/)

A future hosted check should use real HTTPS with the intended API address, two genuinely unrelated sites, a fresh nested topic, actual referrer and credentialed CORS, sign-in or guest bootstrap, reply after reload and browser-observed logout. A same-site arrangement remains the documented alternative where supported cross-site conditions cannot be met. Keep ordinary browser privacy protections enabled.

## Documentation and follow-up

1. **Keep the writer's same-site passage and the end-to-end installation checkpoint.** Ask adopters to try a fresh nested page, sign in, post or reply, reload and sign out. A readable discussion or a `200` for sign-in alone only verifies one step. The results support keeping the same-site recommendation and clarifying existing troubleshooting. Keep the cross-site passage conditional on a separately approved implementation and hosted verification. If that path ships, explain that the API demo and an unrelated publisher can require separate sign-ins, and state actual supported browser coverage. [Writer's two passages](https://github.com/rendall/simple-comment/issues/388#issuecomment-7387431287) · [Installation](../INSTALLATION.md) · [Troubleshooting](../TROUBLESHOOTING.md)
2. **Consider a narrow diagnostic on the adopter's actual install.** Trigger additional guidance when a sign-in or guest issuance succeeds and the immediate verification fails. Explain that the browser did not establish a usable session, and direct the adopter to check the API URL, exact origins, cookie mode and hosting relationship. A `401` on otherwise successful startup is also a normal signed-out state. Only indicate a specific cookie block when there is direct evidence. Reuse existing outcomes and avoid an extra startup request or new dependency. Keep the pre-install probe in #389 separate from this check. [#389](https://github.com/rendall/simple-comment/issues/389)
3. **Review a fresh-install opt-in as its own production proposal.** Centralize the issuance and matching expiry policy, retain the opt-out defaults and require a verified rollout and rollback procedure. Verify compatibility in the intended desktop browsers using actual target configurations and limit installation claims to combinations that pass. Preserve guest policy and coordinate #213, require #299 before broader rollout, and leave the account-status check in #293. This lab served real build files on each publisher page. The hosted asset distribution and copy/paste path in #385 still need their own evidence. [#213](https://github.com/rendall/simple-comment/issues/213) · [#299](https://github.com/rendall/simple-comment/issues/299) · [#293](https://github.com/rendall/simple-comment/issues/293) · [#385](https://github.com/rendall/simple-comment/issues/385)

| Symptom | Evidence or safe next check |
| --- | --- |
| Widget blank or discussion request unreadable | Check the actual addresses, asset MIME/module loading, CSP and the API's exact credentialed CORS origin. A browser block and a server error call for different remedies. |
| Existing topic reads but a fresh page cannot create one | Check the selected ID, first-visit policy and actual referrer form. Match intentional path restrictions. |
| Write returns `403` while signed in | Check the exact trusted write origin, user role and operation permission. |
| Issuer returns success but the next verification fails | Inspect browser cookie acceptance and whether it is sent in that top-level site. Also check site relationship and cookie mode. |
| Author sees a submitted comment and ordinary readers cannot | Check hold/publication state as an authorized user. Report the status without showing held text. |

Share status codes, the failure stage, sanitized site/origin configuration and cookie-attribute presence. Keep cookie values, credentials, raw headers, account details and private comment text out of diagnostics.

## Reproduction and stopping conditions

Use the [disposable reproduction archive](cross-site-authentication-reproduction.tar.gz) and [redacted evidence](cross-site-authentication-evidence.json). The archive README gives the pinned build and browser commands. The patch applies to a scratch copy only and the adapter binds to loopback. The sequence uses real widget interactions and records server responses without retaining request bodies, token strings or credential values.

The Chromium controls and one opt-in reached a decision. A fixture name error interrupted the opt-out setup after the lifecycle cases had completed. The two missing opt-out cases were then run separately. An initial guest setup on an unrelated site could not establish the legacy session in the fresh Chromium context, even with its DevTools restriction disabled. The working baseline guest control therefore used the tested different-origin same-site arrangement. The raw record keeps these setup limitations. No decision-critical series was repeated under the same settings. The unverified target environments remain limits on the recommendation.
