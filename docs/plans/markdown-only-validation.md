# Markdown-only local and hosted validation

Status — Draft for maintainer review

[Issue #380](https://github.com/rendall/simple-comment/issues/380) · [Netlify coordination #366](https://github.com/rendall/simple-comment/issues/366#issuecomment-7372010339) · [Executable checklist](markdown-only-validation-checklist.md)

## Goal

Give changes to repository-only Markdown a quick validation path in GitHub Actions and `yarn run ci:local`.

## Intent

People editing documentation should get useful formatting and lint feedback and merge through the normal review process. Application changes still receive the existing full validation. When the check cannot establish what changed, it runs the full path.

## Current Behavior and Input Audit

- The PR workflow targeting `master` installs the app dependencies in the quality, build, and test jobs. The aggregate `test-netlify-functions` check requires all three jobs to succeed. The local script installs once and mirrors their validation sequence and `TZ=UTC`. GitHub reported that aggregate and the three Netlify integration contexts `deploy/netlify`, `Header rules`, and `Redirect rules` as required on PR #375. [Workflow](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/.github/workflows/netlify-api-test.yml) · [Local parity script](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/scripts/ci-local.sh) · [PR #375 checks](https://github.com/rendall/simple-comment/pull/375/checks)
- The audit of `dce4ce6` found 173 tracked Markdown files. Vite copies `src/static` into `dist`. Both a clean frontend build and the public demo serve a byte-identical `img/showcase/README.md`. The rule must therefore treat any Markdown under `src/static/` as an application change. The other tracked Markdown is repository prose. The HTML links point to GitHub, and Icebreakers fetches Markdown from a separate repository at runtime. The audit covered frontend entries and assets, Function bundling, build scripts, and test fixtures. [Vite configuration](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/vite.config.ts) · [Published README](https://simple-comment.netlify.app/img/showcase/README.md)
- The repo pins Prettier 3.8.1 and supplies `.markdownlint.json`. Its standard Prettier command excludes `docs/`. An isolated probe used both existing rule files for literal paths under `docs/` and detected separate formatting and lint failures with the proposed tools. [Prettier ignore](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/.prettierignore) · [Markdownlint rules](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/.markdownlint.json)

## In Scope

- Use one dependency-free Node 18-compatible Git classifier in `scripts/classify-markdown-changes.mjs`. Qualify a nonempty comparison only when every path ends in `.md`, stays outside `src/static/`, and is a regular non-executable file on each side where present. Read a NUL-delimited raw Git diff with rename detection disabled so moves expose both paths and modes. Classify unsupported modes, statuses, invalid paths, and unavailable or ambiguous comparisons as full validation. Return the changed surviving Markdown paths separately from the classification. The first implementation to ship can establish the shared classifier. The other issue reuses it without waiting for either workflow or Netlify filtering.
- Keep `yarn run ci:local` as the contributor entry point. Use a clean committed checkout and a current base ref for the fast path. Default to the local `origin/master` ref and support `--base <ref>` for a known PR base and `--full` for an intentional full run. Use the same verified comparison in both runners. The initial fast path requires a known base that is an ancestor of the PR head, which lets local and hosted validate the same content. Dirty checkouts, missing refs, out-of-date branches, and empty comparisons take the existing full path. Document the normal fetch step and keep network fetching outside the local command.
- In GitHub Actions, keep the default PR merge checkout and verify it against the event's base and head. Require that its tested tree matches the head tree for the fast path. Give the quality job enough Git history to prove the comparison, and use the classifier from the recorded base so its proposed edits cannot opt a run into the fast path. A missing base classifier takes the full path. Treat workflow, classifier, tool configuration, and lockfile changes as full validation.
- Use a small lockfile-backed Markdown tool bundle in `scripts/markdown-validation/` with Prettier 3.8.1 and Markdownlint 0.42.2, which supports the repo's Node 22. Install it with `npm ci --prefix scripts/markdown-validation --ignore-scripts --no-audit --no-fund` on both runners. Use the existing Prettier and Markdownlint rules and inspect only added or modified Markdown in the validated tree, including changed files under `docs/`. Pass filenames and content as data to the tools. Report a docs-only deletion with a successful classification and an empty check set. The docs-only path skips the app dependency install, typecheck, compilation, and app tests.
- Keep `quality-gate`, `build-gate`, `test-gate`, and `test-netlify-functions` on every PR to `master`. Run the Markdown checks in the quality job and let the build and test jobs succeed through explicit small steps when that job approves the docs-only path. Keep the existing app steps for full validation. Require success from all three jobs in the aggregate so a failed, cancelled, or unexpectedly skipped job still blocks it. Keep the existing Netlify and CodeQL workflows and required-check settings.
- Amend `docs/norms/ci-parity.md` and the PR-readiness section of `docs/norms/implementation.md` in the same PR as the routing change. Require the same classification, checks, lockfile, and determinism settings for each mode and full validation when either runner lacks evidence. Document the local command and flags in `docs/DEVELOPMENT.md`. Require changes that make repository Markdown a build input to update the shared exception in the same PR. [Current parity norms](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/docs/norms/ci-parity.md) · [Current implementation norms](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/docs/norms/implementation.md)

## Out of Scope

- Netlify build filtering and operator rebuilds belong to #366. Changes to required-check settings, security scans, runtime behavior, application dependencies, and unrelated CI performance work require separate review.
- Initial Markdown checks cover changed documents. Repository-wide formatting and lint cleanup belongs to its own changes.

## Acceptance Criteria

- A committed, eligible Markdown-only PR reaches the same docs checks on both runners. Formatting or lint failure prevents the required aggregate from succeeding.
- The hosted docs-only run reports all four GitHub Actions jobs cleanly and skips the app install, typecheck, build, and test steps. The existing Netlify contexts can still satisfy branch protection.
- A mixed, static Markdown, executable, or uncertain delta goes through the existing full validation sequence. A failed, cancelled, or unexpectedly skipped upstream job leaves the aggregate unsuccessful.

## Validation Strategy

- Use temporary Git repositories to verify the whole comparison, including multiple Markdown commits, a non-Markdown change earlier in the range, mixed changes, a new published Markdown file, deletion, moves across categories, filenames with spaces or newlines, file mode changes, and missing, shallow, or equal refs. Verify a changed classifier or workflow selects full validation.
- Validate the Markdown checker with a well-formed file, formatting failure, lint failure, a path under `docs/`, and a docs-only deletion. Assert only the selected documents are examined and the app dependency tree is unused.
- Rehearse the same clean Git inputs through local and hosted routing, plus the local dirty, missing-base, and force-full cases. Verify that the contributor command examples and policy match the actual paths. On authorized test refs with the candidate workflow already on the base, verify a docs-only success and failure and a full-path success and failure. Check job and step outcomes and the required aggregate. Run the existing full local parity path on the implementation PR, which changes executable files. Keep any hosted evidence that depends on a test environment pending until observed.

## Review Decisions

Approve the small independent Markdown tool lockfile and the conservative checkout rules. Approve the two parity policy changes alongside the implementation. Keep the current Netlify preview checks in force. The performance policy already supports proportionate work and needs no amendment for this change. [Performance policy](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/docs/PERFORMANCE_POLICY.md)
