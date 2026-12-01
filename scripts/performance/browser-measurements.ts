export type ReaderMilestones = {
  initializationMs?: number
  topicResponseEndMs?: number
  resolvedEmptyFrameMs?: number
  firstReadableFrameMs?: number
  markdownFormattedFrameMs?: number
  replyClickEventMs?: number
  replyComposerFrameMs?: number
}

// Injected before navigation scripts run. Keep browser probes self-contained.
export function collectReaderMilestones({
  topicPath,
  commentId,
  marker,
  measureReply,
}: {
  topicPath: string
  commentId: string | null
  marker: string
  measureReply: boolean
}) {
  const marks: ReaderMilestones = {}
  Object.assign(window, { simpleCommentReader: marks })
  const topicUrl = new URL(topicPath, location.href).href
  const inView = (element: HTMLElement) => {
    const bounds = element.getBoundingClientRect()
    return (
      element.checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true,
      }) &&
      bounds.right > Math.max(0, bounds.left) &&
      bounds.bottom > Math.max(0, bounds.top) &&
      bounds.left < innerWidth &&
      bounds.top < innerHeight
    )
  }
  const comment = () => (commentId ? document.getElementById(commentId) : null)
  const composer = () => {
    const textarea = comment()?.querySelector<HTMLTextAreaElement>(
      ".comment-form textarea.comment-field"
    )
    if (
      textarea &&
      !textarea.matches(":disabled, [readonly]") &&
      inView(textarea)
    )
      return textarea
  }
  const sample = () => {
    const now = performance.now()
    const nav = performance.getEntriesByType(
      "navigation"
    )[0] as PerformanceNavigationTiming
    if (nav?.domContentLoadedEventStart)
      marks.initializationMs ??= nav.domContentLoadedEventStart
    const topic = performance.getEntriesByName(
      topicUrl,
      "resource"
    )[0] as PerformanceResourceTiming
    if (topic?.responseEnd) marks.topicResponseEndMs ??= topic.responseEnd
    if (marks.topicResponseEndMs === undefined) return

    if (!commentId) {
      const discussion = document.querySelector(".simple-comment-discussion")
      const instructions =
        discussion?.querySelector<HTMLElement>(".instructions")
      if (
        instructions &&
        !discussion?.querySelector(".skeleton-comment") &&
        inView(instructions)
      )
        marks.resolvedEmptyFrameMs ??= now
      return
    }

    const body = comment()?.querySelector<HTMLElement>(".comment-markdown")
    if (body && inView(body) && body.textContent?.includes(marker)) {
      marks.firstReadableFrameMs ??= now
      const strong = body.querySelector("strong")
      if (strong?.textContent === marker) marks.markdownFormattedFrameMs ??= now
    }
    if (marks.replyClickEventMs !== undefined && composer())
      marks.replyComposerFrameMs ??= now
  }

  let queued = false
  const queueSample = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      sample()
    })
  }
  document.addEventListener("DOMContentLoaded", queueSample, { once: true })
  window.addEventListener("resize", queueSample)
  new MutationObserver(queueSample).observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
  new PerformanceObserver(entries => {
    if (entries.getEntriesByName(topicUrl).length) queueSample()
  }).observe({ type: "resource", buffered: true })

  if (measureReply && commentId) {
    const replyButton = () =>
      comment()?.querySelector<HTMLButtonElement>(".comment-reply-button")
    Object.assign(window, {
      simpleCommentComposer: composer,
      simpleCommentReplyPoint: () => {
        const button = replyButton()
        if (
          marks.firstReadableFrameMs === undefined ||
          !button ||
          button.disabled
        )
          return
        const bounds = button.getBoundingClientRect()
        const x = bounds.left + bounds.width / 2
        const y = bounds.top + bounds.height / 2
        if (button.contains(document.elementFromPoint(x, y))) return { x, y }
      },
    })
    document.addEventListener(
      "click",
      event => {
        const button = replyButton()
        if (
          button &&
          event.isTrusted &&
          event.target instanceof Element &&
          button.contains(event.target)
        ) {
          marks.replyClickEventMs ??= event.timeStamp
          queueSample()
        }
      },
      { capture: true }
    )
  }
}
import type { Page } from "../measure-embed-browser.ts"
import { verifyPath } from "./fixture-server.ts"

