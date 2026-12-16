import { spawn } from "node:child_process"
import { constants } from "node:fs"
import { access, mkdtemp, rm } from "node:fs/promises"
import { availableParallelism, cpus, release, tmpdir } from "node:os"
import { delimiter, join, resolve } from "node:path"
import type { Readable, Writable } from "node:stream"
import { setTimeout as pause } from "node:timers/promises"
import { parseArgs } from "node:util"
import { measureEmbedAssets } from "./measure-embed-assets.ts"
import {
  collectHostImpact,
  collectReaderMilestones,
  collectWidgetTraffic,
  observeHostImpact,
  type HostObservation,
  type ReaderMilestones,
} from "./performance/browser-measurements.ts"
import {
  readTopicFixture,
  scenarios,
  startFixtureServer,
  type TopicFixture,
} from "./performance/fixture-server.ts"

type ProtocolEvent = { method: string; params: unknown; sessionId?: string }
type PendingCommand = {
  done: (value: unknown) => void
  fail: (error: Error) => void
}

const resolveBrowser = async (explicit?: string) => {
  const names = ["chromium", "chromium-browser", "google-chrome", "chrome"]
  const candidates = explicit
    ? [resolve(explicit)]
    : (process.env.PATH ?? "")
        .split(delimiter)
        .flatMap(directory =>
          names.map(name =>
            join(directory, process.platform === "win32" ? name + ".exe" : name)
          )
        )
  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK)
      return candidate
    } catch {
      // Check the next PATH entry.
    }
  }
  throw new Error(
    explicit
      ? `Cannot execute Chromium at ${explicit}. Check the --browser path and permissions.`
      : "Chromium is required. Put it on PATH or pass --browser /path/to/chromium."
  )
}

