# Production widget asset budgets checklist

Status — Implementation and validation complete in PR #420

Source plan: [Approved asset budget plan](widget-asset-budgets.md) · [PR #420](https://github.com/rendall/simple-comment/pull/420) · [Issue #417](https://github.com/rendall/simple-comment/issues/417)

## Scope Lock

- Enforce exactly the four byte limits in the plan's [approval record](widget-asset-budgets.md#approved-initial-limits) against the regular production embed. Keep the existing JavaScript and CSS graph, deduplication and per-file level-6 gzip settings.
- Reuse a single production build in each required path. Use `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions` in the shared command. The later setting rename belongs to [#419](https://github.com/rendall/simple-comment/issues/419).
- Keep runtime optimization, application and deployment changes, and browser timing gates out of this PR. Keep PR #420 open for the implementation after checklist approval.

## Before Implementation

- [x] T01 `[validation]` Fetch `origin/master` and record the revision used to start implementation. Confirm PR #420's branch includes that base before changing code. If master has moved since the plan's measured commit, measure the new base using the same profile. Record the four totals and inventory alongside the approved reference. Return material changes in the asset graph or headroom to the maintainer for review.
  - Evidence — The branch includes master `ab977e0`, the measured plan revision. A fresh report from the retained production output matched the approved baseline and inventory byte for byte.
  - Trace
    - “Recheck master before implementation validation and bring material baseline changes back for review.” (Review Decision)

## Atomic Implementation Items

- [x] C01 `[tooling]` Add budget enforcement to `main()` in `scripts/measure-embed-assets.ts`. Put only the four approved integer byte limits in `scripts/embed-asset-budgets.json` and read and validate them in `--check-budget` mode. Reuse `measureEmbedAssets()` with the regular entry points and no extra host preloads. Compare the initial raw and gzip totals and the sums of initial and deferred raw and gzip totals. Print all four measurements, limits, and positive excesses, along with the measured paths and compression profile. Allow equality and exit nonzero for any overage, invalid budget definition, or measurement error. Keep report-only JSON and its existing `--preload` option available.
  - Depends on T01.
  - Verification — T02 exercises the comparisons and failure path. T03 and T04 exercise the checked-in definition through the required entry points.
  - Trace
    - “Add an explicit `--check-budget` mode to the existing asset reporter.” (In Scope)
    - “Put the four approved limits in `scripts/embed-asset-budgets.json` and read them from the reporter.” (In Scope)
    - “Equality passes.” (In Scope)

- [x] C02 `[tooling]` Validate the compressor profile in the reporter's budget-check mode. Read the expected Node version from `.nvmrc` and require that version and the baseline's bundled zlib `1.3.1-470d3a2`. For an incompatible runtime, exit nonzero with the expected and detected versions and point contributors to the documented toolchain.
  - Depends on C01.
  - Verification — T02 checks the runtime mismatch diagnostic. T04 verifies matching Node and zlib versions on the real paths.
  - Trace
    - “Report the zlib version and use Node builds with the documented bundled zlib.” (In Scope)
    - “Treat an incompatible measurement toolchain as a setup error.” (In Scope)

- [x] C03 `[test]` Add deterministic fixture tests in `scripts/measure-embed-assets.test.ts` with Node's built-in test runner. Use small temporary files and call the reporter's measurement and comparison logic with fixture-specific limits. Cover below-limit, equality, and one-byte overages independently for each metric. Add deferred growth that leaves both startup totals passing and fails a combined cap. Exercise the CLI with a missing referenced asset and check for a nonzero exit naming that asset. Verify the invalid-definition and incompatible-runtime diagnostics. Keep fixture limits out of the production definition.
  - Depends on C01 and C02.
  - Verification — Run the focused suite in T02. Wire the suite into both required paths through C04 and C05.
  - Trace
    - “Use small fixture asset graphs and controlled limits to cover results below, exactly on, and one byte above a cap, with an independent failure for each metric.” (Validation Strategy)
    - “Grow a deferred chunk with initial totals still passing and require a combined-budget failure.” (Validation Strategy)
    - “Keep these tests runnable through the existing validation setup.” (Validation Strategy)

- [x] C04 `[build]` Define `ci:build` in `package.json`. Use the existing `cross-env` dependency to scope `CI=true`, `NODE_ENV=production`, `TZ=UTC` and `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions` to the existing `yarn run build` invocation. On success, immediately run `yarn --silent run perf:assets dist --check-budget` and propagate its exit status. Run the fixture suite from C03 after the asset check succeeds.
  - Depends on C03.
  - Verification — T03 and T04 exercise `ci:build` through both parity entry points. Confirm each invokes the production build once.
  - Trace
    - “Run the existing production build once and check its freshly emitted `dist` immediately.” (In Scope)
    - “Use `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions` in the shared build command for #417.” (In Scope)

- [x] C05 `[ci]` Replace the existing build call with `yarn run ci:build` in both `scripts/ci-local.sh` and the `build-gate` job in `.github/workflows/netlify-api-test.yml` in the same commit. In that hosted job, select Node from `.nvmrc` and install Yarn 1.22.22. Require Yarn 1.22.22 in local parity with a clear setup diagnostic. Keep the existing frozen install flags, gate order and aggregate `test-netlify-functions` check.
  - Depends on C04.
  - Verification — T03 confirms failures propagate to both required entry points. T04 compares measurements on both and checks the install and build invocations in their logs.
  - Trace
    - “Use one shared package command, `yarn run ci:build`, for the build portion of `ci:local` and the GitHub `build-gate`.” (In Scope)
    - “Preserve the frozen install flags, gate order and aggregate required check.” (In Scope)
    - “Select the exact Node version from `.nvmrc` in the hosted build gate and require the matching runtime for local parity.” (In Scope)

- [x] C06 `[docs]` Add the fresh master baseline and the budget procedure to `docs/PERFORMANCE.md`. Record the build and compression inputs, graph boundary, approval and rationale. Link directly to the authoritative definition and describe the approval and exception process. Keep the historical reference and its measurement conditions. Preserve the requirement for matched before-and-after evidence on performance-sensitive PRs.
  - Depends on C01 and C05.
  - Verification — Confirm the guide's reference totals against the plan, verify the links to the approval and the definition, and check the documented command and toolchain against T04.
  - Trace
    - “The performance guide keeps the historical reference and records the fresh baseline, reproducible inputs, approval and exception process.” (Acceptance Criteria)
    - “The guide links to the authoritative limits and retains the policy requirement for matched evidence on performance-sensitive PRs.” (Acceptance Criteria)

## Atomic Validation Items

- [x] T02 `[validation]` Run `node --test scripts/measure-embed-assets.test.ts` under the expected Node version. Record the fixture results and verify that the report-only CLI still emits JSON and honors `--preload` for a valid graph. Each independent overage must identify its metric, observed bytes, cap and excess. The measurement-error case must exit nonzero and name the affected path.
  - Evidence — All ten fixtures passed under Node 22.22.0. Strict type checking of the reporter and fixture suite passed. The report-only CLI also matched the original JSON for the master build.
  - Depends on C03.
  - Trace
    - “An ordinary production build passes. A deliberate overage in any metric fails and names the metric, measured bytes, limit and excess.” (Acceptance Criteria)
    - “Remove a referenced file or supply an unsupported import and verify a nonzero exit with a useful diagnostic.” (Validation Strategy)

- [x] T03 `[validation]` Demonstrate that local and hosted required validation reject the same production build with a deliberate overage. Use the candidate's production report under the approved profile to select a cap. In a temporary commit on PR #420, lower one cap to one byte below the observed value in the budget file. Run `yarn run ci:local` and the required GitHub workflow on that commit. Record the commit, the matching metric, measured bytes, cap, one-byte excess, local exit result, and the hosted `build-gate` and aggregate `test-netlify-functions` failures with links. Restore the approved cap in a follow-up commit before requesting merge.
  - Evidence — At `c34fef7`, local CI and GitHub both measured 112,988 combined gzip bytes against the temporary 112,987-byte limit. Local CI exited 1, GitHub's build step exited 1, and its required aggregate check failed. Commit `8fd004d` restored the approved 117,000-byte limit without changes to the other three limits. [Hosted build failure](https://github.com/rendall/simple-comment/actions/runs/47544402825/job/145750063198) · [Required aggregate failure](https://github.com/rendall/simple-comment/actions/runs/47544402825/job/145750557740)
  - Depends on C05 and T02.
  - Trace
    - “In a disposable validation commit, temporarily set a single cap one byte below the measured value.” (Validation Strategy)
    - “Capture the matching overage and nonzero results, including the hosted required aggregate check.” (Validation Strategy)
    - “Restore the approved cap and capture passing runs for the merge candidate.” (Validation Strategy)

- [x] T04 `[validation]` Verify the final PR #420 candidate with the restored approved limits. Run the full `yarn run ci:local` and confirm the hosted workflow passes both the build gate and the required aggregate check. Compare all four exact totals, measured paths, Node and zlib versions, and the fixed build inputs across runs. Verify that each path invokes one production build. Record the tested revision, local result and hosted run link in PR #420 for the #400 release review. Investigate any difference before treating the gate as verified.
  - Evidence — At `8fd004d` on master `ab977e0`, full local CI passed with 1,444 tests including the ten asset fixtures. GitHub's build gate and required aggregate check also passed. Both ran one production build with the same inputs and reported Node 22.22.0, zlib `1.3.1-470d3a2`, identical asset paths, and initial raw/gzip totals of 220,464/70,825 and combined raw/gzip totals of 322,162/112,988 bytes. [Hosted build pass](https://github.com/rendall/simple-comment/actions/runs/47544538153/job/145750467532) · [Required aggregate pass](https://github.com/rendall/simple-comment/actions/runs/47544538153/job/145751461900)
  - Depends on C06 and T03.
  - Trace
    - “Run the full `yarn run ci:local` path and the GitHub required validation on the same candidate and effective build inputs.” (Validation Strategy)
    - “Compare all four exact totals, the measured inventory and the reported Node and zlib versions.” (Validation Strategy)

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Confirm the production comparison base. | T01 | mechanical |
| Report and enforce deterministic limits on the existing asset graph. | C01, C02, C03, T02 | behavior |
| Reuse one build-and-check path in both required gates. | C04, C05 | behavior |
| Document the limits and demonstrate failure and passing parity. | C06, T03, T04 | mechanical |

## Conformance QC

- **Missing from plan** — None. All three acceptance criteria have implementation items and validation evidence defined.
- **Extra beyond plan** — None. The API URL rename remains scoped to #419.
- **Atomicity fixes needed** — None. Shared command definition and parity wiring are distinct. The two parity call sites change together to preserve the same validation path.
- **Validation mapping gaps** — None. Each implementation item names its verification, and the final runs cover the required aggregate check.
- **Pass/Fail: checklist achieves plan goals** — Pass. The maintainer approved checklist revision `c0f092a` in the task conversation.
