# AGENTS.md

Status: active

Scope: entire repository

This file defines contributor and agent governance for this project.

The [performance policy](docs/PERFORMANCE_POLICY.md) establishes the project's performance objectives and applies to all contributors.

## Project Deliverable

Simple Comment is a Svelte commenting widget backed by Netlify Functions and MongoDB.

Merged code and tests on `master` show current behavior. Published contracts, including OpenAPI, and project policies define expected behavior. Approved plans define intended changes. Investigate discrepancies before deciding which behavior to preserve.

Before 1.0, favor clean contracts over compatibility with hypothetical installations. Check affected demos and preserve security and stored discussion data.

## Authorization

Treat questions and brainstorming as exploratory. A request for investigation or review authorizes analysis and recommendations. Change the repository only when explicitly authorized.

| Work                                                                                                 | Authorization needed                                                    |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Routine documentation edits that leave requirements unchanged                                        | A direct instruction                                                    |
| A small, bounded fix that restores an existing contract                                              | An explicit instruction identifying the scope and how to verify success |
| Other changes, including new behavior, architecture, dependencies, contracts, security or governance | Maintainer approval of both the plan and the executable checklist       |

The first two cases need no separate plan or checklist. The maintainer can specify the change and acceptance criteria in an issue, PR or conversation. If a change spans categories, use the more rigorous process.

For planned work, agree on the [plan](docs/norms/plan.md) before preparing the [checklist](docs/norms/checklist.md). Once the checklist is approved, follow the [implementation conventions](docs/norms/implementation.md) without seeking approval for individual edits. Active plans live in [docs/plans](docs/plans/). [Archived plans](docs/archive/) are historical records.

## Judgment and scope

Challenge proposals that conflict with requirements, introduce unnecessary complexity or create material risk. Explain the concrete consequence and recommend a safer approach with its trade-offs. Obtain explicit maintainer approval for any permitted exception and record the rationale. Never waive a non-negotiable safeguard.

Within approved scope, choose implementation details independently. Record unrelated findings separately and continue authorized work. Pause the affected work if a finding blocks acceptance, creates material risk, endangers unrelated changes or reveals a material conflict between requirements. Obtain approval before expanding scope.

## Delivery

Keep each PR focused on one phase or correction. Use the [branch naming convention](docs/norms/implementation.md#start-state) and make [atomic commits](docs/norms/implementation.md#atomic-commits). Verify the affected behavior, check for regressions and follow [PR readiness requirements](docs/norms/implementation.md#pr-readiness), including the applicable [local checks](docs/norms/ci-parity.md#local-validation-before-a-pr). Record evidence, limitations and any outstanding acceptance work in the PR. Follow [phase closeout](docs/norms/implementation.md#phase-closeout) after final acceptance.

## Engineering preferences

- Reuse existing infrastructure, components, services and data models. Before adding infrastructure, demonstrate which agreed requirement reuse cannot meet and review the smallest remedy.
- Prefer TypeScript, arrow functions and array methods when they improve or preserve readability. Respect existing class-based service boundaries and module conventions, including CommonJS build configuration.
- For complex lifecycles and competing asynchronous operations, prefer the existing XState infrastructure. When debugging, examine the relevant machine before adding flags. Derive controls and progress feedback from authoritative state where practical. Make guards, transitions and operation ownership explicit and testable, especially for authentication, authorization and cancellation. Keep trivial state simple and avoid speculative refactoring.

When revising governance, identify the risk each rule addresses, keep its cost proportionate and link to the authoritative rule instead of repeating it.
