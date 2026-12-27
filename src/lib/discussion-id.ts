// Treat escapes inside a path as text. Only the API transport layer decodes.
export const isDiscussionId = (value: unknown): value is string =>
  typeof value === "string" &&
  (value.startsWith("/")
    ? !/[?#\\\p{Cc}]/u.test(value)
    : /^[a-z0-9-]+$/.test(value))

// Hash routes carry one encoded segment. Invalid or missing selections stay
// unavailable instead of opening a different discussion.
export const decodeDiscussionId = (segment?: string) => {
  if (!segment) return
  try {
    const id = decodeURIComponent(segment)
    if (isDiscussionId(id)) return id
  } catch {
    return
  }
}
