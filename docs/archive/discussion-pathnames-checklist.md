# Pathname discussion selection · #582 checklist

**Plan and checklist approved 27 December 2026. Accepted, deployed and verified on 27 December 2026. Archived after production verification.**

Mara, Technical Lead · The [approved plan at e2154b3](https://github.com/rendall/simple-comment/blob/e2154b3b0d3bf44f48a91a76c45ae263a38e596f/docs/plans/discussion-pathnames.md) and [#582](https://github.com/rendall/simple-comment/issues/582) govern this work. The [archived plan](discussion-pathnames.md) contains the requirement IDs below. The original authorization covered the feature branch. See the release record below for the separate production decisions.

Work in the order shown. Within a slice, use the verification references to pair changes with focused tests. Reuse existing checks. Mark each item only after its result is verified, recording the revision and evidence in the same commit or linked review. Leave blocked items open.

**Stop and consult the maintainer** for unexpected scope, extra infrastructure, additional writes on ordinary posts, new installation restrictions or a P1 overrun. Exclude renaming, replacement, new deletion controls, deletion redesign, orphan cleanup, revision parameters, new draft recovery, website links or preferences, owner guides, pre-1.0 compatibility work and general migrations. #585 remains a placeholder.

## 1. Establish the baseline · mechanical

Goal · Start from the approved branch with reproducible measurements. Items S01–S02.

- [x] S01 `[source]` **Delivery order after approval** · Compare the branch with [master a20f426](https://github.com/rendall/simple-comment/commit/a20f4263d75c64f284da5891bca2b5035ee18492). Confirm the starting diff contains only the plan and checklist. Leave the paused branch untouched. Record any later base change separately.
- [x] S02 `[performance]` **P1** · Record the master production asset report using the procedure below. Use matching inputs at P01 and P02. Confirm the base inventory and totals against the table. Resolve measurement discrepancies before drawing conclusions.

Use the [production procedure](../PERFORMANCE.md#production-asset-report) with the pinned Node version, Yarn 1.22.22, frozen lockfile, matching zlib and no additional preloads. Keep the report and the exit status of the budget check.

```sh
CI=true TZ=UTC NODE_ENV=production SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend --mode production
yarn --silent run perf:assets dist
yarn --silent run perf:assets dist --check-budget
```

| Bytes                       |  Master | Review if growth exceeds | Hard limit |
| --------------------------- | ------: | -----------------------: | ---------: |
| Initial JS and CSS, raw     | 223,905 |                     +500 |    228,000 |
| Initial JS and CSS, gzip    |  70,011 |                     +200 |     74,000 |
| Initial plus deferred, raw  | 324,881 |                          |    332,000 |
| Initial plus deferred, gzip | 111,276 |                          |    117,000 |

The two review thresholds apply independently to **initial** growth. Keep all [four limits](../../scripts/embed-asset-budgets.json), one initial JavaScript request, separate Home assets and deferred Markdown. No changes to the compiler, dependencies or limits to make the measurements fit.

## 2. Load an explicit discussion and post to the right parent · behavior

Goal · Verify the intended widget with existing component fixtures before broad integration. Items W01–W05, T01–T03 and P01. Depends on S01–S02. Keep automatic selection unchanged here.

- [x] W01 `[contract]` **A1, B1** · In `src/lib/simple-comment-types.ts` and the existing fixtures in `src/tests/mockData.ts`, model a root with unequal `discussionId` and `id`, a comment and a nested reply. Keep the public field off children. Verify the plan’s A1 parent chain in T02.
- [x] W02 `[widget]` **D1, F1** · In `src/simple-comment.ts` and `src/apiClient.ts` preserve an explicit path starting with `/` or a name matching `^[a-z0-9-]+$`. Reject invalid input without truncation or fallback. Encode the entire identifier once in `getOneDiscussion`. Verify with T01.
- [x] W03 `[widget]` **B1, D1** · In `src/apiClient.ts` have `createNewTopic` use `objToQuery` for separate `discussionId`, title and lock fields. In `src/components/DiscussionDisplay.svelte` have `onDiscussionReadError` retain the existing create and reload flow only for a definitive miss on the selected topic. Verify with T01 and T03.
- [x] W04 `[widget]` **D1** · In `src/components/DiscussionDisplay.svelte` use `loadingStateHandler` to obtain the root. Pass the loaded root’s `id` to the top-level input. Keep `showReply` independent of the public name. Use the selected comment’s own ID for replies. Verify with T02.
- [x] W05 `[widget]` **D1** · In `src/components/CommentInput.svelte` guard the button and `onSubmit` when a post lacks a parent ID. Preserve typing and sign-in using the existing state machines. Verify with T02 and T03.
- [x] T01 `[test]` **B1, D1, F1** · In `src/tests/frontend/apiClient.routing.test.ts` check the request target and creation body against the exact-spelling cases below. Include a title and path containing `+`, `&`, `=` and `%`. Neither field may corrupt the other. Check that invalid explicit choices never open a substitute thread.
- [x] T02 `[test]` **A1, D1** · Delay the read in the existing DiscussionDisplay and CommentInput tests. Type a draft and attempt button and form submission. Expect no early POST. After one successful GET, confirm the draft remains and submit once to the root ID, then reply to the comment ID through the same `POST /comment/{id}` route. Verify that a public name equal to a comment ID cannot open the wrong editor.
- [x] T03 `[test]` **D1** · Exercise sign-in during loading, permitted creation and reload, a denied visit and failed reads. Verify ordinary authentication, drafts and errors persist as designed. No substitute discussion, extra ID lookup or new posting state.
- [x] P01 `[performance]` **P1** · Repeat S02 on the first working widget. Record actual raw and gzip deltas separately from projected final deltas. Explain any expected saving from the later default switch. The estimated 170 raw bytes are unverified and give no automatic gzip credit. **Pause before slice 3** if either projected increase exceeds its threshold, evidence is inconclusive or a hard limit fails.

## 3. Preserve identity and enforce uniqueness · behavior

Goal · Store roots, comments and replies safely in the existing collection. Items A01–A06 and T04–T07. Depends on P01. Use disposable data only.

- [x] A01 `[storage]` **A1** · Replace the parent-derived `generateCommentId` in `src/lib/backend-utilities.ts` with independent 12-byte random IDs encoded as 16 unpadded Base64URL characters. Use it for new roots and children. Verify with T04.
- [x] A02 `[setup]` **A2** · In `scripts/database-indexes.ts` update `requiredDatabaseIndexes` to specify unique `comments.id` across all records and a separate partial unique index for records carrying `discussionId`. Require exact case-sensitive comparison. Verify with T05.
- [x] A03 `[setup]` **A1, A2** · In `scripts/setup-database.ts` use `inspectRequiredIndex` and `applyRequiredIndexes` to inspect data and definitions before applying missing indexes. Detect duplicates, malformed records and incompatible indexes, including the current non-unique ID index. Report conflicts without dropping indexes or rewriting records. Verify with T05.
- [x] A04 `[storage]` **A1, A2** · In `src/lib/MongodbService.ts` make `topicPOST` insert directly with the supplied public identifier and a generated permanent ID. Remove the preliminary uniqueness read and derived MongoDB key. Let MongoDB assign `_id`. Verify with T04, T06 and T07.
- [x] A05 `[storage]` **A1, A2** · Preserve the parent, permission, duplicate-content and moderation checks in `MongodbService.commentPOST`. Store the immediate parent’s permanent `id` in `parentId`. Keep one ordinary insert and notify only after persistence. Verify with T04, T06 and T07.
- [x] A06 `[storage]` **A2** · In `MongodbService.topicPOST` and `commentPOST` retry at most once, changing only a newly generated permanent ID after a confirmed collision on its index. Return HTTP 409 on a public identifier conflict. Never replay uncertain writes. Verify with T06 and T07.
- [x] T04 `[test]` **A1** · In MongoDB service tests verify the new ID format at multiple depths. On disposable existing records, copy `id` to `discussionId` only for roots missing it. Compare every original `_id`, `id`, `parentId` and child record with the fixture.
- [x] T05 `[test]` **A2** · In `setup-database.test.ts` verify fresh setup, repeat setup, missing or malformed IDs, duplicate values and incompatible definitions. Check exact uniqueness within each field, permitted equality across fields and multiple children without a public field.
- [x] T06 `[test]` **A2** · For both insert paths force a confirmed collision on the newly generated ID. Verify the second attempt changes only that ID and saves exactly one record. Two successive collisions must stop after two attempts. Other errors, timeouts and unknown outcomes get no retry. Check for duplicate notifications.
- [x] T07 `[test]` **A2, B1** · Race two creations for one public ID. Expect one root, one success and one HTTP 409. Post distinct comments concurrently to one parent. Verify one insert per successful post and no additional ordinary write.

## 4. Resolve requests by operation · behavior

Goal · Keep public lookup separate from permanent parent references. Items B01–B06 and T08–T10. Depends on slice 3.

- [x] B01 `[api]` **B1** · Align `src/lib/AbstractDbService.ts` with the contract. In `src/lib/MongodbService.ts`, have `topicGET` resolve only a root by exact `discussionId`. Traverse by its permanent `id` and return both fields through aggregation. Verify with T08 using the T04 fixture.
- [x] B02 `[api]` **B1** · Use the same public lookup in `MongodbService.topicPUT` and `topicDELETE`, targeting the resolved permanent ID internally. Preserve existing privileges, title and lock updates and deletion behavior. Verify with T08 on disposable threads.
- [x] B03 `[api]` **B1** · In `src/functions/topic.ts`, `src/functions/comment.ts` and `getTargetId` in `src/lib/backend-utilities.ts`, recognize literal collection, item and moderation routes before decoding the item once. Keep existing comment actions on permanent IDs. Verify with T08 and T09.
- [x] B04 `[api]` **B1, F1** · In `src/lib/backend-utilities.ts` have `getNewTopicInfo` and `toTopic` accept `discussionId` for first visits and manual requests. Validate the complete identifier and separate fields without altering user endpoints. Verify with T09.
- [x] B05 `[api]` **B1, E1** · Carry both root fields through `MongodbService.topicListGET` and `src/lib/topic-query.ts` (`topicPageCursor`, `readTopicPage`). Return both in resolved moderation context through `src/lib/held-query.ts` (`heldPipeline`, `resolveTopic`). Align the type in `src/lib/held-comments.ts`. Search by title and public identifier. Verify with T10.
- [x] B06 `[contract]` **B1** · Align `src/schema/simple-comment-openapi3.json` and `docs/API.md` with the tested routes, fields and examples. Check against T08–T10, including both parent types, duplicate creation and denial.
- [x] T08 `[test]` **A1, B1** · Use real handlers and MongoDB with unequal IDs and a name matching another record’s permanent ID. Reopen the T04 fixture by its old name and confirm all parent links. Exercise topic GET, PUT and DELETE, both POST parent types, comment read, edit, deletion and moderation. Assert exact targets, parent links and permission boundaries. Never fall back across fields.
- [x] T09 `[test]` **B1, D1, F1** · Run the spelling cases through the handlers. Exercise paths ending in `hold` or `approve`, malformed escapes, extra segments and ambiguous fields. Reject invalid requests without selecting, listing or creating another record. Verify origin, first-visit and manual creation policy including HTTP 409 on an occupied identifier.
- [x] T10 `[test]` **B1, E1** · In topic-browser and held-comment tests verify search, exact IDs in summaries and nested moderation context. Preserve existing visibility and unavailable-context handling.

## 5. Preserve Service Home workflows · behavior

Goal · Operate on the same thread the widget shows. Items E01–E05 and T11–T13. Depends on T08–T10. Files in this slice are under `src/entry/`.

- [x] E01 `[home]` **E1** · Update `validSummary` in `topic-browser.ts` and the list, search and `href`/hash handling in `Discussions.svelte` to use the exact public identifier. Verify with T11.
- [x] E02 `[home]` **E1** · Pass the public value to `DiscussionIdentifier.svelte` for **Copy identifier** and **Use on website**. Verify both reopen the same thread in T11.
- [x] E03 `[home]` **E1** · In `CreateDiscussion.svelte` have `create` send the generated name as `discussionId`. Preserve the title-only form and existing bounded handling of manual HTTP 409 responses. Verify with T12.
- [x] E04 `[home]` **E1** · In `Conversation.svelte` have `refreshDiscussion` compare the response’s public identifier with the requested value. Post to the permanent root ID or selected comment ID. Verify with T13.
- [x] E05 `[home]` **E1** · In `held-client.ts` (`isReviewable`) and `ReviewComments.svelte` (`routeFor`, `route`), retain the public thread identifier and the separate permanent comment target through internal routing. Verify with T13.
- [x] T11 `[test]` **E1, F1** · Load one mixed results page with a name, international path, escaped paths and permanent IDs containing uppercase letters and underscores. Verify search, opening, Back, refresh, copying and the embed snippet. One valid row must never invalidate the page.
- [x] T12 `[test]` **E1** · Exercise manual creation with a free name, confirmed conflicts and an uncertain result. Verify only confirmed conflicts advance the suffix sequence, with three total attempts at most. Open only a confirmed creation.
- [x] T13 `[test]` **B1, E1** · Post and reply from Home. Open a nested review item after refresh. Verify the selected comment, its parent and the permitted moderation actions. Preserve restrictions after access loss.

## 6. Switch the default and measure again · behavior

Goal · Select by browser pathname only when no explicit identifier was supplied. Items F01, T14 and P02. Depends on verified explicit support in slices 2–5.

- [x] F01 `[widget]` **F1** · Replace the full-address slug default in `src/apiClient.ts` (`getDefaultDiscussionId`) and its use in `src/simple-comment.ts` with `window.location.pathname`. Keep title slug generation in Service Home and preserve placement, configuration order and startup. Verify with T14 and P02.
- [x] T14 `[browser]` **D1, F1** · Using the existing embed and initialization checks, verify the loaded discussion, including reload, editing and moderation. Test automatic paths, explicit names and explicit paths against the cases below. Verify explicit choices always win.
- [x] P02 `[performance]` **P1** · Repeat S02 after F01. Record the four actual deltas, requested assets and deferred Markdown behavior. Check for Home code or styling in the widget. Require all four limits and one initial JavaScript request. **Stop for review** above +500 raw **or** +200 gzip initial bytes, even if CI passes. Recheck if the candidate changes.

### Shared spelling cases for T01, T09, T11 and T14

Apply each case at the relevant boundary. Compare the selected, stored and copied identifier exactly. Never decode the entire pathname as a second transport step.

| Input                                                            | Expected result                                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Root, changed title, query or fragment                           | Root selects `/`. Changing only the title, query or fragment keeps the thread.                          |
| `/About`, `/about`, `/about/`, `/about//`, `/about/index.html`   | Five independent paths.                                                                                 |
| Page URL containing `/blog/Spring Festival`                      | The browser supplies `/blog/Spring%20Festival`. Explicit literal space and explicit `%20` are distinct. |
| `/a/b/`, `/a%2Fb/`, `/a%252Fb/`                                  | Three threads. The middle identifier travels as `%2Fa%252Fb%2F`. Preserve escape case.                  |
| Explicit Unicode, emoji, escaped forms and literal percent signs | Preserve exact text, including distinct Unicode compositions. Reject malformed outer encoding.          |
| Two different pages explicitly selecting `winter-festival`       | One shared thread. The same identifier on one service also selects the same thread across hosts.        |

## 7. Run the single integrated walkthrough · behavior

Goal · Prove the two previously colliding pages remain independent. Items G01–G04 are consecutive observations in [one walkthrough](https://github.com/rendall/simple-comment/issues/589). Depends on P02. Use the compiled candidate widget and Service Home with the actual API and a disposable database. Mock responses cannot establish these results.

- [x] G01 `[integration]` **G1** · Use the same standard embed without overrides on `/blog/spring-festival/` and `/blog-spring-festival/` on one site. Confirm each requests its own pathname.
- [x] G02 `[integration]` **G1** · Post a distinct comment and reply on each page. Reload both. Each must show exactly its own conversation and correct nesting.
- [x] G03 `[integration]` **G1** · Open both in Home. Match each public identifier, comment and reply to the corresponding widget. Fail on any crossed, missing or duplicate thread.
- [x] G04 `[integration]` **G1** · Moderate one comment in Home. Reload both widgets and confirm only the intended thread changes. Record the tested revision, environment and result.

## 8. Review, release boundaries and closeout · mechanical

Goal · Give the maintainer a verifiable decision and keep live work separate. Items R01–R07. Final acceptance depends on G04. Follow the plan’s **Scope and approval** section.

- [x] R01 `[ci]` **Scope and approval** · Run `yarn run ci:local` for [full local validation](../norms/ci-parity.md#local-validation-before-a-pr) against the fresh target. Verify the matching hosted CI result and link the exact revision and P01/P02 evidence.
- [x] R02 `[review]` **Scope and approval** · Obtain independent engineering review of the integration diff against its actual target. Resolve findings or record outstanding decisions. Verify the six active issue outcomes, with no work assigned to #585.
- [x] R03 `[acceptance]` **Scope and approval** · Coordinate relevant hosted checks and maintainer staging acceptance on the reviewed candidate. Record the tree, deploy and result under [release readiness](../norms/implementation.md#release-readiness-before-merging-into-master). The earlier 16 hosted GET samples establish transport only.
- [x] R04 `[operations]` **Separate maintenance** · Before the switch reaches simplecomment.org, require separate authorization, a verified backup (waived by the maintainer for this installation), a rollback path and identification of the original conversation. Stop if another root owns `/`. Confirm any authorized preparation preserves permanent IDs and parent links and assigns `/` only to the intended homepage root.
- [x] R05 `[release]` **Scope and approval** · Hold the merge until the reviewed tree matches the release candidate, required evidence is complete and the maintainer explicitly authorizes release. Keep unresolved checks open.
- [x] R06 `[operations]` **Separate maintenance** · After authorized deployment, verify the known homepage comments and replies with the standard embed. Record the observed result against the approved release.
- [x] R07 `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

## Release record · 27 December 2026

**R01–R03** · [PR #590](https://github.com/rendall/simple-comment/pull/590) records the final local checks, engineering review, [CI](https://github.com/rendall/simple-comment/actions/runs/52096995377), [CodeQL](https://github.com/rendall/simple-comment/actions/runs/52096995300) and [maintainer acceptance](https://github.com/rendall/simple-comment/pull/590#issuecomment-8122805066). The [staged build](https://6b30f03df46e09c0e44a7c3c--simple-comment.netlify.app/) used the tree of candidate `b9ae90a`. One staging comparison could not establish the prior order of replies. The maintainer accepted the recorded limitation. [#591](https://github.com/rendall/simple-comment/issues/591) is separate work. [#585](https://github.com/rendall/simple-comment/issues/585) remains a placeholder.

**R04** · The maintainer authorized production maintenance, waived the backup and restore rehearsal, and directed that automatic publication stay enabled. Full restoration was unavailable. A synthetic rehearsal tested reversing the field additions and restoring the original index. With application writes paused, Atlas matched 413 unnamed roots by both permanent and BSON IDs. Only the homepage received `/`. The other 412 received their exact permanent IDs as public names. All 1,011 permanent IDs were distinct and all 598 descendants still resolved to one root each. Atlas reported both unique indexes ready. The production build verified all five requirements.

**R05–R07** · The maintainer authorized the merge. The candidate, proposed merge and [actual merge](https://github.com/rendall/simple-comment/commit/ef800b31b180ac9813672c57251af1281df9149a) shared tree `7554a3a27516c19108ee432b5ddf42fb33029e08`. [Production](https://app.netlify.com/projects/simple-comment/deploys/6b31307ae95f317d72a7e708) published automatically. The live widget assets matched the [immutable deploy](https://6b31307ae95f317d72a7e708--simple-comment.netlify.app/). The API returned the original homepage root and four unchanged public records, including three previously deleted entries. The [standard embed](https://simplecomment.org/) rendered the surviving comment. The original access was restored. The plan, review PDF, checklist and maintenance record are archived together. Stable 1.0 publication remains separate.

## Acceptance review · PR #590

- [x] V01 · Two first visitors to the same escaped pathname each retained a draft and submitted once to the same permanent root in the component regression. Only HTTP 409 with `Discussion already exists` follows the successful creation path. A second miss or denial ends the attempt without another creation. Unrelated failures stop immediately. Manual creation is unchanged.

- [x] V02 · Sign-in without a loaded parent leaves the draft ready for explicit submission, even if the parent arrives before authentication completes. The startup session check also preserves typing. The existing session-readiness spec reproduced draft loss on master and passed all three cases on the corrected build. With public discussion reads disabled on disposable Functions and MongoDB, login, registration and guest sign-in each preserved the draft through the 401 and authenticated reload. Each sent zero premature posts and exactly one deliberate post to the permanent root. Both focused component suites passed 64 tests. Independent review found no blockers.

- [x] V03 · Cypress rejected a literal Unicode request before the browser loaded. The visit now uses the browser-serialized URL and independently checks `location.pathname` alongside the existing exact request and rendering assertions. All 35 initialization cases passed on the production build, including `/春/🌷`.

- [x] V04 · The [maintenance procedure and rollback](discussion-pathnames-maintenance.md) passed on a disposable installation initialized by master. The [staging walkthrough](#isolated-staging-walkthrough) requires verification of both unique indexes before any hosted test write. See the release record for R03 and R04.

- [x] V05 · The narrow reply test measured while the page could still scroll and sometimes clipped Cancel. Wait for the signed-in layout and rendered rows, assert that the document cannot scroll and position the row with room for its editor. Three consecutive focused runs passed with both one-pixel checks, focus assertions and ordinary clicks intact. The linked PR records the suite results and the final size comparison.

## Verification record

**Baseline** · The diff from `a20f426` to `6568338` contained only the plan (Markdown and PDF) and checklist. The existing implementation branch stayed separate. A clean master export with Node 24.23.0, Yarn 1.22.22, frozen Vite 6.4.6 and zlib `1.3.2.1-motley-9f9f52c` reproduced all four totals in the table. The budget check exited 0. JS was 207,062 raw and 67,144 gzip, CSS 16,843 and 2,867, deferred Markdown 100,976 and 41,265.

**Explicit widget** · This revision passed 401 Jest and 281 Vitest frontend tests with the same locked inputs. The existing option merge already preserves exact overrides. An invalid selection makes no request. A generic 404 cannot trigger creation. The delayed-read test kept the draft, used one GET and targeted each immediate parent. The public field is required on root types. The summary projection is still pending under B05.

**Early measurement** · Initial assets measured 224,110 raw and 70,099 gzip, combined 325,086 and 111,364. Both pairs increased by 205 raw and 88 gzip. Only initial JS changed. The budget check exited 0. Conservatively projecting the same increases without credit for removing the slug helper stays below both review thresholds.

**Identity and persistence** · The identity and utility suites passed 151 tests. The local MongoDB 8.2.1 binary could not initialize its CPU allocator in the sandbox. These runs used disposable MongoDB 7.0.26 with Unix sockets disabled and a 256 MB WiredTiger cache. Command monitoring showed three inserts for three concurrent posts, one notification per post, one 201 and one 409 for competing creations, and no retry on a lost acknowledgement. A forced permanent ID collision changed only that ID, retaining MongoDB’s `_id`. A second collision stopped the request. The fixture copied only a missing root name and preserved the original records and links. The public-name deletion test awaits B02.

**Database setup** · Fresh and repeat setup, distinct case, cross-field equality, duplicates, malformed values and incompatible indexes passed on disposable data. Existing non-unique `id_1` was reported without changing data or indexes. The first combined run timed out during blocking command calls. The new cases use the existing asynchronous helper where needed. All affected cases passed in a focused 20-test repeat. Full verification remains under R01.

**API and summaries** · The handler suites passed 96 tests, the MongoDB service and cookie guard suites passed 168, and the topic browser and held queue passed 17. Distinct escaped paths, nested moderation, unrelated IDs with equal spelling, denied operations and a converted thread were exercised. The public-name deletion test now passes. Topic and comment handlers validate the complete literal route before decoding one item. The original `getTargetId` remains confined to users. Only supplied title and lock fields are updated.

**API reference** · The OpenAPI and Service Home contract suites passed 33 tests. All 24 references resolved. The four encoded GET examples and the POST body agree with the client encoder and server parser.

**Service Home** · With explicit selection through the API, all 401 frontend unit and 287 component tests passed. A mixed page retained exact names through navigation, Back, refresh, copying and the existing escaped snippet. Manual creation kept its three-attempt maximum for confirmed conflicts. Posting used permanent parent IDs. Nested review, moderation and access loss passed.

**Default and final measurement** · On this revision with the S02 procedure, the initial widget was 223,940 raw (+35) and 69,901 gzip (−110). Combined assets were 324,916 raw (+35) and 111,166 gzip (−110). The budget check exited 0. JS alone was 207,097 raw and 67,034 gzip. CSS and deferred Markdown were unchanged. The production source map contained no Service Home module. On a clean Chrome 151 load with the measured JS, only `simple-comment.js` and `simple-comment-style.css` loaded initially. The first comment triggered `comment-markdown-BjMCf5jK.js`.

**Browser selection** · Chrome exercised the compiled widget with local Netlify Functions and MongoDB. Fifteen exact spellings were distinct. Title, query and fragment changes retained the root. The same explicit name on two hosts reached one service thread. Editing persisted through reload. The Cypress fixtures were updated and statically checked. The browser run used the existing Chromium helpers directly. Integrated moderation is recorded under G04.

**Two-path walkthrough** · At [729bc97](https://github.com/rendall/simple-comment/commit/729bc9799e6c0f8df98ec26b9607070b33d59b8b), Chrome 151 used the same standard embed on both festival pages with local Netlify Functions and disposable MongoDB 7.0.26. Each requested its own pathname and retained only its own comment and nested reply after reload. Service Home opened both matching trees. After the owner unpublished the second page’s comment, a signed-out reload retained its reply and left the first page unchanged. Both the public views and stored threads were checked.

**Independent review** · Review against `a20f426` covered #583, #584 and #586–589. #585 remains a placeholder. This revision corrects the summary examples and root fixture, preserves existing API base prefixes and adds literal route tests. The follow-up review found no blockers. All 327 related backend tests and the browser selection and two-path walkthroughs passed again. Before any hosted writes in R03, verify that the isolated database has both required unique indexes. Preview builds skip setup.

**R01 local evidence** · With the application at [7bf2daf](https://github.com/rendall/simple-comment/commit/7bf2dafa84177eb052cf1b202fd6d6ad24a126b8) and a fresh `master` at `a20f426`, full local validation passed 8 routing checks, 66 build tests, 10 environment tests, 1,287 backend tests, 401 frontend unit tests and 287 component tests. The production widget matched P02 byte for byte. Running a separate browser build in parallel had caused database timeouts. Running the suites separately passed without changing the test limits. Chrome sessions passed with both `/.netlify/functions` and `/api/v1`. The browser policy checks reported only known gaps with inline styles and avatar data URLs. Independent review confirmed the clarified API references. Record the final local and hosted results against the same commit in the linked PR before completing R01.

## Isolated staging walkthrough

Record the candidate SHA, Git tree, engineering run and PR in the [staging reservation](../DEPLOYMENT.md#promote-a-staging-candidate). Obtain the existing slot owner's release and coordinate any shared configuration changes first. Record the actual Netlify deploy ID, immutable URL, asset/API origins and differences from production. Stop if the build, database or credentials cannot be matched to the isolated candidate. A PR preview is not a staging reservation.

**Before any hosted test write**, including sign-in or loading an auto-creating widget, confirm the Functions database is dedicated to this activity. Run `yarn run setup:database --check` from the reviewed checkout against that same database and retain its redacted result. Require success on all five indexes. In particular, verify unique `comments.id` across all records and unique `comments.discussionId` with `{ discussionId: { $exists: true } }`, both with simple collation. A missing or incompatible index blocks the walkthrough. Do not repair a shared database as part of testing.

1. On a trusted test origin, serve the same standard embed with no discussion override on the three pages below. Confirm the widget requests the staged API. Use distinct fictitious text for each page. Verify the public identifier and permanent root ID in the topic response.
2. On each page post one comment and reply to it. Verify the POST paths use the root ID and then the comment ID. Reload with a changed title, query and fragment. Expect only that page's two messages, with the reply nested. Sign in to Service Home as the isolated owner or administrator. In Discussions, search for each discussion and use its row’s Manage → Copy identifier. Check the exact value against the table, then open and reopen the conversation.
3. Unpublish one comment on the second festival page. Check the signed-out views of all three pages. The reply remains visible. The other conversations must be unchanged.
4. For the last three rows, first GET each exact API suffix directly. A matching missing-topic response verifies transport only. On the isolated installation, visit each page, post a distinct marker, reload and verify three different permanent IDs and three separate markers in the widget and Home. Record outcomes, actual identifiers and maintainer acceptance in the PR. Keep release on hold until the [maintenance procedure](discussion-pathnames-maintenance.md) and release decision are separately authorized.

| Page                     | Public identifier        | Encoded segment after `/topic/` |
| ------------------------ | ------------------------ | ------------------------------- |
| `/blog/spring-festival/` | `/blog/spring-festival/` | `%2Fblog%2Fspring-festival%2F`  |
| `/blog-spring-festival/` | `/blog-spring-festival/` | `%2Fblog-spring-festival%2F`    |
| `/blog/kevät/`           | `/blog/kev%C3%A4t/`      | `%2Fblog%2Fkev%25C3%25A4t%2F`   |
| `/a/b/`                  | `/a/b/`                  | `%2Fa%2Fb%2F`                   |
| `/a%2Fb/`                | `/a%2Fb/`                | `%2Fa%252Fb%2F`                 |
| `/a%252Fb/`              | `/a%252Fb/`              | `%2Fa%25252Fb%2F`               |
