import { parse } from "./vendor/tldts-6.1.86.js"

const registrableDomain = origin => {
  const { hostname } = new URL(origin)
  const { domain, isIcann, isPrivate } = parse(hostname, {
    allowPrivateDomains: true,
  })
  return isIcann || isPrivate ? domain : null
}

// Both inputs are normalized HTTPS origins, so their schemes already match.
export const classifySite = (server, client) => {
  if (server === client) return "same-origin"
  const serverDomain = registrableDomain(server)
  const clientDomain = registrableDomain(client)
  if (!serverDomain || !clientDomain) return "unknown"
  return serverDomain === clientDomain ? "same-site" : "cross-site"
}

export const recommendSession = (server, clients) => {
  if (!clients.length) return "same-site"
  if (!server) return null
  const classifications = clients.map(client => classifySite(server, client))
  if (classifications.includes("cross-site")) return "cross-site"
  return classifications.includes("unknown") ? null : "same-site"
}
