# Plan Conventions

Use this guide for work that requires a plan under [AGENTS.md](../../AGENTS.md#authorization). The plan records the agreed outcome and scope. A passing test suite alone cannot establish that the implementation delivers that outcome.

## Collaboration Requirement

Refine the intended result, scope, acceptance criteria and any deferrals with the maintainer. A proposal remains exploratory until approved.

## Plan Sections

Write for someone who was absent from the discussion. Give each requirement a stable heading or identifier so the checklist can refer to it.

- **Goal** states the problem to solve.
- **Intent** describes what success looks like in plain language. Combine it with the goal when one statement covers both.
- **In Scope** and **Out of Scope** define the boundaries.
- **Acceptance Criteria** describe observable outcomes a reviewer can check.

Include constraints, assumptions and risks where they affect decisions. Check for conflicts with existing contracts and dependencies between systems. Resolve material ambiguities before approval or agree on a deferral with the maintainer and record its owner or follow-up phase.

## Validation Strategy (When Required)

Include a validation strategy for changes to behavior, contracts or build outputs. State which evidence establishes each affected outcome and what counts as a pass or failure. Choose relevant unit, integration, browser, contract or performance checks. Reuse existing evidence when it covers the same behavior under comparable conditions.

## Phase Closeout

Identify any hosted verification or maintainer review needed for acceptance, including checks that can only happen after merge. Record the evidence required and the owner or tracking issue. Keep independent follow-ups separate from acceptance. Include the [standard closeout item](checklist.md#mandatory-phase-closeout) in the checklist.

## Plan QC Modes

**Conformance review** is the default. Check intent, scope, required sections, risks, testable acceptance criteria and validation coverage. Report gaps and whether the proposal is ready for approval. Keep optional improvements separate under **Advisory** so they do not silently become requirements.

## Approval sequence

Use the [authorization rules](../../AGENTS.md#authorization) to choose the process.

- **Combined approval.** For a bounded, low-risk enhancement, draft one concise document with the intended outcome, scope, acceptance criteria, verification method and [executable checklist](checklist.md). Obtain a single explicit maintainer approval for both parts before implementation.
- **Separate approvals.** For other planned changes, obtain maintainer approval of the plan before drafting the checklist. Obtain approval of the checklist before implementation.

In either process, complete the conformance review before seeking approval and keep each action traceable to a verifiable outcome.
