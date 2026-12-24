import { getApiBase } from "./lib/api-base"
import { ApiNetworkError } from "./lib/public-error"
import { isResponseOk } from "./frontend-utilities"
import type {
  AdminSafeUser,
  AuthToken,
  Comment,
  CommentId,
  Discussion,
  GuestProfile,
  NewUser,
  PublicSafeUser,
  ServerResponse,
  ServerResponseError,
  TokenClaim,
  Topic,
  TopicId,
  User,
  UserId,
} from "./lib/simple-comment-types"

const trimDash = (slug: string) => slug.replace(/-+$/, "").replace(/^-+/, "")
const cleanSlug = (slug: string): string =>
  slug.match(/--/) ? cleanSlug(slug.replace(/--/g, "-")) : trimDash(slug)

/** Returns a slugified version of the given string */
export const toSlug = (x: string) => {
  const slug = x.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return cleanSlug(slug)
}

export const getSimpleCommentURL = () => getApiBase().url

/** Keep all API traffic on the destination selected by this entry point. */
export const apiRequest = (path: string, options?: RequestInit) => {
  const { url, automatic } = getApiBase()
  const init: RequestInit = { ...options, credentials: "include" }
  if (!automatic) return fetch(url + path, init)
  return fetch(url + path, { ...init, redirect: "error" }).catch(error => {
    // Browsers also report blocked redirects as ordinary network failures.
    if (error instanceof TypeError) throw new ApiNetworkError()
    throw error
  })
}

/** Register a guest and start its cookie session. */
export const createGuestSession = (profile: GuestProfile) =>
  apiRequest("/gauth", {
    body: objToQuery(profile),
    method: "POST",
  }).then(res => resolveBody<{ id: UserId }>(res))

/** Verify claim in local HTTPCookie, if it exists
 * @async
 * @function
 * @returns {ServerResponse<TokenClaim>}
 */
export const verifyUser = () =>
  apiRequest("/verify").then(res => resolveBody<TokenClaim>(res))

/* getSelf
 * Request information about the current user and display it */
export const getSelf = async (claim: TokenClaim): Promise<AdminSafeUser> => {
  const response = await getOneUser(claim.user)
  if (!response.ok || response.status !== 200) throw response
  const profile = response.body
  if (
    !profile ||
    profile.id !== claim.user ||
    typeof profile.name !== "string" ||
    !("email" in profile) ||
    typeof profile.email !== "string"
  )
    throw new Error("Could not verify the current user profile")
  return profile
}

/** Check the server's claim before requesting the matching self profile. */
export const verifySelf = async (
  beforeProfileRequest: (claim: TokenClaim) => void
) => {
  const response = await verifyUser()
  if (!response.ok || response.status !== 200) throw response
  const claim = response.body
  if (
    !claim ||
    typeof claim.user !== "string" ||
    !claim.user.trim() ||
    !Number.isFinite(claim.exp)
  )
    throw new Error("Invalid session claim")
  beforeProfileRequest(claim)
  return getSelf(claim)
}

/** Fetch all user info
 * @async
 * @function
 * @returns {ServerResponse<User[]>}
 */
export const getAllUsers = () =>
  apiRequest("/user").then(res =>
    resolveBody<AdminSafeUser[] | PublicSafeUser[]>(res)
  )

/** Fetch user info
 * @async
 * @function
 * @param {UserId} userId - username/userid
 * @returns {ServerResponse<User>}
 */
export const getOneUser = (userId: UserId) =>
  apiRequest(`/user/${userId}`).then(res =>
    resolveBody<AdminSafeUser | PublicSafeUser>(res)
  )

/** Create a user
 * @async
 * @function
 * @param {NewUser} newUserInfo
 * @returns {ServerResponse<User>}
 */
export const createUser = (newUserInfo: NewUser) =>
  apiRequest("/user", {
    body: objToQuery(newUserInfo),
    method: "POST",
  }).then(res => resolveBody<AdminSafeUser>(res))

/** Update a user
 * @async
 * @function
 * @param userInfo - Account ID and writable profile fields
 * @returns {ServerResponse<User>}
 */
export const updateUser = ({
  id,
  name,
  email,
}: Pick<User, "id"> & Partial<Pick<User, "name" | "email">>) =>
  apiRequest(`/user/${id}`, {
    body: objToQuery({
      ...(name !== undefined && { name }),
      ...(email !== undefined && { email }),
    }),
    method: "PUT",
  }).then(res => resolveBody<AdminSafeUser>(res))

/** Revoke user authentication by expiring the auth token
 * @async
 * @function
 * @returns {ServerResponse}
 */
export const deleteAuth = () =>
  apiRequest("/auth", {
    method: "DELETE",
  }).then(res => resolveBody(res))

/** Retrieve user authentication
 * @param {string} user - username/userid (term used interchangeably)
 * @param {string} password - user password
 * @returns {ServerResponse<AuthToken>}
 */
