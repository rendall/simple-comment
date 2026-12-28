import {
  addHeaders,
  getAllowOriginHeaders,
  getCookieWriteError,
  getUserId,
  type NetlifyRequest,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import { getBackendEnv } from "../lib/env"
import {
  error400BadRequest,
  error404NotFound,
  error405MethodNotAllowed,
  error500InternalServerError,
  success200OK,
} from "../lib/messages"
import { MongodbService } from "../lib/MongodbService"

const { dbConnectionString, databaseName } = getBackendEnv()
const service = new MongodbService(dbConnectionString, databaseName)

// Keep the candidate origin out of request URLs. The POST is read-only.
export const handler = async (event: NetlifyRequest) => {
  const headers = {
    "Cache-Control": "private, no-store",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    ...getAllowOriginHeaders(event),
  }
  if (!/^\/(?:[^/]+\/){0,2}website-access$/.test(event.path))
    return addHeaders(error404NotFound, headers)
  if (event.httpMethod === "OPTIONS") return addHeaders(success200OK, headers)
  if (event.httpMethod !== "POST")
    return addHeaders(error405MethodNotAllowed, headers)

  const caller = toDefinedHeaders(event.headers)
  const blocked = getCookieWriteError(event, caller)
  if (blocked) return addHeaders(blocked, headers)
  if (!event.body || event.isBase64Encoded)
    return addHeaders(error400BadRequest, headers)
  try {
    const result = await service.websiteAccessPOST(
      event.body,
      getUserId(event, caller) ?? undefined,
      event.rawUrl
    )
    return addHeaders(result, headers)
  } catch {
    return addHeaders(error500InternalServerError, headers)
  }
}
