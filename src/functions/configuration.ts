import {
  addHeaders,
  effectiveAllowedOrigins,
  getUserId,
  permitsPrivateRead,
  privateReadHeaders,
  toApiError,
  toDefinedHeaders,
  type NetlifyRequest,
} from "../lib/backend-utilities"
import { getBackendEnv } from "../lib/env"
import { parseFields } from "../lib/fields"
import {
  error401UserNotAuthenticated,
  error403Forbidden,
  error404NotFound,
  error405MethodNotAllowed,
  error500InternalServerError,
} from "../lib/messages"
import { MongodbService } from "../lib/MongodbService"

const { dbConnectionString, databaseName, allowConfigurationRead } =
  getBackendEnv()
const service = new MongodbService(dbConnectionString, databaseName)

export const handler = async (event: NetlifyRequest) => {
  const reply = (result: Parameters<typeof addHeaders>[0]) =>
    addHeaders(result, privateReadHeaders)
  const segments = event.path.split("/")
  if (
    segments[0] !== "" ||
    segments.length > 4 ||
    segments.slice(1).includes("") ||
    segments.indexOf("configuration") !== segments.length - 1
  )
    return reply(error404NotFound)
  if (event.httpMethod !== "GET") return reply(error405MethodNotAllowed)
  try {
    const headers = toDefinedHeaders(event.headers)
    const user = getUserId(event, headers)
    if (!user) return reply(error401UserNotAuthenticated)
    if (!permitsPrivateRead(event, headers)) return reply(error403Forbidden)
    const denied = await service.ownerReadError(user)
    if (denied) return reply(denied)
    if (!allowConfigurationRead)
      return reply({
        statusCode: 403,
        body: { code: "configuration_read_disabled" },
      })

    const fields = parseFields(event, ["allowedOrigins"])
    const body: { allowedOrigins?: string[] } = {}
    if (!fields || fields.includes("allowedOrigins"))
      body.allowedOrigins = effectiveAllowedOrigins(event)
    return reply({ statusCode: 200, body })
  } catch (error) {
    return reply(toApiError(error, error500InternalServerError))
  }
}
