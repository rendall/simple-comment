import { parse as parseDomain } from "tldts"

const dnsLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

// Require a serialized origin. URL alone also accepts paths, credentials and rewrites.
export const parseOrigin = (value: string) => {
  try {
    const url = new URL(value)
    if (
      !/^https?:$/.test(url.protocol) ||
      url.origin !== value ||
      url.port === "0"
    )
      return
    const name = url.hostname.replace(/\.$/, "")
    if (
      name.length > 253 ||
      (!name.startsWith("[") &&
        !name.split(".").every(label => dnsLabel.test(label)))
    )
      return
    return url
  } catch {
    return undefined
  }
}

export const matchesOrigin = (url: URL, entries: string[]) => {
  if (entries.includes(url.origin)) return true
  const dot = url.hostname.indexOf(".")
  if (dot < 1 || url.hostname.endsWith(".")) return false
  const label = url.hostname.slice(0, dot)
  const parent = url.hostname.slice(dot + 1)
  // Compare the entire literal tail, including the port, before consulting suffix data.
  const tail = url.host.slice(dot)
  const start = url.protocol + "//*"
  const matches = entries.some(entry => {
    if (!entry.startsWith(start) || !entry.endsWith(tail)) return false
    const ending = entry.slice(start.length, -tail.length)
    return (
      ending === "" ||
      (ending.startsWith("--") &&
        dnsLabel.test(ending.slice(2)) &&
        label.endsWith(ending) &&
        dnsLabel.test(label.slice(0, -ending.length)))
    )
  })
  if (!matches) return false
  const base = parseDomain(parent, { allowPrivateDomains: true })
  const candidate = parseDomain(url.hostname, { allowPrivateDomains: true })
  return Boolean(
    base.isIcann &&
    candidate.isIcann &&
    base.domain &&
    base.domain === candidate.domain
  )
}

export const matchesTrustedOrigin = (origin: string, entries: string[]) => {
  const url = parseOrigin(origin)
  return !!url && matchesOrigin(url, entries)
}
