// Match one multibyte UTF-8 character at a time so that ASCII escapes
// such as %2F and %25 stay literal and a bad sequence affects only itself.
const encodedCharacter =
  /%[cd][\da-f]%[89ab][\da-f]|%e[\da-f](?:%[89ab][\da-f]){2}|%f[0-4](?:%[89ab][\da-f]){3}/gi

// Only derive a default from a browser pathname. Explicit IDs are literal.
export const discussionIdFromPathname = (pathname: string) =>
  pathname.replace(encodedCharacter, escaped => {
    try {
      const character = decodeURIComponent(escaped)
      return /[\s\p{Cc}]/u.test(character) ? escaped : character
    } catch {
      return escaped
    }
  })

// Compare the saved spelling exactly. Combining marks must follow a letter
// or decimal digit.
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
