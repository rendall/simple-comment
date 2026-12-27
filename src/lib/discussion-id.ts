// Treat escapes inside a path as text. Only the API transport layer decodes.
export const isDiscussionId = (value: unknown): value is string =>
  typeof value === "string" &&
  (value.startsWith("/")
    ? !/[?#\\\p{Cc}]/u.test(value)
    : /^[a-z0-9-]+$/.test(value))
