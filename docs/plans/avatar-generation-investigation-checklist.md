# Avatar generation investigation checklist

Status — Approved for investigation at `15c8e66`

Source plan: [Investigate deferring avatar generation](avatar-generation-investigation.md) · [Issue #354](https://github.com/rendall/simple-comment/issues/354)

## Scope Lock

- Start both builds from one revision containing the merged #371 formatter change. Compare the current header with one disposable avatar-deferral prototype.
- Preserve avatar identity, accessible names, layout, memoization and the eager fallback. Include observer registration, placeholder creation and lifecycle work in the candidate's measured startup.
- Use two fixed cold cases and one defined scroll sequence on the stress fixture. Repeat at most one decision-critical series.
- Publish matched evidence and a recommendation about a separate production change. [Plan scope](avatar-generation-investigation.md#in-scope) · [Plan boundaries](avatar-generation-investigation.md#out-of-scope)

## Atomic Checklist

- [x] T01 `[validation]` Pin the comparison source and fixtures. Verify the common `master` revision contains `8934d46`. Capture the served 736-comment `stress` response and derive the control by mapping existing author IDs to eight repeated IDs. Preserve names, comment order, content, dates, structure and anonymous fallback. Record the fixture digests, payload sizes, effective seed counts and common build and browser settings.
  - Evidence — Pinned `8934d4689d9c550da688a8c31f6c1bd7c2e74550`, the merged formatter revision. Both 736-comment bodies retain the same 730 rendered avatar slots and differ only in author IDs. The stress and repeated-author cases have 572 and eight effective seeds. Saved the exact captures, digests and settings. The base passed 121 targeted utility tests.
  - Trace
    - “Use one common source revision containing the merged #371 formatter change for both builds.” (In Scope)
    - “Reuse the built-in 736-comment `stress` fixture and derive one control from its served body.” (Comparison)
    - “Within each case the base and candidate receive the same captured bytes.” (Comparison)

- [x] C01 `[experiment]` Prepare one disposable candidate in `src/components/CommentDisplay.svelte` and any necessary observer support in the scratch copy. Reserve each avatar box and use one shared `IntersectionObserver` to call the existing generator when the box enters the viewport. Release observations after generation or header removal. Preserve the existing eager path when the API is unavailable. Save the exact candidate diff.
  - Depends on T01.
  - Validate with T02, T03 and T04.
  - Evidence — Prepared one scratch-only change in `src/components/CommentDisplay.svelte`. A shared observer, same-size transparent placeholder and existing generator are active during the regular render. The action releases observations on generation and destruction and uses the eager path with the API absent. Saved the exact patch and built both embeds using the same production flags.
  - Trace
    - “Compare the current header with one disposable prototype that runs the same avatar generator when a reserved avatar box enters the viewport.” (In Scope)
    - “Share an `IntersectionObserver`, release observations after generation or when the header is removed, and use eager generation when the API is absent.” (In Scope)
    - “Confine the prototype to `CommentDisplay.svelte` and any small observer support it requires in the scratch copy.” (In Scope)

- [x] T02 `[validation]` Check rendered avatar parity before timing. Compare the same visible and later comments, including an anonymous seed. Verify the expected data URL and accessible name, the box dimensions and nearby content position before and after the image appears, and existing deleted or hidden comment handling. Check observation cleanup and verify eager generation in one controlled visit with the API unavailable. Resolve mismatches within scope or record the blocker before collecting times.
  - Depends on C01.
  - Evidence — Both timing fixtures mounted the same 730 avatar nodes and matched the sampled visible and later image URLs, computed accessible names and geometry. Correctness snapshots waited for the existing anonymous-header transition to settle. The candidate registered one shared observer and released visible and later observations. A focused check of the scratch action verified removal cleanup. The anonymous, deleted and held checks passed in a correctness-only case that also exercised the eager fallback.
  - Trace
    - “Preserve the seed rules, the generated URL for each seed, accessible names, current avatar dimensions and the existing handling of deleted or hidden comments.” (In Scope)
    - “Compare generated URLs and accessible names for the same visible and later comments, including an anonymous seed.” (Validation Strategy)
    - “Check the reserved box and nearby content position before and after the avatar appears.” (Validation Strategy)
    - “Verify the eager fallback in one controlled visit with the API unavailable.” (Validation Strategy)

- [x] T03 `[measurement]` Run the existing browser diagnostics for three alternating pairs in each cold case after parity passes. Use fresh contexts, the full candidate startup path and a 1,000 ms host window. Include observer setup and registration, placeholder creation and lifecycle work as they execute within the measured intervals. Record readability from navigation and response end, host blocking and both Reply intervals. Retain the Markdown mark and automated click delay.
  - Depends on T02.
  - Evidence — Three alternating pairs per cold case yielded 12 valid samples with matching topic transfers and editable Reply composers. The full candidate startup included observer setup, registration, placeholders and lifecycle work. Response-to-readable medians were 694.1 → 459.8 ms on stress and 443.3 → 414.5 ms on the repeated-author control, with mixed control pairs. Saved both Reply intervals, host blocking and reader marks.
  - Trace
    - “Use the existing #260 browser diagnostics for three alternating pairs per case in fresh contexts with a 1,000 ms host window.” (Comparison)
    - “Measure the full candidate startup, including observer setup and registration, placeholder creation and lifecycle work within the recorded intervals.” (Comparison)
    - “Record first readability from navigation and topic response end, host blocking and both Reply intervals.” (Comparison)

- [x] T04 `[measurement]` Measure the defined scroll sequence in three separate matched pairs on the stress fixture after parity passes. Visit a fixed off-screen target after startup, scroll away and revisit in the same page. Record avatar readiness and long tasks on first visit and revisit. Compare the avatar and header bounds at a fixed scroll position before and after the image appears.
  - Depends on T02.
  - Evidence — The three matched stress scroll sequences used one fixed target and stable geometry. The first-scroll avatar frame medians were 15.1 ms for the base and 33.1 ms for the candidate. Both builds had ready avatars on revisit and zero long tasks across the six first-scroll and six revisit windows. The saved observations retain arrival times and the before and after bounds.
  - Trace
    - “In three separate matched pairs on the stress fixture, visit one selected off-screen comment after startup, then scroll away and revisit it in the same page.” (Comparison)
    - “Record time to its avatar, long tasks and the avatar and header geometry.” (Comparison)
    - “Use the same target and actions for both builds.” (Comparison)

- [x] T05 `[measurement]` Count PNG generations in matching diagnostic observations before readability, on the first scroll and on revisit. Use the repeated-seed control to interpret cache misses and the startup difference. Use separate observations where counting would affect the startup comparison.
  - Depends on T03 and T04.
  - Evidence — Separate matched counting visits recorded 572 → 0 completed PNG generations before readability on stress and eight → zero on the repeated-author control. The stress candidate generated two PNGs before the first scroll, five in the first-scroll window and zero on revisit. The base generated zero new PNGs in either scroll window.
  - Trace
    - “Count PNG generations before readability, during the first scroll and on revisit in matching diagnostic observations.” (Comparison)
    - “Use the repeated-seed control to check whether fewer misses change the startup effect.” (Comparison)
    - “Use separate observations for generation counting where the probe would affect the startup comparison.” (Validation Strategy)

- [x] T06 `[measurement]` Decide whether one repeat could change the recommendation. If warranted, repeat that series once under the same settings and retain both sets of results. Record why the investigation stopped and any remaining uncertainty or correctness blocker.
  - Depends on the disposition of T03 through T05.
  - Evidence — Repeated only the eight-seed startup case to check whether observer overhead could change the recommendation where the base already memoizes most avatars. The response-to-readable paired differences were −200.3, +0.1 and −165.0 ms. Both control series had lower candidate medians with mixed pairs. The small control effect remains uncertain. The investigation stopped after this repeat.
  - Trace
    - “Repeat at most one decision-critical series with the same settings.” (Validation Strategy)
    - “Record unresolved measurements as inconclusive.” (Validation Strategy)

- [x] C02 `[docs]` Publish the investigation report through `docs/PERFORMANCE.md`. Link the exact scratch diff, raw samples, fixture digests, settings and reproduction steps. Weigh startup savings against observer and placeholder costs, visible avatar latency, work shifted to scrolling and layout stability. Record the limits of the evidence and whether it justifies a separate production proposal. Verify the links and figures against the saved evidence.
  - Depends on T06 and the evidence or blocker from T02 through T05.
  - Evidence — Published the matched evidence, limitations and recommendation for a separate production proposal. The reproduction archive includes both exact fixture bodies, the scratch-only patch and probe scripts. Reapplied the saved patch and verified the captures, raw report and guide against the measured inputs and figures. [Avatar investigation](../PERFORMANCE.md#avatar-generation-investigation)
  - Trace
    - “Publish the evidence, its limitations and a recommendation about a separate production change.” (In Scope)
    - “Record revisions, the exact prototype diff, fixture digests, browser settings, individual pairs, medians and ranges.” (Validation Strategy)
    - “The recommendation weighs the observed startup benefit against visible avatar latency, scroll work and layout stability.” (Acceptance Criteria)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Establish the common base and fixture inputs. | T01 | mechanical |
| Defer generation while preserving avatar behavior. | C01, T02 | behavior |
| Measure startup and follow the deferred work into scrolling. | T03, T04, T05, T06 | mechanical |
| Record the evidence and recommendation. | C02 | mechanical |
