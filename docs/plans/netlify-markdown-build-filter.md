# Skip repository-only Markdown builds on Netlify

Status — Draft for maintainer review

[Issue #366 and agreed direction](https://github.com/rendall/simple-comment/issues/366#issuecomment-7372010339) · [Local and hosted CI #380](https://github.com/rendall/simple-comment/issues/380) · [Executable checklist](netlify-markdown-build-filter-checklist.md)

## Goal

Skip automatic production builds when the files changed since the published build are positively identified as repository-only Markdown.

## Intent

Editing repository prose should leave the existing deployment serving. A change that affects the site should still build and publish through the normal Netlify pipeline, even if an earlier build failed. Operators need a reliable way to rebuild the same revision when settings or private moderation terms change.

## Current Behavior and Input Audit

- The checked-in Netlify configuration has no custom ignore command. It runs the environment tests, private moderation-term fetch where configured, Webpack Functions build, and Vite frontend build. Vite copies `src/static` into `dist`. A clean frontend build copied `src/static/img/showcase/README.md` byte for byte, and the demo serves it. The other tracked Markdown is repository prose. Links to GitHub docs and the Icebreakers runtime fetch of an external Markdown URL are outside the repository build inputs. [Netlify configuration](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/netlify.toml) · [Vite configuration](https://github.com/rendall/simple-comment/blob/dce4ce61a929111278e5fdc8ab927812208025f2/vite.config.ts) · [Published README](https://simple-comment.netlify.app/img/showcase/README.md)
- The public demo and PR #375 show production hosting and Deploy Previews. GitHub reported `deploy/netlify`, `Header rules`, `Redirect rules`, and `test-netlify-functions` as required on that PR. The manual Netlify skip on #365 produced no visible Netlify checks. Native ignore behavior under those required contexts still needs evidence. Preserve Deploy Preview and branch builds in this phase. Confirm enabled contexts, the production branch, and effective dashboard configuration with the project owner before enabling the filter. [PR #375 checks](https://github.com/rendall/simple-comment/pull/375/checks) · [PR #365 checks](https://github.com/rendall/simple-comment/pull/365/checks)
- Netlify calls `CACHED_COMMIT_REF` the prior build revision and can set it equal to the candidate when cache is unavailable. A published revision can differ after failed publication, a lock, or a rollback. Use the revision served by the published production origin. An unauthenticated site metadata lookup was unavailable from this workspace. The proposal uses a small static marker served with the deploy and needs no Netlify API credential. [Build metadata](https://docs.netlify.com/build/configure-builds/environment-variables/) · [Deploy and rollback behavior](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/)

## In Scope

- Reuse the dependency-free Node 18-compatible Git classifier in `scripts/classify-markdown-changes.mjs`, or establish it if this issue lands first. Qualify a nonempty comparison only when every path ends in `.md`, stays outside `src/static/`, and is a regular non-executable file on each side where present. Read a NUL-delimited raw Git diff with rename detection disabled so moves expose both names and modes. Preserve the full-build default on unknown paths, file types, or comparison errors.
- Append a small production revision marker to the existing Netlify build after it succeeds. Use `scripts/write-netlify-release-marker.mjs` to write `dist/.well-known/simple-comment-release.json` with the checked-out Git SHA and nonsecret site, branch, and production-context identity verified against Netlify metadata. Use a path-specific no-store header in `src/static/_headers`. Emit a marker only when its identity is verifiable. Preserve the existing environment tests, moderation fetch, build steps, and application assets. [Netlify caching](https://docs.netlify.com/build/caching/caching-overview/)
- Use Netlify's native `[build].ignore` with `scripts/should-skip-netlify-build.mjs`. Return 0 only for a proven Markdown-only skip and 1 for a normal build. Keep automatic preview and branch builds on the normal path. Scope the filter to an operator opt-in on the production context, using `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS=1`. Sites without the opt-in continue to build normally. The ignore runner uses Node 18 and built-ins. [Netlify ignore command](https://docs.netlify.com/build/configure-builds/ignore-builds/)
- Read the marker from the production `netlify.app` origin identified by `SITE_NAME` with a short timeout and no redirects. Require verifiable no-store behavior and matching site, branch, and context. Verify the candidate is the checkout identified by `COMMIT_REF` and the published revision is a distinct, available first-parent ancestor. Inspect every first-parent transition from the published revision to the candidate. A runtime change in that interval requires a build even if later commits undo it. First builds, empty deltas, equal or unavailable refs, interrupted history, malformed metadata, and errors continue normally. Use the Git objects already in the checkout.
- Document normal automatic deploys, the production opt-in and its removal for rollback, and authorized force builds in the existing installation guide. Require changes that introduce Markdown build inputs to update the shared exception in the same PR. Use a Netlify build hook for intentional builds with unchanged Git content, including configuration and private moderation changes. Keep hook URLs in the operator's secret store. Verify manual retry behavior before documenting it as a guaranteed bypass. Treat commit skip markers as an explicit exception to automatic validation and account for their whole-push effect. [Build hooks](https://docs.netlify.com/build/configure-builds/build-hooks/) · [Skip and retry behavior](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#skip-a-deploy)

## Out of Scope

- Skipping Deploy Previews, changing GitHub requirements, moving deployment into GitHub Actions, optimizing the build itself, and broader file exclusions require separate review. CI and local parity changes belong to #380.
- Production settings and live deploys require operator approval. The opt-in allows the implementation to ship with normal builds while hosted verification is pending.

## Acceptance Criteria

- With opt-in and a verified published baseline, eligible Markdown-only production pushes keep the current published deploy and skip the app build. Mixed changes, published Markdown, and unsupported or uncertain comparisons run the existing pipeline.
- A docs-only follow-up after a failed deployment of code still builds if the published deployment lacks that code. A new project can bootstrap the marker with its first ordinary build.
- Required PR gates and previews remain available. An authorized hook can force a build of unchanged Git content.

## Validation Strategy

- Use temporary Git repositories and a controlled metadata response to exercise the exact ignore entry point. Cover multi-commit Markdown, mixed and published Markdown changes, a new unknown file, deletion and rename across categories, and invalid, missing, equal, shallow, and divergent refs. Verify a docs-only follow-up after unpublished code, including a code change reverted within the interval, takes the build path.
- Verify the marker is written only on an identified production build and contains only the approved identity. Exercise missing, stale or mismatched metadata, response failures, timeout, and rollback to an older published deploy. Confirm the ignore exit codes and diagnostics and run the applicable full local CI path.
- Rehearse on an authorized isolated Netlify project if available. Compare the marker to the published Deploys entry and verify freshness after publishing and rollback. Observe a skipped production Markdown change, a normal code deploy, an unchanged-content build hook, and normal preview checks. Record actual project settings, decisions and resulting deploys. If hosted validation is unavailable, document the outstanding checks and keep the opt-in disabled until the operator verifies them. Avoid estimating resource savings without measured build evidence.

## Review Decisions

Approve production-only filtering while preview checks require their existing Netlify results. Review preview skipping separately once native ignore behavior can be shown to resolve all required checks or an equivalent gate is approved. Approve the static revision marker and operator opt-in as the evidence and rollout controls. Recommend landing #380 first for the shared classifier. Either implementation can ship first by owning that small helper and leaving the other behavior to its own issue.
