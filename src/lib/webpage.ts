export type Webpage = { url: string; title: string }

export const maxPageUrl = 2048
export const pageTitle = (title: string) =>
  Array.from(title.slice(0, 512)).slice(0, 256).join("")

// Serialized HTTP(S) URLs are ASCII. Never send the search, hash or credentials.
export const currentWebpage = (): Webpage | undefined => {
  const { origin, pathname, protocol } = window.location
  const url = origin + pathname
  if (/^https?:$/.test(protocol) && url.length <= maxPageUrl)
    return { url, title: pageTitle(document.title) }
}

export const maxWebpages = 32
export type ConnectionSnapshot = {
  origins: string[]
  counts: { id: string; count: number }[]
}
export type PageSelection = { id: string; index: number }

// Only link to exactly the address reported. No credentials, query, hash,
// alternate scheme, browser repairs or path traversal.
export const webpageOrigin = (value: unknown) => {
  if (typeof value !== "string" || value.length > maxPageUrl) return
  try {
    const { origin, pathname, protocol } = new URL(value)
    if (/^https?:$/.test(protocol) && origin + pathname === value) return origin
  } catch {
    return
  }
}
