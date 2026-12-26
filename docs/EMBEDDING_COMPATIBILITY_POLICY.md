# Embedding compatibility policy

Website owners should be able to add discussions without reorganizing their pages, adopting our build tools, giving up control of appearance or weakening security. Readers should be able to use the discussion and the rest of the page together.

## Principles

- **Protect the host page.** Confine widget styles, DOM changes and event handling to the intended integration. Preserve surrounding content, layout, navigation and application behavior.
- **Honor explicit configuration.** Respect the owner's chosen placement, styles, startup method and service address. Apply automatic defaults only where the owner has left a choice open.
- **Initialize predictably.** Follow the documented order for configuration and mounting. Avoid accidental duplicate initialization and preserve deliberately independent instances where supported.
- **Resolve resources independently.** Load public assets and send API requests to the intended destinations even when the host page has a nested path or the internal bundle layout changes.
- **Base support claims on evidence.** Describe the conditions under which an integration works. State known restrictions, required host configuration and browser differences.

## What the contract covers

Keep the explicit **stylesheet link, placeholder element and module script** as a first-class integration. Evaluate optional alternatives separately. Prefer an opt-in path when a new convenience would otherwise change how existing integrations work.

Use these seven areas to identify what a change could affect. Each area includes configurations that may still need verification.

| Area                               | What to check                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Initialization and configuration   | DOM readiness, script order, late loading, configuration before automatic mounting, cancellation and documented manual startup.                        |
| Mounting and placement             | Explicit targets, default placement, repeated initialization and supported combinations of instances.                                                  |
| CSS and host isolation             | Effects in both directions between page and widget, ordinary overrides, stylesheet replacement and cascade order.                                      |
| Content Security Policy (CSP)      | Required permissions for scripts, stylesheets, fonts, images and connections, including restrictions on inline code.                                   |
| Public assets and deferred loading | Documented entry points, resolution on external and nested pages, lazy dependencies and consistent versions across a release.                          |
| API and sessions                   | Service destination, trusted origins, discussion creation, authentication and session behavior on same-origin, same-site and cross-site installations. |
| Network and startup behavior       | Initial requests, deferred work, responsiveness and the cost to the host page.                                                                         |

## Verification and regression protection

Exercise the affected integration with production artifacts in representative host pages. Scale the checks to the change. For example, a placement change calls for checking where the discussion appears, whether it appears only once and whether surrounding controls still work. For a service address change, inspect actual network destinations from an authorized external HTTPS page and verify the relevant sign-in and posting behavior.

For CSP claims, verify actual enforcement in a browser with the policy intact. Check styling and interactions and confirm that a deliberately disallowed operation is blocked. Report-only results and runs where a harness alters the policy cannot establish compatibility with the enforcing policy.

Use disposable data and authorized test environments. Keep credentials private and avoid writes to production. For changes affecting the asset graph, follow the [performance policy](PERFORMANCE_POLICY.md) for matched builds, request comparisons and budgets.

Record the revision, build configuration, browser and relevant tool versions, host and service arrangement, policies, results and limitations. Distinguish hosted observations from local and simulated results. A successful build or a demonstration on the service's own site alone cannot establish external compatibility.

Keep the supported behavior matrix and test references in the integration and developer guides. Identify verified configurations separately from proposed improvements. Investigate losses in demonstrated working integrations even where documentation is incomplete. Protect supported behavior with regression tests wherever practical.

## Non-negotiable requirements

- Never weaken host or browser security, authentication, authorization, origin checks, privacy or isolation to make an integration or test work.
- Never silently break supported behavior, weaken checks to hide a regression or claim support beyond the recorded evidence.
- Intentional breaking changes and exceptions to established compatibility requirements require explicit maintainer approval and documented rationale. Identify affected integrations and update their verification and guidance as appropriate. Compatible additions follow the ordinary project approval process.
