import { apiRequest } from "../apiClient"
import { isDiscussionId } from "../lib/discussion-id"
import { webpageOrigin, type Webpage } from "../lib/webpage"

const read = async (path: string, signal: AbortSignal) => {
  const response = await apiRequest(path, { signal, redirect: "error" })
  if (response.status !== 200) throw response
  return response.json()
}

export type Configuration = string[] | "disabled" | "loading" | "error"

const configuration = async (signal: AbortSignal): Promise<Configuration> => {
  try {
    const { allowedOrigins } = await read(
      "/configuration?fields=allowedOrigins",
      signal
    )
    if (
      !Array.isArray(allowedOrigins) ||
      !allowedOrigins.length ||
      !allowedOrigins.every(value => typeof value === "string" && value)
    )
      throw new Error("Invalid domain list")
    return allowedOrigins
  } catch (error) {
    if (error instanceof Response && error.status === 403) {
      const body = await error.json().catch(() => undefined)
      if (body?.code === "configuration_read_disabled") return "disabled"
    }
    throw error
  }
}

type Row = { id: string; discussionId: string; dateCreated: string }
type Summary = { items: Row[]; hasMore: boolean }

// Mirror the filtered query's newest-first order and binary ID tie-break.
const ahead = (row: Row, boundary: Row) => {
  const difference =
    Date.parse(row.dateCreated) - Date.parse(boundary.dateCreated)
  return difference > 0 || (difference === 0 && row.id < boundary.id)
}

const snapshot = async (signal: AbortSignal) => {
  const { items, hasMore }: Summary = await read(
    "/topic?view=summary&hasWebpages=true&sort=newest&limit=25&fields=id,discussionId,dateCreated",
    signal
  )
  if (
    !Array.isArray(items) ||
    items.length > 25 ||
    typeof hasMore !== "boolean" ||
    (hasMore && items.length !== 25) ||
    !items.every(
      (row, i) =>
        typeof row?.id === "string" &&
        row.id &&
        isDiscussionId(row.discussionId) &&
        typeof row.dateCreated === "string" &&
        Number.isFinite(Date.parse(row.dateCreated)) &&
        (!i || ahead(items[i - 1], row))
    ) ||
    new Set(items.map(item => item.id)).size !== items.length ||
    new Set(items.map(item => item.discussionId)).size !== items.length
  )
    throw new Error("Invalid topic summary")
  return { items, hasMore }
}

