# Cross-site authentication investigation checklist

**Approved and executed on December 4, 2026.** [Investigation report](../archive/cross-site-authentication-investigation.md)

Source plan: [Cross-site authentication investigation](cross-site-authentication-investigation.md) · [Approved scope in #388](https://github.com/rendall/simple-comment/issues/388#issuecomment-7395469299)

## Scope Lock

- Compare the current HTTPS widget and API with one fresh-install opt-in partitioned-cookie candidate in disposable environments. Keep existing session protection, participation policy and request paths.
- Check topic selection and permission to create a fresh topic independently. Assess an explicit site-wide creation policy from the evidence and keep the current path-restricted policy in the comparison.
- Target current Chromium, Firefox and Safari. Record actual verification and limits, including iOS availability. Use the existing guest recovery and logout behaviors as controls and link any change they warrant to #213.
- Publish the investigation and a recommendation in #388. Apply the stopping conditions throughout and record conditional or unavailable cases with their reasons. Production proposals follow separate review. [Scope](cross-site-authentication-investigation.md#in-scope) · [Exclusions](cross-site-authentication-investigation.md#out-of-scope) · [Stopping conditions](cross-site-authentication-investigation.md#stopping-conditions)

## Atomic Checklist

- [x] T01 `[setup]` Establish the common reference environment. Pin the source, production flags and the status of #299 and #293 at that revision. Prepare a disposable database, test identities and nested HTTPS pages for the API's own origin, a different origin on the same site, and two unrelated sites that use the same API. Record the exact origin entries, topic policy, widget/API addresses, privacy settings and available browser versions. Run the existing auth-service tests, `src/tests/backend/utilities.test.ts`, `src/tests/backend/api.test.ts` and `src/tests/backend/cookie-write-origin.test.ts` as functional references.
  - Evidence. Pinned master at `85b46dc` and the approved checklist at `70a8ead`. The real HTTPS widget read a seeded topic and verified a fresh signed-out profile in Chromium 156. The selected backend tests passed 111 cases and the frontend unit command passed 225. The pinned source still has the #299 issuance and #293 verification behaviors.
  - Trace
    - “Pin one source revision and build settings.” (In Scope)
    - “Use a disposable database, test identities and nested HTTPS pages with the real widget.” (In Scope)
    - “Reuse the repository's auth, API and trusted-origin tests as functional checks.” (Validation Strategy)

- [x] T02 `[validation]` Verify topic selection and creation. Load one known existing discussion and check the URL-derived ID on a fresh page. With creation enabled for an ordinary reader, give two fresh nested pages distinct stable IDs using `setSimpleCommentDiscussion()` and verify separate topics. Open the first ID through a different permitted URL and check that it selects the existing discussion. Compare the observed origin-only, full and missing referrers on fresh creation, including the exact-origin and scoped-pattern configurations. Using `topicPOST()` and `isAllowedReferer()`, record how an explicit site-wide trusted-origin option could coexist with path restrictions.
  - Evidence. The real widget created separate discussions for two explicit IDs, then reused the first ID through another URL. Origin-only creation returned 201. Full referrer creation returned 403 with only the exact origin and 201 with the scoped path pattern. Missing referrer returned 403. The report retains an explicit origin-wide creation option for separate review.
  - Depends on T01.
  - Trace
    - “Verify that two nested pages can use distinct, explicit stable discussion IDs.” (In Scope)
    - “Reuse an ID at a different allowed URL and confirm that it selects the same discussion.” (In Scope)
    - “Test first-topic creation with the browser's actual origin-only, full and missing referrer cases, using exact origin entries and a scoped page pattern where relevant.” (In Scope)
    - “Assess an explicit site-wide policy for trusted origins alongside existing page-path restrictions as a design option.” (In Scope)

- [x] T03 `[validation]` Record the current Chromium session controls. With the unmodified cookie policy, use the API's own page, the different-origin same-site page and the first unrelated HTTPS page. Use `IS_CROSS_SITE` and exact trusted origins appropriate to the topology. Keep ordinary third-party blocking enabled in the unrelated profile. On known-readable topics, record sign-in, verification after reload, reply and logout where the session works. Where it fails, record the first failing step and the sanitized browser cookie disposition. Identify a known-good existing path for the matched comparisons.
  - Evidence. The same-origin and same-site cross-origin controls signed in, returned 200 from verification after reload, accepted a reply and cleared the session on logout. The unrelated site returned 200 to sign-in and then 401 to verification. Chromium reported UserPreferences for the blocked unpartitioned cookie.
  - Depends on T01 and T02.
  - Trace
    - “Compare the API's own page, different origins on the same HTTPS site, and an unrelated site in a current Chromium profile with ordinary third-party cookies blocked.” (In Scope)
    - “Use known-readable discussions for the session comparison.” (In Scope)
    - “Use real credentialed browser requests for acceptance, persistence and clearance of cookies.” (Validation Strategy)

- [x] C01 `[experiment]` Prepare one isolated opt-in cookie candidate from the pinned source. In the disposable copy, include `Partitioned` on the cross-site cookie-setting responses in `src/functions/auth.ts` and `src/functions/gauth.ts` and the matching expiry response in `src/lib/MongodbService.ts` (`authDELETE()`). Keep the cookie `Secure` and `HttpOnly` with `Path=/` and `SameSite=None` in that mode. Capture the patch, setting and build command with the investigation evidence.
  - Evidence. Built the disposable opt-in from the common source. Its patch adds Partitioned to the two issuance headers and the corresponding expiry header when the lab-only setting enables it. Patch SHA-256 `fa86622a6d2694ca726d62345c0f39c705a4a2dd226b7dfd24cf899094a2a383`.
  - Depends on T03.
  - Validate with T04 through T10 where applicable.
  - Trace
    - “Compare one fresh-install opt-in partitioned-cookie policy using the same API and widget.” (In Scope)
    - “Apply the partition attribute on both issuers and on the matching expiry response.” (In Scope)
    - “Preserve the existing cookie security attributes, token contract, CORS, trusted-origin and moderation rules, routes and request sequence.” (In Scope)
    - “Keep the candidate in a disposable copy of the source.” (In Scope)

- [x] T04 `[validation]` Compare the Chromium session lifecycle. Exercise ordinary signup and sign-in, the configured owner's first sign-in and new-guest bootstrap on the first unrelated page in both builds with ordinary third-party cookies blocked. Verify the intended identities on reload and navigation and through a test post and reply where a session is established. Check one held-comment visibility case, logout through a fresh verification and one short-lived test session for expiry. Verify the known-good same-site arrangements with the candidate opt-in off. Record the first failing step for each blocked path and whether the clean opt-in is viable.
  - Evidence. With ordinary third-party cookies blocked, all four unmodified flows issued a response and failed verification with 401. All four candidate flows verified, retained identity on reload and navigation, accepted authenticated posts and replies, and verified 401 after logout. Visibility, short-lived cookie expiry and both same-site opt-out controls passed. The opt-out fixture name was corrected before its browser cases ran.
  - Depends on C01.
  - Trace
    - “Exercise ordinary signup and sign-in, first-time owner sign-in, new guest bootstrap, reload and navigation, authenticated post and reply, and logout verified after reload.” (In Scope)
    - “Cover one test of session expiry, one moderation visibility check and the supported same-site arrangements.” (In Scope)
    - “For a passing session case, show the intended identity through verification and an authorized write after reload, then confirm clearance after logout.” (Validation Strategy)

- [x] T05 `[validation]` Check returning guest identity with #213 as the reference. On a working baseline path and the viable candidate path, begin with a guest who has posted and has saved recovery credentials. Clear the test session cookie while preserving those credentials before startup and confirm the `/verify` outcome. Compare `init()` and `loginGuest()` in `src/lib/auth-service.ts` with reusable and unusable credentials. Record credential presence after startup, the identity used on return and access to an existing comment as its author. Compare with explicit logout and record any migration limitation for existing guest authors.
  - Evidence. Both builds cleared saved recovery credentials on startup `401`, then created a different guest without edit access to the earlier comment. Retained reusable credentials recovered the original author, while rejected credentials led to a new guest. Explicit logout cleared credentials in both builds. This reproduces the existing #213 limitation.
  - Depends on T04.
  - Trace
    - “Compare recovery after a missing or expired session when reusable guest credentials are already present, and note the behavior with unusable credentials.” (In Scope)
    - “Include the startup 401 case where the cookie is absent and the saved guest credentials are still present before initialization.” (In Scope)
    - “Record whether startup clears the saved credentials, which guest returns and whether they can still act as the author of an earlier comment.” (In Scope)
    - “Use the existing explicit-logout policy as its own comparison.” (In Scope)

- [x] T06 `[validation]` Verify partition isolation. In one candidate browser profile, sign in on the first unrelated site and check that the second site and the API's demo start independently. Establish separate test sessions on the second site and demo. Sign out on the first site and verify the resulting identities on all three pages after reload.
  - Evidence. One Chromium profile held three distinct partition keys and three intended identities across two unrelated sites and the API demo. Logout on the first site removed only its cookie. Reload verified 401 there and 200 with the expected identities on the other two pages.
  - Depends on T04.
  - Trace
    - “Separate browser sessions on unrelated top-level sites are acceptable.” (In Scope)
    - “Confirm separate identities and logout scope on two unrelated sites and the API's own demonstration page in one browser profile.” (In Scope)

- [x] T07 `[validation]` Check one legacy transition and rollback. In the separate lab profile that accepts an unpartitioned session, establish it through the current sign-in flow. Compare cookie presence, selected identity and logout after enabling the candidate on the same API. Exercise rollback and check whether an old session becomes active unexpectedly. Use T05's guest evidence when assessing migration. Record the supported transition or the reason to limit the proposal to fresh installs.
  - Evidence. In the different-origin same-site control, the legacy and partitioned cookies coexisted. The API still resolved the legacy identity after the second sign-in. Candidate logout expired only the partitioned cookie. Reload and rollback both kept the original legacy identity signed in. Limit the simple opt-in to fresh installations.
  - Depends on T04 and T05.
  - Trace
    - “Check one transition and rollback with an existing unpartitioned cookie in a profile that accepts it.” (In Scope)
    - “Account for guest recovery if the candidate is ever introduced to an existing installation.” (In Scope)
    - “The matrix accounts for both issuers and matching expiry, same-site behavior, returning guest recovery, legacy cookie selection and cleanup, and isolation across unrelated sites.” (Acceptance Criteria)

- [x] T08 `[validation]` Verify the available target browsers. When Chromium has demonstrated viability, compare the ordinary baseline and candidate in current Firefox and actual Safari. On the same unrelated HTTPS page exercise sign-in, verification after reload, a reply and sign-out. Record exact browser/OS versions and effective privacy settings. Record iOS observations if available and any unverified platforms in the matrix.
  - Evidence. Chromium 156.0.8078.79 on Linux passed the clean cross-site lifecycle under forced third-party-cookie blocking. The available Firefox ESR 153.8.0 package identified its version, but the headless automation session could not reach a test page, so Firefox remains unverified. Actual Safari and iOS were unavailable.
  - Depends on T04.
  - Trace
    - “Target current Chromium, Firefox and Safari, subject to actual verification.” (In Scope)
    - “Record iOS coverage if available.” (In Scope)
    - “A verified desktop recommendation can proceed independently of iOS coverage.” (In Scope)
    - “Exercise sign-in, verification after reload, a reply and sign-out.” (Validation Strategy)

- [x] T09 `[validation]` Confirm one representative hosted installation on a disposable deployment when available. Use a fresh nested HTTPS page to verify topic creation and the origin and referrer observed by the API. Verify that the session persists through reply and reload, then confirm cookie expiry on logout as delivered by the hosted response. Record the exact configuration or the missing coverage.
  - Evidence. Hosted smoke deferred because a disposable Netlify API and unrelated publisher were unavailable. The loopback HTTPS adapter used compiled handlers and real credentialed browser requests. Keep the current hosting guidance until a representative hosted deployment passes the smoke test.
  - Depends on T02 and T04.
  - Trace
    - “Verify one representative disposable hosted deployment before recommending production installation instructions for a new arrangement.” (In Scope)
    - “On an available disposable hosted deployment, verify the browser-visible HTTPS URL, referrer, credentialed CORS and expiry headers.” (Validation Strategy)

- [x] T10 `[validation]` Verify the cookie candidate's shipped cost. Compare both builds with the same frontend API URL and `perf:assets`. Record compiled asset and locked dependency comparisons and the startup request sequence from the matched browser observations.
  - Evidence. Both compiled dist trees, package.json and yarn.lock matched byte for byte. The asset reporter returned 70,112 bytes gzipped initially and 42,163 deferred for each build. All eight clean lifecycle starts made one topic GET and one verify GET, with completion order varying.
  - Depends on C01 and T04.
  - Trace
    - “For the cookie-only candidate, verify the compiled frontend, dependency set and startup request sequence with matched builds and the existing asset reporter.” (Validation Strategy)

- [x] T11 `[validation]` Apply the stopping conditions. Review the controls and candidate results and record whether a repeat could change the decision. Use at most one same-settings repeat and retain both observations if used. If a stopping condition applies earlier, record the reason and the coverage of the remaining conditional items.
  - Evidence. The completed Chromium cases resolved clean viability, returning guest parity and the legacy migration decision. No decision-critical series needed a repeat. The two missing opt-out cases ran after a fixture-name fix, and the guest control used a working same-site baseline. Firefox, Safari, iOS and hosted behavior remain unverified.
  - Depends on the applicable T03 through T10 results.
  - Trace
    - “Allow at most one repeat of a decision-critical failure under the same settings after checking the setup.” (Stopping Conditions)
    - “Record incomplete and inconclusive cases.” (Stopping Conditions)
    - “If the clean opt-in cannot establish or clear a session, or regresses guest recovery and requires a larger design, stop the candidate path and record the boundary.” (Stopping Conditions)
    - “A legacy transition that loses a recoverable identity limits the recommendation to verified fresh installations.” (Stopping Conditions)

- [x] C02 `[docs]` Publish the investigation result in #388. Include the redacted matrix, exact reproduction conditions, affected paths, safe failure explanations and disposition of both documentation passages. State the recommendation for site-wide creation eligibility, supported cookie scope and guest recovery, and what remains for #299, #293, #213, #385 and #389. Identify any production proposal for separate review.
  - Evidence. Published the redacted matrix, exact reproduction instructions, compatibility boundaries and follow-up recommendation in the investigation report for #388. The evidence supports separate review of a fresh-install opt-in. The existing installation guidance stays in effect.
  - Depends on T11.
  - Validate by matching every published compatibility claim and remedy to the recorded evidence.
  - Trace
    - “Publish a redacted matrix, exact reproduction conditions, failure explanations and a disposition for the writer's two passages.” (In Scope)
    - “Rank guidance, a narrowly scoped sign-in diagnostic and a cookie change as independently shippable outcomes.” (In Scope)
    - “Treat #299 as a broader rollout prerequisite.” (In Scope)
    - “Review any production proposal independently, with its own approved plan and executable checklist.” (Acceptance Criteria)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Reproduce topic creation and current session behavior under matched conditions. | T01, T02, T03 | mechanical |
| Evaluate the cookie lifecycle, returning guests, site isolation and legacy coexistence. | C01, T04, T05, T06, T07 | behavior |
| Verify supported environments and shipped cost. | T08, T09, T10 | mechanical |
| Stop at the agreed boundary and publish the decision evidence. | T11, C02 | mechanical |
