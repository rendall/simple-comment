# Prepare discussions in Service Home

**Archived · 23 December 2026.** [Service Home release and verification](https://github.com/rendall/simple-comment/issues/530#issuecomment-7989069579) · [#533 merged at `5bf8a70`](https://github.com/rendall/simple-comment/commit/5bf8a70a750301d5e2bf013cfed03fbc0d58a91a)

The [original creation flow](https://github.com/rendall/simple-comment/pull/533#issuecomment-7966730384) was accepted. [F31](create-discussions-from-titles.md) subsequently replaced manual identifier entry with title-only creation and automatic collision handling. Webpage associations remain separate.

[Issue #529](https://github.com/rendall/simple-comment/issues/529) · [Service Home #530](https://github.com/rendall/simple-comment/issues/530)

The delegated feature-branch lead reviewed and approved this technical plan and then the separate executable checklist on 17 December 2026. Maintainer acceptance and release are pending.

## Plan

An administrator or owner can prepare a discussion before publishing a webpage. Add a secondary form to the #528 browser. Use the existing topic POST with an explicit manual intent. Check active administrator authority on the server even where ordinary first visits are permitted. Preserve existing cookie, origin and first-visit policy checks. Validate an explicit identifier, percent-encode the title and create an unlocked topic.

Prevent repeated submissions while pending. Retain the form on failure, offer the existing discussion on conflict, and open the shared conversation after a confirmed creation. Show its copyable ID and a following module that configures the ordinary Connect embed before startup. Do not change widget initialization, store page URLs, edit policy or grant new rights.

During AC3 review, concurrent requests reproduced a race between checking a free ID and inserting a discussion. The integration lead approved using MongoDB’s unique `_id` index to settle simultaneous creation. Preserve the legacy ID lookup and existing records. Derive new topic ObjectIds from the first 12 bytes of SHA-256 over `topic:` followed by the identifier, on both creation paths. Use `dateCreated` for the posting time. Only report a duplicate after confirming the ID exists.

The acceptance criteria are AC1–AC7 in #529. Test authorization and persistence in disposable MongoDB, interaction and failure handling in component tests, and custom ID startup with a production widget. Verify that administrative features remain outside the ordinary widget.

## Checklist

### Server behavior · C01, T01

- [x] C01 [backend] Route manual intent in `topic.ts` and check privileges and input in `MongodbService.topicPOST`. AC1, AC2, AC7. Verify with T01.
- [x] T01 [tests] Exercise the handler with enabled and disabled first visits, roles, duplicate IDs and punctuation. Check simultaneous manual and automatic creation and existing legacy IDs. Repeat topic-origin checks. AC1–AC3, AC6, AC7.

### Home behavior · C02, T02, T03

- [x] C02 [frontend] Add the Home-only client, `CreateDiscussion` and `DiscussionIdentifier`. Connect to #528. AC2–AC6. Verify with T02 and T03.
- [x] T02 [tests] Exercise validation, pending state, encoding, errors, duplicate choice, navigation, stale completion and copying. AC2–AC5.
- [x] T03 [embed] Open a prepared ID using a following module and the compiled widget. Check the topic read and absence of an automatic creation. AC6, AC7.

### Delivery and closeout · mechanical · C03, V01, R01

- [x] C03 [docs] Explain manual posting, permission boundaries and embedding in the [creation guide](../create-discussion.md). AC1, AC5, AC6.
- [x] V01 [integration] Record focused verification, production asset evidence and outstanding release checks with #530. AC1–AC7.
- [x] R01 [governance] After acceptance, archive this plan and checklist together, preserve decisions and evidence, repair links and mark complete in the archived copy.

## Verification on 17 December 2026

- **T01** — 162 tests passed across the manual-topic, topic-origin and MongodbService suites on disposable MongoDB 8.2.1. The 18 manual creation tests include privileges, trusted cookie requests, disabled first visits, readers adding comments, encoding, unlocked creation, legacy IDs and collisions. A mixed race of ten manual and automatic submissions produced one 201 and nine 409 responses with the winning title intact. An unrelated database conflict returned 500. The independent reviewer also repeated races with 2, 3, 5 and 10 contenders.
- **T02** — All nine creation component tests passed. Coverage includes repeated submission, validation, exact encoding, retained inputs, permission loss, late completion, existing-discussion navigation, copy fallback and the module example. Focused lint and TypeScript formatting passed.
- **T03** — Chromium 138 at 375 × 812 loaded an HTML page containing the production widget and the module from the [creation guide](../create-discussion.md). A local test harness routed the topic read to a disposable database. With first visits disabled, the service denied an automatic creation, the owner prepared `spring-festival` and a reader posted a Markdown reply. The widget fetched that topic once, rendered the formatted reply and sent no POST. The database contained one topic.
- **V01** — The production source maps included both components only in the Home entry. The combined feature snapshot passed the widget budget on Node 24.23.0. Initial assets measured 224,984 bytes raw and 72,293 gzip. Including deferred Markdown they measured 326,682 bytes raw and 114,456 gzip. Full branch checks and maintainer acceptance are tracked under #530.
