type Operation = "auth" | "discussion" | "post" | "edit"

export class ApiNetworkError extends TypeError {}

export const apiRouteHint = (error: unknown) =>
  error instanceof ApiNetworkError
    ? "Unable to reach the comment service. Check your connection and the exact API route, including the trailing slash."
    : ""

// The API client parses JSON when possible. Use these values only to match
// known responses. Even a field named "message" may contain private details.
export const readServerError = (error: unknown) => {
  const { status, body } = (error ?? {}) as { status?: unknown; body?: unknown }
  const detail =
    body && typeof body === "object" && "message" in body ? body.message : body
  return {
    status:
      typeof status === "number" &&
      Number.isInteger(status) &&
      status >= 400 &&
      status <= 599
        ? status
        : undefined,
    detail: typeof detail === "string" ? detail : "",
  }
}

export const getPublicErrorMessage = (
  error: unknown,
  operation: Operation
): string => {
  const hint = apiRouteHint(error)
  if (hint) return hint
  const { status, detail } = readServerError(error)
  const suffix = status ? ` (${status})` : ""

  if (
    detail === "Cannot connect to the database." ||
    detail === "Database connection failed"
  )
    return (
      "Cannot connect to the database. If this continues, please contact the site owner." +
      suffix
    )

  if (status === 503)
    return "The comment service is temporarily unavailable. Please try again later. (503)"

  if (operation === "auth") {
    if (
      status === 403 &&
      detail ===
        "Guest accounts are forbidden according to policy `isGuestAccountAllowed:false`"
    )
      return "This site does not allow guest comments. Select Login to comment with an account."
    if (
      status === 403 &&
      detail ===
        "Guest account creation is disabled by `canGuestCreateUser:false`"
    )
      return "This site is not accepting new guest accounts. Select Login to use an existing account."
    if (
      status === 401 &&
      detail ===
        "Policy violation: no authentication and canPublicCreateUser is false"
    )
      return "Sorry, new user registration is currently closed. Please contact the site administrator for assistance."
    if (status === 401 && detail === "Bad credentials")
      return "Oops! The password you entered is incorrect. Please try again. If you've forgotten your password, you can reset it."
    if (status === 404 && detail === "Unknown user")
      return "It seems we couldn't find an account associated with the provided user id. Please double-check your input for any typos. If you don't have an account yet, feel free to create one. We'd love to have you join our community!"
    if (status === 404 && detail === "Authenticating user is unknown")
      return "It seems there's an issue with your current session. Please log out and log back in again. If the problem persists, contact the site administrator for assistance."
    if (status === 400) {
      if (detail === "Display name is required.")
        return "Please enter a display name."
      if (detail === "Display name is too short.")
        return "Please enter a display name with at least two characters."
      if (detail === "Display name is too long.")
        return "Please enter a display name with 100 characters or fewer."
      if (detail.endsWith(" is too easily guessed"))
        return "This password is too easily guessed. Please choose another one."
      if (
        detail === "Please choose another display name." ||
        detail === "Passwords must be longer than 6 characters" ||
        detail === "Passwords cannot contain leading or trailing spaces"
      )
        return detail
    }
  }

  if (operation === "discussion") {
    if (status === 403 && detail === "Topic creation requires a trusted origin")
      return "Cannot start a discussion. Check the request origin and ALLOW_ORIGIN."
    if (
      status === 403 &&
      detail === "Topic creation is restricted on this page"
    )
      return "Cannot start a discussion here. Check TOPIC_CREATION_ALLOWED_PAGES and the referrer policy."
    if (
      ((status === 401 || status === 403) &&
        detail === "Only administrators can create topics") ||
      (status === 403 && detail === "User not authorized")
    )
      return "An administrator needs to start this discussion."
  }

  if (operation === "post" || operation === "edit") {
    if (status === 413 && detail === "Comment too long")
      return "Your comment is too long. Please shorten it and try again."
    if (status === 409 && detail === "Duplicate comment")
      return "This comment appears to have already been submitted."
    if (
      operation === "edit" &&
      status === 400 &&
      detail === "Comment text is same"
    )
      return "The comment is identical. Edit the comment and push 'Update comment'"
    if (status === 400) return "The comment was rejected. (400)"
  }

  if (!status && error instanceof TypeError)
    return "Unable to reach the comment service. Please check your connection and try again."
  return (
    "Something went wrong with the comment service. Please try again later." +
    suffix
  )
}
