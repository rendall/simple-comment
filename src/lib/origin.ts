export const dnsLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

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