export const postAuth = (user: string, password: string) => {
  const encode = `${user}:${password}`

  // eslint-disable-next-line no-control-regex
  const nonAsciiChars = encode.match(/[^\x00-\x7F]/g)

  //TODO: Allow UTF-8 chars
  // window.btoa will fail if encode includes non-ASCII chars
  // This page seems to have good advice: https://attacomsian.com/blog/javascript-base64-encode-decode
  // Until then, throw an error if it's attempted
  if (nonAsciiChars) {
    throw Error(
      `Username / password combination included non-ASCII characters ${nonAsciiChars.join(
        ", "
      )}`
    )
  }

  const basicCred = window.btoa(encode)

  const authReqInfo = {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicCred}`,
    },
  }

  return apiRequest("/auth", authReqInfo).then(res =>
    resolveBody<AuthToken>(res)
  )
}

// COMMENT

/** Post a comment
 * @async
 * @function
 * @param {string} targetId - comment or topic id to attach this reply to
 * @param {string} text - the comment copy
 * @returns {ServerResponse}
 */
export const postComment = (
  targetId: CommentId,
  text: string
): Promise<ServerResponse<Comment>> =>
  apiRequest(`/comment/${targetId}`, {
    body: text,
    method: "POST",
  }).then(res => resolveBody<Comment>(res))

/** PUT (update) an edited, existing comment
 * @async
 * @function
 * @param {string} commentId - comment to update
 * @param {string} text - the updated comment copy
 * @returns {ServerResponse}
 */
export const putComment = (
  commentId: CommentId,
  text: string
): Promise<ServerResponse<Comment>> =>
  apiRequest(`/comment/${commentId}`, {
    body: text,
    method: "PUT",
  }).then(res => resolveBody<Comment>(res))

export const approveComment = (commentId: CommentId, reviewedText: string) =>
  apiRequest(`/comment/${encodeURIComponent(commentId)}/approve`, {
    body: reviewedText,
    method: "POST",
  }).then(res => resolveBody<string>(res))

export const holdComment = (commentId: CommentId, reason: string) =>
  apiRequest(`/comment/${encodeURIComponent(commentId)}/hold`, {
    body: reason,
    method: "POST",
  }).then(res => resolveBody<string>(res))

/** Delete a comment
 * @async
 * @function
 * @param {string} commentId
 * @return {ServerResponse}
 */
export const deleteComment = (commentId: CommentId, reason?: string) =>
  apiRequest(`/comment/${commentId}`, {
    method: "DELETE",
    ...(reason && { body: reason }),
  }).then(res => resolveBody<string>(res))

// TOPIC & DISCUSSION
// A discussion is a topic with all comments attached

/** Fetch a discussion
 * @async
 * @function
 * @param {string} topicId
 * @returns {Discussion}
 */
export const getOneDiscussion = (topicId: TopicId) =>
  apiRequest(`/topic/${topicId}`).then(res => resolveBody<Discussion>(res))

/** Fetch all topics
 * @async
 * @function
 * @returns {Topic[]}
 */
export const getAllTopics = () =>
  apiRequest("/topic").then(res => resolveBody<Topic[]>(res))

/** Generate a Topic id
 * @function
 * @param {string} title - Any string. default: window.location.href
 * @returns {string} - a slug using only characters: `a-z`, `0-9` and `-`
 */
export const getDefaultDiscussionId = (title: string = window.location.href) =>
  toSlug(title)

/** Create a new Topic
 * @async
 * @function
 * @param {string} id - a slug to identify the new Topic using only characters: `a-z`, `0-9` and `-`
 * @param {string} title - The title of the Topic
 * @param {boolean} isLocked - set to 'true' if the Topic should be 'locked'. default value is 'false'
 */
export const createNewTopic = (
  id: TopicId,
  title: string,
  isLocked = false
) => {
  const body = `id=${id}&title=${title}&isLocked=${isLocked}`
  const authReqInfo = {
    method: "POST",
    body,
  }

  return apiRequest("/topic", authReqInfo).then(res => resolveBody(res))
}

// UTILITY
//TODO: Move these utilities to frontend-utilties.ts

/** Convert an object of type { prop1:val1, prop2:val2, ... } to string "prop1=val1&prop2=val2..."
 * Use this instead of formData to reduce complexity and avoid dependencies
 * @function
 * @param obj {object}
 * @returns {string}
 */
export const objToQuery = <T extends { [s: string]: unknown }>(obj: T) =>
  Object.entries(obj)
    .map(
      entry =>
        `${encodeURIComponent(entry[0])}=${encodeURIComponent(
          entry[1] as string
        )}`
    )
    .join("&")

/** Return true if UserId `id` is a GuestId
 * @param {UserId} id - username/userid
 * @returns {boolean}
 */
export const isGuestId = (id: UserId) =>
  id.match(
    /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000)$/i
  )

// Validate email
export const isValidEmail = (email: string) => {
  if (!email || typeof email !== "string") return false
  const match = email.match(/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i)
  return match !== null
}

//  Return the response with the body field read and resolved
export const resolveBody = async <T>(
  res: Response
): Promise<ServerResponse<T>> => {
  const textRes = res.clone()
  //TODO: return a "content-type" header from the server to obviate this check
  const body = await res
    .json()
    .catch(() => textRes.text())
    .catch(() => {
      console.error("Unknown type in response body")
      return ""
    })
  const { status, ok, statusText } = res
  const resolvedRes = { status, ok, statusText, body }

  if (isResponseOk(resolvedRes)) return resolvedRes as ServerResponse<T>
  else throw resolvedRes as ServerResponseError
}

/** Return true if 'discussion' or 'comment' is a Topic, false otherwise
 * @param discussion {Discussion | Comment}
 * @returns {boolean}
 */
export const isTopic = (
  discussion: Discussion | Comment
): discussion is Topic => !(discussion as Comment).parentId

/** Consume `Set-Cookie` response header at 'url' and set its Http Cookie locally
 * *Deprecated*
 * @param {HTMLElement} elem = The HTMLElement to which to attach the dummy HTMLImageElement
 * @param {string} url - The url which responds with a Set-Cookie URL
 * @deprecated - This method bypasses cross-origin constraints
 */
export const getHttpCookie = (elem: HTMLElement, url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    if (!document) throw new Error("apiClient.getHttpCookie has no document")

    const img = document.createElement("img") as HTMLImageElement
    try {
      img.src = url
      elem.appendChild(img)
      resolve(img)
    } catch (error) {
      reject(error)
    }
  })
