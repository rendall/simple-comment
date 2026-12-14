# Road to 1.0

Simple Comment 1.0 means there are no known material defects in supported functionality. Backlog work can continue after release. This roadmap tracks release priorities, and [#400](https://github.com/rendall/simple-comment/issues/400) holds the detailed verification checklist.

## Required before 1.0

- [x] [#212](https://github.com/rendall/simple-comment/issues/212) — Correct authentication operation ownership and cancellation. Keep the fix focused on those behaviors.
- [x] [#293](https://github.com/rendall/simple-comment/issues/293) — Verify and enforce active-account session validity, including after account deletion.
- [x] [#278](https://github.com/rendall/simple-comment/issues/278) — Enforce the maximum comment length on edits.
- [x] [#274](https://github.com/rendall/simple-comment/issues/274) — Align frontend and backend user-handle validation.
- [x] [#423](https://github.com/rendall/simple-comment/issues/423) — Reject new or changed public display names that match the existing private moderation terms.
- [x] [#403](https://github.com/rendall/simple-comment/issues/403) — Investigate and resolve the intermittent deletion test failure with bounded effort.
- [ ] [#445](https://github.com/rendall/simple-comment/issues/445) — Deliver the pre-1.0 installation experience defined in the [Installation Vision](INSTALLATION_VISION.md), including the static assistant, configuration validation, automatic database preparation, runtime errors, version-specific help, website connection and documentation. Complete hosted cross-site verification under [#388](https://github.com/rendall/simple-comment/issues/388) and the bounded embedding investigation under [#385](https://github.com/rendall/simple-comment/issues/385). A verified manual embed is an acceptable release outcome if simpler embedding requires substantial redesign.
- [ ] [#400](https://github.com/rendall/simple-comment/issues/400) — Complete the release-readiness checklist, including the end-to-end installation rehearsal and final security and release review.

## Implemented milestones

- [x] [#417](https://github.com/rendall/simple-comment/issues/417) — Automated production widget asset-size budgets in local and GitHub CI. [PR #420](https://github.com/rendall/simple-comment/pull/420)
- [x] Opt-in partitioned cookie sessions for cross-site installations landed in [PR #399](https://github.com/rendall/simple-comment/pull/399). Hosted verification remains open under [#388](https://github.com/rendall/simple-comment/issues/388).
- [x] [#299](https://github.com/rendall/simple-comment/issues/299) — Session integrity.
- [x] [#213](https://github.com/rendall/simple-comment/issues/213) — Guest identity recovery and logout.
- [x] Comment moderation and automatic holds for links and objectionable words. [PR #306](https://github.com/rendall/simple-comment/pull/306)
- [x] Comment notifications. [PR #277](https://github.com/rendall/simple-comment/pull/277)

## Deferred installation work

**Post-1.0: production self-hosting.** [#480](https://github.com/rendall/simple-comment/issues/480) — Investigate a supported standalone deployment on operator-controlled infrastructure without Netlify or MongoDB Atlas accounts, reusing the existing application and API contracts. Explore a production HTTP adapter and Docker Compose packaging. This is not a 1.0 release requirement.

The installation backlog in [Installation Vision §17](INSTALLATION_VISION.md#17-deferred--backlog) is not part of the 1.0 release gate. It includes the preinstallation compatibility widget ([#389](https://github.com/rendall/simple-comment/issues/389)), agent-assisted installation ([#391](https://github.com/rendall/simple-comment/issues/391)), and additional diagnostics, recovery and interactive help features tracked in [#445](https://github.com/rendall/simple-comment/issues/445).

[#344](https://github.com/rendall/simple-comment/issues/344) and [#404](https://github.com/rendall/simple-comment/issues/404) can proceed independently or after 1.0. Documentation improvements can ship independently of software releases.

Broader moderation of public display names remains a future design exploration. [#316](https://github.com/rendall/simple-comment/issues/316)
