# Skip repository-only Markdown builds on Netlify

[Issue #366](https://github.com/rendall/simple-comment/issues/366) · [Executable checklist](netlify-markdown-build-filter-checklist.md) · [Original draft](https://github.com/rendall/simple-comment/blob/cd80c5b48d50ccdf71a19f967fb1e4254df4020f/docs/plans/netlify-markdown-build-filter.md) · [GitHub coordination #549](https://github.com/rendall/simple-comment/pull/549)

The maintainer authorized implementation for review in December 2026. This revision extends the published-baseline proposal to branch deploys and adds a separate Deploy Preview decision. Activation, protection changes and live rehearsals await approval.

## Goal and scope

Avoid unnecessary automatic deployments without losing an earlier unpublished application change. Preserve intentional builds for settings and private terms. Retain the native Netlify build, installation assistant, production database setup, tests, moderation fetch, Functions and Vite packaging. No provider migration, credentials, changes to runtime moderation, broader file exemptions or billing claims.

## Audit and acceptance criteria

1. **AC1 · Inputs.** The [shared classifier](../../scripts/classify-markdown-changes.mjs) accepts only nonempty diffs of ordinary non-executable Markdown under `docs/`, six named root guides and the PR template. Both sides of moves count. At `ae790dc`, the [Vite public directory](../../vite.config.ts) ships `src/static/img/showcase/README.md`. The [assistant path](../../scripts/build-netlify.mjs) publishes `src/deployment-pages/installation-assistant/vendor/README.md`. Neither can skip. Preserve builds for website copy, assets, configuration, dependencies, tests, scripts, unknown files, malformed comparisons and unsupported Git history. Update the classifier and fixtures with any new Markdown build input.
2. **AC2 · Production and branches.** After a successful build, write only the verified revision and site, branch and context identity under `dist/.well-known/` for opted-in releases. Set browser and Netlify CDN no-store headers in `netlify.toml` so they apply even when the assistant replaces the entire publish directory. Read through the canonical published site or the matching branch alias with a random query, a four-second timeout and no redirects. Require a recent Date, no-store, absent or zero Age and exact identity. Verify the served SHA is a distinct first-parent ancestor of the checkout. Require both the net change and each landing to qualify, including merges and reversions. Cap the scan at 100 landings. Any missing proof means build.
3. **AC3 · Previews.** For a public GitHub PR targeting master, verify the repository, open PR number, branch, exact head and ancestor base from the public GitHub API using Netlify build metadata. Use the complete base-to-head comparison, independently of previous builds or production. Missing history, rate limits, unsupported URLs, other bases or provider metadata mismatches continue the build. No secrets or additional Git fetches. GitHub makes its own decision from the event and test merge. The preview opt-in must follow [protection migration](https://github.com/rendall/simple-comment/blob/406bc9e/docs/plans/markdown-only-validation.md#settings-proposal).
4. **AC4 · Operations.** Exit 0 only for a proven skip. Return 1 to continue. Keep the opt-in disabled by default. The [operator guide](../INSTALLATION.md#optional-git-build-filtering) covers bootstrap, rollback and deliberate rebuilds.

## Why this baseline

The preceding commit misses multi-commit pushes and previous build failures. [CACHED_COMMIT_REF](https://docs.netlify.com/build/configure-builds/environment-variables/) identifies prior build state. A failed publish, locked deployment or rollback can leave a different commit live. A marker published atomically with the artifact follows that artifact across rollbacks. Freshness still depends on the provider serving the active artifact. Confirm cache behavior, site identity and rollback on an isolated site first. Disable filtering during manual publish changes or when freshness cannot be established. With no marker, identical revisions or shallow history, build normally.

[Netlify ignore](https://docs.netlify.com/build/configure-builds/ignore-builds/) executes before dependency installation. Use Node 18 built-ins only. A refusal before startup provides no classification evidence. Neither a GitHub validation result nor the absence of Netlify results proves a skip. The operator [hook](https://docs.netlify.com/build/configure-builds/build-hooks/) bypass needs a real rehearsal.

## Verification and closeout

Exercise the actual commands on temporary Git repositories with controlled HTTP responses. Verify both exit codes and sanitized output. Run full CI and check the production build and assistant paths. Keep the [hosted checklist](netlify-markdown-build-filter-checklist.md) open until the maintainer records observed evidence after service resumes.
