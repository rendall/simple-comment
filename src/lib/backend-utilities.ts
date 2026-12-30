/** Server-side utilities.  Using any of these in the front end will lead to darkness and despair. */
import type { APIGatewayEvent } from "aws-lambda"
import crypto from "crypto"
import { parse as parseDomain } from "tldts"
import * as jwt from "jsonwebtoken"
import * as picomatch from "picomatch"
import type {
  AdminSafeUser,
  Comment,
  DeletedComment,
  Discussion,
  Email,
  Error,
  Headers,
  NewUser,
  NewTopic,
  PublicSafeUser,
  Success,
  TokenClaim,
  UpdateUser,
  User,
  UserId,
  ValidationResult,
} from "./simple-comment-types"
import { Privilege } from "./simple-comment-types"
import urlNormalizer from "normalize-url"
import {
  isGuestId,
  joinValidations,
  validateDisplayName,
  validateEmail,
  validateRegisteredHandle,
  validateUserId,
} from "./shared-utilities"
import { getBackendEnv } from "./env"
import { pageTitle, webpageOrigin, type Webpage } from "./webpage"
import { isDiscussionId } from "./discussion-id"
import {
  error400BadRequest,
  error404NotFound,
  error403ForbiddenToModify,
  error403UntrustedOrigin,
} from "./messages"
import { SESSION_COOKIE_NAME } from "./session-cookie"

const { allowOrigin, jwtSecret, moderatorId, topicCreationAllowedPages } =
  getBackendEnv()

export type NetlifyRequest = APIGatewayEvent & { rawUrl?: string }

export const REALM = "Access to restricted resources"
const AUTHORIZATION_HEADER = "Authorization"
const BEARER_SCHEME = "Bearer"
const BASIC_SCHEME = "Basic"

export const isDefined = <T>(x: T | undefined | null): x is T =>
  x !== undefined && x !== null

const dateToString = (d = new Date()) =>
  (d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate()).toString(36)
const generateAlpha = (length = 12) =>
  generateString("abcdefghijklmnopqrstuvwxyz", length)
const generateNumeric = (length = 12) => generateString("0123456789", length)
const generateString = (alpha: string, length = 12, id = ""): string =>
  length <= 0
    ? id
    : generateString(
        alpha,
        length - 1,
        id + alpha.charAt(crypto.randomInt(alpha.length))
      )
const FULL_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

/** Creates an id specifically for a guest */
export const generateGuestId = () =>
  `guest-${generateAlpha(2)}${generateNumeric(3)}-${dateToString()}`

/** Independent permanent ID for any root, comment or reply. */
export const generateCommentId = () =>
  crypto.randomBytes(12).toString("base64url")

export const generateGuestChallenge = () => generateString(FULL_CHARS, 3)

/**
 * These are user properties that are unsafe to return to admins
 */
export const adminUnsafeUserProperties: (keyof User)[] = ["hash", "_id"]

/**
 * These are user properties that are unsafe to return to ordinary users and the public
 */
export const publicUnsafeUserProperties: (keyof User)[] = [
  ...adminUnsafeUserProperties,
  "email",
  "isVerified",
]

/**
 * These are user properties that only admins can modify on users
 */
export const adminOnlyModifiableUserProperties: (keyof User)[] = ["isVerified"]

export const hasReadOnlyUserRole = (user: object) =>
  ["privilege", "isModerator", "isAdmin", "isOwner"].some(key => key in user)

/**
 * Return a user object that is clean and secure
 */
const getEffectivePrivilege = (
  user?: Pick<User, "id" | "privilege"> | null
) => {
  if (user?.id === moderatorId) return Privilege.Owner
  if (!user || !("privilege" in user)) return Privilege.User

  switch (user.privilege) {
    case Privilege.User:
    case Privilege.Moderator:
    case Privilege.Admin:
      return user.privilege
    default:
      throw new globalThis.Error("Invalid stored user privilege")
  }
}

export const getUserRole = (user?: Pick<User, "id" | "privilege"> | null) => {
  const privilege = getEffectivePrivilege(user)
  return {
    privilege,
    isModerator: privilege >= Privilege.Moderator,
    isAdmin: privilege >= Privilege.Admin,
    isOwner: privilege === Privilege.Owner,
  }
}

export const toSafeUser = (
  user: User,
  isAdmin: boolean = false
): PublicSafeUser | AdminSafeUser =>
  isAdmin ? toAdminSafeUser(user) : toPublicSafeUser(user)
