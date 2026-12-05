/** Create a guest account and issue its session. */
import type { NetlifyRequest } from "../lib/backend-utilities"
import { MongodbService } from "../lib/MongodbService"
import {
  error400BadRequest,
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
  isError,
  parseQuery,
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

  const handleMethod = (method: NetlifyRequest["httpMethod"]) => {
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

  let fields: ReturnType<typeof parseQuery>
  try {
    fields = parseQuery(event.body ?? "")
  } catch (error) {
    if (error instanceof URIError) return error400BadRequest
    throw error
  }
  const { name, email } = fields
  if (typeof name !== "string" || typeof email !== "string")
    return error400BadRequest

  const response = await service.gauthPOST({ name, email })
  if (isError(response)) return response

  const { id, token } = response.body
  const headers = { "Cache-Control": "no-store" }
  if (tokenOnly) return { ...response, body: token, headers }

  return {
    ...success200OK,
    body: { id },
    headers: {
      ...headers,
      "Set-Cookie": issueSessionCookie(token, event.rawUrl),
    },
  }
}