export const launchChromium = async ({
  executable,
  origins,
  noSandbox = false,
  certificateSpki,
}: {
  executable?: string
  origins: string[]
  noSandbox?: boolean
  certificateSpki?: string
}) => {
  const path = await resolveBrowser(executable)
  const profile = await mkdtemp(join(tmpdir(), "simple-comment-chromium-"))
  const flags = [
    "--headless",
    "--remote-debugging-pipe",
    "--disable-background-networking",
    "--no-first-run",
    "--no-default-browser-check",
    // Keep an incompatible archived build from reaching any non-fixture host.
    `--proxy-server=${origins[0]}`,
    `--proxy-bypass-list=${["<-loopback>", ...origins.map(origin => new URL(origin).host)].join(";")}`,
    ...(certificateSpki
      ? [`--ignore-certificate-errors-spki-list=${certificateSpki}`]
      : []),
    ...(noSandbox ? ["--no-sandbox"] : []),
  ]
  const browser = spawn(path, [...flags, `--user-data-dir=${profile}`], {
    stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"],
  })
  const input = browser.stdio[3] as Writable
  const output = browser.stdio[4] as Readable
  let diagnostics = ""
  browser.stderr?.setEncoding("utf8").on("data", chunk => {
    diagnostics = (diagnostics + chunk).slice(-4096)
  })
  const pending = new Map<number, PendingCommand>()
  const listeners = new Set<(event: ProtocolEvent) => void>()
  let commandId = 0
  let stopped: Error | undefined
  const stop = (error: Error) => {
    stopped ??= error
    for (const command of pending.values()) command.fail(stopped)
    pending.clear()
  }
  input.on("error", stop)
  output.on("error", stop)
  browser.on("error", stop)
  browser.on("close", (code, signal) =>
    stop(
      new Error(`Chromium stopped (${code ?? signal}). ${diagnostics.trim()}`)
    )
  )
  const exited = new Promise<void>(done => browser.once("close", () => done()))
  let buffer = ""
  output.setEncoding("utf8").on("data", (chunk: string) => {
    buffer += chunk
    const messages = buffer.split("\0")
    buffer = messages.pop() ?? ""
    for (const message of messages) {
      const event = JSON.parse(message)
      if (event.id === undefined) {
        for (const listener of listeners) listener(event)
      } else {
        const command = pending.get(event.id)
        pending.delete(event.id)
        if (event.error) command?.fail(new Error(event.error.message))
        else command?.done(event.result)
      }
    }
  })

  const send = <T = void>(
    method: string,
    params: object = {},
    sessionId?: string
  ) =>
    new Promise<T>((done, fail) => {
      if (stopped) return fail(stopped)
      const id = ++commandId
      const timeout = setTimeout(() => {
        pending.delete(id)
        fail(new Error(`Chromium did not answer ${method}`))
      }, 10000)
      pending.set(id, {
        done: value => {
          clearTimeout(timeout)
          done(value as T)
        },
        fail: error => {
          clearTimeout(timeout)
          fail(error)
        },
      })
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0")
    })

  const close = async () => {
    if (!stopped) {
      try {
        await send("Browser.close")
      } catch {
        browser.kill()
      }
    } else {
      browser.kill()
    }
    const kill = setTimeout(() => browser.kill("SIGKILL"), 2000)
    await exited
    clearTimeout(kill)
    await rm(profile, { recursive: true, force: true, maxRetries: 3 })
  }
  try {
    const version = await send<{ product: string; userAgent: string }>(
      "Browser.getVersion"
    )
    return {
      version,
      executable: path,
      flags,
      close,
      withPage: async <T>(visit: (page: Page) => Promise<T>) => {
        const { browserContextId } = await send<{ browserContextId: string }>(
          "Target.createBrowserContext"
        )
        try {
          const { targetId } = await send<{ targetId: string }>(
            "Target.createTarget",
            { url: "about:blank", browserContextId }
          )
          const { sessionId } = await send<{ sessionId: string }>(
            "Target.attachToTarget",
            { targetId, flatten: true }
          )
          const command: Page["send"] = (method, params) =>
            send(method, params, sessionId)
          const page: Page = {
            send: command,
            evaluate: async <V>(expression: string) => {
              const { result, exceptionDetails } = await command<{
                result: { value: V; description?: string }
                exceptionDetails?: { text: string }
              }>("Runtime.evaluate", {
                expression,
                returnByValue: true,
                awaitPromise: true,
              })
              if (exceptionDetails)
                throw new Error(result.description ?? exceptionDetails.text)
              return result.value
            },
            on: listener => {
              const receive = (event: ProtocolEvent) => {
                if (event.sessionId === sessionId) listener(event)
              }
              listeners.add(receive)
              return () => listeners.delete(receive)
            },
          }
          await command("Page.enable")
          await command("Network.enable")
          await command("Network.setCacheDisabled", { cacheDisabled: true })
          await command("Emulation.setDeviceMetricsOverride", viewport)
          return await visit(page)
        } finally {
          if (!stopped)
            await send("Target.disposeBrowserContext", { browserContextId })
        }
      },
    }
  } catch (error) {
    await close()
    throw new Error(`Could not start Chromium at ${path}. ${String(error)}`)
  }
}

export type Page = {
  send: <T = void>(method: string, params?: object) => Promise<T>
  evaluate: <T>(expression: string) => Promise<T>
  on: (listener: (event: ProtocolEvent) => void) => () => void
}

export const viewport = {
  width: 1280,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
}

type Fixture = Awaited<
  ReturnType<typeof startFixtureServer>
>["fixtures"][string]

const navigate = async (page: Page, url: string) => {
  const { errorText } = await page.send<{ errorText?: string }>(
    "Page.navigate",
    {
      url,
    }
  )
  if (errorText) throw new Error(`Could not navigate to ${url}. ${errorText}`)
}

const waitForPage = async <T>(
  page: Page,
  expression: string,
  deadline: number,
  milestone: string
) => {
  do {
    try {
      const value = await page.evaluate<T | undefined>(expression)
      if (value) return value
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !/context was destroyed|cannot find context/i.test(error.message)
      )
        throw error
    }
    await pause(12)
  } while (performance.now() < deadline)
  throw new Error(
    `Missing ${milestone}. Check the production embed and its /.netlify/functions API setting.`
  )
}

const installReader = (page: Page, fixture: Fixture, measureReply = false) =>
  page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `(${collectReaderMilestones})(${JSON.stringify({
      topicPath: fixture.topicPath,
      commentId: fixture.commentId,
      marker: fixture.marker,
      measureReply,
    })})`,
  })

