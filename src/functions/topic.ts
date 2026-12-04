import type { NetlifyRequest } from "../lib/backend-utilities"
import {
  addHeaders,
  getAllowedOrigins,
  getCookieWriteError,
  getAllowOriginHeaders,
  getHeaderValue,
  getNewTopicInfo,
  getTargetId,
  getUpdateTopicInfo,
  getUserId,
  isDefined,
  toApiError,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import type {
  Discussion,
  Error,
  Success,
  Topic,
  TopicId,
} from "../lib/simple-comment-types"
import {
  error400BadRequest,
  error500InternalServerError,
  error404TopicNotFound,
  error405MethodNotAllowed,
  success200OK,
} from "./../lib/messages"
import { MongodbService } from "../lib/MongodbService"
import { getBackendEnv } from "../lib/env"

const { dbConnectionString, databaseName } = getBackendEnv()

const service: MongodbService = new MongodbService(
  dbConnectionString,
  databaseName
)

const getAllowHeaders = (event: NetlifyRequest) => {
  const allowHeaders = {
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Cookie,Authorization",
  }
  const eventHeaders = toDefinedHeaders(event.headers)
  const allowedOriginHeaders = getAllowOriginHeaders(
    eventHeaders,
    getAllowedOrigins()
  )
  const headers = { ...allowHeaders, ...allowedOriginHeaders }
  return headers
}

export const handler = async (event: NetlifyRequest) => {
  const dirs = event.path.split("/")
  const isValidPath = dirs.length <= 5
  const headers = {
    ...getAllowHeaders(event),
    ...(event.httpMethod === "GET" && { "Cache-Control": "private, no-store" }),
  }

  if (!isValidPath)
    return addHeaders(
      { ...error404TopicNotFound, body: `${event.path} is not valid` },
      headers
    )

  const eventHeaders = toDefinedHeaders(event.headers)
  const blocked = getCookieWriteError(event, eventHeaders)
  if (blocked) return addHeaders(blocked, headers)
  const authUserId = getUserId(event, eventHeaders) ?? undefined
  const targetId = getTargetId(event.path, "topic") as TopicId

  const handleMethod = (
    method: NetlifyRequest["httpMethod"]
  ): Promise<Success<Discussion> | Success<Topic[]> | Error> => {
    switch (method) {
      case "GET":
        if (targetId) return service.topicGET(targetId, authUserId)
        else return service.topicListGET(authUserId)
      case "POST": {
        if (targetId)
          return new Promise<Error>(resolve =>
            resolve({
              ...error404TopicNotFound,
              body: `${event.path} is not valid`,
            })
          )
        if (isDefined(event.body)) {
          const referer = getHeaderValue(eventHeaders, "Referer")
          const newTopic = { ...getNewTopicInfo(event.body), referer }
          return service.topicPOST(newTopic, authUserId)
        } else return new Promise<Error>(resolve => resolve(error400BadRequest))
      }
      case "PUT":
        if (isDefined(event.body))
          return service.topicPUT(
            targetId,
            getUpdateTopicInfo(event.body),
            authUserId
          )
        else return new Promise<Error>(resolve => resolve(error400BadRequest))
      case "DELETE":
        return service.topicDELETE(targetId, authUserId)
      case "OPTIONS":
        return new Promise<Success>(resolve =>
          resolve({ ...success200OK, headers })
        )
      default:
        return new Promise<Error>(resolve => resolve(error405MethodNotAllowed))
    }
  }

  try {
    const ret = await handleMethod(event.httpMethod)
    const response = addHeaders(ret, headers)
    return response
  } catch (error) {
    const retError = addHeaders(
      toApiError(error, error500InternalServerError),
      headers
    )
    return retError
  }
}
