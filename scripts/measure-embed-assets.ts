import { readFileSync } from "node:fs"
import { posix, resolve } from "node:path"
import { parseArgs } from "node:util"
import { gzipSync } from "node:zlib"
import ts from "typescript"

const embedEntries = ["js/simple-comment.js", "css/simple-comment-style.css"]
const assetExtensions = new Set([".js", ".mjs", ".css"])
const gzipLevel = 6
const budgetZlibVersion = "1.3.2.1-motley-9f9f52c"

const budgetLabels = {
  initialRawBytes: "Initial JS/CSS raw",
  initialGzipBytes: "Initial JS/CSS gzip",
  combinedRawBytes: "Combined JS/CSS raw",
  combinedGzipBytes: "Combined JS/CSS gzip",
}
type BudgetMetric = keyof typeof budgetLabels
type AssetBudgets = Record<BudgetMetric, number>
const budgetMetrics = Object.keys(budgetLabels) as BudgetMetric[]

const resolveAsset = (reference: string, importer = "") => {
  const [file] = reference.split(/[?#]/, 1)
  const rootRelative = file.startsWith("/")
  const moduleRelative = file.startsWith("./") || file.startsWith("../")
  const local = !/^([a-z][a-z\d+.-]*:|\/\/)/i.test(file) && !file.includes("\\")
  const asset = rootRelative
    ? posix.normalize(file.slice(1))
    : posix.join(posix.dirname(importer), file)

  if (
    !local ||
    (importer && !rootRelative && !moduleRelative) ||
    asset.startsWith("../") ||
    !assetExtensions.has(posix.extname(asset))
  ) {
    throw new Error(
      `Unsupported asset reference "${reference}"${importer ? ` in ${importer}` : ""}`
    )
  }
  return asset
}

const readLiteral = (node: ts.Node | undefined, asset: string) => {
  if (!node || !ts.isStringLiteralLike(node)) {
    throw new Error(`Expected a literal asset reference in ${asset}`)
  }
  return node.text
}

const readVitePreloads = (
  declaration: ts.VariableDeclaration,
  asset: string
) => {
  const tables: ts.ArrayLiteralExpression[] = []
  const visit = (node: ts.Node) => {
    if (ts.isArrayLiteralExpression(node)) tables.push(node)
    ts.forEachChild(node, visit)
  }
  visit(declaration)
  if (tables.length !== 1) {
    throw new Error(`Unsupported Vite preload table in ${asset}`)
  }

  // Vite lists the extra JS and CSS to preload for dynamic imports in this
  // chunk. With an absolute base its keys are relative to the build directory.
  return tables[0].elements.map(element => {
    const reference = readLiteral(element, asset)
    return resolveAsset(reference, reference.startsWith(".") ? asset : "")
  })
}

const readDependencies = (asset: string, body: Buffer) => {
  const imports: string[] = []
  const deferredImports: string[] = []
  const code = body.toString("utf8")

  if (asset.endsWith(".css")) {
    if (/@import\b/i.test(code.replace(/\/\*[\s\S]*?\*\//g, ""))) {
      throw new Error(`Unexpected CSS @import in Vite output ${asset}`)
    }
    return { imports, deferredImports }
  }

  const module = ts.createSourceFile(
    asset,
    code,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.JS
  )
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) {
        imports.push(
          resolveAsset(readLiteral(node.moduleSpecifier, asset), asset)
        )
      }
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      deferredImports.push(
        resolveAsset(readLiteral(node.arguments[0], asset), asset)
      )
    } else if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "__vite__mapDeps"
    ) {
      deferredImports.push(...readVitePreloads(node, asset))
    }
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(module, visit)
  return { imports, deferredImports }
}

const readAsset = (directory: string, path: string) => {
  let body: Buffer
  try {
    body = readFileSync(resolve(directory, path))
  } catch (error) {
    throw new Error(`Could not read ${path} in ${directory}`, { cause: error })
  }

  return {
    path,
    rawBytes: body.length,
    gzipBytes: gzipSync(body, { level: gzipLevel }).length,
    ...readDependencies(path, body),
  }
}

export const measureEmbedAssets = (
  directory: string,
  preloads: readonly string[] = []
) => {
  const assets = new Map<string, ReturnType<typeof readAsset>>()
  const getAsset = (path: string) => {
    const cached = assets.get(path)
    if (cached) return cached
    const asset = readAsset(directory, path)
    assets.set(path, asset)
    return asset
  }

  const collect = (entries: readonly string[], includeDeferred: boolean) => {
    const visited = new Set<string>()
    const pending = [...entries]
    for (const path of pending) {
      if (visited.has(path)) continue
      visited.add(path)
      const { imports, deferredImports } = getAsset(path)
      pending.push(...imports)
      if (includeDeferred) pending.push(...deferredImports)
    }
    return visited
  }

  const summarize = (paths: Iterable<string>) => {
    const files = [...paths].sort().map(path => {
      const { rawBytes, gzipBytes } = getAsset(path)
      return { path, rawBytes, gzipBytes }
    })
    return {
      rawBytes: files.reduce((total, file) => total + file.rawBytes, 0),
      gzipBytes: files.reduce((total, file) => total + file.gzipBytes, 0),
      files,
    }
  }

  const initial = collect([...embedEntries, ...preloads], false)
  const deferredEntries = [...initial].flatMap(
    path => getAsset(path).deferredImports
  )
  const deferred = collect(deferredEntries, true)

  return {
    compression: {
      level: gzipLevel,
      node: process.version,
      zlib: process.versions.zlib,
    },
    initial: summarize(initial),
    deferred: summarize([...deferred].filter(path => !initial.has(path))),
  }
}

export const parseEmbedAssetBudgets = (json: string): AssetBudgets => {
  const limits: unknown = JSON.parse(json)
  const entries =
    limits && typeof limits === "object" ? Object.entries(limits) : []
  if (
    entries.length !== budgetMetrics.length ||
    !entries.every(
      ([metric, bytes]) =>
        Object.hasOwn(budgetLabels, metric) &&
        typeof bytes === "number" &&
        Number.isSafeInteger(bytes) &&
        bytes >= 0
    )
  ) {
    throw new Error(
      `Expected nonnegative integer byte limits for ${budgetMetrics.join(", ")}`
    )
  }
  return limits as AssetBudgets
}

export const compareEmbedAssetBudgets = (
  { initial, deferred }: ReturnType<typeof measureEmbedAssets>,
  limits: AssetBudgets
) => {
  const totals = {
    initialRawBytes: initial.rawBytes,
    initialGzipBytes: initial.gzipBytes,
    combinedRawBytes: initial.rawBytes + deferred.rawBytes,
    combinedGzipBytes: initial.gzipBytes + deferred.gzipBytes,
  }
  return budgetMetrics.map(metric => ({
    metric,
    label: budgetLabels[metric],
    measuredBytes: totals[metric],
    limitBytes: limits[metric],
    excessBytes: Math.max(0, totals[metric] - limits[metric]),
  }))
}

export const assertAssetBudgetRuntime = (
  expectedNode: string,
  versions: Pick<NodeJS.ProcessVersions, "node" | "zlib">
) => {
  if (versions.node !== expectedNode || versions.zlib !== budgetZlibVersion) {
    throw new Error(
      `Asset budget check requires Node ${expectedNode} with zlib ${budgetZlibVersion}. Detected Node ${versions.node} with zlib ${versions.zlib}. Use the Node release in .nvmrc and see docs/PERFORMANCE.md.`
    )
  }
}

const checkBudgets = (directory: string) => {
  const expectedNode = readFileSync(
    new URL("../.nvmrc", import.meta.url),
    "utf8"
  )
  assertAssetBudgetRuntime(expectedNode.trim(), process.versions)

  const budgetFile = new URL("./embed-asset-budgets.json", import.meta.url)
  let limits: AssetBudgets
  try {
    limits = parseEmbedAssetBudgets(readFileSync(budgetFile, "utf8"))
  } catch (error) {
    throw new Error(
      `Invalid scripts/embed-asset-budgets.json. ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    )
  }

  const report = measureEmbedAssets(directory)
  const { compression, initial, deferred } = report
  const comparisons = compareEmbedAssetBudgets(report, limits)
  console.info(
    `Asset budget profile: Node ${compression.node}, zlib ${compression.zlib}, gzip level ${compression.level} per file`
  )
  console.info(
    `Initial assets: ${initial.files.map(file => file.path).join(", ")}`
  )
  console.info(
    `Deferred assets: ${deferred.files.map(file => file.path).join(", ") || "(none)"}`
  )
  for (const { label, measuredBytes, limitBytes, excessBytes } of comparisons) {
    const excess = excessBytes > 0 ? `, ${excessBytes} bytes over limit` : ""
    console.info(
      `${label}: ${measuredBytes} bytes measured, limit ${limitBytes} bytes${excess}`
    )
  }
  const initialScripts = initial.files.filter(file => /\.m?js$/.test(file.path))
  if (initialScripts.length !== 1) {
    console.error(
      `Expected one initial widget JavaScript file, found ${initialScripts.length}. Check for static imports in the production embed.`
    )
    process.exitCode = 1
  }
  if (comparisons.some(({ excessBytes }) => excessBytes > 0)) {
    console.error(
      "Widget asset budget exceeded. Compare the listed assets with the base revision using yarn run perf:assets. See docs/PERFORMANCE.md for the budget policy."
    )
    process.exitCode = 1
  }
}

const main = () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      "check-budget": { type: "boolean" },
      preload: { type: "string", multiple: true },
    },
  })
  if (positionals.length > 1) {
    throw new Error(
      "Usage: yarn run perf:assets [build-directory] [--check-budget | --preload path]"
    )
  }
  const directory = positionals[0] ?? "dist"
  if (values["check-budget"]) {
    if (values.preload?.length) {
      throw new Error(
        "--check-budget measures the regular embed without --preload"
      )
    }
    checkBudgets(directory)
    return
  }
  const preloads = (values.preload ?? []).map(reference =>
    resolveAsset(reference)
  )
  const report = measureEmbedAssets(directory, preloads)
  console.info(JSON.stringify(report, null, 2))
}

if (import.meta.main) {
  try {
    main()
  } catch (error) {
    console.error(
      `Asset measurement failed. ${error instanceof Error ? error.message : String(error)}`
    )
    process.exitCode = 1
  }
}