const readerResult = (page: Page, fixture: Fixture, deadline: number) => {
  const lastMark = fixture.commentId
    ? "markdownFormattedFrameMs"
    : "resolvedEmptyFrameMs"
  return waitForPage<ReaderMilestones>(
    page,
    `window.simpleCommentReader?.${lastMark} !== undefined && window.simpleCommentReader`,
    deadline,
    fixture.commentId
      ? "readable and Markdown-formatted comment"
      : "resolved empty discussion"
  )
}

type ReplyMarks = ReaderMilestones &
  Required<
    Pick<
      ReaderMilestones,
      | "initializationMs"
      | "firstReadableFrameMs"
      | "replyClickEventMs"
      | "replyComposerFrameMs"
    >
  >

const trafficBoundaries = (reader: ReaderMilestones): Record<string, number> =>
  Object.fromEntries(
    Object.entries({
      resolvedEmpty: reader.resolvedEmptyFrameMs,
      readable: reader.firstReadableFrameMs,
      markdownFormatted: reader.markdownFormattedFrameMs,
    }).filter((entry): entry is [string, number] => entry[1] !== undefined)
  )

export const measureReplyInteraction = async (page: Page, deadline: number) => {
  let clickAttempts = 0
  let clickedReply = false
  do {
    const point = await waitForPage<{ x: number; y: number }>(
      page,
      "window.simpleCommentReplyPoint?.()",
      deadline,
      "on-screen Reply action"
    )
    clickAttempts++
    for (const type of ["mousePressed", "mouseReleased"])
      await page.send("Input.dispatchMouseEvent", {
        type,
        ...point,
        button: "left",
        clickCount: 1,
      })
    clickedReply = await page.evaluate<boolean>(
      "window.simpleCommentReader?.replyClickEventMs !== undefined"
    )
    // Layout can shift between locating the button and dispatching input.
  } while (!clickedReply && performance.now() < deadline)
  if (!clickedReply)
    throw new Error("The on-screen Reply action did not receive a click")
  const marks = await waitForPage<ReplyMarks>(
    page,
    "window.simpleCommentReader?.replyComposerFrameMs !== undefined && window.simpleCommentReader",
    deadline,
    "visible and enabled reply composer"
  )
  const focused = await page.evaluate<boolean>(`(() => {
    const composer = window.simpleCommentComposer()
    if (!composer) return false
    composer.focus({ preventScroll: true })
    return document.activeElement === composer
  })()`)
  if (!focused) throw new Error("Could not focus the reply composer")
  const text = "Performance measurement reply"
  await page.send("Input.insertText", { text })
  const typed = await page.evaluate<boolean>(
    `window.simpleCommentComposer()?.value === ${JSON.stringify(text)}`
  )
  if (!typed) throw new Error("The reply composer did not accept input")

  const {
    initializationMs,
    firstReadableFrameMs,
    replyClickEventMs,
    replyComposerFrameMs,
  } = marks
  return {
    initializationMs,
    firstReadableFrameMs,
    replyClickEventMs,
    replyComposerFrameMs,
    clickToComposerMs: replyComposerFrameMs - replyClickEventMs,
    initializationToComposerMs: replyComposerFrameMs - initializationMs,
    readableToClickMs: replyClickEventMs - firstReadableFrameMs,
    clickAttempts,
    acceptedInput: true,
  }
}

type Browser = Awaited<ReturnType<typeof launchChromium>>
type FixtureServer = Awaited<ReturnType<typeof startFixtureServer>>

