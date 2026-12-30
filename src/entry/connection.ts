import { apiRequest } from "../apiClient"
import {
  maxWebpages,
  webpageOrigin,
  type ConnectionSnapshot,
  type PageSelection,
  type Webpage,
} from "../lib/webpage"

const read = async (signal: AbortSignal, query = "") => {
  const response = await apiRequest("/connection" + query, {
    signal,
    redirect: "error",
  })
  if (response.status !== 200) throw response
  return response.json()
}

const snapshot = async (signal: AbortSignal) => {
  const { origins, counts }: ConnectionSnapshot = await read(signal)
  if (
    !Array.isArray(origins) ||
    !origins.every(value => typeof value === "string") ||
    !Array.isArray(counts) ||
    !counts.every(
      row =>
        typeof row?.id === "string" &&
        row.id &&
        Number.isInteger(row.count) &&
        row.count > 0 &&
        row.count <= maxWebpages
    )
  )
    throw new Error("Invalid snapshot")
  const sizes = new Map(counts.map(({ id, count }) => [id, count]))
  if (sizes.size !== counts.length) throw new Error("Duplicate root")
  return { origins, sizes }
}

const lookup = async (signal: AbortSignal, { id, index }: PageSelection) => {
  const page: Webpage = await read(
    signal,
    "?" + new URLSearchParams({ id, index: String(index) })
  )
  if (!webpageOrigin(page?.url) || typeof page.title !== "string")
    throw new Error("Invalid webpage")
  return page
}

// Show Unicode paths without decoding reserved ASCII such as %2F or %25.
// The link itself always uses the original URL.
export const displayAddress = (url: string) =>
  url.replace(/(?:%[89a-f][\da-f])+/gi, bytes => {
    try {
      const text = decodeURIComponent(bytes)
      return /[\p{Cc}\p{Bidi_Control}]/u.test(text) ? bytes : text
    } catch {
      return bytes
    }
  })

export type ConnectionSession = { baseline?: Map<string, number> }

export type ConnectionState =
  | { phase: "starting" | "error" | "denied" }
  | {
      phase: "waiting" | "checking" | "unavailable"
      origins: string[]
    }
  | { phase: "troubleshooting"; origins: string[]; unavailable: boolean }
  | {
      phase: "found"
      origins: string[]
      page: Webpage
      firstConnection: boolean
    }

// One operation at a time. A manual check supersedes an older automatic
// request so a negative result always describes a read made after the click.
export const watchConnection = (
  session: ConnectionSession,
  show: (state: ConnectionState) => void,
  onAccessLost: () => void
) => {
  let confirming = false
  let troubleshooting = false
  let origins: string[] = []
  let current: AbortController | undefined
  let timer: ReturnType<typeof setTimeout>
  let paused = document.hidden
  let finished = false
  const pause = () => {
    paused = true
    clearTimeout(timer)
    current?.abort()
    current = undefined
  }
  const stop = () => {
    finished = true
    pause()
    window.removeEventListener("pagehide", pause)
    window.removeEventListener("pageshow", resume)
    window.removeEventListener("focus", focus)
    document.removeEventListener("visibilitychange", visibility)
  }
  const check = async (manual = false) => {
    if (paused || finished || (current && !manual)) return
    clearTimeout(timer)
    current?.abort()
    current = new AbortController()
    const { signal } = current
    confirming = manual
    if (manual) show({ phase: "checking", origins })
    try {
      const next = await snapshot(signal)
      if (signal.aborted) return
      origins = next.origins
      // Associations only append. The prior length is the first new index.
      session.baseline ??= next.sizes
      for (const [id, count] of next.sizes) {
        const index = session.baseline.get(id) ?? 0
        if (count <= index) continue
        const page = await lookup(signal, { id, index })
        if (signal.aborted) return
        stop()
        // The snapshot includes only discussions with a connected webpage.
        const firstConnection =
          session.baseline.size === 0 && next.sizes.size === 1
        show({ phase: "found", page, origins, firstConnection })
        return
      }
      if (manual) troubleshooting = true
      show(
        troubleshooting
          ? { phase: "troubleshooting", origins, unavailable: false }
          : { phase: "waiting", origins }
      )
    } catch (error) {
      if (signal.aborted) return
      if (error instanceof Response && [401, 403].includes(error.status)) {
        stop()
        session.baseline = undefined
        show({ phase: "denied" })
        onAccessLost()
        return
      }
      if (troubleshooting) {
        show({ phase: "troubleshooting", origins, unavailable: true })
        return
      }
      show(
        session.baseline && origins.length
          ? { phase: "unavailable", origins }
          : { phase: "error" }
      )
    } finally {
      if (!signal.aborted) {
        current = undefined
        confirming = false
        timer = setTimeout(() => void check(), 4000)
      }
    }
  }

  const focus = () => {
    if (!document.hidden) void check()
  }
  const resume = () => {
    if (!paused || document.hidden) return
    paused = false
    void check(confirming)
  }
  const visibility = () => (document.hidden ? pause() : resume())
  window.addEventListener("pagehide", pause)
  window.addEventListener("pageshow", resume)
  window.addEventListener("focus", focus)
  document.addEventListener("visibilitychange", visibility)
  void check()
  return { stop, retry: () => check(), confirm: () => check(true) }
}
