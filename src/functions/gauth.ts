/** gauth stands for guest auth, a separate endpoint for
 * a 'temporary auth' to authenticate new visitors */
import type { NetlifyRequest } from "../lib/backend-utilities"
import { MongodbService } from "../lib/MongodbService"
import type { Success, Error } from "../lib/simple-comment-types"
import {
  error500InternalServerError,
  error403UntrustedSessionOrigin,
  error404CommentNotFound,
  error405MethodNotAllowed,
  success200OK,
} from "../lib/messages"
import {
  getAllowOriginHeaders,
  getAllowedOrigins,
  getRequestProvenance,
  toApiError,
  addHeaders,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import { getBackendEnv } from "../lib/env"
import { issueSessionCookie } from "../lib/session-cookie"

const { dbConnectionString, databaseName } = getBackendEnv()

const service: MongodbService = new MongodbService(
  dbConnectionString,
  databaseName
)

const allowedMethods = "POST, OPTIONS"

const getAllowHeaders = (event: NetlifyRequest) => {
  const eventHeaders = toDefinedHeaders(event.headers)
  return {
    "Access-Control-Allow-Methods": allowedMethods,
    "Access-Control-Allow-Credentials": "true",
    ...getAllowOriginHeaders(eventHeaders, getAllowedOrigins()),
  }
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
        return handleGauth(event)
      case "OPTIONS":
        return Promise.resolve(success200OK)
      default:
        return Promise.resolve({
          ...error405MethodNotAllowed,
          headers: { Allow: allowedMethods },
        })
    }
  }

  try {
    const response = await handleMethod(event.httpMethod)
    return addHeaders(response, headers)
  } catch (error) {
    return addHeaders(toApiError(error, error500InternalServerError), headers)
  }
}

const handleGauth = async (event: NetlifyRequest) => {
  const eventHeaders = toDefinedHeaders(event.headers)
  const tokenOnly = Boolean(event.queryStringParameters?.token)
  const provenance = getRequestProvenance(event, eventHeaders)
  const allowed =
    provenance === "trusted" || (tokenOnly && provenance === "absent")
  if (!allowed) {
    return error403UntrustedSessionOrigin
  }

  const gauthResponse = await service.gauthPOST()
  if (gauthResponse.statusCode !== success200OK.statusCode) return gauthResponse

  const headers = { "Cache-Control": "no-store" }
  if (tokenOnly) return { ...gauthResponse, headers }

  return {
    ...success200OK,
    headers: {
      ...headers,
      "Set-Cookie": issueSessionCookie(gauthResponse.body, event.rawUrl),
    },
  }
}
