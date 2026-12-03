# Markdown-only validation checklist

Status — Draft for independent review

Source plan: [Markdown-only local and hosted validation](markdown-only-validation.md) · [Issue #380](https://github.com/rendall/simple-comment/issues/380)

## Scope Lock

- Implement after review of this checklist. Apply the same Markdown classification and checks locally and in the PR workflow.
- Preserve the full app path, the named GitHub checks, the Netlify integration checks, and CodeQL. Netlify filtering has its own implementation under #366.

## Implementation Items

- [ ] C01 `[tooling]` Add or adopt `scripts/classify-markdown-changes.mjs` as the dependency-free comparison helper. Read all raw Git records with NUL separators and rename detection disabled. Require a nonempty comparison of regular non-executable `.md` files outside `src/static/`, return surviving paths, and select full validation on uncertainty.
  - Validation: T01.
  - Trace:
    - “Use one dependency-free Node 18-compatible Git classifier in `scripts/classify-markdown-changes.mjs`.” (In Scope)
    - “Read a NUL-delimited raw Git diff with rename detection disabled so moves expose both paths and modes.” (In Scope)
    - “Return the changed surviving Markdown paths separately from the classification.” (In Scope)

- [ ] C02 `[tooling]` Add `scripts/markdown-validation/check.mjs` and its isolated `package.json` and `package-lock.json`. Use the pinned Prettier and Markdownlint libraries with the existing rule files. Pass file content and paths as data from the verified selection, including changed `docs/` files. Report failure from either check and report a deletion-only check set explicitly.
  - Depends on: C01.
  - Validation: T02.
  - Trace:
    - “Use a small lockfile-backed Markdown tool bundle in `scripts/markdown-validation/` with Prettier 3.8.1 and Markdownlint 0.42.2, which supports the repo's Node 22.” (In Scope)
    - “Use the existing Prettier and Markdownlint rules and inspect only added or modified Markdown in the validated tree, including changed files under `docs/`.” (In Scope)

- [ ] C03 `[tooling]` Route `scripts/ci-local.sh` through the shared classification from a verified clean checkout and base. Support `--base <ref>` and `--full`, default the base to `origin/master`, and run the locked Markdown check without the app steps when eligible. Preserve the existing full command sequence and environment.
  - Depends on: C01, C02.
  - Validation: T03, T05.
  - Trace:
    - “Keep `yarn run ci:local` as the contributor entry point.” (In Scope)
    - “Default to the local `origin/master` ref and support `--base <ref>` for a known PR base and `--full` for an intentional full run.” (In Scope)
    - “Dirty checkouts, missing refs, out-of-date branches, and empty comparisons take the existing full path.” (In Scope)

- [ ] C04 `[ci]` Route `.github/workflows/netlify-api-test.yml` through the same classification. In `quality-gate`, validate event refs and the merge checkout, read the classifier from the recorded base, and run either the Markdown checks or the current quality steps. Propagate the mode to the build and test jobs. On an eligible Markdown run, return success from their explicit lightweight steps and skip only the app steps. Keep the aggregate strict and every existing job name and required context.
  - Depends on: C01, C02.
  - Validation: T04, T05.
  - Trace:
    - “In GitHub Actions, keep the default PR merge checkout and verify it against the event's base and head.” (In Scope)
    - “Give the quality job enough Git history to prove the comparison, and use the classifier from the recorded base so its proposed edits cannot opt a run into the fast path.” (In Scope)
    - “Require success from all three jobs in the aggregate so a failed, cancelled, or unexpectedly skipped job still blocks it.” (In Scope)

- [ ] C05 `[policy]` Update `docs/norms/ci-parity.md` and the PR-readiness section of `docs/norms/implementation.md` to cover both modes, their parity requirements, and full validation on uncertainty. Require changes to Markdown build inputs to update the shared exception in the same PR.
  - Depends on: C03, C04.
  - Validation: T03, T05.
  - Trace:
    - “Amend `docs/norms/ci-parity.md` and the PR-readiness section of `docs/norms/implementation.md` in the same PR as the routing change.” (In Scope)
    - “Require changes that make repository Markdown a build input to update the shared exception in the same PR.” (In Scope)

- [ ] C06 `[docs]` Document the contributor workflow in `docs/DEVELOPMENT.md`. Describe the current base, clean checkout, selective checks, and force-full option. Show how a fork supplies its fetched upstream base explicitly. Explain that published Markdown under `src/static/` follows full validation.
  - Depends on: C03, C05.
  - Validation: T03.
  - Trace:
    - “Document the normal fetch step and keep network fetching outside the local command.” (In Scope)
    - “Document the local command and flags in `docs/DEVELOPMENT.md`.” (In Scope)

## Validation Items

- [ ] T01 `[tests]` Use disposable Git repositories in `scripts/tests/classify-markdown-changes.test.mjs`. Verify multi-commit Markdown, mixed changes including earlier code, published Markdown, additions, deletion, rename across categories, unusual filenames, file modes, and missing, shallow, divergent, or equal refs. Verify changed automation files select full validation. Reuse shared cases already delivered by #366.
  - Depends on: C01.
  - Trace:
    - “Use temporary Git repositories to verify the whole comparison, including multiple Markdown commits, a non-Markdown change earlier in the range, mixed changes, a new published Markdown file, deletion, moves across categories, filenames with spaces or newlines, file mode changes, and missing, shallow, or equal refs.” (Validation Strategy)
    - “Verify a changed classifier or workflow selects full validation.” (Validation Strategy)

- [ ] T02 `[tests]` Exercise the isolated checker using `scripts/tests/markdown-validation.test.mjs` or the repository's focused tooling harness. Confirm that a changed document under `docs/` is checked, formatting and lint failures each fail the check, a deletion-only set succeeds, and the app dependency tree is unused.
  - Depends on: C02.
  - Trace:
    - “Validate the Markdown checker with a well-formed file, formatting failure, lint failure, a path under `docs/`, and a docs-only deletion.” (Validation Strategy)
    - “Assert only the selected documents are examined and the app dependency tree is unused.” (Validation Strategy)

- [ ] T03 `[validation]` Exercise local routing on matching review refs. Record commands reached for Markdown-only and full changes and the dirty, missing-base, and force-full cases. Check that the guide and parity norms match those results.
  - Depends on: C03, C05, C06.
  - Trace:
    - “Rehearse the same clean Git inputs through local and hosted routing, plus the local dirty, missing-base, and force-full cases.” (Validation Strategy)
    - “Verify that the contributor command examples and policy match the actual paths.” (Validation Strategy)

- [ ] T04 `[validation]` Rehearse hosted routing on authorized test refs with the candidate workflow already on the base. Observe a passing and failing docs-only run and a passing and failing full run. Confirm local parity for matching refs, success of the four GitHub Actions jobs on valid docs, failure or non-success of the aggregate when upstream fails or is unexpectedly skipped, and resolution of the existing Netlify contexts. Record any hosted evidence still pending.
  - Depends on: C04, T03.
  - Trace:
    - “On authorized test refs with the candidate workflow already on the base, verify a docs-only success and failure and a full-path success and failure.” (Validation Strategy)
    - “Check job and step outcomes and the required aggregate.” (Validation Strategy)
    - “The existing Netlify contexts can still satisfy branch protection.” (Acceptance Criteria)

- [ ] T05 `[validation]` Run the existing full local parity path on the implementation PR. Confirm the full hosted path is selected for the executable changes and record validation and policy updates in the PR.
  - Depends on: C03, C04, C05, T01, T02, T03.
  - Trace:
    - “Run the existing full local parity path on the implementation PR, which changes executable files.” (Validation Strategy)
    - “A mixed, static Markdown, executable, or uncertain delta goes through the existing full validation sequence.” (Acceptance Criteria)

## Behavior Slices

| Goal                                                 | Items         | Type       |
| ---------------------------------------------------- | ------------- | ---------- |
| Establish a trustworthy shared classification.       | C01, T01      | behavior   |
| Check the selected Markdown with the existing rules. | C02, T02      | behavior   |
| Route local and hosted validation with stable gates. | C03, C04, T04 | behavior   |
| Record parity policy and document contributor use.   | C05, C06, T03 | mechanical |
| Verify implementation PR readiness.                  | T05           | mechanical |
