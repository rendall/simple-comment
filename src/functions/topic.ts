import type { NetlifyRequest } from "../lib/backend-utilities"
import {
  addHeaders,
  getCookieWriteError,
  getAllowOriginHeaders,
  getTopicCreationSource,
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
import { parseTopicQuery, type TopicPage } from "../lib/topic-query"

const { dbConnectionString, databaseName } = getBackendEnv()

const service: MongodbService = new MongodbService(
  dbConnectionString,
  databaseName
)

const getAllowHeaders = (event: NetlifyRequest) => ({
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Cookie,Authorization",
  ...getAllowOriginHeaders(event),
})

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
  ): Promise<
    Success | Success<Discussion> | Success<Topic[] | TopicPage> | Error
  > => {
    switch (method) {
      case "GET": {
        if (targetId) return service.topicGET(targetId, authUserId)
        const query = parseTopicQuery(event)
        return query
          ? service.topicPageGET(query, authUserId)
          : service.topicListGET(authUserId)
      }
      case "POST": {
        if (targetId)
          return new Promise<Error>(resolve =>
            resolve({
              ...error404TopicNotFound,
              body: `${event.path} is not valid`,
            })
          )
        if (!isDefined(event.body)) return Promise.resolve(error400BadRequest)
        const manual = event.queryStringParameters?.manual
        const values = event.multiValueQueryStringParameters?.manual
        if (
          (manual !== undefined && manual !== "true") ||
          (values && (values.length !== 1 || values[0] !== "true"))
        )
          return Promise.resolve(error400BadRequest)

        let topic: Topic
        try {
          topic = getNewTopicInfo(event.body)
        } catch (error) {
          if (error instanceof URIError)
            return Promise.resolve(error400BadRequest)
          throw error
        }
        return service.topicPOST(
          topic,
          authUserId,
          manual || values
            ? "manual"
            : getTopicCreationSource(event, eventHeaders)
        )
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
