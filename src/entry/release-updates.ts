export const releaseUrl =
  "https://raw.githubusercontent.com/rendall/simple-comment/master/releases/latest.json"

const cacheKey = "simple-comment.latest-release"
const day = 24 * 60 * 60 * 1000

export type Release = { version: string; series: string; numbers: number[] }

export const stableVersion = (value: unknown): Release | undefined => {
  if (typeof value !== "string" || value.length > 128) return
  const match =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\+[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)?$/.exec(
      value
    )
  if (!match) return
  const numbers = match.slice(1).map(Number)
  if (!numbers.every(Number.isSafeInteger)) return
  return {
    numbers,
    version: numbers.join("."),
    series: numbers.slice(0, 2).join("."),
  }
}

export const installedRelease = (declared: string, marker: unknown) => {
  const installed = stableVersion(declared)
  return installed?.version === stableVersion(marker)?.version
    ? installed
    : undefined
}

export const isNewer = (available: Release, installed: Release) => {
  const index = available.numbers.findIndex(
    (part, position) => part !== installed.numbers[position]
  )
  return index !== -1 && available.numbers[index] > installed.numbers[index]
}

const dismissalKey = (release: Release) =>
  `simple-comment.dismissed-release.${release.series}`

export const dismissed = (release: Release) => {
  try {
    return localStorage.getItem(dismissalKey(release)) === "yes"
  } catch {
    return false
  }
}

export const dismiss = (release: Release) => {
  try {
    localStorage.setItem(dismissalKey(release), "yes")
    return true
  } catch {
    return false
  }
}

// A null version explicitly marks the time before the first stable release.
const readMarker = (value: unknown) => {
  if (value === null) return null
  const release = stableVersion(value)
  if (!release) throw new Error("Invalid release marker")
  return release
}

const cachedRelease = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) ?? "null")
    if (!Number.isSafeInteger(cached?.checkedAt)) return
    const age = Date.now() - cached.checkedAt
    if (age >= 0 && age < day) return readMarker(cached.version)
  } catch {
    // Invalid or unavailable storage simply requires a fresh check.
  }
}

export const latestRelease = async (manual: boolean, signal: AbortSignal) => {
  if (!manual) {
    const cached = cachedRelease()
    if (cached !== undefined) return cached
  }

  const response = await fetch(releaseUrl, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
  })
  if (!response.ok) throw new Error("Release check failed")
  const data = await response.json()
  const release = readMarker(data?.version)
  if (!signal.aborted) {
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          checkedAt: Date.now(),
          version: release?.version ?? null,
        })
      )
    } catch {
      // The result is still useful when local storage is unavailable.
    }
  }
  return release
}