type RequestStart = {
  url: string
  category: "initialAsset" | "deferredAsset" | "verify" | "topic"
  epochMs: number
  status?: number
  contentLength?: number
  finished?: boolean
  failure?: string
}

type ResourceMeasurement = Pick<
  PerformanceResourceTiming,
  "name" | "startTime" | "responseEnd" | "encodedBodySize"
>

export const collectWidgetTraffic = (
  page: Page,
  origin: string,
  topicPath: string,
  deferredAssets: ReadonlySet<string>
) => {
  const requests = new Map<string, RequestStart>()
  const unexpected = new Set<string>()
  page.on(({ method, params }) => {
    if (method === "Network.requestWillBeSent") {
      const { requestId, request, type, wallTime, redirectResponse } =
        params as {
          requestId: string
          request: { url: string }
          type: string
          wallTime: number
          redirectResponse?: object
        }
      const url = new URL(request.url)
      if (!["http:", "https:"].includes(url.protocol)) return
      if (url.origin !== origin || redirectResponse) {
        unexpected.add(request.url)
        return
      }
      if (type !== "Document")
        requests.set(requestId, {
          url: url.href,
          category:
            url.pathname === topicPath
              ? "topic"
              : url.pathname === verifyPath
                ? "verify"
                : deferredAssets.has(url.pathname)
                  ? "deferredAsset"
                  : "initialAsset",
          epochMs: wallTime * 1000,
        })
    } else if (method === "Network.responseReceived") {
      const { requestId, response } = params as {
        requestId: string
        response: { status: number; headers: Record<string, string> }
      }
      const request = requests.get(requestId)
      if (request) {
        request.status = response.status
        const length = Object.entries(response.headers).find(
          ([name]) => name.toLowerCase() === "content-length"
        )?.[1]
        if (length !== undefined) request.contentLength = Number(length)
      }
    } else if (method === "Network.loadingFinished") {
      const { requestId } = params as { requestId: string }
      const request = requests.get(requestId)
      if (request) request.finished = true
    } else if (method === "Network.loadingFailed") {
      const { requestId, errorText } = params as {
        requestId: string
        errorText: string
      }
      const request = requests.get(requestId)
      if (request) request.failure = errorText
    }
  })

  return async (boundaries: Record<string, number>) => {
    const { timeOrigin, resources } = await page.evaluate<{
      timeOrigin: number
      resources: ResourceMeasurement[]
    }>(`({
      timeOrigin: performance.timeOrigin,
      resources: performance.getEntriesByType("resource").map(
        ({ name, startTime, responseEnd, encodedBodySize }) =>
          ({ name, startTime, responseEnd, encodedBodySize })
      )
    })`)
    if (unexpected.size)
      throw new Error(
        `Expected loopback fixture traffic. Check the build's API setting. Observed ${[...unexpected].join(", ")}`
      )
    const lastBoundary = Math.max(...Object.values(boundaries))
    const measurements = [...requests.values()]
      .sort((a, b) => Number(!!b.finished) - Number(!!a.finished))
      .map(request => {
        const url = new URL(request.url)
        const path = url.pathname + url.search
        const start = request.epochMs - timeOrigin
        const expectedStatus = request.category === "verify" ? 401 : 200
        if (
          request.failure ||
          (request.status !== undefined && request.status !== expectedStatus)
        )
          throw new Error(
            `Fixture request ${path} returned ${request.failure ?? request.status}. Expected HTTP ${expectedStatus}.`
          )
        // Repeated URLs get the nearest unclaimed timing on the navigation clock.
        const candidates = resources
          .filter(resource => resource.name === request.url)
          .sort(
            (a, b) =>
              Math.abs(a.startTime - start) - Math.abs(b.startTime - start)
          )
        const resource = candidates[0]
        if (resource) resources.splice(resources.indexOf(resource), 1)
        else if (request.finished && start <= lastBoundary)
          throw new Error(
            `Missing Resource Timing for completed request ${path}`
          )
        return {
          path,
          category: request.category,
          status: request.status ?? null,
          contentLength: request.contentLength ?? null,
          startMs: resource?.startTime ?? start,
          responseEndMs: resource?.responseEnd ?? null,
          encodedBodyBytes: resource?.encodedBodySize ?? null,
        }
      })
      .sort((a, b) => a.startMs - b.startMs)
    return {
      requests: measurements,
      at: Object.fromEntries(
        Object.entries(boundaries).map(([name, timeMs]) => {
          const started = measurements.filter(
            request => request.startMs <= timeMs
          )
          const completed = started.filter(
            request =>
              request.responseEndMs !== null && request.responseEndMs <= timeMs
          )
          return [
            name,
            {
              timeMs,
              requestStarts: started.length,
              completedEncodedBodyBytes: completed.reduce(
                (sum, request) => sum + (request.encodedBodyBytes ?? 0),
                0
              ),
              inFlight: started
                .filter(request => !completed.includes(request))
                .map(request => request.path),
            },
          ]
        })
      ),
    }
  }
}