export const toPublicSafeUser = (user: User) =>
  user ? { id: user.id, name: user.name, ...getUserRole(user) } : user
export const toAdminSafeUser = (user: User) =>
  user
    ? {
        ...narrowType<AdminSafeUser>(user, [
          "id",
          "name",
          "email",
          "isVerified",
          "challenge",
        ]),
        ...getUserRole(user),
      }
    : user

export const isEmail = (x: string | Email): x is Email =>
  /\S+@\S+\.\S+/.test(x.trim())

export const isComment = (target: Comment | Discussion): target is Comment =>
  isDefined(target) && "parentId" in target

export const isDeleted = (target: Comment | Discussion) =>
  isDefined(target) && "dateDeleted" in target

export const isDeletedComment = (
  target: Comment | Discussion
): target is DeletedComment => isComment(target) && isDeleted(target)

export const isUser = (x: unknown): x is User =>
  !!x && typeof x === "object" && "id" in x && "name" in x && "email" in x

export const isAdminSafeUser = (user: Partial<User>): user is AdminSafeUser =>
  (Object.keys(user) as (keyof User)[]).every(
    key => !adminOnlyModifiableUserProperties.includes(key)
  )
export const isPublicSafeUser = (user: Partial<User>): user is PublicSafeUser =>
  (Object.keys(user) as (keyof User)[]).every(
    key => !publicUnsafeUserProperties.includes(key)
  )

export const toDefinedHeaders = (headers: {
  [header: string]: string | undefined
}): Headers =>
  Object.keys(headers).reduce((filteredHeaders, key) => {
    const value = headers[key]
    if (value !== undefined) {
      return { ...filteredHeaders, [key]: value }
    }
    return filteredHeaders
  }, {})

const hasHeader = (headers: Headers, header: string) =>
  Object.keys(headers).some(
    h => h.toLowerCase() === header.toLowerCase() && headers[h] !== undefined
  )

const getHeader = (headers: Headers, header: string) =>
  Object.keys(headers).find(h => h.toLowerCase() === header.toLowerCase())

export const getHeaderValue = (
  headers: Headers,
  header: string
): string | undefined => {
  const headerField = getHeader(headers, header)
  if (isDefined(headerField)) return headers[headerField]
  else return undefined
}

export const addHeaders = (
  res: {
    statusCode: number
    body?: unknown
    headers?: Record<string, string>
  },
  headers: Headers
) => {
  const merged: Headers = { ...res.headers, ...headers }
  if (headers.Vary && res.headers) {
    const fields = new Map<string, string>()
    for (const source of [res.headers, headers]) {
      for (const [name, value] of Object.entries(source)) {
        if (name.toLowerCase() !== "vary") continue
        delete merged[name]
        for (const token of value.split(",").map(field => field.trim())) {
          const key = token.toLowerCase()
          if (key && !fields.has(key)) fields.set(key, token)
        }
      }
    }
    merged.Vary = fields.has("*") ? "*" : [...fields.values()].join(", ")
  }
  if (!res.body) return { ...res, headers: merged }
  const isJSON = typeof res.body === "object"
  merged["Content-Type"] = isJSON ? "application/json" : "text/plain"
  return {
    ...res,
    headers: merged,
    body: isJSON ? JSON.stringify(res.body) : res.body,
  }
}

export const getAllowedOrigins = () =>
  allowOrigin
    .split(",")
    .map(origin => origin.trim())
    .filter(origin => origin.length > 0)

const dnsLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

// Require a serialized origin. URL alone also accepts paths, credentials and rewrites.
const parseOrigin = (value: string) => {
  try {
    const url = new URL(value)
    if (
      !/^https?:$/.test(url.protocol) ||
      url.origin !== value ||
      url.port === "0"
    )
      return
    const name = url.hostname.replace(/\.$/, "")
    if (
      name.length > 253 ||
      (!name.startsWith("[") &&
        !name.split(".").every(label => dnsLabel.test(label)))
    )
      return
    return url
  } catch {
    return undefined
  }
}

