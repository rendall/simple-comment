# Connect through configuration and topics · executable checklist

[#615](https://github.com/rendall/simple-comment/issues/615) · [Approved plan and acceptance criteria A1–A6](rework-connect-api.md) · [2 January amendments](https://github.com/rendall/simple-comment/issues/615#issuecomment-8291990306)

**Approved separately by Rendall on 2 January 2027** at [06d128c](https://github.com/rendall/simple-comment/commit/06d128c6c2d430c9c4584ed9d6b2933086cd3d05). Work in slice order on `rework-connect-api`. Reuse existing tests, record evidence with each completed item and leave unverified work open. Keep #612 and #621 separate.

## 1 · Establish the comparison and review rule · mechanical

S01–S02 establish A6’s delivery conditions.

- [x] S01 `[source]` **A6** Record clean status, refreshed master against `4c9ebae`, draft stack through `9e55669` and matched build inputs. Confirm ordinary GET on master and identify the draft-only routes to exclude.
- [x] S02 `[governance]` **A6** Add the approved API review principle to `AGENTS.md`. Check it against the authorization and planning rules, including private operations, version impact and the existing approval sequence.

## 2 · Keep privileged reads private · behavior

B01–B05 and T01 establish access and projection before storing webpage data.

- [x] B01 `[authorization]` **A1** Classify private requests before publisher CORS in `src/functions/topic.ts` and `configuration.ts`. Check every private read through `findActiveUser` in `src/lib/MongodbService.ts` and `getUserRole` in `src/lib/backend-utilities.ts`. Verify with T01.
- [x] B02 `[configuration]` **A1–A2** Build the owner response in `configuration.ts` using `getBackendEnv` in `src/lib/env.ts` and #611’s origin rules. Test defaults, disabled and invalid settings, effective origins, unsupported keys and a secret requested through `fields`. Verify with T01.
- [x] B03 `[query]` **A4** Parse `fields` against each resource’s allowed names in configuration, `parseTopicQuery` in `src/lib/topic-query.ts` and topic detail. Test A4’s selection errors, defaults, mixed permissions and unchanged page envelope.
- [x] B04 `[database]` **A4–A5** Apply selection and the private filter in `topicPageCursor` and `readTopicPage` in `topic-query.ts`. Check filtered reads use the primary. In `topic-browser.test.ts`, verify filtering before paging, stable ties, search and count aggregation only when needed.
- [x] B05 `[database]` **A1, A4** Project safe fields in `MongodbService.topicGET`, `topicListGET` and `topicPUT`. Verify selected detail skips unrequested reply traversal and preserves visibility when requested. Test ordinary and embedded responses for leaks with seeded pages.
- [x] T01 `[access]` **A1–A2, A4–A5** Run the plan’s access matrix against configuration, list, filter-only and detail requests, including zero matches. Verify status, headers, preflight, cache isolation, publisher requests with owner cookies and unchanged ordinary CORS.

## 3 · Report the webpage only at creation · behavior

B06–B07 and T02 use slice 2’s disclosure protections.

- [x] B06 `[server]` **A3** Parse the optional pair in `backend-utilities.ts`’s `getNewTopicInfo`. Validate it separately from creation permission in `src/functions/topic.ts`. Attach it in `MongodbService.topicPOST`’s existing insert. Extend origin and manual-topic tests on disposable MongoDB for A3’s denial, omission and race cases. Verify one winning pair and no later writes.
- [x] B07 `[widget]` **A3** Route `currentWebpage` from `src/lib/webpage.ts` through `src/simple-comment.ts` and `DiscussionDisplay.svelte`’s `creatingStateHandler` to `apiClient.createNewTopic`. Verify the specific 404, 201 and 409 flows, redirect protection, explicit and automatic IDs and read-only repeat visits with routing and widget tests.
- [x] T02 `[boundary]` **A3** Exercise both client and handler with international origin-plus-path values of 2,047, 2,048 and 2,049 serialized bytes. Check exact eligible URLs, privacy exclusions, escaped separators and title limits. Above the limit verify no truncated link, no confirmation and successful commenting.

## 4 · Recognize the intended page · behavior

C01–C05 and T03–T05 use slices 2–3. Adapt #608 and #611’s components and tests to the approved resources. Run the browser checks with production builds on separate local HTTPS sites at desktop and mobile widths.

- [x] C01 `[detection]` **A1, A4–A5** Adapt `watchConnection` in `src/entry/connection.ts` to A5’s single-page baseline and detail check. Test 26 tied records, deletion on page one, concurrent arrivals, mismatched detail, blocked redirects, lost access and stale results in `Connect.test.ts`.
- [x] C02 `[home]` **A2, A5** Restore #611’s layout and accessible statuses in `ServiceHome.svelte` and `Connect.svelte`. Test copy fallback, manual checks, local troubleshooting without autofocus, stable layout, outage recovery and a single quiet watcher that pauses while hidden.
- [x] C03 `[greeting]` **A5–A6** Preserve the inaugural greeting in `Connect.svelte` in a distinct commit. Test both greetings. Manual, installation-test and API-only creations without reports must neither trigger success nor prevent the first celebration.
- [x] C04 `[refresh]` **A2, A5** Fetch configuration in `watchConnection` on opening and once per hidden-tab return. Reassess unchanged checked input in `WebpageAddress.svelte`’s `check`. Test editing during refresh, disabled disclosure, retry and late responses. Verify with T04.
- [x] C05 `[dismissal]` **A5** Offer **That’s a different webpage** beside the primary **Done** action in `Connect.svelte`. Keep dismissed permanent IDs in the current `ConnectionSession` in `connection.ts`. Resume immediately from the original baseline and boundary. Verify with T05 and test cleanup on exit or identity loss.
- [x] T03 `[installation]` **A2–A5** On a fresh installation, copy the actual HTML to a new international page. Visit signed out and verify rendering. Return to the inaugural greeting with the exact title and link without answering questions. Confirm **Done** ends the session. Check prepared and shared discussions still render without fresh confirmation.
- [x] T04 `[refresh]` **A2, A5** From amber, change allowed origins in the isolated fixture while hidden. Verify reassessment on return preserves input, focus and progress without declaring success. Repeat with a fresh connection while away and delayed configuration. Expect immediate green and no stale overwrite.
- [x] T05 `[recovery]` **A5** Show A, connect B while A remains visible, then dismiss A. Verify B appears without another visit. Dismiss B and observe one watcher continuing without either result repeating. Confirm no server writes or browser storage and an empty dismissal set on reopening.

## 5 · Preserve Service Home and its listing · behavior

H01–H02 follow slice 4 so the original UI work stays reviewable.

- [x] H01 `[home]` **A6** Replay #613’s `6f3911c` through `645af24` separately. Check the resulting range against #613 and rerun account, navigation and moderation tests including queue position restoration.
- [x] H02 `[listing]` **A4, A6** Adapt #614’s `getTopicPage` in `src/entry/topic-browser.ts` and `Discussions.svelte`. Verify one request per page, ordering, counts, zero or multiple links, safe navigation, mobile wrapping and public fallback in list and browser tests.

## 6 · Verify the candidate and close out · mechanical

D01–D02 and V01–V06 cover the complete change.

- [x] D01 `[contract]` **A1–A6** Reconcile `src/schema/simple-comment-openapi3.json`, `docs/API.md` and `src/tests/backend/api.test.ts`. Check examples, response shapes and client/server obligations. Verify draft routes are absent from built handlers, clients, specification and current guides.
- [x] D02 `[guidance]` **A2–A6** Update installation, configuration and discussion guides. Explain refresh, dismissal and how a discussion can work without a fresh confirmation. Check links and avoid promising historical lookup or existing-topic discovery.
- [x] V01 `[performance]` **A3, A6** Compare matched master, #614 and candidate builds against all [asset budgets](../../scripts/embed-asset-budgets.json). Record raw/gzip sizes, startup and request traces. Verify one initial widget script, no Home code and no extra visitor requests.
- [x] V02 `[database]` **A4–A6** Measure normal polls and detection on small and large indexed fixtures, including few saved pages behind many recent API-only discussions. Record bytes, latency, commands and documents examined. Check configuration stays outside the timer. Escalate material costs before adding infrastructure.
- [x] V03 `[engineering]` **A6** Compare the candidate with the draft stack. Run [target-relative CI](../norms/ci-parity.md) and obtain independent engineering review. Resolve findings and reverify affected behavior.
- [ ] V04 `[review]` **A6** Open one replacement integration PR linking prior reviews and evidence. Verify its diff and checks against master. Keep existing PRs unchanged.
- [ ] V05 `[acceptance]` **A6** Coordinate hosted security checks and staging with Rendall before shared changes. Record the tested tree, deployment, results and product decision under [release readiness](../norms/implementation.md#release-readiness-before-merging-into-master). Keep integration and release separately authorized.
- [ ] V06 `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Evidence

- **S01 S02** Clean start at 06d128c. Fetched master 4c9ebae and checked draft 9e55669. Same manifest, lockfile, Vite and webpack inputs. Keep master’s GET. Exclude the draft connection handler and POST read. Reviewed the API rule against A6 and the existing separate approval sequence.
- **B01 B02 B03 B04 B05 T01** The private-topic, topic-browser and held-comments suites passed with isolated MongoDB 7.0.24. Both cookie modes, mixed selections, filtered reads, stored metadata and ordinary responses covered. Verified primary lookup, skipped traversal and publisher CORS. Local 8.2.1 requires unavailable CPU topology files. Keep the pinned hosted run.
- **B06** The manual-topic and topic-origin suites passed. Concurrent creation yielded one 201 and one 409, preserving the original title and one reported page. API and manual creation, conflicting evidence and permission failures were exercised.
- **B07 T02** Widget review passed 93 unit and 131 component checks. Client and server covered 2,047, 2,048 and 2,049 serialized bytes. An oversized URL left the discussion usable with no partial link. A loopback redirect probe verified no report forwarding for 301, 302, 303, 307 and 308.
- **C01 C02 C04 C05** Connect and Service Home components passed 90 checks before the greeting commit. Covered races on return and dismissal, authorization loss, hidden tabs, manual checks and unchanged focus. Integrated browser verification remains in T03–T05.
- **C03** The Connect and Service Home component suites passed 93 checks including the inaugural greeting and subsequent detections.
- **T03 T04 T05** Chrome 151 at 1400×1000 and 390×844, local HTTPS with production assets and disposable MongoDB. Copied actual HTML, saw GET 404 → POST 201 → GET 200 for a signed-out visitor at /春/🌷/, exact title and URL, then Done. Repeat, shared and prepared pages produced no association. Tested two browser contexts with simulated visibility events because the headless shell keeps tabs visible. A changed origin preserved focus and input. Detection preceded a delayed configuration response with no overwrite. Dismissing A found B without revisiting. After dismissing B neither repeated. No extra storage or writes. The example and status stayed in position. Publisher private read blocked.
- **H01** Replayed #613 as three consecutive commits. Range comparison showed only changed surrounding guide text. Rechecked account editing, role visibility, combined queue, navigation and position restoration in the component suites.
- **H02** All 140 Connect, ServiceHome, Discussions and ReviewComments cases plus 5 topic client tests passed. Verified one selected owner summary request and saved links, without overflow at both browser widths. Existing public summaries remain the fallback.
- **D01** Checked the OpenAPI examples through the parser and the private shapes in 43 contract and access tests. No draft endpoint in builds, clients or current guides. Review corrected the selected-field fallback and removed a stricter URI annotation for literal percent paths.
- **D02** Replaced the earlier illustration with a capture of the compiled Connect panel on a local example installation. Checked 27 relative links and all 11 changed Markdown files.
- **V01** Production builds with Node 24.23.0, /.netlify/functions and gzip level 6. Initial and combined raw/gzip bytes were 224,328/70,016 and 325,304/111,281 on master, 224,766/70,194 and 325,742/111,459 on #614, 224,747/70,261 and 325,723/111,526 here. All four budgets passed. No Service Home source in the widget map. Used #614’s fixture for both read methods, Chrome 151 and 10 paired iterations per case. All 80 samples showed the same request sets per case, six empty and nine small including one startup script and deferred Markdown on demand. Empty frame medians were 105/104 ms against master and 110/99 ms against #614. Small first readable frame medians were 309/334 ms and 303/295 ms respectively. Timing ranges overlap on this shared machine.
- **V02** With MongoDB 7.0.24 and the existing indexes, 20 warm checks per fixture each read one owner and ran one projected root query. For 20 roots with four reports, 411 body bytes and 1.69 ms median. For 10,000 with four behind 9,996 API-only roots, 411 bytes and 15.55 ms. For 10,000 with reports, 2,501 bytes and 22.67 ms. Detection added one private detail read for totals of 611/620/2,611 bytes and 4.19/18.92/26.20 ms. The parentId index examined every root in all three fixtures. No comment traversal, writes or configuration requests on the timer. Keep this scaling limit explicit at acceptance.
- **V03** Compared with #614 and verified the old read route and handler are absent. Independent API and Service Home reviewers cleared corrections to nested paths, ordinary sort ties, sparse selection and same-owner retry. Removed the strict URI annotation for literal percent paths. All 12 OpenAPI paths validated. Full target-relative local CI passed at b7bec32 against refreshed master 4c9ebae, with Node 24.23.0, Yarn 1.22.22 and MongoDB 7.0.24. Limited CPU concurrency after a killed worker. Passed 8 routing, 66 build, 10 environment, 1,313 backend, 404 frontend unit and 349 component checks. The auto-API preview build also passed all budgets. With native Firefox 162 tabs on separate HTTPS sites, a real visit to /aurinko/🌷/ created the discussion while Connect showed amber. No hidden polling during 4.2 seconds. On return the first greeting appeared in 115 ms, ahead of the delayed configuration response. One summary and one refresh, then no further polls.

— Linnea, Technical Director
