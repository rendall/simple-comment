import {
  addHeaders,
  connectionOrigins,
  getUserId,
  toApiError,
  toDefinedHeaders,
  type NetlifyRequest,
} from "../lib/backend-utilities"
import { parseTopicQuery } from "../lib/topic-query"
import { pageSelection } from "../lib/connections"
import { getBackendEnv } from "../lib/env"
import {
  error404NotFound,
  error405MethodNotAllowed,
  error500InternalServerError,
} from "../lib/messages"
import { MongodbService } from "../lib/MongodbService"

const { dbConnectionString, databaseName } = getBackendEnv()
const service = new MongodbService(dbConnectionString, databaseName)

// Do not grant the publisher origins credentialed browser access to the
// owner's private panel. Only the widget read has a cross-origin contract.
const headers = { "Cache-Control": "private, no-store" }
export const handler = async (event: NetlifyRequest) => {
  if (!event.path.endsWith("/connection"))
    return addHeaders(error404NotFound, headers)
  if (event.httpMethod !== "GET")
    return addHeaders(error405MethodNotAllowed, headers)
  try {
    const user = getUserId(event, toDefinedHeaders(event.headers)) ?? undefined
    const response = await service.connectionGET(
      user,
      connectionOrigins(event),
      event.queryStringParameters?.view === "summary"
        ? parseTopicQuery(event)
        : pageSelection(event)
    )
    return addHeaders(response, headers)
  } catch (error) {
    return addHeaders(toApiError(error, error500InternalServerError), headers)
  }
}
