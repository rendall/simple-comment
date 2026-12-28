// Compare the saved spelling exactly. Combining marks must follow a letter
// or decimal digit. Only the API transport layer decodes path escapes.
export const isDiscussionId = (value: unknown): value is string =>
  typeof value === "string" &&
  (value.startsWith("/")
    ? !/[?#\\\p{Cc}]/u.test(value)
    : /^[\p{L}\p{M}\p{Nd}-]+$/u.test(value) &&
      !/(?:^|-)\p{M}/u.test(value) &&
      value === value.toLowerCase())

// Keep older paths ending in spaces readable and available for correction.
export const isNewDiscussionId = (value: unknown): value is string =>
  isDiscussionId(value) && value === value.trim()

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