const lookup = async (signal: AbortSignal, row: Row): Promise<Webpage> => {
  const { id, webpages } = await read(
    "/topic/" + encodeURIComponent(row.discussionId) + "?fields=id,webpages",
    signal
  )
  // A rename or deletion between requests must never select a replacement topic.
  const page = Array.isArray(webpages) && webpages[0]
  if (
    id !== row.id ||
    !webpageOrigin(page?.url) ||
    typeof page.title !== "string"
  )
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

export type AddressDraft = { value: string; checked: boolean }

export type ConnectionSession = {
  draft?: AddressDraft
  baseline?: { ids: Set<string>; boundary?: Row }
  dismissed?: Set<string>
}

export type ConnectionState =
  | {
      phase:
        | "starting"
        | "error"
        | "denied"
        | "waiting"
        | "checking"
        | "unavailable"
    }
  | { phase: "troubleshooting"; unavailable: boolean; draft: AddressDraft }
  | { phase: "found"; page: Webpage; firstConnection: boolean }

// The timer owns only the summary and any follow-up detail. Configuration
// may still be loading when a page is found or the HTML is ready to copy.
export const watchConnection = (
  session: ConnectionSession,
  show: (state: ConnectionState) => void,
  configure: (config: Configuration) => void,
  onAccessLost: () => void
) => {
  let confirming = false
  let current: AbortController | undefined
  let refreshing: AbortController | undefined
  let timer: ReturnType<typeof setTimeout>
  let paused = document.hidden
  let found: string | undefined
  let stopped = false

  const pause = () => {
    paused = true
    clearTimeout(timer)
    current?.abort()
    current = undefined
    refreshing?.abort()
  }
  const stop = () => {
    stopped = true
    pause()
    window.removeEventListener("pagehide", pause)
    window.removeEventListener("pageshow", resume)
    window.removeEventListener("focus", focus)
    document.removeEventListener("visibilitychange", visibility)
  }
  const accessLost = (error: unknown) => {
    if (!(error instanceof Response && [401, 403].includes(error.status)))
      return false
    stop()
    session.baseline = undefined
    session.dismissed = undefined
    session.draft = undefined
    configure("loading")
    show({ phase: "denied" })
    onAccessLost()
    return true
  }
  const refresh = async () => {
    if (paused || stopped) return
    refreshing?.abort()
    refreshing = new AbortController()
    const { signal } = refreshing
    try {
      const next = await configuration(signal)
      if (!signal.aborted) configure(next)
    } catch (error) {
      if (!signal.aborted && !accessLost(error)) configure("error")
    } finally {
      if (!signal.aborted) refreshing = undefined
    }
  }

  const listening = (phase: "waiting" | "unavailable" | "error") => {
    const { draft } = session
    if (draft)
      show({
        phase: "troubleshooting",
        draft,
        unavailable: phase !== "waiting",
      })
    else show({ phase })
  }

  // A manual check supersedes an older automatic request. Preserve its
  // intent when a tab switch interrupts the check.
  const check = async (manual = false) => {
    if (paused || found || stopped || (current && !manual)) return
    clearTimeout(timer)
    current?.abort()
    current = new AbortController()
    const { signal } = current
    confirming = manual
    if (manual) show({ phase: "checking" })
    try {
      const { items, hasMore } = await snapshot(signal)
      if (signal.aborted) return
      // Fix the cutoff once. Rows revealed by deleting an older record
      // on page one cannot count as new arrivals.
      session.baseline ??= {
        ids: new Set(items.map(({ id }) => id)),
        boundary: hasMore ? items[items.length - 1] : undefined,
      }
      const { ids, boundary } = session.baseline
      const candidate = items.find(
        row =>
          !ids.has(row.id) &&
          !session.dismissed?.has(row.id) &&
          (!boundary || ahead(row, boundary))
      )
      if (candidate) {
        const page = await lookup(signal, candidate)
        if (signal.aborted) return
        found = candidate.id
        session.draft = undefined
        refreshing?.abort()
        // The filtered page counts connected roots before any dismissals.
        const firstConnection = ids.size === 0 && items.length === 1
        show({ phase: "found", page, firstConnection })
        return
      }
      if (manual) session.draft = { value: "", checked: false }
      listening("waiting")
    } catch (error) {
      if (signal.aborted || accessLost(error)) return
      listening(session.baseline ? "unavailable" : "error")
    } finally {
      if (!signal.aborted) {
        current = undefined
        confirming = false
        if (!found) timer = setTimeout(() => void check(), 4000)
      }
    }
  }

  const dismiss = () => {
    if (!found || stopped) return
    session.dismissed ??= new Set()
    session.dismissed.add(found)
    found = undefined
    show({ phase: "waiting" })
    // Complete a configuration read that success may have interrupted.
    if (refreshing?.signal.aborted) void refresh()
    void check()
  }
  const focus = () => {
    if (!document.hidden) void check()
  }
  const resume = () => {
    if (!paused || document.hidden) return
    paused = false
    void refresh()
    void check(confirming)
  }
  const visibility = () => (document.hidden ? pause() : resume())
  window.addEventListener("pagehide", pause)
  window.addEventListener("pageshow", resume)
  window.addEventListener("focus", focus)
  document.addEventListener("visibilitychange", visibility)
  void refresh()
  void check()
  return {
    stop,
    retry: () => check(),
    confirm: () => check(true),
    refresh,
    dismiss,
  }
}