const measureScenario = async ({
  browser,
  server,
  scenario,
  deferredAssets,
  hostWindowMs,
  timeoutMs,
  embedFirst = false,
}: {
  browser: Browser
  server: FixtureServer
  scenario: string
  deferredAssets: ReadonlySet<string>
  hostWindowMs: number
  timeoutMs: number
  embedFirst?: boolean
}) => {
  const fixture = server.fixtures[scenario]
  const passiveVisit = (embed: boolean) =>
    browser.withPage(async page => {
      await installReader(page, fixture)
      await page.send("Page.addScriptToEvaluateOnNewDocument", {
        source: `(${observeHostImpact})(${hostWindowMs})`,
      })
      const traffic = collectWidgetTraffic(
        page,
        server.origin,
        fixture.topicPath,
        deferredAssets
      )
      const deadline = performance.now() + timeoutMs
      await navigate(page, server.url(scenario, embed))
      await pause(hostWindowMs)
      const reader = embed ? await readerResult(page, fixture, deadline) : null
      const host = await waitForPage<HostObservation>(
        page,
        "window.simpleCommentHost?.()",
        deadline,
        "host heading render time and observation window"
      )
      return {
        reader,
        host,
        traffic: await traffic({
          ...(reader && trafficBoundaries(reader)),
          hostWindow: hostWindowMs,
        }),
      }
    })
  const first = await passiveVisit(embedFirst)
  const second = await passiveVisit(!embedFirst)
  const [off, on] = embedFirst ? [second, first] : [first, second]
  const host = collectHostImpact(hostWindowMs, { off: off.host, on: on.host })
  const hostTrafficOff = off.traffic.at.hostWindow
  const hostTrafficOn = on.traffic.at.hostWindow
  const reply = fixture.commentId
    ? await browser.withPage(async page => {
        await installReader(page, fixture, true)
        const deadline = performance.now() + timeoutMs
        await navigate(page, server.url(scenario, true))
        return measureReplyInteraction(page, deadline)
      })
    : null
  return {
    reader: on.reader,
    reply,
    readerMilestonesOutsideWindow: Object.keys(
      Object.fromEntries(
        Object.entries(on.reader ?? {}).filter(
          ([, time]) => time > hostWindowMs
        )
      )
    ),
    host: {
      ...host,
      delta: {
        ...host.delta,
        requestStarts:
          hostTrafficOn.requestStarts - hostTrafficOff.requestStarts,
        completedEncodedBodyBytes:
          hostTrafficOn.completedEncodedBodyBytes -
          hostTrafficOff.completedEncodedBodyBytes,
      },
    },
    traffic: { off: off.traffic, on: on.traffic },
  }
}

type Build = { role: "base" | "candidate"; directory: string; revision: string }
type Sample = Awaited<ReturnType<typeof measureScenario>> & {
  role: Build["role"]
  scenario: string
  iteration: number
  passiveFirst: "on" | "off"
}

const sampleMetrics = ({ reader, reply, host, traffic }: Sample) => {
  const metrics: Record<string, number> = {}
  for (const [name, value] of Object.entries(reader ?? {}))
    metrics[`reader.${name}`] = value
  if (reply) {
    metrics["reply.clickToComposerMs"] = reply.clickToComposerMs
    metrics["reply.initializationToComposerMs"] =
      reply.initializationToComposerMs
    metrics["reply.readableToClickMs"] = reply.readableToClickMs
  }
  for (const arm of ["off", "on", "delta"] as const) {
    metrics[`host.${arm}.headingRenderMs`] = host[arm].headingRenderMs
    metrics[`host.${arm}.blockingMs`] = host[arm].blockingMs
    if (arm !== "delta")
      metrics[`host.${arm}.longestTaskMs`] = host[arm].longestTaskMs
  }
  for (const [boundary, count] of Object.entries(traffic.on.at)) {
    metrics[`traffic.${boundary}.requestStarts`] = count.requestStarts
    metrics[`traffic.${boundary}.completedEncodedBodyBytes`] =
      count.completedEncodedBodyBytes
    metrics[`traffic.${boundary}.inFlight`] = count.inFlight.length
  }
  return metrics
}

const summarizeSamples = (rows: Record<string, number>[]) => {
  const groups = new Map<string, number[]>()
  for (const row of rows) {
    for (const [name, value] of Object.entries(row)) {
      const values = groups.get(name) ?? []
      values.push(value)
      groups.set(name, values)
    }
  }
  return Object.fromEntries(
    [...groups].map(([name, values]) => {
      const sorted = values.sort((a, b) => a - b)
      const middle = Math.floor(sorted.length / 2)
      const median =
        sorted.length % 2
          ? sorted[middle]
          : (sorted[middle - 1] + sorted[middle]) / 2
      return [
        name,
        { median, min: sorted[0], max: sorted.at(-1), count: sorted.length },
      ]
    })
  )
}