const matchesOrigin = (url: URL, entries: string[]) => {
  if (entries.includes(url.origin)) return true
  const dot = url.hostname.indexOf(".")
  if (dot < 1 || url.hostname.endsWith(".")) return false
  const label = url.hostname.slice(0, dot)
  const parent = url.hostname.slice(dot + 1)
  // Compare the entire literal tail, including the port, before consulting suffix data.
  const tail = url.host.slice(dot)
  const start = url.protocol + "//*"
  const matches = entries.some(entry => {
    if (!entry.startsWith(start) || !entry.endsWith(tail)) return false
    const ending = entry.slice(start.length, -tail.length)
    return (
      ending === "" ||
      (ending.startsWith("--") &&
        dnsLabel.test(ending.slice(2)) &&
        label.endsWith(ending) &&
        dnsLabel.test(label.slice(0, -ending.length)))
    )
  })
  if (!matches) return false
  const base = parseDomain(parent, { allowPrivateDomains: true })
  const candidate = parseDomain(url.hostname, { allowPrivateDomains: true })
  return Boolean(
    base.isIcann &&
    candidate.isIcann &&
    base.domain &&
    base.domain === candidate.domain
  )
}

export const matchesTrustedOrigin = (origin: string, entries: string[]) => {
  const url = parseOrigin(origin)
  return !!url && matchesOrigin(url, entries)
}

/** Normalize a url for allowedReferer test
 * - strips hash and query parameters
 * - strips protocol (https)
 * - removes directory index (/index.[a-z]+$/)
 */
export const normalizeUrl = (url: string) =>
  urlNormalizer(url, {
    stripHash: true,
    stripProtocol: true,
    removeQueryParameters: true,
    removeDirectoryIndex: true,
  })

export const normalizeAllowedOrigin = (allowedOriginPattern: string) =>
  normalizeUrl(allowedOriginPattern.trim())

/**
 * Return true if `url` matches any of the patterns in `allowedPatterns`
 * Strips any trailing '/' from the referring url
 *
 * Matches using the picomatch library
 * @see https://github.com/micromatch/picomatch#ismatch
 *
 * @param {string} url
 * @param {string[]} allowedPatterns
 * @returns {boolean}
 */
export const isAllowedReferer = (url: string, allowedPatterns: string[]) =>
  picomatch.isMatch(
    normalizeUrl(url),
    [
      ...allowedPatterns.map(pattern => pattern.trim()),
      ...allowedPatterns.map(normalizeAllowedOrigin),
    ].filter(pattern => pattern.length > 0)
  )

