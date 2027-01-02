export type Webpage = { url: string; title: string }

export const maxPageUrl = 2048
export const maxWebpages = 32

// Count whole code points. A lone surrogate would break encodeURIComponent.
export const pageTitle = (title: string) =>
  Array.from(title.trim().slice(0, 512))
    .slice(0, 256)
    .join("")
    .replace(/[\uD800-\uDFFF]/gu, "\uFFFD")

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
