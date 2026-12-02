# Performance Policy

## Purpose

Simple Comment is designed to be lightweight, responsive and scalable. Performance is a product requirement, not merely an optimization objective.

As an embedded commenting platform, Simple Comment has a responsibility to minimize the burden it places on its host website, its visitors and the infrastructure operated by its site owners.

This policy is intended to encourage thoughtful engineering decisions and enable contributors to work autonomously within a shared understanding of the project's performance objectives. Its principles guide independent judgment rather than prescribe solutions.

It applies equally to human and automated contributors, maintainers and reviewers.

## Principles

- **Respect the host website.** Simple Comment is a guest on the website that embeds it. Its presence should interfere as little as possible with the loading, rendering and interactions of the surrounding website.
- **Preserve responsiveness.** Minimize delays and blocking work throughout the system, including on the browser's main thread and in server-side processing, so that visitors can continue reading, navigating and interacting without unnecessary interruption.
- **Prioritize meaningful interaction.** Enable visitors to read and participate in discussions as quickly as possible. Give priority to work that enables immediate use over work that can be completed later.
- **Use resources efficiently.** Minimize unnecessary computation, data transfer, memory consumption and infrastructure demands so that Simple Comment remains economical to use and operate as discussions grow.
- **Measure performance objectively.** Ground performance assessments and decisions in concrete, reproducible measurements. The evidence should be appropriate to the conclusions drawn from it.
- **Favor understandable solutions.** Balance performance improvements against the complexity they introduce. Prefer approaches whose performance characteristics contributors can understand, measure, maintain and improve with confidence.
- **Favor read performance over write performance.** Simple Comment is predominantly a read-oriented application.

## Scope of Performance

Performance encompasses the responsiveness and resource efficiency of Simple Comment, including its impact on the host website, its visitors and the infrastructure on which it operates.

Relevant characteristics include asset sizes, network traffic, startup time, interaction latency, browser processing, database efficiency and resource consumption.

## Evaluating Performance

Distinguish between:

- **Baseline:** Recorded performance against which subsequent measurements can be compared.
- **Target:** A performance outcome we aspire to achieve.
- **Budget:** An approved limit on a particular performance characteristic.
- **Measurement variability:** The variation expected when measuring equivalent behavior under comparable conditions.

Deterioration relative to a baseline indicates a possible regression, not necessarily a failure. Missing a target indicates room for improvement. Exceeding a budget requires resolution or an approved exception.

Measure individual performance characteristics as independently as practical to understand where costs arise. Complement these measurements with end-to-end evaluations that reflect the visitor's actual experience.

Deterministic measurements, such as production asset sizes, lend themselves to automated regression checks. Variable measurements, such as rendering time and API latency, require controlled conditions and an understanding of normal variability before they can reliably serve as acceptance criteria.

Maintain meaningful historical reference baselines alongside comparisons against the immediate base revision.

For changes with meaningful performance implications, identify the affected behavior and applicable budgets, and provide evidence proportionate to the expected impact. Consider costs that may have been shifted to a later stage or another part of the system.

Measurement procedures, reference baselines and approved budgets are documented separately from this policy. Where budgets are enforced through automated tests, prefer a single authoritative source for their numerical values.

## Performance Measurement and Documentation

When a change can materially affect startup work, host impact, interaction, data transfer or the scaling of resource use, identify the affected behavior and applicable budgets in the pull request. Provide matched before-and-after evidence for the affected paths. Scale the evidence to the change. For example, an import change may call for an asset report, while a change to the startup sequence may also call for browser measurements.

Reviewers should check that the evidence covers the affected behavior, including work shifted to a later stage. Check that the comparison uses equivalent conditions, that claims account for observed variability and that applicable budgets are satisfied or have approved exceptions. Label incomplete or inconclusive comparisons and explain what limits the conclusion.

Record the revisions, method, conditions and observations with each baseline. Keep the prior measurements and their method when a reference environment or procedure changes. Where practical, measure a known reference revision under the new conditions to connect the records. [Measurement procedure](PERFORMANCE.md#browser-diagnostics) · [Asset reference](PERFORMANCE.md#production-asset-reference) · [Browser timing reference](PERFORMANCE.md#initial-browser-timing-reference)

Use the performance guide to index targets, approved budgets and exceptions. Record the decision, rationale and approval in the relevant issue or pull request and link the decision from the index. [Performance records](PERFORMANCE.md#performance-records)

## Performance and Product Decisions

Performance informs not only how features are implemented, but also which features Simple Comment chooses to offer.

An improvement in one performance characteristic may come at a cost in another. Evaluate the overall effect on the product and its users.

A performance cost may be acceptable when justified by sufficient product value. Conversely, a useful feature may be simplified, made optional, redesigned, deferred or declined if its costs are disproportionate to its benefits.

Meeting a performance budget does not, by itself, justify an increase in resource consumption.

When substantial and sustained performance improvements are achieved, consider tightening the corresponding budgets. Performance gains are not automatically an allowance for unrelated feature growth.

## Non-Negotiable Requirements

- Contributors must not manipulate measurements, weaken checks or relax performance requirements merely to make a contribution pass.
- Changes to performance budgets and exceptions to established requirements require explicit maintainer approval and a documented rationale.

## Related Governance

Apply this policy alongside the project's existing [planning](norms/plan.md), [checklist](norms/checklist.md), [implementation](norms/implementation.md) and [CI parity](norms/ci-parity.md) norms.