// A browser may reduce a nested URL to its origin. Never infer a path from "/".
export const isTopicPageAllowed = (
  referer: string | undefined,
  pages: string | undefined
) => {
  if (pages === undefined) return true
  if (!referer) return false
  try {
    const patterns = pages.split(",").map(entry => entry.trim())
    for (const pattern of patterns) {
      if (!pattern || pattern.startsWith("!") || /\s/.test(pattern))
        return false
      picomatch.makeRe(pattern, { strictBrackets: true })
      normalizeAllowedOrigin(pattern)
    }
    const root = new URL(referer).pathname === "/"
    const eligible = root
      ? patterns.filter(
          pattern => !pattern.replace(/^https?:\/\//i, "").includes("/")
        )
      : patterns
    return isAllowedReferer(referer, eligible)
  } catch {
    // Invalid configuration must never disable the restriction.
    return false
  }
}

// A public CORS grant never authorizes credentials or request provenance.
export const getAllowOriginHeaders = (
  event: Pick<NetlifyRequest, "headers"> &
    Partial<Pick<NetlifyRequest, "multiValueHeaders">>,
  allowedOrigins = getAllowedOrigins()
): Headers => {
  const origin = readProvenanceHeader(
    toDefinedHeaders(event.headers),
    event.multiValueHeaders,
    "origin"
  )
  const url = origin && parseOrigin(origin)
  if (!url) return { Vary: "Origin" }
  if (matchesOrigin(url, allowedOrigins))
    return {
      "Access-Control-Allow-Origin": url.origin,
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    }
  return allowedOrigins.includes("*")
    ? { "Access-Control-Allow-Origin": "*", Vary: "Origin" }
    : { Vary: "Origin" }
}

const parseAuthHeaderValue = (
  authHeaderValue?: string,
  spaceIndex?: number
): { scheme: string; credentials: string } | undefined =>
  isDefined(authHeaderValue)
    ? spaceIndex === undefined
      ? parseAuthHeaderValue(authHeaderValue, authHeaderValue.indexOf(" "))
      : {
          scheme: authHeaderValue.slice(0, spaceIndex),
          credentials: authHeaderValue.slice(spaceIndex + 1),
        }
    : undefined

/** nowPlusMinutes returns the numericDate `minutes` from now */
export const nowPlusMinutes = (minutes: number): number =>
  new Date(new Date().valueOf() + minutes * 60 * 1000).valueOf()

export const getAuthHeaderValue = (headers: Headers): string | undefined =>
  getHeaderValue(headers, AUTHORIZATION_HEADER)

export const getAuthCredentials = (authHeaderValue?: string) =>
  parseAuthHeaderValue(authHeaderValue)?.credentials

export const hasBasicScheme = (
  headers: Headers,
  parse?: { scheme: string; credentials: string }
): boolean =>
  parse === undefined
    ? hasHeader(headers, AUTHORIZATION_HEADER)
      ? hasBasicScheme(
          headers,
          parseAuthHeaderValue(getHeaderValue(headers, AUTHORIZATION_HEADER))
        )
      : false
    : parse.scheme.toLowerCase() === BASIC_SCHEME.toLowerCase()

type CookieRequest = Pick<NetlifyRequest, "headers"> &
  Partial<Pick<NetlifyRequest, "multiValueHeaders">>

/** An absent cookie returns undefined. An unusable active cookie returns null. */
export const getCookieToken = ({
  headers,
  multiValueHeaders,
}: CookieRequest): string | null | undefined => {
  const multipleValues = Object.entries(multiValueHeaders ?? {}).flatMap(
    ([key, values]) => (key.toLowerCase() === "cookie" ? (values ?? []) : [])
  )
  // The single-value map can mirror one of the multi-value Cookie fields.
  const cookieValues =
    multipleValues.length > 0
      ? multipleValues
      : Object.entries(headers).flatMap(([key, value]) =>
          key.toLowerCase() === "cookie" && value !== undefined ? [value] : []
        )

  let token: string | null | undefined
  for (const value of cookieValues) {
    for (const pair of value.split(";")) {
      const separator = pair.indexOf("=")
      const name = separator < 0 ? pair : pair.slice(0, separator)
      if (name.trim() !== SESSION_COOKIE_NAME) continue
      if (token !== undefined) return null
      token = separator < 0 ? null : pair.slice(separator + 1).trim() || null
    }
  }
  return token
}

export const hasTokenCookie = (event: CookieRequest) =>
  getCookieToken(event) !== undefined

/** Checks the Authorization header for "Bearer" + token and returns true if found, false otherwise */
export const hasBearerScheme = (
  headers: Headers,
  parse?: { scheme: string; credentials: string }
): boolean =>
  parse === undefined
    ? hasHeader(headers, AUTHORIZATION_HEADER)
      ? hasBearerScheme(
          headers,
          parseAuthHeaderValue(getHeaderValue(headers, AUTHORIZATION_HEADER))
        )
      : false
    : parse.scheme.toLowerCase() === BEARER_SCHEME.toLowerCase()

/** decodeAuthHeader expects a string of the form `Basic someBase64String==` and returns its plaintext decode */
const decodeAuthHeader = (authHeaderValue: string) =>
  Buffer.from(authHeaderValue.slice(6), "base64").toString()

/** parseAuthHeader expects a string of the form `user:password` and returns an object of the form {user, password} Will fail if the : character is in the user name */
const parseAuthHeader = (
  plainText: string,
  colonIndex?: number
): { user: string; password: string } =>
  colonIndex === undefined
    ? parseAuthHeader(plainText, plainText.indexOf(":"))
    : {
        user: plainText.slice(0, colonIndex),
        password: plainText.slice(colonIndex + 1),
      }

export const getUserIdPassword = (eventHeaders: Headers) =>
  parseAuthHeader(decodeAuthHeader(getAuthHeaderValue(eventHeaders) as string))

export const isTokenClaim = (claim: unknown): claim is TokenClaim =>
  typeof claim === "object" &&
  claim !== null &&
  "user" in claim &&
  typeof claim.user === "string" &&
  claim.user.length > 0 &&
  "exp" in claim &&
  typeof claim.exp === "number" &&
  Number.isFinite(claim.exp)

export const getTokenClaim = (
  event: CookieRequest,
  headers: Headers
): TokenClaim | null => {
  const cookieToken = getCookieToken(event)
  const token =
    cookieToken === undefined && hasBearerScheme(headers)
      ? getAuthCredentials(getAuthHeaderValue(headers))
      : cookieToken

  if (!isDefined(token)) return null

  const claim = jwt.verify(token, jwtSecret)

  if (!isTokenClaim(claim)) return null

  // claim.exp comes in seconds, Date().valueOf() comes in milliseconds
  // so multiply claim.exp by 1000
  const isExpired = claim.exp * 1000 <= new Date().valueOf()

  if (isExpired)
    throw new jwt.TokenExpiredError("jwt_expired", new Date(claim.exp * 1000))
  else return claim
}

export const getUserId = (
  event: CookieRequest,
  headers: Headers
): UserId | null => {
  try {
    const claim = getTokenClaim(event, headers)
    if (claim) return claim.user
    else return null
  } catch (error) {
    console.error(error)
    return null
  }
}

const httpOrigin = (value?: string) => {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (url.protocol === "http:" || url.protocol === "https:") return url.origin
  } catch {
    return undefined
  }
}

