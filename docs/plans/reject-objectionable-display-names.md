# Reject objectionable display names

Draft for maintainer review. [Issue #423](https://github.com/rendall/simple-comment/issues/423) · [Product decision on PR #422](https://github.com/rendall/simple-comment/pull/422#issuecomment-7443133143)

## Goal

For 1.0, reject new public display names that match the installation’s existing private moderation terms.

## Intent

When someone signs up or chooses a different display name, the server checks the name against the site’s private list. A match stops the signup or edit. The visitor sees “Please choose another display name.” in the usual error message and can try again. The same error applies when a substring catches a legitimate name. People can keep using a name they already saved.

## Engineering Assessment

- The three server write paths are `MongodbService.userPOST()` for registered signup, `gauthPOST()` for first guest signup, and `userPUT()` for profile edits. The configured owner’s default name comes from `initializeOwner()` and is separate from submitted profile names. This is the account boundary established by #293. [Account service](../../src/lib/MongodbService.ts) · [#293 handoff](https://github.com/rendall/simple-comment/issues/316#issuecomment-7441849957)
- The comment service already has a lazy, cached, case-insensitive literal substring matcher with Unicode normalization. `netlify.toml` packages the optional private file for the `comment` function. The login form already displays plain-text API errors. [Term matcher](../../src/lib/comment-publication.ts#L31) · [Terms loading](../../src/lib/moderation-terms.ts) · [Netlify packaging](../../netlify.toml#L10) · [Form errors](../../src/components/Login.svelte#L265)
- Returning guest sign-in currently sends both profile fields when either changes, and `userPUT()` writes the merged profile. An email edit can therefore resend a cached name and overwrite a newer one. The existing client already supports sending either field on its own. [Guest recovery](../../src/lib/auth-service.ts#L472) · [Partial update client](../../src/apiClient.ts#L114) · [Profile write](../../src/lib/MongodbService.ts#L603)

## In Scope

### Check names before writing accounts

- Expose the existing `containsModerationTerm()` check for reuse by the account service, which already imports `comment-publication.ts`. Call the plain-text matcher directly on the name value the route would persist. Comment links, Markdown analysis and comment publication continue through their existing path. [Matcher](../../src/lib/comment-publication.ts#L33)
- Apply the check to the trimmed name in `userPOST()` and the already validated `trimmedName` in `gauthPOST()`. Keep the existing request, authorization and field-validation rules. Return the existing plain-text `400` error with “Please choose another display name.” on a match, before inserting an account or issuing credentials in either guest response mode. Apply the same name rule to all permitted writes, including those by an administrator. [Registered signup](../../src/lib/MongodbService.ts#L373) · [Guest signup](../../src/lib/MongodbService.ts#L1292) · [Guest response modes](../API.md#gauth)
- In `userPUT()`, compare a supplied name with the stored name after trimming both for comparison. Leave an omitted or equivalent name out of the write. Check a distinct name explicitly supplied by the widget or an API client using the value that would be saved. Reject the whole update on a match so the prior name and any other profile fields stay intact. Limit the update to its permitted fields so an email-only write cannot restore an older name after a concurrent rename. Keep the existing account and role checks, validation rules and success response. [Profile update](../../src/lib/MongodbService.ts#L535)

### Reuse existing errors and guest recovery

- Let the current signup and guest forms show the server response through the existing error state. A failed signup or guest edit can be retried from the same form. Keep the current authentication operation, verification, saved guest credentials and draft handling. On returning-guest updates, send just the fields the visitor changed using the existing partial update call. Recovery with the saved name skips name screening, and an email-only edit sends no name. [Form error handler](../../src/components/Login.svelte#L265) · [Guest authentication](../../src/lib/auth-service.ts#L472) · [Draft outcome](../../src/components/CommentInput.svelte#L79)

### Package and document the existing private list

- Include `moderation-terms.txt` in the `user` and `gauth` Functions alongside `comment`. Reuse the optional private upload, build validation and lazy runtime loading. A missing or empty list adds no term restriction. An invalid file supplied to the build fails validation. An unreadable or invalid packaged file uses the existing generic runtime diagnostic and continues without term screening. Public assets, API errors and logs carry no terms or matched names. [Netlify settings](../../netlify.toml#L10) · [Operator guidance](../MODERATION.md#configure-the-private-terms-list)
- Document the existing `400` shape and neutral message for the three operations in OpenAPI 3 and the API guide. Update moderation and configuration guidance for the additional Functions. Point the 1.0 display-name roadmap item to #423 and keep #316 available for future design. [OpenAPI](../../src/schema/simple-comment-openapi3.json) · [API](../API.md) · [Configuration](../CONFIGURATION.md) · [Release roadmap](../RELEASE_READINESS.md)

## Out of Scope

- A review queue, moderator renaming tools, approvals, exceptions, profile management, new matching rules or a new terms list. [Broader exploration #316](https://github.com/rendall/simple-comment/issues/316) · [Closed reference PR #422](https://github.com/rendall/simple-comment/pull/422)
- Retroactive scans, data repairs, changes to handles or other validation policy, and changes to comment visibility, session issuance policy or recovery of malformed legacy profiles.

## Acceptance Criteria

- An otherwise valid registered signup, first guest signup or intentional rename that matches receives `400` and the same neutral message. Rejected signups leave no account, rejected first guest signups send no cookie or token, and rejected edits preserve the original profile. A permitted replacement name can be submitted through the same form or API.
- A guest with an existing valid recovery flow recovers the same ID and challenge when the saved name matches the list. An email-only or equivalent-name update leaves the stored name intact, including when a rename and an email edit overlap. Existing signup and update authorization and response contracts still apply.
- The private file reaches the three intended Functions and stays out of served assets. A rejection reveals only the neutral message. The normal read paths and successful authentication request sequences require no extra reads or requests.

## Validation Strategy

- Use a harmless synthetic list in existing backend fixtures. Cover all three writes, a match inside a longer name, case and Unicode normalization, an allowed name, no write on failure, and both guest response modes with no credentials on rejection. Exercise unchanged and padded saved names, an email-only edit, a rejected rename with another field, and an email-only write overlapping an accepted rename. Keep the comment-moderation, terms-load, origin and authorization regressions passing. [Service tests](../../src/tests/backend/MongodbService.test.ts) · [Guest handler tests](../../src/tests/backend/session-cookie-origin.test.ts) · [Terms tests](../../src/tests/backend/moderation-terms.test.ts)
- Reuse the existing widget and browser fixtures to show the neutral error, retry with a permitted name and protect a pending draft from submission on rejection. Reuse the guest request traces to verify that recovery without edits sends no profile write and an email-only write contains just the email. Verify that successful sign-in uses the usual requests. [Login regressions](../../src/tests/frontend/components/Login.auth-service.test.ts) · [Guest auth regressions](../../src/tests/frontend/auth-service.login-guest.test.ts) · [Browser smoke](../../cypress/e2e/generic/auth-draft-dismissal.cy.js)
- Build locally with the harmless fixture. Verify that the packaged `comment`, `user` and `gauth` Functions apply it and that the file and fixture term are absent from public `dist` assets. Run `yarn run ci:local` and the required GitHub checks, including the production asset budgets. Report matched before-and-after asset sizes for the widget payload change and check the existing startup request count. Reuse the existing release rehearsal for any hosted check. [CI parity](../norms/ci-parity.md) · [Asset measurements](../PERFORMANCE.md#production-asset-report) · [Release rehearsal #400](https://github.com/rendall/simple-comment/issues/400)

## Conformance QC

- **Intent clarity issues** — None. The plan describes the rejection and retry in the existing form.
- **Missing required sections** — None.
- **Ambiguities and assumptions to resolve** — Review the trimming comparison for edits and the decision to retain the current runtime behavior when the optional terms file cannot load.
- **Validation strategy gaps** — None. The strategy covers each write, guest continuity, packaging and the existing asset checks.
- **Traceability readiness** — Write paths, user outcomes and validation evidence have direct references.
- **Readiness for checklist authoring** — Pass on conformance. Maintainer approval of the plan is the checklist gate. [Plan conventions](../norms/plan.md)
