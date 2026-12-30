# Connect a webpage

Authorized by Rendall on 30 December 2026 · [#607](https://github.com/rendall/simple-comment/issues/607) · Base `master` at `4c9ebae`

Rendall authorized autonomous execution of this plan and waived the separate checklist for this assignment. Engineering verification, independent review, shared deployment coordination and product acceptance remain in force.

## Goal and intent

An owner copies the three-element embed, publishes a page of their choosing and visits it signed out. Service Home sees the new connection and shows the right title and link automatically. The owner never supplies a URL or chooses a discussion. The demonstration must work without preparing that particular page in advance.

## Scope

Build one owner experience in Service Home, a report carried by the widget’s discussion request, private associations on existing roots and an owner-only check. Update affected API contracts, guidance and tests. Start from master. Keep the retired #448, #602 and #603 wizard out of the product.

Exclude troubleshooting beyond the specified message, page entry or inspection, diagnostics, settings changes, tracking, preferences, site management, discussion listing changes, comment origins, identifier management, locking, deletion, dashboard redesign, a new embed format and independent hosting integration (#605). Use existing infrastructure and dependencies.

## A1 · Copy, publish, visit

Keep **Connect your website** in navigation. Show **Connect a webpage**, the wording and order in #607, the service’s own origin and valid configured origins including literal bounded patterns. A bare public CORS `*` grants no reporting trust. Obtain this information from the authenticated backend. Keep the configuration out of the bundles.

Show the actual installation’s stylesheet, mount element and module script with **Copy HTML** and a selectable fallback. Use the public asset location and existing API routing, including on an authorized test deployment. No provider-specific steps. Follow with the publishing instruction, an accessible screenshot of the ordinary empty widget, **Waiting to hear from your webpage…** and **I added the code**. Preserve existing non-owner permissions to copy static HTML without disclosing private data.

## A2 · Introduce the page during a successful read

For the embedded widget only, replace the initial discussion GET with a POST to `/topic/{discussionId}` carrying the page’s origin plus pathname and document title in a CORS-safelisted text body. Bound the report before transmission and again on receipt. Keep the report out of query strings and prevent redirects from forwarding it. Reuse the same discussion read, response, session and API destination. Retain the public GET and the existing creation POST. Home, its installation test and manual creation never introduce a page.

Only a permitted read returning the requested discussion qualifies. A missing discussion still takes the existing first-visit path. Only the successful re-read after creation or a recognized conflict can qualify. If creation is disabled or denied, keep the current widget outcome and leave Connect waiting. No speculative records. An existing discussion can still connect.

Keep the [published identity rules](../API.md) for automatic `window.location.pathname` and explicit IDs. Display international characters naturally in the webpage link, with a round-trippable destination. Preserve nested paths, trailing slashes and escapes such as `%2F`. Omit queries, fragments and credentials. Use the page’s actual title even with an explicit discussion title.

## A3 · Trust and privacy

Require one valid request Origin matching the reported HTTP(S) origin and either the service itself or a trusted configured origin. Reject ambiguous or conflicting evidence for reporting. Preserve cookie protections, CORS, authentication, read permissions and creation restrictions including Referer-based page checks. A body field never authorizes a request. Unusable reports cannot establish success or prevent an otherwise permitted read. Keep private responses out of caches and page metadata out of logs.

Only a currently authorized owner can read origins, connection status or details. Enforce this on the server for every check. Keep stored pages out of all ordinary responses, including the unpaged topic list and topic update result that currently return raw records. Render titles as text, validate link destinations and isolate external navigation. A report indicates that the service supplied a discussion to an embed. It cannot prove ownership, successful painting or the identity of the visitor.

## A4 · One bounded association per page and discussion

Store only `webpages: [{ url, title }]` on the loaded root. Missing arrays start empty. Retain the first title per URL and leave the discussion title alone. Limit each discussion to 32 distinct addresses, each at most 2,048 serialized bytes and 256 Unicode characters of title. Shorten long titles, use the address for an empty title and skip oversized addresses or additions beyond capacity. Never evict earlier entries or truncate a link. Comments keep working even if a report cannot be saved.

Use the existing root lookup to skip known URLs and full arrays. For a new URL, conditionally append once while the same permanent root and public ID still match, the URL is absent and there is room. Use exact comparison. No upsert, migration, visit counters, timestamps, separate collection or recurring write attempts on repeat visits.

## A5 · Recognize only a new association

Before offering the HTML, take an owner-only baseline of permanent root IDs and nonzero array lengths. Poll this compact projection every few seconds while actively waiting and visible. Read only roots, without traversing replies. The cost scales with connected discussions. On an increase, retrieve just the new entry at the previous length, treating an unseen root as length zero. Confirm the actual pair before showing success. No persisted waiting session.

Previous entries, repeat views, changes of title, empty new discussions and deletions cannot trigger success. A second page can introduce an existing discussion. If several pages arrive together, show one newly observed page. A different legitimate first visit may win while the panel is open. Without a target address, the service cannot distinguish which page the owner intended.

Check promptly on return to the tab. **I added the code** requests a fresh check even if a poll is in flight. Serialize requests, ignore stale results and cancel work on exit or session change. Preserve the baseline across transient failures and offer retry. Never interpret a failed request or elapsed time as a negative result.

- On success, announce **Found it!** with the reported title, clickable address and **Done** returning to Service Home.
- Only a successful empty manual check ends at “We haven’t heard from your website yet. Let’s figure out what’s going on.” No further steps.
- Stop polling on either outcome, navigation, sign-out or loss of authorization. Pause while hidden. Keep keyboard, focus and status announcements usable on mobile and desktop.

## A6 · Performance decision

On Node 24.23.0 with the CI production settings and the repository asset reporter, the base widget JavaScript weighs 207,485 bytes raw and 67,149 gzip. Initial JS and CSS total 224,328 / 70,016 bytes, leaving 3,672 / 3,984 bytes under the budgets. Including deferred assets the total is 325,304 / 111,281 bytes. The automatic hosted routing build adds one byte to both initial figures.

Measure the smallest widget change first, before building the rest. Repeat matched production measurements on the final candidate. Preserve independent bundles, deferred Markdown, one initial widget JavaScript request and all [budgets](../PERFORMANCE_POLICY.md). No extra visitor request, preflight, polling or repeat database write. Bring any material cost or contract compromise back to Rendall before proceeding.

## A7 · Validation and acceptance

| Evidence                                   | Required result                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Handler, OpenAPI and indexed MongoDB tests | Enforce A2–A4 with signed-out, owner, non-owner, revoked, restricted, malformed and conflicting requests, including cookie-bearing reads. Test concurrent additions, caps, changed titles, literal escapes, persistence and private fields across public routes.                                                                                                            |
| Component and browser tests                | Exercise A1 and A5 with old and manual records, installation test, focus, in-flight checks, errors, retry, long waits and cancellation. Check keyboard, narrow screens and assistive announcements.                                                                                                                                                                         |
| External HTTPS walkthrough                 | Open Connect first. Copy its actual HTML onto a fresh, separately served authorized page with an international path and title. Visit signed out, verify rendering, return, see automatic confirmation and follow the link. Inspect stored data. Reload, then connect a second page explicitly sharing that discussion. Verify the empty manual outcome and stopped polling. |
| Matched measurements                       | Compare requests, payloads, startup, raw and gzip assets, first and repeated MongoDB commands including at capacity and owner polling cost with representative root counts. Confirm no report forwarding on redirect, redundant update, reply scan for polling or extra visitor round trip. Follow the [embedding policy](../EMBEDDING_COMPATIBILITY_POLICY.md).            |

Linnea owns full local validation against the refreshed target, draft PR, hosted CI, independent engineering review and technical evidence. Record revisions, environment, results and gaps. Coordinate shared changes with Rendall first. If hosted builds are blocked, run the two-origin local HTTPS demonstration and leave hosted verification open. Provide working links for Rendall and Nora to try their own new page.

Rendall and Nora own product review. Track the hosted installation rehearsal with [#445](https://github.com/rendall/simple-comment/issues/445). Keep the PR unmerged and production untouched. Require staging acceptance, relevant hosted security and database checks, tree comparison and Rendall’s separate release decision before integration. Follow [release and closeout](../norms/implementation.md#release-readiness-before-merging-into-master) for deployment verification and eventual archival.

— Linnea, Technical Director
