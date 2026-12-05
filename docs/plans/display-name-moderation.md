# Moderate public display names

Status — Proposed for coordinated review

[#316](https://github.com/rendall/simple-comment/issues/316) · [Plan conventions](../norms/plan.md)

## Goal

Give installation owners a way to prevent objectionable display names from appearing in public, while letting visitors use legitimate names that happen to match a private moderation term.

## Intent

People can keep participating while their chosen name is reviewed. Readers see the previous public name, or a neutral label when there is no public name. The account holder can propose another name. A moderator can review the submitted name or take down a name that is already public. The author's identity and avatar stay the same, and each comment keeps its own publication decision.

## In Scope

### Decide what becomes public when the profile changes

- Keep one public name and at most one private name submission per active account. Treat an existing stored name as public on upgrade. Use a neutral label such as “Community member” when there is no public name. Keep the label distinct from the stored candidate so the widget cannot accidentally submit it as the person's chosen name.
- Validate a proposed name using the existing display-name rules, then check it on the server using the existing private term loader and case-insensitive, NFC-normalized literal substring matcher. A match queues a review and preserves the public name. A clean replacement publishes immediately and clears a pending automatic review when no manual hold is in force. An unchanged value or unrelated profile edit leaves the name decision intact. Apply the same name checks to user-supplied names from privileged accounts. The configured owner's fixed bootstrap name is a server-provided default.
- Put the decision in the account service where profiles are created or renamed. Cover registered and guest creation in the current `POST /user` flow and self and authorized administrative updates via `PUT /user/:id`, including returning guests. If #293 lands first, wire the same decision into its proposed guest creation in `POST /gauth`. If #316 lands first, #293 must carry the decision into that path before removing the old one. In either order, run the combined account-creation and return-to-account checks before release. Name review is a successful profile outcome and leaves session issuance and guest recovery to their existing owners. [Current account service](../../src/lib/MongodbService.ts) · [Guest sign-in](../../src/lib/auth-service.ts) · [#293 proposal](https://github.com/rendall/simple-comment/issues/293#issuecomment-7437912598)
- Keep the existing private terms configuration and package the file only with server functions that evaluate name writes. Use the existing build-time validation to fail the build for an invalid terms file. An absent or empty file leaves automatic term checks inactive. If the file cannot be read or parsed at runtime, log a generic configuration error and continue profile creation and updates without automatic term checks. Preserve existing manual holds in all cases. Keep matched terms and file contents out of responses and logs. A review outcome may still allow someone to infer a match by testing names. [Moderation guide](../MODERATION.md) · [Netlify packaging](../../netlify.toml)

### Give visitors and moderators a small review flow

- Show the submitted name and a neutral review notice in the signed-in account view, with a way for both guests and registered users to enter a replacement. A guest signing back in with no intentional name edit keeps their existing published and pending state. Clear private review data from the UI on logout or account switch, and keep it out of persisted guest recovery data. Reuse the current account and comment moderation UI patterns.
- Add a small moderator-only review list to the existing signed-in UI. It needs to work for accounts that have never commented and show only the account identifier, public name, proposed name, and available actions. Approve publishes the reviewed submission. Dismiss removes that submission and keeps the existing public name or neutral label. Use a submission revision when approving or dismissing so a concurrent edit, even one that changes back to the same spelling, cannot inherit an old decision.
- Provide a manual action to hide a published name from a discussion or by locating the account in the review UI. Hide the exact public version the moderator saw. Replace it with the neutral label, preserve any already-pending proposal, and require review for replacements while the manual hold is in force. Approval of a specific replacement lifts the hold. Dismissal keeps the neutral label and the hold in place. Name writes, review, and manual hides must update only name-related fields atomically and must fail if the target has been deleted. A profile edit that changes other fields must never restore stale name data.
- Require effective moderator privileges and a strictly lower-privilege target to list, inspect, approve, dismiss, or manually hide a name. The same rule excludes self-review and peer review, including for the configured owner. An owner whose proposed name is held can still submit a replacement that passes the automatic check. Keep these capabilities separate from editing another person's profile, changing roles, or reading their email or guest challenge. Record the approved behavior and configuration in [MODERATION.md](../MODERATION.md).

### Keep public and private representations separate

- Resolve all public names from the public account value or neutral label on the server. Cover public user detail and list responses, topic and focused-comment responses with nested replies, and comment create and edit responses. The embedded author object always carries the public name, even in a moderator or author response. Build attribution and avatar accessibility text from that object. Keep existing anonymization for deleted authors and comments.
- Expose pending names only in the account holder's private profile and authorized review responses. Use explicit response fields, non-cacheable private responses, and the existing viewer guards. Keep private name data out of comment payloads, notifications, and public bundles. Update the OpenAPI contract to distinguish the two views. A fresh discussion read reflects a name decision through the existing author lookup. Tabs holding an already published name update on refresh. [User projections](../../src/lib/backend-utilities.ts) · [Discussion widget](../../src/components/DiscussionDisplay.svelte) · [API contract](../../src/schema/simple-comment-openapi3.json)
- Keep the automatic display-name-derived handle suggestion in signup. Use #274's planned validation boundary for suggested and manually entered handles. Public user and author IDs can contain a handle derived from a held name, and we accept that exposure. Existing handles and API IDs stay stable. [Signup form](../../src/components/Login.svelte) · [#274 proposal](https://github.com/rendall/simple-comment/issues/274#issuecomment-7437820353)

## Out of Scope

- A one-time scan, migration, or retroactive recheck of existing names when the terms file changes. Use manual moderation for already-published names.
- Handle-content moderation, account ID migration, hiding public IDs, new infrastructure for identifiers, changing handle syntax or login identifiers, and applying term checks to email addresses.
- Changes to comment publication, replies, comment notifications, or session policy. Separate term lists, new notification infrastructure, a full administration dashboard, and live invalidation of already-open discussions.

## Acceptance Criteria

- A matching name on a new account results in a neutral public label and private review notice. A matching rename keeps the previous public name. Approval publishes the exact reviewed submission. A clean replacement clears an automatic review. An unchanged profile save and returning-guest sign-in without a name edit preserve the current decision.
- An authorized moderator can review an account with no comments, dismiss a submission, and hide an already public name. Review and manual actions are limited to strictly lower-privilege accounts. A manual hold survives replacement or dismissal until an authorized moderator explicitly approves the current replacement. Stale actions and deleted targets cannot change the name decision.
- Public responses and the widget never use the pending name as display metadata, including in attribution and avatar text. A response from a previous viewer cannot restore private data. Public account IDs retain their existing form. Moderation changes leave avatar identity, discussion structure, and all comment publication decisions intact.
- Signup still suggests a handle derived from the display name. Suggested and manually entered handles follow #274's validation contract, and existing account IDs and login behavior remain usable.
- An invalid terms file fails build validation. A runtime read or parse failure logs a generic error, allows profile creation and updates to continue, and leaves manual holds in effect.
- Ordinary discussion reads keep their existing database request count and author joins. No visitor startup request is added. Only an authorized moderator opening the review list fetches it.

## Validation Strategy

- Use harmless synthetic terms to test normalization, a legitimate substring match, clean replacement, empty, unreadable, and invalid term sources, manual holds, and no-op updates. Confirm a malformed deployment fixture fails build validation, and simulate a runtime read or parse failure to verify profile writes, hold state, and confidential logging. Exercise race cases using conditional writes against MongoDB, including rename after review, changing back to a prior value, and deletion before approval.
- Test the API contract for signed-out viewers, another ordinary account, the account holder, and moderators acting on lower-, equal-, and higher-privilege accounts. Exercise both review reads and moderation writes, including denied self-review. Inspect complete response bodies across user detail and lists, topics, focused comments and descendants, and write responses. Check that held, manually hidden, and deleted comments keep their existing visibility and that admin or moderator context cannot place a proposed name into a comment response.
- Run a disposable local browser smoke test covering registered signup, guest signup and return, self-service renaming, moderation of a never-posted account, and manual hiding in an existing nested thread. Test viewer switching with a delayed private response. Confirm that signup still suggests a derived handle through #274's validation path, and exercise the final bootstrap contract with #293.
- Compare matched ordinary discussion reads against the base using the same fixture and inspect the query shape and request counts. Verify packaged functions receive the harmless terms fixture and that the public build omits it. Run the required `yarn run ci:local` separately from the browser checks. [Performance policy](../PERFORMANCE_POLICY.md) · [CI parity](../norms/ci-parity.md)

## Coordination for Review

#274 owns handle validation, including validation of the existing suggestion. #293 owns the bootstrap contract. During coordinated review, confirm the landing order and the authoritative guest profile write so both plans cover the same creation path. Checklist authoring follows approval of the coordinated plans.
