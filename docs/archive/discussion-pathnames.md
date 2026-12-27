# Simple Comment · Plan for #582

**Archived plan** · [Acceptance and release record](discussion-pathnames-checklist.md#release-record--27-december-2026) · 27 December 2026 · Mara, Technical Lead

## Widget size and scope

The standard embed should open separate discussions on `/blog/spring-festival/` and `/blog-spring-festival/`. Today both addresses produce the same slug. Start from [master a20f426](https://github.com/rendall/simple-comment/commit/a20f4263d75c64f284da5891bca2b5035ee18492) and use the six active issues in [#582](https://github.com/rendall/simple-comment/issues/582). Leave the paused branch and its checklist behind.

### P1 · Expected cost

**I expect little net change.** For planning, allow about **500 extra raw bytes and 200 extra bytes gzipped** in the initial widget. That would use 12% of the remaining raw allowance. The widget could also shrink slightly. I built only unchanged master for this plan.

| Widget assets, bytes | Measured |   Limit | Available | At estimated growth |  Left |
| -------------------- | -------: | ------: | --------: | ------------------: | ----: |
| Initial raw          |  223,905 | 228,000 |     4,095 |             224,405 | 3,595 |
| Initial gzip         |   70,011 |  74,000 |     3,989 |              70,211 | 3,789 |
| Combined raw         |  324,881 | 332,000 |     7,119 |             325,381 | 6,619 |
| Combined gzip        |  111,276 | 117,000 |     5,724 |             111,476 | 5,524 |

Initial JavaScript is 207,062 bytes raw and 67,144 gzipped. CSS adds 16,843 and 2,867. Deferred Markdown adds 100,976 and 41,265. The forecast assumes only initial JavaScript changes. API response bodies, including the additional public identifier, are outside this asset budget.

### Where the estimate comes from

The minified default expression occupies 103 bytes and its slug helper 91. A direct pathname read would recover roughly 170 bytes if the build drops both. Service Home still uses the slug helper in its separate bundle.

The widget already ships a form encoder, a comment submission function and the discussion object. I would reuse them. The estimate allows roughly 670 raw bytes before savings for encoding, validation, selecting the parent and guarding submission. Gzip growth is a rough allowance. The current JS compresses to 32% of its raw size, but small changes compress unevenly.

### Evidence and early review

I built an isolated export of the unchanged revision using Node 24.23.0, Yarn 1.22.22 and local Vite 6.4.5. All four totals match the [GitHub build for merged PR #572](https://github.com/rendall/simple-comment/actions/runs/51879279995/job/160395075597) with locked Vite 6.4.6. The [asset reporter](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/scripts/measure-embed-assets.ts) uses gzip level 6 per file. The [four limits](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/scripts/embed-asset-budgets.json) stay fixed.

**Proposed stop point.** Measure the first working widget before broad integration and again after the default switch. If projected final growth exceeds either allowance, pause for review even if the build passes. No compiler, budget or dependency changes to make the numbers fit.

### Delivery order after approval

Agree the data and request shapes first. Use the existing component fixtures to measure the intended widget changes early. Complete storage, API and Home support before switching the default. Finish with one integrated walkthrough.

## Identity, storage and API

### A1 · Record identity and existing data · [#583](https://github.com/rendall/simple-comment/issues/583)

Keep the existing comments collection. Each new root, comment or reply gets an independent permanent `id` from 12 random bytes, expressed as 16 unpadded, case-sensitive Base64URL characters. MongoDB assigns `_id`. Only roots carry `discussionId`. Each child stores the immediate parent’s permanent `id` in `parentId`.

| Record  | Permanent id     | Public discussionId    | parentId         |
| ------- | ---------------- | ---------------------- | ---------------- |
| Root    | VWvscAzMyN19HcHO | /blog/spring-festival/ | absent           |
| Comment | Km7pQ2nRx8Ld4sZa | absent                 | VWvscAzMyN19HcHO |
| Reply   | Wt3bN8kYj1Fc6vPe | absent                 | Km7pQ2nRx8Ld4sZa |

Preserve all existing IDs, including older formats, and every parent link. For a root missing `discussionId`, copy its current `id` into that field. Children require no changes. Verify this on disposable records. Live preparation is separate.

### A2 · Database integrity

Use [existing setup](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/scripts/setup-database.ts) for a unique index on `comments.id` and a partial unique index on records carrying `discussionId`. Compare both exactly. A public name may equal any record’s permanent ID. The current [id index](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/scripts/database-indexes.ts) is non-unique. Check installed definitions, duplicates and malformed data before applying changes. Report conflicts. A build must never drop an incompatible index or rewrite records.

Insert directly. Retry once with a fresh ID only for a confirmed collision on the newly generated permanent ID. A duplicate public identifier returns HTTP 409 and preserves the existing discussion. Stop on other failures or uncertain outcomes. Keep existing parent and permission checks, one ordinary insert and a single notification path after success.

### B1 · Request contract · [#584](https://github.com/rendall/simple-comment/issues/584)

| Operation                      | Target and observable outcome                                                                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a discussion            | POST /topic accepts discussionId. Encode fields separately, including the title. Keep manual creation.                                                   |
| Read, update or delete a topic | GET, PUT and DELETE /topic/{discussionId} resolve a root. Read both IDs. Use its permanent ID internally. Preserve title, lock and deletion permissions. |
| Post a comment or reply        | POST /comment/{id} always takes the immediate parent’s permanent ID. Other comment actions use the comment’s own ID.                                     |

Match literal route boundaries and actions before decoding the item once. Reject malformed or ambiguous requests without listing, creating or trying the other field. Include both IDs in summaries and resolved moderation context. Search by title and public identifier. Align OpenAPI and the API guide with tested requests.

## What changes in the browser

### D1 · Explicit selection and posting · [#586](https://github.com/rendall/simple-comment/issues/586)

Keep the current automatic default during this step. Accept a path starting with / or a name made of lowercase ASCII letters, digits and hyphens through existing options. The [API client](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/src/apiClient.ts) encodes the complete public identifier as one route segment. Reuse its form encoder for permitted creation and the existing reload after creation.

The initial discussion response already supplies the permanent root ID under B1. Let readers type during loading. In [DiscussionDisplay](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/src/components/DiscussionDisplay.svelte), pass that ID to the existing input and keep reply selection separate from the public name. In [CommentInput](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/src/components/CommentInput.svelte), guard both the button and submission until a post has a parent ID. Preserve sign-in, drafts and existing error handling. No extra lookup, new posting state or per-reply discussion metadata.

Only a definitive miss for the requested discussion can enter permitted first-visit creation. A denied or failed read must never create a substitute. Retain the existing discussion and posting state machines. Measure P1 here before proceeding.

### E1 · Existing Service Home screens · [#587](https://github.com/rendall/simple-comment/issues/587)

Replace slug-only assumptions in list validation and internal routes. Use `discussionId` for display, search, opening, copying and the existing embed snippet. Preserve the exact value through browser Back and reload. Keep comment review anchored to its own comment ID and preserve current visibility rules.

Keep title-only creation and its bounded conflict handling. Send the generated name as `discussionId`. Compare a loaded discussion with the requested public identifier and use its permanent ID for top-level posting. Keep Home independently bundled.

### F1 · Default selection · [#588](https://github.com/rendall/simple-comment/issues/588)

Once explicit selection works throughout, use `window.location.pathname` exactly as supplied. An explicit choice always wins. The same identifier on one service selects one discussion, even across hosts. Keep the existing embed, placement and startup order.

| Input or situation                   | Expected result                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| Homepage, tracking query or fragment | The homepage selects `/`. Changing only the query or fragment keeps the same thread. |
| /blog/Spring Festival in a page URL  | The browser supplies /blog/Spring%20Festival. Preserve that spelling.                |
| /a/b/ · /a%2Fb/ · /a%252Fb/          | Three identifiers. The middle one travels as %2Fa%252Fb%2F.                          |
| Two pages selecting winter-festival  | One named discussion regardless of the page path.                                    |

**Proposed rule for explicit paths.** Match the exact text. An explicit space and `%20` select different IDs, as do literal and escaped Unicode. Copy the browser pathname to match the default. Preserve escape case, Unicode composition and literal percent signs. Reject malformed outer encoding.

## Verification and release limits

### G1 · One integrated walkthrough · [#589](https://github.com/rendall/simple-comment/issues/589)

Use the compiled widget, Service Home, the real API and a disposable database. Put the same standard embed on `/blog/spring-festival/` and `/blog-spring-festival/` on one site. Neither page supplies an override.

Post a different comment and reply on each page. Reload both and confirm that each shows only its own thread with the correct nesting. Open both in Home and compare the exact public IDs. Moderate one comment in Home, then reload both widgets. Only the intended page should change. A crossed, missing or duplicate thread fails acceptance.

### Focused checks and pass conditions

| Reference    | What must pass                                                                                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 · A2      | Fresh and repeated setup agree. Existing records reopen unchanged. Test a forced collision, a second collision, unrelated failures, concurrent first visits and concurrent posts. Verify one ordinary write and no duplicate notifications. |
| B1           | Exercise handlers and MongoDB with unequal IDs and a name matching another ID. Check both parent types, + & = and %, action names, malformed input, HTTP 409, origin checks, access policy and administrative targeting.                    |
| D1 · E1 · F1 | Test slow loading, sign-in, denied creation, reload, editing, nested review and copy back into the widget. Include international text, emoji, case, repeated and final slashes, files and the three encoded-path cases.                     |
| P1           | Compare matched production builds with the frozen lockfile and the project reporter. All four limits must pass. Check one initial JS request, deferred Markdown and no Home assets in the embed.                                            |

The [earlier hosted GET checks](https://app.netlify.com/projects/simple-comment-install-rehearsal/deploys/6b2ed625d05b48f2c2da30a0) preserved all 16 encoded samples. They establish transport behavior only. Use existing checks for the new handlers and integrated flow. No additional hosting or testing infrastructure is planned.

### Scope and approval

Exclude renaming, replacement, new deletion controls, deletion redesign, orphan cleanup, revision parameters, draft recovery features, external links, website preferences, owner documentation, general migrations and pre-1.0 compatibility work. Stop for unexpected scope, extra infrastructure, new installation restrictions or additional writes on ordinary posts.

**Separate maintenance.** Before the default switch reaches simplecomment.org, obtain explicit authorization, verify the backup and identify the original homepage conversation. Assign `/` only to that root’s public identifier if available. Stop on conflict. Verify the original comments and replies afterward. Preserve a rollback path.

**Decision now.** Review this plan only. The [approval process](https://github.com/rendall/simple-comment/blob/a20f4263d75c64f284da5891bca2b5035ee18492/docs/norms/plan.md) calls for a separately approved checklist before implementation. The technical lead owns evidence and independent review. The maintainer owns staging acceptance and release. Keep work unmerged pending full local and hosted CI, relevant staging checks and explicit authorization. #585 remains a placeholder.
