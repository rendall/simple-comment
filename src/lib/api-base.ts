type ApiBase = { url: string; automatic: boolean }
const setting = process.env.SIMPLE_COMMENT_API_URL
let base: ApiBase | undefined

const invalid = () =>
  new Error(
    "Check SIMPLE_COMMENT_API_URL. Use */path without a trailing slash on an HTTPS deployment or set an explicit API address, then rebuild."
  )

// Split before decoding to distinguish separators from encoded slashes.
// A decoded percent could hide a second level of routing escapes.
const validSegment = (raw: string) => {
  const part = decodeURIComponent(raw)
  return (
    part !== "" &&
    part !== "." &&
    part !== ".." &&
    !/[\\/#?%\s\p{Cc}]/u.test(part)
  )
}

const resolveBase = (entry?: string): ApiBase => {
  if (!setting?.trim())
    throw new Error("Simple comment URL is not set (SIMPLE_COMMENT_API_URL)")
  if (!/^[\s\p{Cc}]*(\*|auto(?:[\s\p{Cc}]*$|:))/iu.test(setting))
    return { url: setting, automatic: false }

  if (!entry || !setting.startsWith("*/")) throw invalid()
  let source: URL
  try {
    if (!setting.slice(2).split("/").every(validSegment)) throw invalid()
    source = new URL(entry)
  } catch {
    throw invalid()
  }
  const { protocol, hostname, origin } = source
  const local =
    protocol === "http:" &&
    /^(localhost|127(?:\.\d+){3}|\[::1\])$/.test(hostname)
  if (protocol !== "https:" && !local) throw invalid()
  const url = new URL(setting.slice(1), origin)
  if (url.origin !== origin) throw invalid()
  return { url: url.href, automatic: true }
}

// Each application has its own bundle. Never infer a widget's origin from
// the publishing page when its module address is missing.
export const initializeApiBase = (entry: string) => {
  base ??= resolveBase(entry)
}

export const getApiBase = () => base ?? resolveBase()

export const prepareApi = (target: HTMLElement, entry: string) => {
  try {
    initializeApiBase(entry)
    return true
  } catch (error) {
    const alert = document.createElement("p")
    alert.setAttribute("role", "alert")
    alert.textContent =
      error instanceof Error ? error.message : invalid().message
    target.appendChild(alert)
    return false
  }
}
