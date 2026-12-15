import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test, type TestContext } from "node:test"
import { fileURLToPath } from "node:url"
import {
  assertAssetBudgetRuntime,
  compareEmbedAssetBudgets,
  measureEmbedAssets,
  parseEmbedAssetBudgets,
} from "./measure-embed-assets.ts"

const reporter = fileURLToPath(
  new URL("./measure-embed-assets.ts", import.meta.url)
)
const deferredPath = "js/deferred.js"

const fixture = (context: TestContext) => {
  const directory = mkdtempSync(join(tmpdir(), "simple-comment-asset-budget-"))
  context.after(() => rmSync(directory, { recursive: true, force: true }))
  const write = (filename: string, body: string) => {
    const path = join(directory, filename)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, body)
  }
  write("js/simple-comment.js", 'import "./shared.js"; import("./deferred.js")')
  write("js/shared.js", "export const message = 'shared'")
  write(deferredPath, 'export { message } from "./shared.js"')
  write("css/simple-comment-style.css", ".comment { color: green }")
  write("js/preloaded.js", "export const ready = true")
  return { directory, write }
}

const exactLimits = ({
  initial,
  deferred,
}: ReturnType<typeof measureEmbedAssets>) => ({
  initialRawBytes: initial.rawBytes,
  initialGzipBytes: initial.gzipBytes,
  combinedRawBytes: initial.rawBytes + deferred.rawBytes,
  combinedGzipBytes: initial.gzipBytes + deferred.gzipBytes,
})

const runReporter = (directory: string, ...args: string[]) => {
  const result = spawnSync(process.execPath, [reporter, directory, ...args], {
    encoding: "utf8",
  })
  assert.ifError(result.error)
  return result
}

test("passes below all four limits and exactly on all four limits", context => {
  const { directory } = fixture(context)
  const report = measureEmbedAssets(directory)
  assert.deepEqual(
    report.deferred.files.map(file => file.path),
    [deferredPath]
  )
  const exact = exactLimits(report)
  const above = {
    initialRawBytes: exact.initialRawBytes + 1,
    initialGzipBytes: exact.initialGzipBytes + 1,
    combinedRawBytes: exact.combinedRawBytes + 1,
    combinedGzipBytes: exact.combinedGzipBytes + 1,
  }
  for (const [limits, bytesUnder] of [
    [exact, 0],
    [above, 1],
  ] as const) {
    const comparisons = compareEmbedAssetBudgets(report, limits)
    assert.equal(comparisons.length, 4)
    for (const { measuredBytes, limitBytes, excessBytes } of comparisons) {
      assert.equal(limitBytes - measuredBytes, bytesUnder)
      assert.equal(excessBytes, 0)
    }
  }
})

const labels = {
  initialRawBytes: "Initial JS/CSS raw",
  initialGzipBytes: "Initial JS/CSS gzip",
  combinedRawBytes: "Combined JS/CSS raw",
  combinedGzipBytes: "Combined JS/CSS gzip",
}

for (const metric of Object.keys(labels) as (keyof typeof labels)[]) {
  test(`detects a one-byte overage for ${labels[metric]}`, context => {
    const { directory } = fixture(context)
    const report = measureEmbedAssets(directory)
    const exact = exactLimits(report)
    const below = { ...exact, [metric]: exact[metric] - 1 }
    const failures = compareEmbedAssetBudgets(report, below).filter(
      row => row.excessBytes > 0
    )
    assert.deepEqual(failures, [
      {
        metric,
        label: labels[metric],
        measuredBytes: exact[metric],
        limitBytes: below[metric],
        excessBytes: 1,
      },
    ])
  })
}

test("deferred growth exceeds a combined cap with startup within limits", context => {
  const { directory, write } = fixture(context)
  const base = exactLimits(measureEmbedAssets(directory))
  write(
    deferredPath,
    'export { message } from "./shared.js"; export const extra = "deferred growth"'
  )
  const candidate = measureEmbedAssets(directory)
  const limits = {
    ...base,
    combinedGzipBytes: exactLimits(candidate).combinedGzipBytes,
  }
  const comparisons = compareEmbedAssetBudgets(candidate, limits)
  assert.deepEqual(candidate.initial.rawBytes, base.initialRawBytes)
  assert.deepEqual(candidate.initial.gzipBytes, base.initialGzipBytes)
  assert.deepEqual(
    comparisons.filter(row => row.excessBytes > 0).map(row => row.metric),
    ["combinedRawBytes"]
  )
})

test("check mode rejects a second initial JS request within byte limits", context => {
  const { directory } = fixture(context)
  const result = runReporter(directory, "--check-budget")
  assert.equal(result.status, 1)
  assert.match(
    result.stderr,
    /Expected one initial widget JavaScript file, found 2/
  )
})

test("check mode passes a valid graph and identifies a missing asset", context => {
  const { directory, write } = fixture(context)
  write("js/simple-comment.js", 'import("./deferred.js")')
  const passing = runReporter(directory, "--check-budget")
  assert.equal(passing.status, 0, passing.stderr)
  assert.match(
    passing.stdout,
    /Combined JS\/CSS gzip: \d+ bytes measured, limit \d+ bytes/
  )
  rmSync(join(directory, deferredPath))
  const failure = runReporter(directory, "--check-budget")
  assert.equal(failure.status, 1)
  assert.match(
    failure.stderr,
    /Asset measurement failed\. Could not read js\/deferred\.js/
  )
})

test("report-only mode returns JSON and honors extra preloads", context => {
  const { directory } = fixture(context)
  const result = runReporter(directory, "--preload", "js/preloaded.js")
  assert.equal(result.status, 0, result.stderr)
  const report = JSON.parse(result.stdout) as ReturnType<
    typeof measureEmbedAssets
  >
  assert(report.initial.files.some(file => file.path === "js/preloaded.js"))
  assert.deepEqual(
    report.deferred.files.map(file => file.path),
    [deferredPath]
  )
})

test("rejects incomplete or invalid byte limits", context => {
  const { directory } = fixture(context)
  const valid = exactLimits(measureEmbedAssets(directory))
  const json = JSON.stringify(valid)
  assert.deepEqual(parseEmbedAssetBudgets(json), valid)
  for (const limits of [
    { initialRawBytes: 0 },
    { ...valid, combinedRawBytes: 1.5 },
    { ...valid, combinedRawBytes: -1 },
    { ...valid, combinedRawBytes: "100" },
    { ...valid, combinedRawBytes: Number.MAX_SAFE_INTEGER + 1 },
    { ...valid, extra: 1 },
  ]) {
    assert.throws(
      () => parseEmbedAssetBudgets(JSON.stringify(limits)),
      /Expected nonnegative integer byte limits/
    )
  }
})

test("diagnoses a different Node or zlib version", () => {
  const { node, zlib } = process.versions
  assert.doesNotThrow(() => assertAssetBudgetRuntime(node, { node, zlib }))
  assert.throws(
    () => assertAssetBudgetRuntime(node, { node: "0.0.0", zlib }),
    /requires Node .* Detected Node 0\.0\.0/
  )
  assert.throws(
    () => assertAssetBudgetRuntime(node, { node, zlib: "0.0.0" }),
    /with zlib .* Detected Node .* with zlib 0\.0\.0/
  )
})
