export type ReaderMilestones = {
  initializationMs?: number
  topicResponseEndMs?: number
  resolvedEmptyFrameMs?: number
  firstReadableFrameMs?: number
  markdownFormattedFrameMs?: number
}

// Injected before navigation scripts run. Keep browser probes self-contained.
export function collectReaderMilestones({
  topicPath,
  commentId,
  marker,
}: {
  topicPath: string
  commentId: string | null
  marker: string
}) {
  const marks: ReaderMilestones = {}
  const state = Object.assign(window, { simpleCommentReader: marks })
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

    const body = document
      .getElementById(commentId)
      ?.querySelector<HTMLElement>(".comment-markdown")
    if (body && inView(body) && body.textContent?.includes(marker)) {
      marks.firstReadableFrameMs ??= now
      const strong = body.querySelector("strong")
      if (strong?.textContent === marker) marks.markdownFormattedFrameMs ??= now
    }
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
  return state.simpleCommentReader
}
