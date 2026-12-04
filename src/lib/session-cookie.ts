import { getBackendEnv } from "./env"
import type { AuthToken } from "./simple-comment-types"

const { partitionedCookies } = getBackendEnv()
const yearSeconds = 60 * 60 * 24 * 365

export const SESSION_COOKIE_NAME = partitionedCookies
  ? "__Host-simple_comment_partitioned_token"
  : "simple_comment_token"

const cookieScope = (rawUrl?: string): string => {
  if (partitionedCookies)
    return "path=/; SameSite=None; Secure; Partitioned; HttpOnly"

  const secure = rawUrl?.startsWith("https://") ? "Secure; " : ""
  return `path=/; SameSite=Strict; ${secure}HttpOnly`
}

export const issueSessionCookie = (token: AuthToken, rawUrl?: string) =>
  `${SESSION_COOKIE_NAME}=${token}; ${cookieScope(rawUrl)}; Max-Age=${yearSeconds}`

export const expireSessionCookie = (rawUrl?: string) =>
  `${SESSION_COOKIE_NAME}=logged-out; ${cookieScope(rawUrl)}; Expires=${new Date(0).toUTCString()};`