const summarizeScenario = (samples: Sample[], paired: boolean) => {
  const candidate = samples.filter(sample => sample.role === "candidate")
  const summaries = {
    candidate: summarizeSamples(candidate.map(sampleMetrics)),
  }
  if (!paired) return summaries

  const base = samples.filter(sample => sample.role === "base")
  const baseByIteration = new Map(
    base.map(sample => [sample.iteration, sample])
  )
  const deltas = candidate.flatMap(sample => {
    const previous = baseByIteration.get(sample.iteration)
    if (!previous) return []
    const earlier = sampleMetrics(previous)
    return [
      Object.fromEntries(
        Object.entries(sampleMetrics(sample))
          .filter(([name]) => name in earlier)
          .map(([name, value]) => [name, value - earlier[name]])
      ),
    ]
  })
  return {
    ...summaries,
    base: summarizeSamples(base.map(sampleMetrics)),
    candidateMinusBase: summarizeSamples(deltas),
  }
}

export const measureEmbedBrowser = async (options: {
  builds: Build[]
  selectedScenarios: string[]
  topicFixture?: TopicFixture
  iterations: number
  hostWindowMs: number
  timeoutMs: number
  executable?: string
  noSandbox: boolean
  environment?: string
}) => {
  const { builds, selectedScenarios, iterations, hostWindowMs, timeoutMs } =
    options
  const targets: {
    build: Build
    server: FixtureServer
    deferredAssets: Set<string>
  }[] = []
  try {
    for (const build of builds) {
      try {
        const deferredAssets = new Set(
          measureEmbedAssets(build.directory).deferred.files.map(
            file => "/" + file.path
          )
        )
        const server = await startFixtureServer(
          build.directory,
          options.topicFixture
        )
        targets.push({ build, server, deferredAssets })
      } catch (error) {
        throw new Error(
          `Could not load the ${build.role} build at ${build.directory}. ${String(error)}`
        )
      }
    }
    const browser = await launchChromium({
      executable: options.executable,
      origins: targets.map(target => target.server.origin),
      noSandbox: options.noSandbox,
    })
    try {
      const startedAt = new Date().toISOString()
      const samples: Sample[] = []
      const errors: {
        role: Build["role"]
        scenario: string
        iteration: number
        message: string
      }[] = []
      sampling: for (const scenario of selectedScenarios) {
        for (let iteration = 1; iteration <= iterations; iteration++) {
          const embedFirst = iteration % 2 === 0
          const order = embedFirst ? [...targets].reverse() : targets
          for (const { build, server, deferredAssets } of order) {
            try {
              const sample = await measureScenario({
                browser,
                server,
                scenario,
                deferredAssets,
                hostWindowMs,
                timeoutMs,
                embedFirst,
              })
              samples.push({
                role: build.role,
                scenario,
                iteration,
                passiveFirst: embedFirst ? "on" : "off",
                ...sample,
              })
            } catch (error) {
              errors.push({
                role: build.role,
                scenario,
                iteration,
                message: error instanceof Error ? error.message : String(error),
              })
              break sampling
            }
          }
        }
      }
      return {
        schemaVersion: 1,
        startedAt,
        endedAt: new Date().toISOString(),
        builds,
        conditions: {
          environment: options.environment ?? null,
          node: process.version,
          zlib: process.versions.zlib,
          os: process.platform,
          kernelRelease: release(),
          architecture: process.arch,
          cpu: cpus()[0]?.model,
          visibleLogicalCpus: cpus().length,
          availableParallelism: availableParallelism(),
          constrainedMemoryBytes: process.constrainedMemory() || null,
          browser: {
            ...browser.version,
            executable: browser.executable,
            arguments: browser.flags.map(flag =>
              flag.startsWith("--proxy-")
                ? flag.split("=")[0] + "=<loopback fixtures>"
                : flag
            ),
          },
          viewport,
          encoding: "gzip level 6",
          cache: "fresh contexts, disabled HTTP cache",
          frameObservation: "paint proxy",
          iterations,
          hostWindowMs,
          timeoutMs,
        },
        scenarios: selectedScenarios.map(scenario => {
          const { commentCount, commentId, topicPath } =
            targets[0].server.fixtures[scenario]
          return { scenario, commentCount, commentId, topicPath }
        }),
        samples,
        summary: Object.fromEntries(
          selectedScenarios.map(scenario => [
            scenario,
            summarizeScenario(
              samples.filter(sample => sample.scenario === scenario),
              builds.length === 2
            ),
          ])
        ),
        errors,
      }
    } finally {
      await browser.close()
    }
  } finally {
    await Promise.all(targets.map(({ server }) => server.close()))
  }
}