const refererOrigin = (value: string) => {
  // Commas are valid in paths and queries. Reject an apparent second URL
  // even when a proxy joins two Referer values without a space.
  if (/[\\\s#]/.test(value) || /,https?:\/\//i.test(value)) return undefined
  const authority = /^https?:\/\/[^/?]+/.exec(value)?.[0]
  return authority && parseOrigin(authority)?.origin
}

type ProvenanceRequest = Pick<NetlifyRequest, "rawUrl"> &
  Partial<Pick<NetlifyRequest, "multiValueHeaders">>

const readProvenanceHeader = (
  headers: Headers,
  multiValueHeaders: NetlifyRequest["multiValueHeaders"] | undefined,
  name: string
): string | null | undefined => {
  const singleValues = Object.entries(headers).flatMap(([key, value]) =>
    key.toLowerCase() === name ? [value] : []
  )
  const multipleValues = Object.entries(multiValueHeaders ?? {}).flatMap(
    ([key, values]) => (key.toLowerCase() === name ? (values ?? []) : [])
  )
  const [single] = singleValues
  const [multiple] = multipleValues

  // Netlify can represent one header in both maps. Reject repeated headers
  // and disagreeing representations.
  if (
    singleValues.length > 1 ||
    multipleValues.length > 1 ||
    (single !== undefined && multiple !== undefined && single !== multiple)
  )
    return null

  return single ?? multiple
}

export const getRequestProvenance = (
  event: ProvenanceRequest,
  headers: Headers
): "trusted" | "absent" | "untrusted" => {
  const { multiValueHeaders } = event
  const origin = readProvenanceHeader(headers, multiValueHeaders, "origin")
  if (origin === null || (origin !== undefined && !parseOrigin(origin)))
    return "untrusted"

  // This browser header also works when a local reverse proxy changes the host.
  const fetchSite = readProvenanceHeader(
    headers,
    multiValueHeaders,
    "sec-fetch-site"
  )
  if (fetchSite === "same-origin") return "trusted"

  const referer = readProvenanceHeader(headers, multiValueHeaders, "referer")
  const source = origin ?? (referer && refererOrigin(referer))
  if (
    source &&
    (source === httpOrigin(event.rawUrl) ||
      matchesTrustedOrigin(source, getAllowedOrigins()))
  )
    return "trusted"

  return origin === undefined &&
    referer === undefined &&
    fetchSite === undefined
    ? "absent"
    : "untrusted"
}

// Distinguish an absent Referer (undefined) from conflicting evidence (null).
const consistentReferer = (event: ProvenanceRequest, headers: Headers) => {
  const referer = readProvenanceHeader(
    headers,
    event.multiValueHeaders,
    "referer"
  )
  if (referer === null) return null
  if (referer !== undefined) {
    const source = refererOrigin(referer)
    const origin = readProvenanceHeader(
      headers,
      event.multiValueHeaders,
      "origin"
    )
    if (!source || (origin && source !== origin)) return null
  }
  return referer
}

// Page evidence is relevant only to new topics. Other writes keep Origin precedence.
export const getTopicCreationSource = (
  event: ProvenanceRequest,
  headers: Headers
): "untrusted" | "restricted" | "allowed" => {
  if (getRequestProvenance(event, headers) !== "trusted") return "untrusted"
  const referer = consistentReferer(event, headers)
  if (referer === null) return "untrusted"
  return isTopicPageAllowed(referer, topicCreationAllowedPages)
    ? "allowed"
    : "restricted"
}

// A wildcard may describe a bounded host pattern, never a public CORS grant.
export const connectionOrigins = (event: ProvenanceRequest) => {
  const own = httpOrigin(event.rawUrl)
  const entries = getAllowedOrigins().filter(entry =>
    matchesTrustedOrigin(entry.replace("*", "example"), [entry])
  )
  return Array.from(new Set(own ? [own, ...entries] : entries))
}

export const getWebpageReport = (
  event: NetlifyRequest,
  headers: Headers
): Webpage | undefined => {
  const { body, multiValueHeaders } = event
  if (!body || body.length > 8192 || event.isBase64Encoded) return
  const origin = readProvenanceHeader(headers, multiValueHeaders, "origin")
  // Even same-site fetch metadata cannot substitute for an unambiguous Origin.
  // Referer page patterns limit creation only. Never use a report to create.
  if (
    !origin ||
    !matchesTrustedOrigin(origin, [
      httpOrigin(event.rawUrl) ?? "",
      ...getAllowedOrigins(),
    ]) ||
    consistentReferer(event, headers) === null
  )
    return
  try {
    const { url, title } = JSON.parse(body)
    if (typeof title === "string" && webpageOrigin(url) === origin)
      return { url, title: pageTitle(title.trim() || url) }
  } catch {
    // Invalid metadata must not interfere with an otherwise permitted read.
  }
}

export const getCookieWriteError = (
  event: Pick<NetlifyRequest, "httpMethod"> & ProvenanceRequest & CookieRequest,
  headers: Headers
): Error | undefined => {
  if (
    !["POST", "PUT", "PATCH", "DELETE"].includes(event.httpMethod) ||
    !hasTokenCookie(event)
  )
    return undefined

  return getRequestProvenance(event, headers) === "trusted"
    ? undefined
    : error403UntrustedOrigin
}

/**
 * return the path directory after endpoint or null if none
 * /dir1/endpoint/somestring/anotherstring returns somestring
 * /dir1/endpoint/somestring returns somestring
 * /dir1/endpoint returns null
 * /dir1/somestring/anotherstring returns null
 **/
export const getTargetId = (
  path: string,
  endpoint: string,
  dirs?: string[]
): string | null => {
  if (dirs === undefined) return getTargetId(path, endpoint, path.split("/"))

  if (dirs.length <= 1) return null // this means dirs[0] is endpoint or endpoint does not exist

  if (dirs[0] === endpoint) return dirs[1]

  return getTargetId(path, endpoint, dirs.splice(1))
}

// Match literal segments before decoding. An encoded slash is part of an
// identifier, never the separator before a moderation action.
export const getDiscussionRoute = (
  path: string,
  endpoint: "topic" | "comment"
) => {
  // Keep the existing prefix depth for deployments using a custom API base.
  const parts = path.split("/")
  const start = parts.findIndex(part => part === "topic" || part === "comment")
  if (
    parts[0] !== "" ||
    start < 1 ||
    start > 3 ||
    parts[start] !== endpoint ||
    parts.slice(1).includes("")
  )
    throw error404NotFound

  const [segment, action, ...extra] = parts.slice(start + 1)
  if (
    extra.length ||
    (action &&
      (endpoint !== "comment" || (action !== "hold" && action !== "approve")))
  )
    throw error404NotFound
  if (!segment) return { id: "", action: undefined }
  const id = decodeTopicField(segment)
  if (endpoint === "topic" ? !isDiscussionId(id) : /[/?#\\\p{Cc}]/u.test(id))
    throw error400BadRequest
  return { id, action }
}

const decodeTopicField = (field: string) => {
  try {
    return decodeURIComponent(field)
  } catch {
    throw error400BadRequest
  }
}

type GenericObj = { [key: string]: string | number | boolean | Date }

const decode = (x: string | undefined) =>
  x === undefined ? "" : decodeURIComponent(x)

export const parseQuery = (body: string): GenericObj =>
  body === ""
    ? {}
    : body
        .split("&")
        .map(i => i.split("=") as [string, string])
        .map(([key, value]: [string, string]) => [decode(key), decode(value)])
        .reduce((obj, [key, value]) => ({ ...obj, [key]: value }), {})

/** Remove keys from "obj"  that are not explicitly set in the keys parameter as a way to sanitize user input */
const narrowType = <T>(obj: GenericObj | User, keys: (keyof T)[]) =>
  Object.entries(obj).reduce(
    (narrowType, [key, value]) =>
      keys.includes(key as keyof T)
        ? { ...narrowType, [key]: value }
        : narrowType,
    {}
  ) as T

const parseUserQuery = (body: string) => {
  const input = parseQuery(body)
  if (hasReadOnlyUserRole(input)) throw error403ForbiddenToModify
  return input
}

export const getNewUserInfo = (body: string): NewUser =>
  narrowType<NewUser>(parseUserQuery(body), [
    "id",
    "email",
    "isVerified",
    "name",
    "password",
  ])

const updatedUserKeys: (keyof UpdateUser)[] = ["email", "isVerified", "name"]

export const toUpdatedUser = (obj: GenericObj) =>
  narrowType<UpdateUser>(obj, updatedUserKeys) as UpdateUser

export const getUpdatedUserInfo = (body: string): UpdateUser =>
  narrowType<UpdateUser>(parseUserQuery(body), [...updatedUserKeys, "password"])

const topicFields = (body: string) => {
  const fields = new Map<string, string>()
  for (const pair of body.split("&")) {
    const [key, value, extra] = pair.split("=")
    if (!key || value === undefined || extra !== undefined)
      throw error400BadRequest
    const name = decodeTopicField(key)
    if (fields.has(name) || name === "id") throw error400BadRequest
    fields.set(name, decodeTopicField(value))
  }
  const lock = fields.get("isLocked")
  if (lock !== undefined && lock !== "true" && lock !== "false")
    throw error400BadRequest
  return fields
}

export const getNewTopicInfo = (body: string): NewTopic =>
  toTopic(topicFields(body))

export const toTopic = (fields: Map<string, string>): NewTopic => {
  const discussionId = fields.get("discussionId")
  if (!isDiscussionId(discussionId)) throw error400BadRequest
  return {
    discussionId,
    title: fields.get("title") ?? "",
    isLocked: fields.get("isLocked") === "true",
  }
}

export const getUpdateTopicInfo = (body: string) => {
  const fields = topicFields(body)
  const title = fields.get("title")
  const lock = fields.get("isLocked")
  if (fields.has("discussionId") || (title === undefined && lock === undefined))
    throw error400BadRequest
  return {
    ...(title !== undefined && { title }),
    ...(lock !== undefined && { isLocked: lock === "true" }),
  }
}

export const isError = <T>(res: Success<T> | Error): res is Error =>
  res.statusCode >= 400

export const isApiError = (error: unknown): error is Error => {
  if (!isDefined(error) || typeof error !== "object") return false
  const maybeError = error as { statusCode?: unknown; body?: unknown }
  return (
    typeof maybeError.statusCode === "number" &&
    typeof maybeError.body === "string"
  )
}

export const toApiError = (error: unknown, fallback: Error): Error =>
  isApiError(error) ? error : fallback

export const toErrorBody = (error: unknown): string => {
  if (typeof error === "string") return error
  if (error instanceof globalThis.Error) return error.message
  try {
    const json = JSON.stringify(error)
    return json === undefined ? String(error) : json
  } catch {
    return String(error)
  }
}

export const isDiscussion = (c: Comment | Discussion): c is Discussion =>
  (c as Comment).parentId === undefined

export class HeaderList {
  private _headers: Headers
  constructor(headers?: Headers) {
    this._headers = headers ?? {}
  }
  add = (header: string, value: string) => {
    this._headers = { ...this._headers, ...{ [header]: value } }
  }
  get headers() {
    return this._headers
  }
}

// Have a very loose password policy and encourage password complexity on the frontend.
// Checking here only for length and common passwords
export const validatePassword = (password?: string): ValidationResult => {
  if (!password) return { isValid: false, reason: "Password is missing." }
  if (password !== password.trim())
    return {
      isValid: false,
      reason: "Passwords cannot contain leading or trailing spaces",
    }
  if (commonPasswords.includes(password))
    return { isValid: false, reason: `${password} is too easily guessed` }
  if (password.length < 7)
    return {
      isValid: false,
      reason: "Passwords must be longer than 6 characters",
    }
  //  bcrypt will only check the first 72 characters
  //  therefore we truncate using sha-512
  return { isValid: true }
}

export const validateGuestUser = (
  guest: { id: UserId; name: string; email: string },
  authId?: UserId,
  isAdmin = false
): ValidationResult => {
  if (!authId) return { isValid: false, reason: "Authorization ID is missing" }
  const authCheck: ValidationResult =
    isAdmin || guest.id === authId
      ? { isValid: true }
      : {
          isValid: false,
          reason: `Guest id '${guest.id}' does not match authorization id '${authId}'.`,
        }
  const idCheck = validateUserId(guest.id)
  const guestIdCheck: ValidationResult = isGuestId(guest.id)
    ? { isValid: true }
    : {
        isValid: false,
        reason: `Guest user id '${guest.id}' must be in guest id format.`,
      }
  const emailCheck = validateEmail(guest.email)
  const nameCheck = validateDisplayName(guest.name)
  const result = joinValidations([
    authCheck,
    idCheck,
    guestIdCheck,
    emailCheck,
    nameCheck,
  ])
  return result
}

export const validateUser = (
  user: User & { password?: string }
): ValidationResult => {
  // Note: If validation criteria changes, it is possible that current
  // users who do not match the new criteria would be stuck unable
  // to update their user information
  const idCheck = validateRegisteredHandle(user.id)
  const emailCheck = validateEmail(user.email)
  const nameCheck = validateDisplayName(user.name)
  const passwordCheck: ValidationResult = user.hash
    ? { isValid: true }
    : validatePassword(user.password)

  return joinValidations([idCheck, emailCheck, nameCheck, passwordCheck])
}

const commonPasswords = [
  "000000",
  "00000000",
  "101010",
  "10203",
  "102030",
  "1111",
  "111111",
  "1111111",
  "11111111",
  "1111111111",
  "112233",
  "11223344",
  "121212",
  "123",
  "123123",
  "123123123",
  "123321",
  "1234",
  "12341234",
  "12345",
  "123456",
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "123456789",
  "1234567890",
  "12345678910",
  "123456789a",
  "123456a",
  "123456b",
  "12345a",
  "1234qwer",
  "123654",
  "123abc",
  "123qwe",
  "131313",
  "142536",
  "147258",
  "147258369",
  "159357",
  "159753",
  "1q2w3e",
  "1q2w3e4r",
  "1q2w3e4r5t",
  "1qaz2wsx",
  "20100728",
  "222222",
  "25251325",
  "333333",
  "456789",
  "5201314",
  "555555",
  "654321",
  "6655321",
  "666666",
  "686584",
  "777777",
  "7777777",
  "789456",
  "789456123",
  "888888",
  "88888888",
  "987654",
  "987654321",
  "987654321",
  "999999",
  "Bangbang123",
  "Million2",
  "Sample123",
  "a12345",
  "a123456",
  "a123456789",
  "a801016",
  "aaaaaa",
  "aaron431",
  "abc123",
  "abcd1234",
  "alexander",
  "amanda",
  "andrea",
  "andrew",
  "angel1",
  "anhyeuem",
  "anthony",
  "asd123",
  "asdasd",
  "asdf1234",
  "asdfgh",
  "asdfghjkl",
  "ashley",
  "azerty",
  "b123456",
  "babygirl1",
  "bailey",
  "baseball",
  "basketball",
  "batman",
  "blink182",
  "buster",
  "butterfly",
  "charlie",
  "chatbooks",
  "cheese",
  "chocolate",
  "computer",
  "cookie",
  "daniel",
  "default",
  "dragon",
  "evite",
  "family",
  "flower",
  "football",
  "football1",
  "fuckyou",
  "fuckyou1",
  "gabriel",
  "ginger",
  "hannah",
  "hello",
  "hello123",
  "hunter",
  "iloveu",
  "iloveyou",
  "iloveyou1",
  "jacket025",
  "jakcgt333",
  "jennifer",
  "jessica",
  "jesus1",
  "jobandtalent",
  "jordan",
  "jordan23",
  "joshua",
  "justin",
  "killer",
  "letmein",
  "lol123",
  "love",
  "love123",
  "lovely",
  "loveme",
  "madison",
  "maggie",
  "master",
  "matthew",
  "michael",
  "michael1",
  "michelle",
  "monkey",
  "myspace1",
  "naruto",
  "nicole",
  "ohmnamah23",
  "omgpop",
  "party",
  "password",
  "password1",
  "password123",
  "peanut",
  "pepper",
  "picture1",
  "pokemon",
  "princess",
  "princess1",
  "purple",
  "q1w2e3r4",
  "qazwsx",
  "qqww1122",
  "qwe123",
  "qwer1234",
  "qwer123456",
  "qwerty",
  "qwerty1",
  "qwertyuiop",
  "robert",
  "samantha",
  "samsung",
  "senha",
  "shadow",
  "soccer",
  "starwars",
  "summer",
  "sunshine",
  "superman",
  "taylor",
  "tigger",
  "trustno1",
  "unknown",
  "welcome",
  "whatever",
  "x4ivygA51F",
  "yugioh",
  "zing",
  "zxcvbnm",
]
