import { spawn } from "node:child_process"
import { constants } from "node:fs"
import { access, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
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
  scenarios,
  startFixtureServer,
  type Scenario,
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
}: {
  executable?: string
  origins: string[]
  noSandbox?: boolean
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
>["fixtures"][Scenario]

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
        !error.message.includes("context was destroyed")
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
  scenario: Scenario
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

const browserOptions = {
  "build-dir": { type: "string" },
  revision: { type: "string" },
  scenario: { type: "string" },
  browser: { type: "string" },
  "no-sandbox": { type: "boolean" },
  help: { type: "boolean" },
} as const

const help = `Usage: yarn --silent perf:browser --build-dir DIR --revision REV
  [--scenario empty|small|stress] [--browser PATH] [--no-sandbox]

Provide a production build configured for /.netlify/functions. Chromium is
resolved from PATH by default. Use --no-sandbox only if the environment
already isolates browser processes and Chromium requires it.`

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
  const scenario = values.scenario ?? "small"
  if (!scenarios.includes(scenario as Scenario))
    throw new Error("Use --scenario empty, small or stress.")

  const server = await startFixtureServer(directory)
  try {
    const deferred = new Set(
      measureEmbedAssets(directory).deferred.files.map(file => "/" + file.path)
    )
    const browser = await launchChromium({
      executable: values.browser,
      origins: [server.origin],
      noSandbox: values["no-sandbox"],
    })
    try {
      const sample = await measureScenario({
        browser,
        server,
        scenario: scenario as Scenario,
        deferredAssets: deferred,
        hostWindowMs: 1000,
        timeoutMs: 30000,
      })
      console.log(
        JSON.stringify(
          {
            revision,
            scenario,
            browser: browser.version.product,
            frameObservation: "paint proxy",
            ...sample,
          },
          null,
          2
        )
      )
    } finally {
      await browser.close()
    }
  } finally {
    await server.close()
  }
}

if (import.meta.main) {
  main().catch(error => {
    console.error(`perf:browser: ${error.message}`)
    process.exitCode = 1
  })
}
