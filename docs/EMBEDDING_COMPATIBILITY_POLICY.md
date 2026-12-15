# Embedding Compatibility Policy

## Purpose

Simple Comment is an embedded commenting platform. Its ability to work predictably within websites operated by other people is a core product requirement.

A website owner should be able to add discussions without reorganizing their website, adopting our development tools, surrendering control of its appearance or weakening its security. Readers should be able to use Simple Comment without losing functionality elsewhere on the page.

This policy establishes shared engineering principles and the obligation to maintain a verified embedding compatibility contract. It applies equally to human and automated contributors, maintainers and reviewers. It complements the [performance policy](PERFORMANCE_POLICY.md), which governs the cost of embedding.

## Principles

- **Respect the host website.** Simple Comment is a guest. Preserve the surrounding site's content, layout, styling, navigation and application behavior. Confine widget-specific DOM changes, styling and event handling to the intended integration surface.
- **Respect the website owner's control.** Support predictable placement, ordinary HTML, CSS and JavaScript customization, and documented configuration. Do not silently override an explicit choice merely because an automatic default is convenient.
- **Make integration dependable.** Initialization, configuration and resource loading must behave predictably under supported loading orders and placement arrangements. Avoid accidental duplicate initialization and preserve deliberately independent widget instances where supported.
- **Respect security and privacy boundaries.** Work with restrictive host security policies where practical. Do not solve integration problems by weakening authentication, authorization, origin checks, browser security or isolation. State the actual requirements and limitations of each supported arrangement.
- **Keep integration simple.** Prefer ordinary web standards, existing infrastructure and a small, understandable public integration surface. Keep implementation details, administrative applications and unrelated features out of the embedding contract.
- **Preserve independent operation.** Resolve resources and API requests consistently for the intended service, independently of incidental publisher-page URLs or internal bundle layouts. Optional convenience paths must not impose unnecessary costs or behavior changes on existing integrations.
- **Verify behavior, not assumptions.** Establish compatibility through reproducible observations of actual production artifacts in realistic host pages. A successful build, unit test, or demonstration on the service's own site is not by itself evidence that an external integration works.
- **Make limitations explicit.** Promise only behavior supported by evidence. Document known restrictions, required host configuration and browser differences rather than claiming universal compatibility.

## Scope of the embedding contract

The contract covers the public resources, documented integration methods and browser-visible behaviors on which website owners and readers rely. It does not expose private implementation details as permanent interfaces.

| Area | Compatibility characteristics |
| --- | --- |
| Initialization and configuration | DOM readiness, script loading order, late loading, configuration before automatic mounting, cancellation and documented manual startup. |
| Mounting and placement | Explicit targets, default placement, predictable handling of repeated initialization and supported multiple instances. |
| CSS and host isolation | Scoped widget styling, host-page integrity, ordinary overrides, stylesheet replacement and documented cascade/loading order. |
| Content Security Policy | Verified script, stylesheet, font, image and connection allowances; inline-code restrictions; actual browser enforcement and documented limitations. |
| Public assets and deferred loading | Stable documented entry points, correct resource resolution from nested or external pages, lazy dependencies and release-consistent assets. |
| API and sessions | Correct destination service, trusted-origin and discussion-creation policies, supported same-origin, same-site and cross-site arrangements, authentication and session behavior. |
| Network and startup behavior | Established initial request counts, deferred work, responsiveness and budgets governed by the performance policy. |

The existing explicit stylesheet, placeholder and module integration is a first-class path. Optional integrations, including a proposed single-script loader, must be evaluated separately. A scenario listed here is a subject of the compatibility contract, not an assertion that every possible configuration is already supported. In particular, late initialization and restrictive CSP support have outstanding investigations.

## Establishing and maintaining compatibility

Distinguish between:

- **Supported behavior:** An explicitly documented integration or behavior backed by appropriate verification.
- **Baseline:** Recorded observations of a particular version and environment, including known failures.
- **Target:** A desired compatibility improvement that has not yet been established.
- **Limitation:** A known restriction, unsupported configuration or gap in available evidence.
- **Regression:** A loss of previously established supported behavior under comparable conditions.

Maintain a traceable record of supported integration paths, tested conditions, limitations and exceptions. Keep public integration instructions consistent with the evidence. Where a behavior becomes supported, protect it with suitable regression checks wherever practical.

