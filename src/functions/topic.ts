import type { NetlifyRequest } from "../lib/backend-utilities"
import {
  addHeaders,
  permitsPrivateRead,
  privateReadHeaders,
  getCookieWriteError,
  getAllowOriginHeaders,
  getTopicCreationSource,
  getNewTopicInfo,
  getDiscussionRoute,
  getUpdateTopicInfo,
  getUserId,
  isDefined,
  toApiError,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import type { Error, Success, Topic } from "../lib/simple-comment-types"
import {
  error400BadRequest,
  error401UserNotAuthenticated,
  error403Forbidden,
  error500InternalServerError,
  error404TopicNotFound,
  error405MethodNotAllowed,
  success200OK,
} from "./../lib/messages"
import { MongodbService } from "../lib/MongodbService"
import { getBackendEnv } from "../lib/env"
import {
  parseTopicQuery,
  parseDetailFields,
  privateTopicQuery,
  type TopicPage,
  type TopicSummary,
  type SelectedDiscussion,
} from "../lib/topic-query"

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
  const isPrivate =
    (event.httpMethod === "GET" || event.httpMethod === "OPTIONS") &&
    privateTopicQuery(event)
  const headers = isPrivate
    ? privateReadHeaders
    : {
        ...getAllowHeaders(event),
        ...(event.httpMethod === "GET" && {
          "Cache-Control": "private, no-store",
        }),
      }

  const eventHeaders = toDefinedHeaders(event.headers)
  const blocked = getCookieWriteError(event, eventHeaders)
  if (blocked) return addHeaders(blocked, headers)
  const authUserId = getUserId(event, eventHeaders) ?? undefined

  if (isPrivate) {
    if (event.httpMethod !== "GET")
      return addHeaders(error405MethodNotAllowed, headers)
    if (!authUserId) return addHeaders(error401UserNotAuthenticated, headers)
    if (!permitsPrivateRead(event, eventHeaders))
      return addHeaders(error403Forbidden, headers)
  }

  const handleMethod = (
    method: NetlifyRequest["httpMethod"]
  ): Promise<
    | Success
    | Success<SelectedDiscussion>
    | Success<Topic[] | TopicPage<Partial<TopicSummary>>>
    | Error
  > => {
    const { id: targetId } = getDiscussionRoute(event.path, "topic")
    if (!targetId && (method === "PUT" || method === "DELETE"))
      return Promise.resolve(error405MethodNotAllowed)
    switch (method) {
      case "GET": {
        if (targetId)
          return service.topicGET(
            targetId,
            authUserId,
            parseDetailFields(event)
          )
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

        return service.topicPOST(
          getNewTopicInfo(event.body, manual || values ? undefined : event),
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
