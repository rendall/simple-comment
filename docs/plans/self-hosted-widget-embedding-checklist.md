# Self-hosted widget embedding checklist

Status — Documentation reconciled to master `f6b3834` · Hosted rehearsal pending

Source plan: [Approved #385 plan at 28a72b1](https://github.com/rendall/simple-comment/blob/28a72b1ccad039bef8f45a2212d0bd7843a6dfa9/docs/plans/self-hosted-widget-embedding.md)

## Documentation preparation

These items can proceed after checklist approval using the setting and guest behavior on the current baseline. Final release wording follows the configuration and API that ship.

- [x] C01 `[docs]` Make the approved three-line snippet the preferred sibling-subdomain route in `docs/INSTALLATION.md`. Show the adopter's two public asset URLs, absolute API URL, exact trusted origins and scoped topic referrer guidance. Preserve the combined-origin route and its relative API URL. T01 checks the draft and T02 checks the hosted result.
  - Trace:
    - “Make the deployment-hosted snippet the preferred path” (In Scope)
    - “The guide presents one copyable snippet using the adopter's own deployment” (Acceptance Criteria)
- [x] C02 `[docs]` Reconcile the copied-assets alternative in `docs/INSTALLATION.md` with the production file tree. Explain how to obtain the complete public files from one compatible build, preserve their layout and load local CSS overrides after the widget stylesheet. Reconcile `docs/STYLING.md` wherever it describes this procedure. T01 checks the file set.
  - Trace:
    - “The fallback uses the public `js/`, `css/`, and referenced support files from the same build” (In Scope)
- [x] C03 `[docs]` Update `docs/TROUBLESHOOTING.md` to distinguish asset loading, API configuration and trusted origins, topic referrer checks, and session failures. Name the relevant CSP directives and origins, data URL avatars and partial inline styling under restrictive policies. T01 checks the guidance.
  - Trace:
    - “Give the relevant directive and resource origin when troubleshooting” (In Scope)
- [x] C04 `[docs]` Explain upgrade behavior in `docs/MAINTENANCE.md` and link to it from the install procedure. Cover stable published URLs, replacing copied assets together with a compatible API release, and reload guidance for open pages, including the plain-text Markdown fallback. T01 checks the draft and T02 checks the hosted cutover.
  - Trace:
    - “Explain that the two stable URLs follow the published deployment” (In Scope)
    - “including when a hosted release changes guest sign-in” (Acceptance Criteria)
- [x] T01 `[validation]` Review C01–C04 against the production file tree, the approved snippet and the existing investigation matrix. Confirm the instructions name the required public assets, preserve CSS overrides and security protections, and describe each failure at the correct layer. Record the reviewed revision and the setting and guest contract used for preparation.
  - Depends on: C01, C02, C03, C04.
  - Trace:
    - “Review the copied-assets instructions against the verified production file tree” (Validation Strategy)

T01 evidence from master `5bedb24`. A local Vite production build with `VITE_SIMPLE_COMMENT_API_URL=https://comments.example.com/.netlify/functions` passed the frontend artifact check. The approved snippet matched the built JS and CSS paths. The asset report found the referenced deferred Markdown module under `assets/`. The guide links and configuration were checked against this build and the investigation matrix. This revision uses the existing bodyless `POST /gauth` followed by guest profile creation through `POST /user`. Hosted evidence and release wording are tracked below.

## Release reconciliation and hosted evidence

- [x] C05 `[docs]` Reconcile the prepared installation, configuration, troubleshooting and maintenance guidance with the target release. Confirm the final API URL setting and example through #400. Confirm with #293 which guest contract ships and use its rollout disposition for matched widget and Functions versions, copied assets and open tabs. Record the target revision and owners' decisions in review. T02 and T03 verify the result.
  - Depends on: T01, the #400 setting decision and the #293 release disposition. If either change is deferred, use the contract confirmed for the target release.
  - Trace:
    - “Settle the API variable spelling before finalizing the example” (Coordination)
    - “Use matching Functions and widget builds for that release” (Coordination)
C05 reviewed against [master `f6b3834`](https://github.com/rendall/simple-comment/commit/f6b3834187c8e54c7ddd6f422201c363d8ee366e). [#400](https://github.com/rendall/simple-comment/issues/400) records `SIMPLE_COMMENT_API_URL` as canonical after [#440](https://github.com/rendall/simple-comment/pull/440). All scoped installer examples now use that name. [#293’s implementation in #421](https://github.com/rendall/simple-comment/pull/421) creates a guest with one profile-bearing `POST /gauth`. The updated guidance uses matching widget and Functions revisions, a complete copied asset set, and a reload for open pages. #400 owns the disposable fresh-guest and saved-identity checks and the demo operator’s signing-key rotation window. The earlier T01 results above describe their original revision. T02 and T03 remain open pending hosted evidence.

- [ ] T02 `[validation]` Capture #385 evidence in the shared #388/#400 hosted rehearsal. Follow the proposed guide on an unused nested publisher page on a trusted HTTPS sibling subdomain. Record the revision, API origin, setting spelling, browser, cookie mode and JS, CSS, lazy module and API responses. Verify styled comments, Markdown, topic creation, guest post, reply and session reload. After a real redeploy, verify the same snippet loads matching assets and the saved thread on a fresh page. If #293 ships, reuse its fresh guest and returning-guest checks with matching builds, including recovery of the same saved identity and persistence after sign-in if rotation occurs. Reuse shared owner and moderation evidence, including absence of the private terms fixture from public assets where applicable. Record results and coverage limits in #400.
  - Depends on: C05 and the shared #388/#400 hosted rehearsal. Use that installation for all hosted evidence.
  - Trace:
    - “The same snippet loads the matching files and a saved discussion on a fresh page after a real redeploy” (Acceptance Criteria)
    - “Reuse existing hosted guest, owner and moderation evidence” (Validation Strategy)
- [ ] T03 `[validation]` Review the release wording against T02 and the settings that ship. Confirm the new path and support claims match the verified topology and that copied-assets instructions remain usable. If hosted evidence is incomplete or substantial runtime work is needed, retain the verified copied-assets guidance and return the remote path for review.
  - Depends on: C05 and T02 results.
  - Trace:
    - “Use the evidence limits above when reviewing support claims” (Acceptance Criteria)
    - “keep the verified copied-files instructions and bring that work back for review” (Intent)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Prepare and locally review the two installation routes | C01, C02, C03, C04, T01 | mechanical |
| Align installer guidance with the target release and verify it in the shared hosted rehearsal | C05, T02, T03 | mechanical |
