# Checklist Conventions

Use this guide for [planned work](../../AGENTS.md#authorization). The checklist should let another engineer deliver and verify the agreed outcome without reconstructing the conversation.

## Plan Prerequisite

Follow the [approval sequence](plan.md#approval-sequence). Draft the checklist alongside the plan for combined approval, or after plan approval for separate reviews. In both cases, check scope, acceptance criteria and required evidence before submission.

## Traceability (Required)

Link the source plan near the top or refer to its section in the combined document. Each implementation and validation item must identify the requirement it serves. Cite a specific section or acceptance criterion ID. Quote the plan only where the exact wording matters.

```md
- [ ] C01 `[frontend]` Honor the configured widget target in `src/simple-comment.ts`.
  - Trace to AC2 (Mounting and placement).
  - Verify with T01.
```

Record dependencies where relevant. Label work outside the approved plan **Proposed Add-on (Not in Plan)**, explain why it might be useful and keep it outside the executable checklist until the maintainer approves it in writing.

## Mandatory Phase Closeout

End each phase checklist with this item or its equivalent. It belongs in a mechanical slice and needs no separate plan citation or add-on approval.

```md
- [ ] `[governance]` Archive the accepted plan and checklist together in `docs/archive/`. Preserve decisions, evidence and deferrals. Repair affected links and mark this item complete in the archived copy.
```

Follow the [closeout rules](implementation.md#phase-closeout) for outstanding acceptance, including checks after merge.

## Validation Mapping

Give each implementation item a verification method or a reference to a validation item. Map each acceptance criterion to the checks or review evidence that establish it. Reuse existing tests where sufficient. For build changes, check delivered artifacts and runtime behavior.

Keep new testing work tied to approved requirements or an explicit request. Separate additional proposals from required verification.

## Item Quality

Make each item a specific, imperative and independently checkable action. Tag the affected area. For code changes, name the relevant files and functions. Split independent outcomes even when they touch the same file.

## Atomicity Gate

Before approval, check that each item can be verified and marked complete on its own. Related items may share an [atomic commit](implementation.md#atomic-commits). A shared commit does not combine their acceptance criteria.

## Behavior Slices

Group the items by outcome and execution order. Give each slice a goal, its item IDs and a type (`behavior` or `mechanical`). Assign every item to one slice. A slice describes work order and does not dictate commit boundaries.

## Checklist QC Modes

**Conformance review** is the default. Check for missing requirements, unapproved additions, items that need splitting and gaps in verification. Report findings and whether the checklist covers the plan. Keep optional improvements under **Advisory**. Obtain maintainer approval before implementation.
