import type { Handler, APIGatewayEvent } from "aws-lambda"
import {
  addHeaders,
  getAllowedOrigins,
  getAllowOriginHeaders,
  getAuthCredentials,
  getAuthHeaderValue,
  getCookieToken,
  hasBearerScheme,
  toApiError,
  toDefinedHeaders,
} from "../lib/backend-utilities"
import type { Success, TokenClaim, Error } from "../lib/simple-comment-types"
import {
  error500InternalServerError,
  error401UserNotAuthenticated,
  error404NotFound,
  error405MethodNotAllowed,
  success200OK,
} from "../lib/messages"
import { MongodbService } from "../lib/MongodbService"
import { getBackendEnv } from "../lib/env"

const { dbConnectionString, databaseName } = getBackendEnv()

const service: MongodbService = new MongodbService(
  dbConnectionString,
  databaseName
)

const getAllowHeaders = (event: APIGatewayEvent) => {
  const allowedHeaders = {
    "Access-Control-Allow-Methods": "GET,OPTIONS",
    "Access-Control-Allow-Credentials": "true",
  }
  const eventHeaders = toDefinedHeaders(event.headers)
  const allowedOriginHeaders = getAllowOriginHeaders(
    eventHeaders,
    getAllowedOrigins()
  )
  const headers = { ...allowedHeaders, ...allowedOriginHeaders }
  return headers
}

export const handler: Handler = async (event: APIGatewayEvent) => {
  const dirs = event.path.split("/")
  const isValidPath = dirs.length <= 5
  const headers = getAllowHeaders(event)

  if (!isValidPath)
    return addHeaders(
      { ...error404NotFound, body: `${event.path} is not valid` },
      headers
    )

  const eventHeaders = toDefinedHeaders(event.headers)

  const cookieToken = getCookieToken(eventHeaders)

  if (cookieToken === undefined && !hasBearerScheme(eventHeaders)) {
    return addHeaders(
      {
        ...error401UserNotAuthenticated,
        body: "No Cookie header 'simple-comment-token' value",
      },
      headers
    )
  }

  const handleMethod = (
    method: APIGatewayEvent["httpMethod"]
  ): Promise<Success<TokenClaim> | Success | Error> => {
    // This is going to throw an error. q.v. https://github.com/auth0/node-jsonwebtoken#errors--codes
    const token =
      cookieToken === undefined
        ? getAuthCredentials(getAuthHeaderValue(eventHeaders))
        : cookieToken

    switch (method) {
      case "GET":
        return service.verifyGET(token)
      case "OPTIONS":
        return new Promise<Success>(resolve => resolve({ ...success200OK }))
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
