# Netlify Markdown build filtering checklist

Status — Draft for independent review

Source plan: [Skip repository-only Markdown builds on Netlify](netlify-markdown-build-filter.md) · [Issue #366](https://github.com/rendall/simple-comment/issues/366)

## Scope Lock

- Implement after review of this checklist. Apply the approved Markdown rule to production builds only when the owner enables the filter and a published baseline is verified.
- Preserve existing Deploy Preview and branch builds, required GitHub checks, and moderation behavior. Production settings and activation require separate approval.

## Implementation Items

- [ ] C01 `[tooling]` Adopt the shared Git classifier in `scripts/classify-markdown-changes.mjs`, or establish it if this implementation lands first. Use raw NUL-delimited changes with rename detection disabled. Require a nonempty comparison of regular non-executable `.md` files outside `src/static/`, and use the full-build default on uncertainty.
  - Validation: T01.
  - Trace:
    - “Reuse the dependency-free Node 18-compatible Git classifier in `scripts/classify-markdown-changes.mjs`, or establish it if this issue lands first.” (In Scope)
    - “Qualify a nonempty comparison only when every path ends in `.md`, stays outside `src/static/`, and is a regular non-executable file on each side where present.” (In Scope)
    - “Read a NUL-delimited raw Git diff with rename detection disabled so moves expose both names and modes.” (In Scope)

- [ ] C02 `[deploy]` Append `scripts/write-netlify-release-marker.mjs` to the successful Netlify build in `netlify.toml` and add a path-specific no-store rule in `src/static/_headers`. Emit only the verified production revision and site, branch, and context identity in `dist/.well-known/simple-comment-release.json`. Keep the prior commands, moderation handling, publish directory, and application assets intact.
  - Validation: T02, T04.
  - Trace:
    - “Append a small production revision marker to the existing Netlify build after it succeeds.” (In Scope)
    - “Use a path-specific no-store header in `src/static/_headers`.” (In Scope)
    - “Preserve the existing environment tests, moderation fetch, build steps, and application assets.” (In Scope)

- [ ] C03 `[deploy]` Implement `scripts/should-skip-netlify-build.mjs`. Gate skipping on the production context and the exact opt-in. Read the marker with a timeout, reject redirects and unverifiable metadata, and verify both Git revisions. Feed the first-parent changes to the shared classifier and return 0 only for a proven Markdown-only comparison. Build on unavailable inputs and other contexts.
  - Depends on: C01, C02.
  - Validation: T03, T04.
  - Trace:
    - “Scope the filter to an operator opt-in on the production context, using `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS=1`.” (In Scope)
    - “Read the marker from the production `netlify.app` origin identified by `SITE_NAME` with a short timeout and no redirects.” (In Scope)
    - “Inspect every first-parent transition from the published revision to the candidate.” (In Scope)

- [ ] C04 `[deploy]` Wire `[build].ignore` in `netlify.toml` to the dependency-free Node entry point. Use the existing normal build command for all continue decisions and keep the opt-in disabled by default.
  - Depends on: C03.
  - Validation: T03, T04, T05.
  - Trace:
    - “Use Netlify's native `[build].ignore` with `scripts/should-skip-netlify-build.mjs`.” (In Scope)
    - “Return 0 only for a proven Markdown-only skip and 1 for a normal build.” (In Scope)
    - “Sites without the opt-in continue to build normally.” (In Scope)

- [ ] C05 `[docs]` Document the filter and operator controls in `docs/INSTALLATION.md`. Cover opt-in and rollback, normal preview builds, the authorized build-hook rebuild for configuration and moderation inputs, and safe handling of manual commit markers and retries. Explain that new Markdown build inputs require updating the shared exception in the same PR.
  - Depends on: C04.
  - Validation: T04, T05.
  - Trace:
    - “Document normal automatic deploys, the production opt-in and its removal for rollback, and authorized force builds in the existing installation guide.” (In Scope)
    - “Require changes that introduce Markdown build inputs to update the shared exception in the same PR.” (In Scope)
    - “Use a Netlify build hook for intentional builds with unchanged Git content, including configuration and private moderation changes.” (In Scope)
    - “Verify manual retry behavior before documenting it as a guaranteed bypass.” (In Scope)

## Validation Items

- [ ] T01 `[tests]` Cover or reuse the shared cases in `scripts/tests/classify-markdown-changes.test.mjs`. Exercise all-Markdown and mixed comparisons, static Markdown, deletions and moves across categories, unusual filenames and modes, and missing or equal refs.
  - Depends on: C01.
  - Trace:
    - “Cover multi-commit Markdown, mixed and published Markdown changes, a new unknown file, deletion and rename across categories, and invalid, missing, equal, shallow, and divergent refs.” (Validation Strategy)
    - “Preserve the full-build default on unknown paths, file types, or comparison errors.” (In Scope)

- [ ] T02 `[tests]` Verify the revision marker producer using a synthetic Netlify build environment. Check the Git identity, production condition, and allowed fields. Verify the marker and path-specific cache policy are in the test artifact.
  - Depends on: C02.
  - Trace:
    - “Verify the marker is written only on an identified production build and contains only the approved identity.” (Validation Strategy)
    - “Use a path-specific no-store header in `src/static/_headers`.” (In Scope)

- [ ] T03 `[tests]` Exercise the exact ignore entry point using disposable Git history and controlled HTTP responses. Verify eligible Markdown skips, full builds for application or unknown changes, and preserving builds across failed or skipped earlier deploys. Include a reverted code change, shallow or divergent history, first build and equal refs, missing or mismatched metadata, response failures, timeout, and preview or opt-out cases. Check both exit codes and sanitized diagnostics under Node 18.
  - Depends on: C03, C04, T01, T02.
  - Trace:
    - “Use temporary Git repositories and a controlled metadata response to exercise the exact ignore entry point.” (Validation Strategy)
    - “Verify a docs-only follow-up after unpublished code, including a code change reverted within the interval, takes the build path.” (Validation Strategy)
    - “Exercise missing, stale or mismatched metadata, response failures, timeout, and rollback to an older published deploy.” (Validation Strategy)

- [ ] T04 `[validation]` Record effective Netlify context and branch settings with the owner. Rehearse on an authorized isolated project if available. Confirm that the marker matches the published Deploys entry after publish and rollback. Observe a production skip, an application deploy, an unchanged-content hook and retry, and normal required preview results. If the hosted proof is unavailable, state what remains and keep the production opt-in off.
  - Depends on: C02, C03, C04, C05, T03.
  - Trace:
    - “Confirm enabled contexts, the production branch, and effective dashboard configuration with the project owner before enabling the filter.” (Current Behavior and Input Audit)
    - “Compare the marker to the published Deploys entry and verify freshness after publishing and rollback.” (Validation Strategy)
    - “Observe a skipped production Markdown change, a normal code deploy, an unchanged-content build hook, and normal preview checks.” (Validation Strategy)
    - “If hosted validation is unavailable, document the outstanding checks and keep the opt-in disabled until the operator verifies them.” (Validation Strategy)

- [ ] T05 `[validation]` Run the existing full local CI path on the implementation PR and verify the installation guide matches the opt-in, force-build, and normal deployment behavior. Record the disposable and any hosted evidence in the PR.
  - Depends on: C04, C05, T01, T02, T03.
  - Trace:
    - “Confirm the ignore exit codes and diagnostics and run the applicable full local CI path.” (Validation Strategy)
    - “Document normal automatic deploys, the production opt-in and its removal for rollback, and authorized force builds in the existing installation guide.” (In Scope)

## Behavior Slices

| Goal                                         | Items         | Type       |
| -------------------------------------------- | ------------- | ---------- |
| Use the shared Markdown classification.      | C01, T01      | behavior   |
| Record the published build revision.         | C02, T02      | behavior   |
| Skip only proven production Markdown builds. | C03, C04, T03 | behavior   |
| Document and rehearse the operator workflow. | C05, T04      | mechanical |
| Verify implementation PR readiness.          | T05           | mechanical |
