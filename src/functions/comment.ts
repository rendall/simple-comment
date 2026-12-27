import type { HeldPage } from "../lib/held-comments"
import { parseHeldQuery } from "../lib/held-query"
import type { NetlifyRequest } from "../lib/backend-utilities"
import type { Success, Error, Comment } from "../lib/simple-comment-types"
import { MongodbService } from "../lib/MongodbService"
import { getNotificationService } from "../lib/getNotificationService"
import {
  error400BadRequest,
  error500InternalServerError,
  error405MethodNotAllowed,
  success200OK,
} from "./../lib/messages"
import {
  addHeaders,
  getCookieWriteError,
  getAllowOriginHeaders,
  getDiscussionRoute,
  getUserId,
  isDefined,
  toApiError,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import { getBackendEnv } from "../lib/env"

const { dbConnectionString, databaseName } = getBackendEnv()

const service: MongodbService = new MongodbService(
  dbConnectionString,
  databaseName,
  getNotificationService()
)

const getAllowHeaders = (event: NetlifyRequest) => ({
  "Access-Control-Allow-Methods": "POST,GET,OPTIONS,PUT,DELETE",
  ...getAllowOriginHeaders(event),
})

export const handler = async (event: NetlifyRequest) => {
  const headers = {
    ...getAllowHeaders(event),
    ...(event.httpMethod === "GET" && { "Cache-Control": "private, no-store" }),
  }

  const eventHeaders = toDefinedHeaders(event.headers)
  const blocked = getCookieWriteError(event, eventHeaders)
  if (blocked) return addHeaders(blocked, headers)
  const authUserId = getUserId(event, eventHeaders) ?? undefined

  const handleMethod = async (
    method: NetlifyRequest["httpMethod"]
  ): Promise<Success<Comment> | Success<HeldPage> | Error> => {
    const { id: targetId, action } = getDiscussionRoute(event.path, "comment")
    if (!targetId && method !== "GET" && method !== "OPTIONS")
      return error405MethodNotAllowed
    if (action && method !== "OPTIONS") {
      if (method !== "POST") return error405MethodNotAllowed
      if (!targetId || !isDefined(event.body)) return error400BadRequest
      return action === "hold"
        ? service.commentHOLD(targetId, event.body, authUserId)
        : service.commentAPPROVE(targetId, event.body, authUserId)
    }
    switch (method) {
      case "GET": {
        if (targetId) return service.commentGET(targetId, authUserId)
        const query = parseHeldQuery(event)
        if (!query) return error400BadRequest
        return service.commentListGET(query, authUserId)
      }
      case "POST":
        if (isDefined(event.body))
          return service.commentPOST(targetId, event.body, authUserId)
        else return new Promise<Error>(resolve => resolve(error400BadRequest))
      case "PUT":
        if (isDefined(event.body))
          return service.commentPUT(targetId, event.body, authUserId)
        else return new Promise<Error>(resolve => resolve(error400BadRequest))
      case "DELETE":
        return service.commentDELETE(
          targetId,
          authUserId,
          event.body ?? undefined
        )
      case "OPTIONS":
        return new Promise<Success>(resolve =>
          resolve({ ...success200OK, headers })
        )
      default:
        return new Promise<Error>(resolve => resolve(error405MethodNotAllowed))
    }
  }

  try {
    const response = await handleMethod(event.httpMethod)
    return addHeaders(response, headers)
  } catch (error) {
    return addHeaders(toApiError(error, error500InternalServerError), headers)
  }
}