Before 1.0, favor clean contracts over compatibility for hypothetical installations, as described in [AGENTS.md](../AGENTS.md). This does not excuse unintended regressions in demonstrated working integrations. A deliberate contract change requires an explicit decision, an explanation of the affected integrations, appropriate validation and updated guidance. Preserve security and actual stored data.

## Verification and regression testing

Prefer focused tests that exercise the existing compiled application using representative host-page fixtures. Reuse the repository's [Cypress browser tests](CYPRESS.md), API tests and production build checks. Add independent browser verification where a test runner cannot reproduce the actual browser conditions. Avoid creating a parallel testing framework without a demonstrated need.

For affected integration paths:

- Exercise relevant script placements and readiness states, explicit and automatic mounting behavior, documented configuration functions and supported multiple instances.
- Verify observable outcomes: intended DOM targets, rendered content and styles, resource and API destinations, successful user interactions and absence of unintended host-page changes or duplicate requests.
- Verify representative authorized external HTTPS hosts, including nested pages, and the applicable browser/session arrangements. Separate actual hosted evidence from local or simulated results.
- For CSP, test enforcing policies rather than relying solely on report-only diagnostics. Check effective policy directives, actual styling and interactions, and deliberately denied controls. A test harness that strips or modifies a policy may be useful for limited checks but is not proof of unmodified policy compatibility.
- For changes affecting asset graphs, compare matched production builds and browser request sequences against the relevant baseline. Apply the performance policy without duplicating its budgets.

Record the revision, build configuration, browser and relevant test-runner versions, host/service arrangement, applicable policies, observed results and limitations. Use disposable fixtures and avoid production writes or disclosure of credentials.

Select evidence proportionate to the affected behavior. A narrowly scoped change need not rerun every conceivable compatibility combination. Automated checks should cover established supported behavior; exploratory cases and unverified or failing targets should be identified explicitly rather than silently treated as passing.

## Compatibility and product decisions

Compatibility informs both which features are offered and how they are implemented. A convenient new integration must not undermine a dependable existing one. Avoid passing complexity to website owners that can reasonably be handled by the widget, while respecting explicit placement, styling, origin and security choices.

Compare proposed improvements against the existing compatibility and performance baselines. When a trade-off is necessary, prefer preserving working integrations and offer an opt-in alternative where appropriate. Review the smallest justified adaptation before introducing new infrastructure.

## Non-negotiable requirements

- Do not silently break established, supported integration behavior or weaken tests to conceal a regression.
- Do not disable or broadly relax host/browser security, server authorization or privacy protections merely to make an integration or test pass.
- Do not assert compatibility with an environment, loading arrangement or security policy that has not been verified to the degree claimed.
- Changes to established compatibility requirements, intentional breaking changes and exceptions require explicit maintainer approval, documented rationale and updated verification or guidance as appropriate.

## Initial work and evidence

The following issues establish the initial focused improvements and test coverage. They do not constitute a claim of completed support or create new release prerequisites.

| Work | Tracking |
| --- | --- |
| Reliable and idempotent initialization | [#486](https://github.com/rendall/simple-comment/issues/486) |
| Mounting and configuration timing regression tests | [#488](https://github.com/rendall/simple-comment/issues/488) |
| Restrictive CSP compatibility improvements | [#487](https://github.com/rendall/simple-comment/issues/487) |
| Automated CSP compatibility evidence | [#489](https://github.com/rendall/simple-comment/issues/489) |
| Optional single-script integration | [#483](https://github.com/rendall/simple-comment/issues/483) |
| Remote asset integration | [#468](https://github.com/rendall/simple-comment/issues/468) |
| Hosted cross-origin and session verification | [#388](https://github.com/rendall/simple-comment/issues/388) |
| Independent service home and widget build graphs | [PR #485](https://github.com/rendall/simple-comment/pull/485) |

As the evidence matures, maintain the supported behavior matrix and test references in the appropriate integration and developer documentation. Keep this policy focused on enduring requirements rather than individual test-run results.

## Related governance

Apply this policy alongside the project's [performance policy](PERFORMANCE_POLICY.md), [planning](norms/plan.md), [checklist](norms/checklist.md), [implementation](norms/implementation.md) and [CI parity](norms/ci-parity.md) norms.
