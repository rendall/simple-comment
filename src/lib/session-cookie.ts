import { getBackendEnv } from "./env"
import type { AuthToken } from "./simple-comment-types"

const { isCrossSite } = getBackendEnv()
const yearSeconds = 60 * 60 * 24 * 365
const cookieScope = `path=/; SameSite=${isCrossSite ? "None; Secure; " : "Strict; "}HttpOnly`

export const SESSION_COOKIE_NAME = "simple_comment_token"

export const issueSessionCookie = (token: AuthToken) =>
  `${SESSION_COOKIE_NAME}=${token}; ${cookieScope}; Max-Age=${yearSeconds}`

export const expireSessionCookie = () =>
  `${SESSION_COOKIE_NAME}=logged-out; ${cookieScope}; Expires=${new Date(0).toUTCString()};`
