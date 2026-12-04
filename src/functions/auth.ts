import type { NetlifyRequest } from "../lib/backend-utilities"
import { MongodbService } from "../lib/MongodbService"
import type { Success, Error } from "../lib/simple-comment-types"
import {
  error500InternalServerError,
  error401UserNotAuthenticated,
  error403UntrustedSessionOrigin,
  error404CommentNotFound,
  error405MethodNotAllowed,
  success200OK,
} from "../lib/messages"
import {
  getUserIdPassword,
  hasBasicScheme,
  REALM,
  getAllowOriginHeaders,
  getAllowedOrigins,
  getCookieWriteError,
  getRequestProvenance,
  addHeaders,
  toApiError,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import { getBackendEnv } from "../lib/env"
import { issueSessionCookie } from "../lib/session-cookie"

const { dbConnectionString, databaseName } = getBackendEnv()

const service: MongodbService = new MongodbService(
  dbConnectionString,
  databaseName
)

const getAllowHeaders = (event: NetlifyRequest) => {
  const allowedMethods = {
    "Access-Control-Allow-Methods": "POST,GET,OPTIONS,DELETE",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Cookie,Authorization",
  }

  const eventHeaders = toDefinedHeaders(event.headers)
  const allowedOriginHeaders = getAllowOriginHeaders(
    eventHeaders,
    getAllowedOrigins()
  )
  const headers = { ...allowedMethods, ...allowedOriginHeaders }
  return headers
}

export const handler = async (event: NetlifyRequest) => {
  const dirs = event.path.split("/")
  const isValidPath = dirs.length <= 5
  const headers = getAllowHeaders(event)

  if (!isValidPath)
    return addHeaders(
      {
        ...error404CommentNotFound,
        body: `${event.path} is not valid`,
      },
      headers
    )

  const handleMethod = (
    method: NetlifyRequest["httpMethod"]
  ): Promise<Success | Error> => {
    switch (method) {
      case "POST":
        return handleAuth(event)
      case "OPTIONS":
        return handleOption(event)
      case "DELETE": {
        const blocked = getCookieWriteError(
          event,
          toDefinedHeaders(event.headers)
        )
        return blocked ? Promise.resolve(blocked) : service.authDELETE()
      }
      default: {
        const headers = getAllowHeaders(event)
        return new Promise<Error>(resolve =>
          resolve({ ...error405MethodNotAllowed, headers })
        )
      }
    }
  }

  try {
    const response = await handleMethod(event.httpMethod)
    return addHeaders(response, headers)
  } catch (error) {
    return addHeaders(toApiError(error, error500InternalServerError), headers)
  }
}

const handleAuth = async (
  event: NetlifyRequest
): Promise<Success<string> | Error> => {
  const eventHeaders = toDefinedHeaders(event.headers)
  if (getRequestProvenance(event, eventHeaders) !== "trusted") {
    return error403UntrustedSessionOrigin
  }

  if (!hasBasicScheme(eventHeaders))
    return {
      // Receiving no basic authorization header, send instructions via WWW-Authenticate header
      // q.v. RFC7235 https://tools.ietf.org/html/rfc7235#section-4.1
      ...error401UserNotAuthenticated,
      headers: {
        "WWW-Authenticate": `Basic realm="${REALM}", charset="UTF-8"`,
      },
    }

  const { user, password } = getUserIdPassword(eventHeaders)
  const authUser = await service.authPOST(user, password)
  if (authUser.statusCode !== success200OK.statusCode) return authUser

  return {
    ...success200OK,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": issueSessionCookie(authUser.body),
    },
  }
}

const handleOption = async (event: NetlifyRequest) => {
  const headers = getAllowHeaders(event)
  return { ...success200OK, headers }
}
