# Production widget asset budgets

Plan and four limits approved for checklist authoring on December 5, 2026. [PR #420](https://github.com/rendall/simple-comment/pull/420) · [Issue #417](https://github.com/rendall/simple-comment/issues/417) · [1.0 release readiness #400](https://github.com/rendall/simple-comment/issues/400) · [Asset measurement #260](https://github.com/rendall/simple-comment/issues/260)

## Goal

Catch accidental growth of the regular production embed in the checks required for the 1.0 release.

## Intent

Host pages should have a predictable amount of widget JavaScript and CSS to load. Set limits on the files loaded at startup and on the total including files loaded later. This keeps the startup download small and still catches growth when code moves to a later download. Contributors should see the same result before pushing and in GitHub CI.

## Engineering Assessment

- The asset reporter already follows the regular embed from `js/simple-comment.js` and `css/simple-comment-style.css`, with static imports and re-exports counted as initial and literal dynamic imports and Vite preload dependencies counted as deferred. It deduplicates files across the two groups. The combined size is the sum of those groups. Each file contributes its raw length and its own level-6 gzip length. The regular embed profile uses no extra host preloads. It excludes unrelated entry points and demo assets as well as source maps, fonts, API responses and HTTP overhead. The reporter already fails on missing files and unsupported references. [Reporter](../../scripts/measure-embed-assets.ts) · [Measurement procedure](../PERFORMANCE.md#production-asset-report)
- GitHub's `build-gate` and `ci:local` both run `yarn run build`, which runs the backend and frontend builds and writes the frontend to `dist`. Neither invokes the reporter. GitHub selects a floating Node 22 release while the documented measurement uses the exact release in `.nvmrc`. The current build invocations also leave the API URL to the environment. The build gate is already included in the aggregate required check. [Build scripts](../../package.json) · [GitHub workflow](../../.github/workflows/netlify-api-test.yml) · [Local parity](../../scripts/ci-local.sh) · [CI parity norms](../norms/ci-parity.md)

### Fresh master measurement

The measured revision was `ab977e0de1a9a33f0cb916f7f361ac577be6678c` on December 5, 2026. A fresh checkout on Debian 13.6 x86-64 used its frozen lockfile with development dependencies included, Node 22.22.0 from `.nvmrc`, Yarn 1.22.22 and Vite 6.4.5. Gzip used Node's bundled zlib `1.3.1-470d3a2`, at level 6 per file. The API URL was `/.netlify/functions` and the build used Vite's production mode. Cypress binary installation was skipped for this asset measurement. [Measured master commit](https://github.com/rendall/simple-comment/commit/ab977e0de1a9a33f0cb916f7f361ac577be6678c)

```sh
CI=true CYPRESS_INSTALL_BINARY=0 yarn install --frozen-lockfile --production=false
CI=true TZ=UTC NODE_ENV=production VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build
yarn --silent run perf:assets dist
```

| Group    | File                                        | Raw bytes | Gzip bytes |
| -------- | ------------------------------------------- | --------: | ---------: |
| Initial  | `js/simple-comment.js`                      |   206,024 |     68,407 |
| Initial  | `css/simple-comment-style.css`             |    14,440 |      2,418 |
| Deferred | `assets/comment-markdown-gAKRlW5h.js`       |   101,698 |     42,163 |

Two invocations against the same fresh output returned byte-for-byte identical reports. The earlier reference used the same API URL and compression profile. Since that reference, startup grew by 3,415 raw and 1,358 gzip bytes, with the growth in initial JavaScript. Deferred totals match the historical reference. The repeat verifies reporter consistency for this build. A hosted build comparison is part of implementation validation. [Historical production asset reference](../PERFORMANCE.md#production-asset-reference)

### Approved initial limits

All figures are bytes. The table records the initial approval decision. The version-controlled budget file will supply the limits used by the check.

| Metric                   | Historical reference | Fresh master | Approved limit | Headroom over master |
| ------------------------ | -------------------: | -----------: | -------------: | -------------------: |
| Initial JS/CSS raw       |              217,049 |      220,464 |        228,000 |        7,536 (3.42%) |
| Initial JS/CSS gzip      |               69,467 |       70,825 |         74,000 |        3,175 (4.48%) |
| Combined JS/CSS raw      |              318,747 |      322,162 |        332,000 |        9,838 (3.05%) |
| Combined JS/CSS gzip     |              111,630 |      112,988 |        117,000 |        4,012 (3.55%) |

The initial limits allow a little more than twice the measured growth since the historical reference. That provides room for bounded release fixes while keeping an additional dependency or several similarly sized increases subject to review. Raw bytes constrain the amount of emitted code and styles, while gzip constrains the compressed download. Different changes can reach either limit first.

The combined limits allow only 2,302 more raw bytes and 837 more gzip bytes of growth than the initial limits. With startup held fixed, the combined limits catch growth of roughly 10% in the current deferred payload. If startup uses its full headroom, the remaining room for deferred growth is about 2%. This gives release fixes some flexibility while limiting cumulative growth across chunks. The headroom is a product judgment informed by observed growth. Pin the measurement inputs and investigate output differences before considering a budget change. A passing budget still requires proportionate matched before-and-after evidence on performance-sensitive PRs. [Performance policy](../PERFORMANCE_POLICY.md#performance-measurement-and-documentation)

## In Scope

- Add an explicit `--check-budget` mode to the existing asset reporter. Use its measured totals in-process and its existing regular embed profile with no extra preloads. Keep the report-only JSON interface available for comparisons. The check reports all four measured values and limits in integer bytes, highlights any overage, and gives the measured file paths or the relevant measurement error. Equality passes. Any exceeded limit, invalid budget definition or failed measurement exits nonzero. [Asset reporter](../../scripts/measure-embed-assets.ts)
- Put the four approved limits in `scripts/embed-asset-budgets.json` and read them from the reporter. Link to that file from `PERFORMANCE.md` and record the fresh baseline, measurement inputs, decision and rationale there while retaining the historical reference. Record any later budget change or scoped exception with explicit maintainer approval, matched evidence, rationale, and applicable conditions. Carry an approved exception through a reviewed change to the authoritative definition when needed for CI. [Performance records](../PERFORMANCE.md#performance-records)
- Use one shared package command, `yarn run ci:build`, for the build portion of `ci:local` and the GitHub `build-gate`. Run the existing production build once and check its freshly emitted `dist` immediately. Preserve the frozen install flags, gate order and aggregate required check. Select the exact Node version from `.nvmrc` in the hosted build gate and require the matching runtime for local parity. Use Yarn 1.22.22 and the checked-in lockfile. Report the zlib version and use Node builds with the documented bundled zlib. Treat an incompatible measurement toolchain as a setup error. Set `CI=true`, `NODE_ENV=production`, `TZ=UTC` and the fixed relative API URL in the shared build command so developer or runner defaults cannot change those inputs. [Build scripts](../../package.json) · [GitHub workflow](../../.github/workflows/netlify-api-test.yml) · [Local parity](../../scripts/ci-local.sh)
- Use `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions` in the shared build command for #417. The later configuration cleanup in #419 updates `yarn run ci:build` with the approved setting name, keeps the fixed relative value for budget measurements, and verifies the same URL is compiled into the widget under matched build inputs. [Configuration cleanup #419](https://github.com/rendall/simple-comment/issues/419)

## Out of Scope

- Runtime optimization, application or deployment behavior changes, and browser timing gates.
- A new workflow, service, dependency, compression tool or second production build in either required CI path.
- The API URL rename itself and changes to other release work tracked by #400.

## Acceptance Criteria

- GitHub's required check and `yarn run ci:local` enforce the same four approved limits against the same production measurement profile, each using its existing build output.
- An ordinary production build passes. A deliberate overage in any metric fails and names the metric, measured bytes, limit and excess. Measurement failures also fail with enough context to fix the input.
- The performance guide keeps the historical reference and records the fresh baseline, reproducible inputs, approval and exception process. The guide links to the authoritative limits and retains the policy requirement for matched evidence on performance-sensitive PRs.

## Validation Strategy

- **Deterministic tests.** Use small fixture asset graphs and controlled limits to cover results below, exactly on, and one byte above a cap, with an independent failure for each metric. Grow a deferred chunk with initial totals still passing and require a combined-budget failure. Remove a referenced file or supply an unsupported import and verify a nonzero exit with a useful diagnostic. Keep these tests runnable through the existing validation setup.
- **Passing build and parity.** Run the full `yarn run ci:local` path and the GitHub required validation on the same candidate and effective build inputs. Compare all four exact totals, the measured inventory and the reported Node and zlib versions. Both paths should pass with the approved limits. Investigate any differences before relying on the gate.
- **Failing build and parity.** In a disposable validation commit, temporarily set a single cap one byte below the measured value. Run the normal local and hosted paths against that revision. Capture the matching overage and nonzero results, including the hosted required aggregate check. Restore the approved cap and capture passing runs for the merge candidate.

## Review Decision

The maintainer approved the four limits, shared build profile and validation strategy in the task conversation on December 5, 2026. Recheck master before implementation validation and bring material baseline changes back for review. Continue the work in PR #420 after explicit approval of the executable checklist. [Checklist](widget-asset-budgets-checklist.md) · [Planning conventions](../norms/plan.md)
