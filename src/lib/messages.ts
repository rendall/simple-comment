import type { Success, Error } from "./simple-comment-types"
export const error400BadRequest: Error = {
  statusCode: 400,
  body: "Bad Request",
}

export const error400DisplayNameRejected: Error = {
  statusCode: 400,
  body: "Please choose another display name.",
}

export const error400NoUpdate: Error = {
  statusCode: 400,
  body: "Comment text is same",
}

export const error400PasswordMissing: Error = {
  statusCode: 400,
  body: "Password missing",
}
export const error401BadCredentials: Error = {
  statusCode: 401,
  body: "Bad credentials",
}
export const error401UserNotAuthenticated: Error = {
  statusCode: 401,
  body: "User not authenticated",
}
export const error403Forbidden: Error = { statusCode: 403, body: "Forbidden" }
export const error403UntrustedOrigin: Error = {
  statusCode: 403,
  body: "Cookie-authenticated writes require a trusted origin",
}
export const error403UntrustedSessionOrigin: Error = {
  statusCode: 403,
  body: "Session cookie changes require a trusted origin",
}
export const errorTopicCreationDisabled = (authenticated: boolean): Error => ({
  statusCode: authenticated ? 403 : 401,
  body: "Only administrators can create topics",
})
export const error403TopicOrigin: Error = {
  statusCode: 403,
  body: "Topic creation requires a trusted origin",
}
export const error403TopicPage: Error = {
  statusCode: 403,
  body: "Topic creation is restricted on this page",
}
export const error403ForbiddenToModify: Error = {
  statusCode: 403,
  body: "Forbidden to modify",
}
export const error403UserNotAuthorized: Error = {
  statusCode: 403,
  body: "User not authorized",
}
export const error404CommentNotFound: Error = {
  statusCode: 404,
  body: "Comment not found",
}
export const error404NotFound: Error = {
  statusCode: 404,
  body: "Not found",
}
export const error404TopicNotFound: Error = {
  statusCode: 404,
  body: "Topic not found",
}
export const error404UserUnknown: Error = {
  statusCode: 404,
  body: "Unknown user",
}
export const error405MethodNotAllowed: Error = {
  statusCode: 405,
  body: "Method not allowed",
}
export const error409DuplicateTopic: Error = {
  statusCode: 409,
  body: "Discussion already exists",
}
export const error409DuplicateComment: Error = {
  statusCode: 409,
  body: "Duplicate comment",
}
export const error409ReviewedCommentChanged: Error = {
  statusCode: 409,
  body: "The comment changed. Review the updated text before approving it.",
}
export const error409UserExists: Error = {
  statusCode: 409,
  body: "UserId exists",
}
export const error413CommentTooLong: Error = {
  statusCode: 413,
  body: "Comment too long",
}
export const error500InternalServerError: Error = {
  statusCode: 500,
  body: "Internal Server Error",
}
export const error500UpdateError: Error = {
  statusCode: 500,
  body: "Update error",
}
export const error500NotificationError: Error = {
  statusCode: 500,
  body: "Internal notification error",
}
export const error502NotificationFailed: Error = {
  statusCode: 502,
  body: "Notification failed",
}
export const error502NotificationAuthenticationFailed: Error = {
  statusCode: 502,
  body: "Notification provider authentication failed",
}
export const error502NotificationSendingRefused: Error = {
  statusCode: 502,
  body: "Notification provider refused sending",
}
export const error502NotificationAllowanceExceeded: Error = {
  statusCode: 502,
  body: "Notification provider sending allowance exhausted",
}
export const error503NotificationUnavailable: Error = {
  statusCode: 503,
  body: "Notification service unavailable",
}
export const error503NotificationRateLimited: Error = {
  statusCode: 503,
  body: "Notification provider rate limit exceeded",
}
export const error504NotificationTimeout: Error = {
  statusCode: 504,
  body: "Notification timed out",
}
export const success200OK: Success = { statusCode: 200, body: "OK" }
export const success200CommentUpdated: Success = {
  statusCode: 200,
  body: "Comment updated",
}

export const success201CommentCreated: Success = {
  statusCode: 201,
  body: "Comment created",
}

export const success201UserCreated: Success = {
  statusCode: 201,
  body: "User created",
}
export const success202CommentDeleted: Success = {
  statusCode: 202,
  body: "Comment deleted",
}
export const success202LoggedOut: Success = {
  statusCode: 202,
  body: "Logged out",
}
export const success202TopicDeleted: Success = {
  statusCode: 202,
  body: "Topic deleted",
}
export const success202UserDeleted: Success = {
  statusCode: 202,
  body: "User deleted",
}
export const success204CommentUpdated: Success = {
  statusCode: 204,
  body: "Comment updated",
}
export const success204UserUpdated: Success = {
  statusCode: 204,
  body: "User updated",
}
