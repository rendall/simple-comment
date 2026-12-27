# Change an existing discussion identifier · executable checklist

[#599](https://github.com/rendall/simple-comment/issues/599) · Rendall approved the [plan at 52f095e](https://github.com/rendall/simple-comment/blob/52f095e97001b64a44b3853d8e2c6b1b847f722a/docs/plans/change-discussion-identifier.md) on 27 December 2026. Rendall separately approved the [checklist at 82c29ae](https://github.com/rendall/simple-comment/blob/82c29ae0b5de2a1daa65679da681533238d1750a/docs/plans/change-discussion-identifier-checklist.md) on 27 December 2026.

Rendall approved the surrounding whitespace correction on 28 December 2026. B02, T01, H02 and T08 apply that decision to rename destinations only.

Follow the [plan](change-discussion-identifier.md) in the order below. Use existing coverage where it proves the outcome. Establish a failing example before each behavior change and record the passing evidence with the completed items.

## 1. Accept a rename request · behavior

**B01–B03, T01–T02.** Distinguish renames from the existing title and lock updates.

- [x] B01 `[types]` **A2** · Give `topicPUT` a distinct rename input alongside the existing update type. Keep `src/lib/AbstractDbService.ts`, `src/lib/MongodbService.ts` and the test service in `src/tests/backend/api.test.ts` aligned. Verify by typecheck and T01.
- [x] B02 `[API]` **A2** · In `src/lib/backend-utilities.ts`, extend `getUpdateTopicInfo` using `topicFields`. Accept exactly `newDiscussionId` and a nonempty `expectedId` for renames. Validate the destination with `isDiscussionId` and reject surrounding whitespace after decoding. Treat the permanent ID as an opaque precondition. Keep the current identifier in the route handled by `src/functions/topic.ts`. Verify with T01.
- [x] B03 `[contract]` **A1, A2** · Document both PUT forms, encoding, permissions and outcomes in `docs/API.md` and `src/schema/simple-comment-openapi3.json`. Explain old-page recreation, explicit embeds and already-open readers in the guide. Verify with T02.
- [x] T01 `[handler]` **A2, A3** · Exercise the topic handler in `src/tests/backend/manual-topic.test.ts` or a focused sibling. Expect 400 for malformed encoding, missing or duplicate fields, invalid destinations including surrounding whitespace, extra or mixed rename fields and supplied `id` or `discussionId`. Retain the title-only, lock-only and combined update checks in `comment.moderation.test.ts`.
- [x] T02 `[contract]` **A2, A3** · In `src/tests/backend/api.test.ts`, check the OpenAPI examples against the parser and the documented 204, 400, 401, 403, 404 and 409 responses against the handler tests.

## 2. Move only the selected root · behavior

**B04–B05, T03–T07.** Use the parsed request from slice 1. For T03–T07 run the real topic handler against disposable MongoDB with the [existing indexes](../../scripts/database-indexes.ts), following `src/tests/backend/manual-topic.test.ts`.

- [x] B04 `[database]` **A2** · In `MongodbService.topicPUT`, authorize the active administrator or owner. For rename, issue one conditional update matching a root, its current `discussionId` and its permanent `id` with simple collation. Set only `discussionId`. Inspect the database command in T04 to confirm both predicates and the single-field update. Return 204 on a match, including an unchanged value, or 404 on a miss. Verify with T03–T05.
- [x] B05 `[database]` **A2** · Rely on uniqueness without a destination lookup. Use `duplicateKey` to map only a collision on the requested `discussionId` to `error409DuplicateTopic`. Verify with T06–T07.
- [x] T03 `[access]` **A1–A3** · Verify owner and administrator success, unauthenticated or inactive denial and moderator, member and guest denial. Run `cookie-write-origin.test.ts`. Confirm denied requests cannot change records.
- [x] T04 `[storage]` **A2, A3** · Compare records by permanent ID before and after renaming unlocked and locked discussions with nested, held and deleted comments. Only the public identifier may differ. Check the same published count and replies at the new lookup, a miss at the old one and permitted posting with the original permanent IDs. Verify an unchanged request modifies nothing.
- [x] T05 `[stale edit]` **A2, A3** · Submit the original request after moving the source, then again after another root claims the old name. Expect 404 both times and no change to either root. Include a case-distinct mismatch.
- [x] T06 `[conflict]` **A2, A3** · Test occupied empty and populated destinations, including identical titles. Expect 409 and unchanged records. Verify an unrelated storage error does not become a name conflict.
- [x] T07 `[concurrency]` **A2, A3** · Race two roots for one free name. Require one 204, one 409 and an intact losing conversation at its original identifier.

## 3. Edit from the discussion list · behavior

**H01–H05, T08–T11.** Use the outcomes from slice 2. Extend `src/tests/frontend/components/Discussions.test.ts` for T08–T10.

- [x] H01 `[Home]` **A1** · In `src/entry/Discussions.svelte`, offer **Change discussion identifier** in the existing management panel. Show the title and exact current value. Focus a prefilled field, include the old-page warning and provide **Save** and **Cancel**. Verify with T08.
- [x] H02 `[client]` **A1, A2** · Submit through `apiRequest` with the current identifier encoded once as one segment. Use `objToQuery` for the two values from the edit and selected row. Trim the proposed value before shared validation and submission. Keep the source exact. Use the submitted value for conflict feedback and confirmation. Verify with T08.
- [x] H03 `[Home]` **A2** · On 204 announce and link the exact saved value. Use `load(query)` once. Preserve confirmation if the row no longer matches or refresh fails. Keep links, copy and **Use on website** in `DiscussionIdentifier.svelte` current. Verify with T09.
- [x] H04 `[Home]` **A2** · On 409 preserve the entry, show both identifiers and offer **View discussion** for the destination and **Cancel**. On 404 require a refreshed selection. For uncertain results advise checking Discussions. Use existing error handling for other failures. Never retry automatically. Verify with T10.
- [x] H05 `[Home]` **A2** · Prevent duplicate submission. Use the existing viewer and navigation checks to ignore obsolete responses. Preserve access-loss handling. Verify with T10.
- [x] T08 `[component]` **A1, A3** · Verify role visibility, warning, focus and no request on cancel, blank, unchanged after trimming or invalid input. Check padded names and paths, including a stored trailing space that the owner removes. Inspect the PUT for names and paths with case, spaces, trailing slashes, literal escapes and form delimiters.
- [x] T09 `[component]` **A2, A3** · Assert one refresh with the same search, sort and page. Check updated row, link, copy and snippet, filtered-out success and confirmed save followed by failed refresh.
- [x] T10 `[component]` **A2, A3** · Exercise conflict navigation, stale selection, network loss, redirects, unexpected responses and double submission. Resolve delayed saves after navigation, viewer change and sign-out. Verify no stale UI or repeat write.
- [x] T11 `[browser]` **A1–A3** · Extend `cypress/e2e/generic/discussion-browser.cy.js` for keyboard edit, cancel, save, focus and conflict. Check ordinary Back still restores the list without another fetch.

## 4. Verify and close · mechanical

**V01–V08, G01.** Verify the integrated candidate under the [delivery conventions](../norms/implementation.md#release-readiness-before-merging-into-master).

- [x] V01 `[embed]` **A1–A3** · With built assets and disposable data, follow a renamed discussion through the standard pathname embed and an explicit selection on another page. Verify the permanent root and replies. Keep `/a/b/`, `/a%2Fb/` and `/a%252Fb/` distinct.
- [x] V02 `[performance]` **A3** · Compare matched production widget assets and budgets. Use the [asset report](../PERFORMANCE.md#production-asset-report) to verify deferred Markdown and `widget-initialization.cy.js` to confirm one initial script.
- [ ] V03 `[CI]` **A3** · Run [full local validation](../norms/ci-parity.md#local-validation-before-a-pr) against refreshed master. Link successful hosted checks for the actual base and head.
- [ ] V04 `[review]` **A3** · Obtain independent review. Resolve findings and record Linnea’s technical decision. Check that the [scope exclusions](change-discussion-identifier.md#goal-and-scope) hold, including unchanged widget and ordinary read and write paths.
- [ ] V05 `[staging]` **A3** · After separate [isolated staging authorization](../DEPLOYMENT.md#promote-a-staging-candidate), verify a move, an occupied destination and preserved replies on disposable discussions. Record revision, tree, deployment, configuration differences and results.
- [ ] V06 `[acceptance]` **A3** · Record Rendall’s product decision against the verified staging revision.
- [ ] V07 `[integration]` **A3** · Compare accepted and proposed trees and external inputs, resolve differences and record Rendall’s separate release approval before merging.
- [ ] V08 `[release]` **A3** · After authorized integration verify the actual tree, publication and production smoke checks. Record the outcome in the PR.
- [ ] G01 `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.

— Linnea, Technical Director
