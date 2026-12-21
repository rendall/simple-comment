# Netlify Markdown build filtering checklist

[Plan](netlify-markdown-build-filter.md) · [Issue #366](https://github.com/rendall/simple-comment/issues/366) · [Original checklist](https://github.com/rendall/simple-comment/blob/cd80c5b48d50ccdf71a19f967fb1e4254df4020f/docs/plans/netlify-markdown-build-filter-checklist.md)

## Local behavior

- [x] C01 / T01 (AC1) Reuse the audited classifier and disposable Git tests for whole ranges, additions, deletion, moves, modes, controls and shipped paths.
- [x] C02 / T02 (AC2) Run the release marker writer with synthetic metadata. Verify identity, allowed fields, opt-out and no-store configuration. Keep marker creation after the existing successful build.
- [x] C03–C04 / T03 (AC2–4) Exercise the ignore command on Node 18. Verify production, branch and PR decisions, disabled and hook paths, failed publication, rollback, reverted code, divergent and shallow history, fetch errors, stale metadata and both exit codes. See `scripts/tests/netlify-release.test.mjs`.
- [x] C05 (AC4) Document [operator controls](../INSTALLATION.md#optional-git-build-filtering) and the separate [GitHub proposal](https://github.com/rendall/simple-comment/pull/549).
- [ ] T05 (AC1–4) Link full local CI and GitHub Actions evidence in #366. Separate provider results from fixtures.

## Hosted acceptance after reset · T04

Expected January 1, 2027. Maintainer approval required. Use an isolated site and database. Record revision, context, deploy ID, decision log and check links without private inputs. The Git integration can request builds automatically. Do not retry quota refusals.

- [ ] AC2 / AC4. Confirm master, enabled branches, preview settings, effective ignore command and available Git history and metadata. Start with `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS` unset. Set `observe` for Builds in the test production and branch contexts. Confirm the marker and headers against published deploys after publish and rollback. Verify opt-out.
- [ ] AC1 / AC3. On the rehearsal site set `1` for Builds in Deploy Previews. A docs PR passes validation and the final gate without provider results or an application build. A malformed guide fails. Confirm an application PR actually deploys, requires both rules checks and blocks on failed validation or missing or failed preview. Check the PR title and squash text for skip directives.
- [ ] AC2. Set `1` separately for the verified test production and branch contexts. Confirm consecutive docs pushes leave the published deploy unchanged, shipped Markdown and code deploy, and a docs push after an unpublished application change rebuilds.
- [ ] AC4. Use an authorized private hook with unchanged Git content and a changed harmless external input. Confirm a fresh published deploy ID and effective change. Observe retry behavior separately. After approval, migrate checks before enabling the real preview opt-in. Repeat only in approved contexts. Remove the variables to roll back.

## Closeout · mechanical

- [ ] R01 (AC1–4) Archive both records after hosted verification and maintainer acceptance. Repair links and retain decisions, evidence and deferrals. Mark complete only in the archive.