type LongTask = { startMs: number; durationMs: number }
export type HostObservation = {
  headingRenderMs: number
  longTasks: LongTask[]
}

export function observeHostImpact(windowMs: number) {
  const unsupported = ["element", "longtask"].filter(
    type => !PerformanceObserver.supportedEntryTypes.includes(type)
  )
  let headingRenderMs: number | undefined
  const longTasks: LongTask[] = []
  let windowElapsed = false
  const addTasks = (entries: PerformanceEntry[]) => {
    for (const { startTime, duration } of entries)
      longTasks.push({ startMs: startTime, durationMs: duration })
  }
  const heading = new PerformanceObserver(entries => {
    for (const entry of entries.getEntries()) {
      const { identifier, renderTime } = entry as PerformanceEntry & {
        identifier: string
        renderTime: number
      }
      if (identifier === "host-heading" && renderTime > 0)
        headingRenderMs ??= renderTime
    }
  })
  const blocking = new PerformanceObserver(entries =>
    addTasks(entries.getEntries())
  )
  if (!unsupported.length) {
    heading.observe({ type: "element", buffered: true })
    blocking.observe({ type: "longtask", buffered: true })
    const closeWindow = () => {
      const remaining = windowMs - performance.now()
      if (remaining > 0) setTimeout(closeWindow, remaining)
      else
        requestAnimationFrame(() => setTimeout(() => (windowElapsed = true), 0))
    }
    closeWindow()
  }
  Object.assign(window, {
    simpleCommentHost: () => {
      if (unsupported.length)
        throw new Error(
          `Chromium is missing performance entries for ${unsupported.join(", ")}`
        )
      if (!windowElapsed || headingRenderMs === undefined) return
      // Include a completed task that crossed the end of the observation window.
      addTasks(blocking.takeRecords())
      return { headingRenderMs, longTasks }
    },
  })
}

export const collectHostImpact = (
  windowMs: number,
  observations: { off: HostObservation; on: HostObservation }
) => {
  const summarize = (observation: HostObservation) => {
    const longTasks = observation.longTasks.filter(
      task => task.startMs < windowMs && task.startMs + task.durationMs > 0
    )
    return {
      headingRenderMs: observation.headingRenderMs,
      headingOutsideWindow: observation.headingRenderMs > windowMs,
      blockingMs: longTasks.reduce(
        (sum, task) =>
          sum +
          Math.max(
            0,
            Math.min(task.startMs + task.durationMs, windowMs) -
              Math.max(task.startMs + 50, 0)
          ),
        0
      ),
      longestTaskMs: Math.max(0, ...longTasks.map(task => task.durationMs)),
      longTasks,
    }
  }
  const off = summarize(observations.off)
  const on = summarize(observations.on)
  return {
    windowMs,
    off,
    on,
    delta: {
      headingRenderMs: on.headingRenderMs - off.headingRenderMs,
      blockingMs: on.blockingMs - off.blockingMs,
    },
  }
}