const browserOptions = {
  "build-dir": { type: "string" },
  revision: { type: "string" },
  "base-dir": { type: "string" },
  "base-revision": { type: "string" },
  scenario: { type: "string" },
  "topic-fixture": { type: "string" },
  iterations: { type: "string" },
  "host-window-ms": { type: "string" },
  "timeout-ms": { type: "string" },
  environment: { type: "string" },
  browser: { type: "string" },
  "no-sandbox": { type: "boolean" },
  help: { type: "boolean" },
} as const

const help = `Usage: yarn --silent perf:browser --build-dir DIR --revision REV
  [--base-dir DIR --base-revision REV] [--iterations N]
  [--scenario empty|small|stress | --topic-fixture FILE]
  [--browser PATH] [--no-sandbox]
  [--host-window-ms MS] [--timeout-ms MS] [--environment LABEL]

The defaults are empty and small, 10 iterations each, a 1000 ms host window
and a 30000 ms per-visit diagnostic timeout. Use production builds configured
for /.netlify/functions. Chromium is resolved from PATH by default. Use
--no-sandbox only if the environment isolates browser processes and Chromium
requires it. A topic fixture is a JSON object with name, topic, commentId
and marker. The topic is the response body to replay.`

const positiveInteger = (
  name: string,
  value: string | undefined,
  defaultValue: number
) => {
  if (value === undefined) return defaultValue
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1 || number > 2147483647)
    throw new Error(
      `Provide a positive integer for --${name} (up to 2147483647).`
    )
  return number
}

const main = async () => {
  const { values } = parseArgs({ options: browserOptions })
  if (values.help) {
    console.log(help)
    return
  }
  const directory = values["build-dir"]
  const revision = values.revision
  if (!directory || !revision)
    throw new Error("Provide --build-dir DIR and --revision REV. See --help.")
  const scenario = values.scenario
  const fixtureFile = values["topic-fixture"]
  if (scenario !== undefined && !scenarios.some(name => name === scenario))
    throw new Error("Use --scenario empty, small or stress.")
  if (scenario !== undefined && fixtureFile !== undefined)
    throw new Error("Choose either --scenario or --topic-fixture.")
  const topicFixture =
    fixtureFile === undefined ? undefined : await readTopicFixture(fixtureFile)
  const baseDirectory = values["base-dir"]
  const baseRevision = values["base-revision"]
  if (
    (baseDirectory !== undefined || baseRevision !== undefined) &&
    (!baseDirectory || !baseRevision)
  )
    throw new Error(
      "Provide both --base-dir DIR and --base-revision REV for a paired comparison."
    )
  const builds: Build[] = []
  if (baseDirectory && baseRevision)
    builds.push({
      role: "base",
      directory: resolve(baseDirectory),
      revision: baseRevision,
    })
  builds.push({ role: "candidate", directory: resolve(directory), revision })

  const hostWindowMs = positiveInteger(
    "host-window-ms",
    values["host-window-ms"],
    1000
  )
  const timeoutMs = positiveInteger("timeout-ms", values["timeout-ms"], 30000)
  if (timeoutMs <= hostWindowMs)
    throw new Error("--timeout-ms must exceed --host-window-ms.")
  const report = await measureEmbedBrowser({
    builds,
    selectedScenarios: topicFixture
      ? [topicFixture.name]
      : scenario === undefined
        ? ["empty", "small"]
        : [scenario],
    topicFixture,
    iterations: positiveInteger("iterations", values.iterations, 10),
    hostWindowMs,
    timeoutMs,
    executable: values.browser,
    noSandbox: values["no-sandbox"] ?? false,
    environment: values.environment,
  })
  console.log(JSON.stringify(report, null, 2))
  for (const { role, scenario, iteration, message } of report.errors) {
    console.error(
      `perf:browser: ${role}, ${scenario}, iteration ${iteration}. ${message}`
    )
    process.exitCode = 1
  }
}

if (import.meta.main) {
  main().catch(error => {
    console.error(`perf:browser: ${error.message}`)
    process.exitCode = 1
  })
}
