# Widget CSP browser tests and checklist

Issue [#489](https://github.com/rendall/simple-comment/issues/489). The maintainer approved the fail-first browser matrix and implementation in the task conversation.

## Goal and scope

Measure the ordinary three-element embed on separate HTTPS publisher and service origins under enforcing Content Security Policy (CSP) headers. Protect the supported cases and reproduce gaps for [#487](https://github.com/rendall/simple-comment/issues/487). Widget, backend, and shipped policy changes belong to that follow-up. The optional single-script embed ([#483](https://github.com/rendall/simple-comment/issues/483)) is deferred.

## Acceptance criteria

- **AC1.** Compare a no-policy baseline, isolated script, stylesheet, inline style, font, API connection and image restrictions, and combined deny-by-default policies. Verify actual enforcement with independently exercised denial probes and record the precise response headers.
- **AC2.** Exercise the production module and lazy Markdown, rendered typography and avatars, loading and deletion styles, and real guest authentication, posting and replies against disposable data. Verify a same-site session and include one cross-site partitioned-session smoke case aligned with [#388](https://github.com/rendall/simple-comment/issues/388).
- **AC3.** Document exact invocation, Cypress fidelity findings, observed failures, and limits of the Chromium results. Unsupported rows remain explicit and a strict run exposes them as failures. Keep the existing CI and Cypress configurations independent of this suite.

## Executable checklist

**Behavior slice — fixture, policies, and results (C01–C03)**

- [x] **C01** [browser] Use the existing Chromium launcher with an isolated HTTPS fixture in `scripts/widget-csp/` and verify enforcement for the policy matrix. AC1. Run `yarn run test:csp` and inspect the negative controls.
- [x] **C02** [browser] Assert delivered widget behavior and run guest interactions through the production Functions and disposable MongoDB. AC2. Run the same command with `--report` and inspect the style and write evidence.
- [x] **C03** [docs] Record the baseline, Cypress comparison and reproducible commands in the development documentation. AC3. Verify both regression and strict exit behavior.

The regression and strict runs matched across all 15 profiles. The regression run exited 0 with ten passing profiles and five recorded gaps. The strict run exited 1 on those same gaps. All eight real write profiles passed. Full local CI passed, including 1,650 build, environment, backend and frontend tests. See the [baseline and Cypress comparison](../CSP_TESTING.md).

**Mechanical slice — phase closeout**

- [ ] [governance] After maintainer acceptance, archive this completed plan and checklist in `docs/archive/`. Preserve approval history, validation evidence and explicitly deferred items. Repair affected references and complete this item in the archived copy.
