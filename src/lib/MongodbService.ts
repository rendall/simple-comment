import { randomUUID } from "node:crypto"
import { isDeepStrictEqual } from "node:util"
import type {
  AuthToken,
  Comment,
  CommentId,
  Discussion,
  TopicId,
  Error,
  Success,
  User,
  UserId,
  Topic,
  AdminSafeUser,
  SelfProfile,
  NameReview,
  NameReviewAction,
  DeletedComment,
  PublicSafeUser,
  UpdateUser,
  TokenClaim,
  NewTopic,
  Email,
  CreateUserPayload,
  GuestProfile,
  GuestSession,
} from "./simple-comment-types"
import { Action, Privilege } from "./simple-comment-types"
import { isUserAllowedTo } from "./policyEnforcement"
import type { Collection, Db, WithId } from "mongodb"
import { MongoClient, MongoServerError } from "mongodb"
import { AbstractDbService } from "./AbstractDbService"
import {
  adminOnlyModifiableUserProperties,
  generateCommentId,
  generateGuestChallenge,
  generateGuestId,
  getAllowedOrigins,
  getUserRole,
  hasReadOnlyUserRole,
  isAllowedReferer,
  isComment,
  isDefined,
  isDeleted,
  isDeletedComment,
  isEmail,
  isError,
  isTokenClaim,
  isUser,
  normalizeAllowedOrigin,
  normalizeUrl,
  toAdminSafeUser,
  toErrorBody,
  toPublicSafeUser,
  toSafeUser,
  toTopic,
  toUpdatedUser,
  validateGuestUser,
  validateUser,
} from "./backend-utilities"
import policy from "../policy.json"
import {
  error400BadRequest,
  error400NoUpdate,
  error400PasswordMissing,
  error401BadCredentials,
  error401UserNotAuthenticated,
  error403Forbidden,
  error403ForbiddenToModify,
  error403UserNotAuthorized,
  error404CommentNotFound,
  error404TopicNotFound,
  error404UserUnknown,
  error409DuplicateComment,
  error409ReviewedCommentChanged,
  error409DuplicateTopic,
  error409UserExists,
  error413CommentTooLong,
  error500UpdateError,
  success200OK,
  success200CommentUpdated,
  success201UserCreated,
  success201CommentCreated,
  success202CommentDeleted,
  success202LoggedOut,
  success202TopicDeleted,
  success202UserDeleted,
  success204CommentUpdated,
  success204UserUpdated,
} from "./messages"
import { comparePassword, getAuthToken, hashPassword } from "./crypt"
import * as jwt from "jsonwebtoken"
import {
  isGuestId,
  isValidResult,
  joinValidations,
  normalizeDisplayName,
  NEUTRAL_PUBLIC_NAME,
  REGISTERED_HANDLE_RESERVED_ERROR,
  validateDisplayName,
  validateEmail,
} from "./shared-utilities"
import { AbstractNotificationService } from "./AbstractNotificationService"
import { containsModerationTerm } from "./moderation-term-match"
import { getCommentPublication } from "./comment-publication"
import { getBackendEnv } from "./env"
import { expireSessionCookie } from "./session-cookie"

const {
  jwtSecret,
  moderatorContactEmail: simpleCommentModeratorEmail,
  moderatorId: simpleCommentModeratorId,
} = getBackendEnv()

type AccountReservation = Pick<User, "_id" | "id"> & { dateDeleted: Date }
type PendingName = { name: string; revision: string }
type NamedAccount = User & {
  // The existing name field is the public value in all author projections.
  pendingName?: PendingName
  nameRevision?: string
  nameIsPlaceholder?: true
  nameManuallyHeld?: boolean
}
type StoredAccount = NamedAccount | AccountReservation

const initialName = (
  name: string
): Pick<
  NamedAccount,
  "name" | "pendingName" | "nameRevision" | "nameIsPlaceholder"
> => {
  if (!containsModerationTerm(name)) return { name }
  const revision = randomUUID()
  return {
    name: NEUTRAL_PUBLIC_NAME,
    nameIsPlaceholder: true,
    pendingName: { name, revision },
    nameRevision: revision,
  }
}

const nameChanged = {
  statusCode: 409,
  body: "The display name changed. Review it again.",
}

const currentNameRevision = (account: NamedAccount) => ({
  nameRevision: account.nameRevision ?? { $exists: false as const },
})

const activeAccountFilter = { dateDeleted: { $exists: false } }

const isAccountReservation = (
  account: StoredAccount | null
): account is AccountReservation => account !== null && "dateDeleted" in account

const isDuplicateUserIdError = (error: unknown) =>
  error instanceof MongoServerError &&
  error.code === 11000 &&
  isDeepStrictEqual(error.keyPattern, { id: 1 })

const firstActiveCommentAuthor = (users: string) => ({
  $arrayElemAt: [
    {
      $filter: {
        input: users,
        as: "author",
        cond: { $eq: [{ $type: "$$author.dateDeleted" }, "missing"] },
      },
    },
    0,
  ],
})

// Keep deleted replies anonymous even when the stored record has an author ID.
const replyAuthorStages = [
  {
    $lookup: {
      from: "users",
      localField: "replies.userId",
      foreignField: "id",
      as: "replies.userarr",
    },
  },
  {
    $addFields: {
      "replies.user": {
        $cond: [
          { $eq: [{ $type: "$replies.dateDeleted" }, "missing"] },
          firstActiveCommentAuthor("$replies.userarr"),
          "$$REMOVE",
        ],
      },
    },
  },
]

const canAdministerTarget = (actorPrivilege: Privilege, target: User) =>
  actorPrivilege >= Privilege.Admin &&
  actorPrivilege > getUserRole(target).privilege

const addCommentAuthorRole = (comment: { user?: Comment["user"] }) => {
  if (comment.user?.id) {
    comment.user = { ...comment.user, ...getUserRole(comment.user) }
  }
}

type CommentViewer = { id?: UserId; isModerator: boolean }

const canReadModerationDetails = (comment: Comment, viewer: CommentViewer) =>
  viewer.isModerator ||
  (viewer.id !== undefined && viewer.id === comment.userId)

const isManuallyHeld = (comment: Comment) =>
  comment.isApproved === false && comment.heldBy != null

const toVisibleComment = (comment: Comment, viewer: CommentViewer): Comment => {
  const { id, parentId, dateCreated, dateDeleted, _id } = comment
  const canReadDetails = canReadModerationDetails(comment, viewer)
  const structure = { id, parentId, dateCreated, ...(_id && { _id }) }
  if (dateDeleted != null) {
    return {
      ...structure,
      text: null,
      dateDeleted,
      ...(canReadDetails &&
        comment.deletedReason && { deletedReason: comment.deletedReason }),
    }
  }

  const isApproved = comment.isApproved !== false
  const visible: Comment = { ...structure, isApproved, text: null }
  if (isManuallyHeld(comment)) visible.isManuallyHeld = true
  if (!isApproved && !canReadDetails) return visible

  visible.text = comment.text
  if (comment.user) visible.user = comment.user
  if (!isApproved && comment.heldReason) visible.heldReason = comment.heldReason
  addCommentAuthorRole(visible)
  return visible
}

const toVisibleReplies = (
  replies: Comment[] | undefined,
  viewer: CommentViewer
) => {
  const comments = (replies ?? []).filter(reply => reply.id)
  const byId = new Map(comments.map(comment => [comment.id, comment]))
  const required = new Set<CommentId>()

  for (const comment of comments) {
    if (
      isDeletedComment(comment) &&
      !(comment.deletedReason && canReadModerationDetails(comment, viewer))
    )
      continue
    if (
      comment.isApproved === false &&
      !isManuallyHeld(comment) &&
      !canReadModerationDetails(comment, viewer)
    )
      continue

    let ancestor: Comment | undefined = comment
    while (ancestor && !required.has(ancestor.id)) {
      required.add(ancestor.id)
      ancestor = byId.get(ancestor.parentId)
    }
  }

  return comments
    .filter(comment => required.has(comment.id) || isDeletedComment(comment))
    .filter(comment => {
      const parent = byId.get(comment.parentId)
      return !parent || parent.isApproved !== false || required.has(parent.id)
    })
    .map(comment => toVisibleComment(comment, viewer))
}

const describeCommentHold = (comment: Comment) =>
  comment.isApproved === false
    ? `\n\nHeld for review: ${comment.heldReason}\nComment ID: ${comment.id}\nParent ID: ${comment.parentId}`
    : ""

export class MongodbService extends AbstractDbService {
  private _client?: MongoClient
  private _db?: Db
  readonly _connectionString: string
  readonly _dbName: string
  readonly _notificationService?: AbstractNotificationService

  getClient = async () => {
    if (this._client) {
      this._client.connect() // if already connected, this is a no-op
      return this._client
    }
    this._client = await MongoClient.connect(this._connectionString)
    return this._client
  }

  getDb = async () => {
    if (this._db) return this._db
    const client = await this.getClient()
    this._db = await client.db(this._dbName)
    return this._db
  }

  private getAccounts = async () =>
    (await this.getDb()).collection<StoredAccount>("users")

  private findActiveUser = async (id?: UserId) => {
    if (typeof id !== "string" || id.length === 0) return null

    const user = await (
      await this.getAccounts()
    ).findOne<WithId<NamedAccount>>(
      { id, ...activeAccountFilter },
      { readPreference: "primary" }
    )
    return user?.id === id ? user : null
  }

  constructor(
    connectionString: string,
    dbName: string,
    notificationService?: AbstractNotificationService
  ) {
    super()
    this._connectionString = connectionString
    this._dbName = dbName
    this._notificationService = notificationService
  }

  private initializeOwner = async (
    users: Collection<StoredAccount>,
    password: string,
    account?: User
  ) => {
    let owner = account
    if (!owner) {
      const newOwner: User = {
        id: simpleCommentModeratorId,
        name: "Simple Comment Moderator",
        privilege: Privilege.Admin,
        hash: await hashPassword(password),
        email: simpleCommentModeratorEmail,
      }
      try {
        const inserted = await users.insertOne(newOwner)
        if (!inserted.acknowledged) throw error500UpdateError
        return
      } catch (error) {
        if (!isDuplicateUserIdError(error)) throw error
        const stored = await users.findOne(
          { id: simpleCommentModeratorId },
          { readPreference: "primary" }
        )
        if (isAccountReservation(stored)) throw error404UserUnknown
        if (!isUser(stored) || stored.id !== simpleCommentModeratorId)
          throw error
        owner = stored
      }
    }

    if (!("privilege" in owner)) {
      await users
        .updateOne(
          {
            _id: owner._id,
            ...activeAccountFilter,
            privilege: { $exists: false },
          },
          { $set: { privilege: Privilege.Admin } }
        )
        .catch(() => console.error("Owner privilege initialization failed"))
    }
  }

  /** Accept credentials and return an authentication token for the account. */
  authPOST = async (
    identification: string | Email,
    password: string
  ): Promise<Success<AuthToken>> => {
    const users = await this.getAccounts()
    const user = await users.findOne(
      isEmail(identification)
        ? { email: identification }
        : { id: identification },
      { readPreference: "primary" }
    )
    if (isAccountReservation(user)) throw error404UserUnknown

    const account = isUser(user) ? user : undefined
    if ((account?.id ?? identification) === simpleCommentModeratorId) {
      if (password !== getBackendEnv().moderatorPassword)
        throw error401BadCredentials
      await this.initializeOwner(users, password, account)
      return { ...success200OK, body: getAuthToken(simpleCommentModeratorId) }
    }

    if (!account) throw error404UserUnknown
    const validCredentials = isGuestId(identification)
      ? password === account.challenge
      : account.hash && (await comparePassword(password, account.hash))
    if (!validCredentials) throw error401BadCredentials
    return { ...success200OK, body: getAuthToken(account.id) }
  }

  /**
   * User created
   * returns User
   **/
  userPOST = async (
    newUser: CreateUserPayload,
    authUserId?: UserId
  ): Promise<Success<AdminSafeUser> | Error> => {
    const authUser = await this.findActiveUser(authUserId)
    if (!authUser && !policy.canPublicCreateUser) {
      return {
        ...error401UserNotAuthenticated,
        body: "Policy violation: no authentication and canPublicCreateUser is false",
      }
    }

    if (
      !policy.canPublicCreateUser &&
      isGuestId(authUser?.id) &&
      !policy.canGuestCreateUser
    ) {
      return {
        ...error401UserNotAuthenticated,
        body: "Policy violation: guest authentication and both canGuestCreateUsercan and PublicCreateUser is false",
      }
    }

    if (newUser.id === simpleCommentModeratorId) {
      return {
        ...error403ForbiddenToModify,
        body: "Cannot modify root credentials",
      }
    }

    if (hasReadOnlyUserRole(newUser)) return error403ForbiddenToModify

    if (isGuestId(newUser.id)) {
      return {
        ...error403Forbidden,
        body: REGISTERED_HANDLE_RESERVED_ERROR,
      }
    }

    if (!newUser.password) {
      return error400PasswordMissing
    }

    const userCheck = validateUser(newUser)
    if (!isValidResult(userCheck)) {
      return {
        ...error400BadRequest,
        body: userCheck.reason,
      }
    }

    const users = await this.getAccounts()

    const userExists = {
      ...error409UserExists,
      body: `UserId '${newUser.id}' exists`,
    }

    const hasAdminOnlyProps = adminOnlyModifiableUserProperties.some(
      prop => prop in newUser
    )

    if (hasAdminOnlyProps && !getUserRole(authUser).isAdmin) {
      const adminOnlyProp = Object.keys(newUser).find(prop =>
        adminOnlyModifiableUserProperties.includes(prop as keyof User)
      )
      return {
        ...error403ForbiddenToModify,
        body: `Forbidden to modify ${adminOnlyProp}`,
      }
    }

    if (await users.findOne({ id: newUser.id })) {
      return userExists
    }

    const hash = await hashPassword(newUser.password)
    const { id, name, email, isVerified } = newUser
    const user: NamedAccount = {
      id,
      ...initialName(normalizeDisplayName(name)),
      email,
      hash,
      privilege: Privilege.User,
      ...(isVerified !== undefined && { isVerified }),
    }

    try {
      const result = await users.insertOne(user)
      if (!result.acknowledged) return error500UpdateError
    } catch (error) {
      if (isDuplicateUserIdError(error)) return userExists
      throw error
    }
    const body = toAdminSafeUser(user)
    return { ...success201UserCreated, body }
  }

  /**
   * Read user
   *
   * userId byte[]
   * returns User
   **/
  userGET = async (
    targetUserId?: UserId,
    authUserId?: UserId
  ): Promise<Success<PublicSafeUser | SelfProfile> | Error> => {
    if (targetUserId === undefined)
      return { ...error400BadRequest, body: "resource is undefined" }

    const authUser = await this.findActiveUser(authUserId)
    if (!authUser && !policy.canPublicReadUser) {
      return error401UserNotAuthenticated
    }

    if (
      isGuestId(authUser?.id) &&
      !policy.canGuestReadUser &&
      !policy.canPublicReadUser
    ) {
      return error403UserNotAuthorized
    }

    const user =
      targetUserId === authUserId
        ? authUser
        : await this.findActiveUser(targetUserId)
    if (!user) return error404UserUnknown

    if (authUser?.id === targetUserId) {
      const body: SelfProfile = toAdminSafeUser(user)
      if (user.pendingName || user.nameManuallyHeld) {
        body.nameModeration = {
          ...(user.pendingName && { pendingName: user.pendingName.name }),
          ...(user.nameManuallyHeld && { manuallyHeld: true }),
        }
      }
      return {
        ...success200OK,
        headers: { "Cache-Control": "private, no-store" },
        body,
      }
    }
    const body = toSafeUser(user, getUserRole(authUser).isAdmin)
    return { ...success200OK, body }
  }

  /**
   * List users
   *
   * returns List
   **/
  userListGET = async (
    authUserId?: UserId
  ): Promise<Success<AdminSafeUser[] | PublicSafeUser[]> | Error> => {
    const usersCollection = await this.getAccounts()
    const users = await usersCollection
      .find<User>(activeAccountFilter, { readPreference: "primary" })
      .toArray()
    const authUser = users.find(u => u.id === authUserId)
    const { isAdmin } = getUserRole(authUser)
    const outUsers = isAdmin
      ? users.map(toAdminSafeUser)
      : users.map(toPublicSafeUser)

    return { ...success200OK, body: outUsers }
  }

  reviewNames = async (
    authUserId?: UserId,
    targetId?: UserId
  ): Promise<Success<NameReview[]> | Error> => {
    const actor = await this.findActiveUser(authUserId)
    if (!actor) return error401UserNotAuthenticated
    const { isModerator, privilege } = getUserRole(actor)
    if (!isModerator) return error403UserNotAuthorized

    const target = targetId ? await this.findActiveUser(targetId) : null
    if (targetId && !target) return error404UserUnknown
    if (target && privilege <= getUserRole(target).privilege)
      return error403UserNotAuthorized

    const candidates = target
      ? [target]
      : await (await this.getAccounts())
          .find<NamedAccount>(
            { ...activeAccountFilter, pendingName: { $exists: true } },
            { readPreference: "primary" }
          )
          .toArray()

    return {
      ...success200OK,
      body: candidates
        .filter(account => privilege > getUserRole(account).privilege)
        .map(account => ({
          id: account.id,
          name: account.name,
          ...(account.pendingName && { pendingName: account.pendingName }),
          ...(!account.nameIsPlaceholder && {
            publicRevision: account.nameRevision ?? "",
          }),
        })),
    }
  }

  moderateName = async (
    targetId: UserId,
    action: NameReviewAction,
    revision: string,
    authUserId?: UserId
  ): Promise<Success | Error> => {
    const actor = await this.findActiveUser(authUserId)
    if (!actor) return error401UserNotAuthenticated
    const { isModerator, privilege } = getUserRole(actor)
    if (!isModerator) return error403UserNotAuthorized
    const target = await this.findActiveUser(targetId)
    if (!target) return error404UserUnknown
    if (privilege <= getUserRole(target).privilege)
      return error403UserNotAuthorized

    const pending = target.pendingName
    if (action === "hide") {
      if (target.nameIsPlaceholder || (target.nameRevision ?? "") !== revision)
        return nameChanged
    } else if (!pending || pending.revision !== revision) {
      return nameChanged
    }

    const result = await (
      await this.getAccounts()
    ).updateOne(
      {
        _id: target._id,
        ...activeAccountFilter,
        ...currentNameRevision(target),
        privilege: target.privilege ?? { $exists: false },
      },
      {
        $set: {
          nameRevision: randomUUID(),
          ...(action === "approve" && pending && { name: pending.name }),
          ...(action === "hide" && {
            name: NEUTRAL_PUBLIC_NAME,
            nameIsPlaceholder: true,
            nameManuallyHeld: true,
          }),
        },
        $unset: {
          ...(action !== "hide" && { pendingName: "" }),
          ...(action === "approve" && {
            nameManuallyHeld: "",
            nameIsPlaceholder: "",
          }),
        },
      }
    )
    return result.matchedCount ? success204UserUpdated : nameChanged
  }

  /**
   * Update a user
   *
   * userId byte[]
   * returns Success<AdminSafeUser>
   **/
  userPUT = async (
    targetId: UserId,
    user: UpdateUser,
    authUserId?: UserId
  ): Promise<Success<AdminSafeUser> | Error> => {
    if (!authUserId) {
      return error401UserNotAuthenticated
    }

    if (hasReadOnlyUserRole(user)) return error403ForbiddenToModify

    if (isGuestId(targetId)) {
      const hasAdminProps = (Object.keys(user) as (keyof User)[]).some(key =>
        adminOnlyModifiableUserProperties.includes(key)
      )

      if (hasAdminProps) {
        return {
          ...error403Forbidden,
          body: "Attempt to modify guest user forbidden property",
        }
      }
    }

    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    const { isAdmin, privilege } = getUserRole(authUser)
    const isSelf = targetId === authUser.id
    if (!isSelf && !isAdmin) {
      return {
        ...error403UserNotAuthorized,
        body: `id of user ${targetId} does not match id of credentials ${authUser.id} and credentialed user is not admin`,
      }
    }

    if (
      !isAdmin &&
      (Object.keys(user) as (keyof User)[]).some(key =>
        adminOnlyModifiableUserProperties.includes(key)
      )
    ) {
      return error403ForbiddenToModify
    }

    if (targetId === simpleCommentModeratorId) {
      const cannotModify: (keyof UpdateUser)[] = ["password", "email"]
      const isForbidden = (Object.keys(user) as (keyof UpdateUser)[]).some(
        key => cannotModify.includes(key)
      )
      if (isForbidden) {
        return {
          ...error403ForbiddenToModify,
          body: `Modify properties ${cannotModify.join(", ")} via .env file`,
        }
      }
    }

    const foundUser = isSelf ? authUser : await this.findActiveUser(targetId)

    if (!foundUser) {
      return error404UserUnknown
    }

    if (!isSelf && !canAdministerTarget(privilege, foundUser)) {
      return error403UserNotAuthorized
    }

    const newProps = toUpdatedUser(user)
    const changesName = newProps.name !== undefined
    if (newProps.name !== undefined)
      newProps.name = normalizeDisplayName(newProps.name)
    const updatedUser = { ...foundUser, ...newProps }

    const checkUser = isGuestId(targetId)
      ? validateGuestUser(updatedUser, authUser.id, isAdmin, changesName)
      : validateUser(updatedUser, changesName)

    if (!isValidResult(checkUser)) {
      return {
        ...error400BadRequest,
        body: checkUser.reason,
      }
    }

    const { name, ...profileFields } = newProps
    const nameUpdate =
      name !== undefined &&
      name !== foundUser.pendingName?.name &&
      (name !== foundUser.name ||
        foundUser.nameIsPlaceholder ||
        foundUser.pendingName ||
        foundUser.nameManuallyHeld)
    const set: Partial<NamedAccount> = profileFields
    let clearPending = false

    if (nameUpdate) {
      const revision = randomUUID()
      set.nameRevision = revision
      if (
        foundUser.nameManuallyHeld ||
        ((foundUser.nameIsPlaceholder || name !== foundUser.name) &&
          containsModerationTerm(name))
      ) {
        set.pendingName = { name, revision }
      } else {
        set.name = name
        clearPending = true
      }
    }

    const users = await this.getAccounts()
    const modifyResult = await users.findOneAndUpdate(
      {
        _id: foundUser._id,
        ...activeAccountFilter,
        ...(nameUpdate && currentNameRevision(foundUser)),
      },
      {
        $set: set,
        ...(clearPending && {
          $unset: { pendingName: "", nameIsPlaceholder: "" },
        }),
      },
      { returnDocument: "after" }
    )

    if (!modifyResult.ok) return error500UpdateError
    if (!modifyResult.value) {
      return nameUpdate && (await this.findActiveUser(targetId))
        ? nameChanged
        : error404UserUnknown
    }

    return {
      ...success204UserUpdated,
      body: toAdminSafeUser(modifyResult.value as NamedAccount),
    }
  }

  /**
   * Delete a user
   *
   * userId byte[]
   * returns Success
   **/
  userDELETE = async (
    userId: UserId,
    authUserId?: UserId
  ): Promise<Success | Error> => {
    if (!authUserId || isGuestId(authUserId)) {
      return error401UserNotAuthenticated
    }

    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    if (userId === simpleCommentModeratorId) {
      return error403Forbidden
    }

    const isSelf = authUser.id === userId
    const foundUser = isSelf ? authUser : await this.findActiveUser(userId)

    if (!foundUser) {
      return error404UserUnknown
    }

    const { isAdmin, privilege } = getUserRole(authUser)
    const canDelete = isSelf
      ? isAdmin || policy.canUserDeleteSelf
      : canAdministerTarget(privilege, foundUser)

    if (!canDelete) {
      return error403UserNotAuthorized
    }

    try {
      const users = await this.getAccounts()
      const reservation: AccountReservation = {
        id: userId,
        dateDeleted: new Date(),
      }
      const result = await users.replaceOne(
        { _id: foundUser._id, ...activeAccountFilter },
        reservation
      )
      if (!result.acknowledged) return error500UpdateError
      return result.matchedCount ? success202UserDeleted : error404UserUnknown
    } catch (e) {
      return isAdmin
        ? { ...error500UpdateError, body: toErrorBody(e) }
        : error500UpdateError
    }
  }

  /**
   * Create a comment
   *
   * parentId byte[]
   * returns Comment
   **/
  commentPOST = async (
    parentId: TopicId | CommentId,
    text: string,
    authUserId?: UserId
  ): Promise<Success<Comment> | Error> => {
    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    const policyCheck = isUserAllowedTo(authUser.id, Action.postComment)

    if (policyCheck !== true) {
      return { ...error403Forbidden, body: policyCheck }
    }

    if (text.length > policy.maxCommentLengthChars) {
      return error413CommentTooLong
    }

    const comments: Collection<Comment | DeletedComment | Discussion> = (
      await this.getDb()
    ).collection("comments")
    const parent = await comments.findOne({ id: parentId })

    if (
      !parent ||
      isDeleted(parent) ||
      (isComment(parent) && parent.isApproved === false)
    ) {
      return {
        ...error404CommentNotFound,
        body: `Discussion '${parentId}' not found`,
      }
    }

    const lastComment = (await comments.findOne(
      { userId: authUser.id, dateDeleted: { $exists: false } },
      { sort: { dateCreated: -1 } }
    )) as Comment

    if (
      lastComment &&
      lastComment.text === text &&
      lastComment.parentId === parentId
    ) {
      return error409DuplicateComment
    }

    const adminSafeUser = toAdminSafeUser(authUser)

    const id = generateCommentId(parentId)
    const insertComment: Comment = {
      id,
      text,
      dateCreated: new Date(),
      parentId,
      userId: authUser.id,
      ...getCommentPublication(text, getUserRole(authUser).isModerator),
    } as Comment

    try {
      const result = await comments.insertOne(insertComment)
      if (!result.acknowledged) {
        return {
          statusCode: 500,
          body: "Database insertion error",
        }
      }
    } catch (e) {
      console.error(e)
      return getUserRole(authUser).isAdmin
        ? { ...error500UpdateError, body: toErrorBody(e) }
        : error500UpdateError
    }

    // Persistence succeeded; notification failure must not change the 201 response.
    if (this._notificationService) {
      try {
        const notification = await this._notificationService.notifyModerators(
          `New comment posted by ${authUser.name} (${authUser.email})\n\n${insertComment.text}${describeCommentHold(insertComment)}`
        )
        if (notification && isError(notification)) {
          console.error("Comment notification failed", {
            commentId: id,
            statusCode: notification.statusCode,
          })
        }
      } catch {
        // Raw provider errors can contain credentials, headers, and message bodies.
        console.error("Comment notification failed", { commentId: id })
      }
    }

    return {
      ...success201CommentCreated,
      body: { ...insertComment, user: adminSafeUser },
    }
  }

  /**
   * Read a comment
   *
   * discussionId byte[]
   * commentId byte[]
   * returns Comment
   **/
  commentGET = async (
    targetId: TopicId | CommentId,
    authUserId?: UserId
  ): Promise<Success<Comment> | Error> => {
    if (!targetId) {
      return error404CommentNotFound
    }

    const authUser = await this.findActiveUser(authUserId)

    if (!authUser && !policy.canPublicReadDiscussion) {
      return error401UserNotAuthenticated
    }

    if (
      isGuestId(authUser?.id) &&
      !policy.canPublicReadDiscussion &&
      !policy.canGuestReadDiscussion
    ) {
      return error401UserNotAuthenticated
    }

    const { isAdmin, isModerator } = getUserRole(authUser)
    const viewer = { id: authUser?.id, isModerator }
    const comments: Collection<Comment | DeletedComment | Discussion> = (
      await this.getDb()
    ).collection("comments")

    const fullCommentPipeline = (id: CommentId, isAdminSafe: boolean) => [
      {
        $match: {
          id,
          parentId: { $exists: true },
        },
      },
      {
        $addFields: {
          isAdminSafe,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "id",
          as: "userarr",
        },
      },
      {
        $addFields: {
          user: firstActiveCommentAuthor("$userarr"),
        },
      },
      {
        $graphLookup: {
          from: "comments",
          startWith: "$id",
          connectFromField: "id",
          connectToField: "parentId",
          as: "replies",
        },
      },
      {
        $unwind: {
          path: "$replies",
          preserveNullAndEmptyArrays: true,
        },
      },
      ...replyAuthorStages,
      {
        $project: {
          parentId: 1,
          id: 1,
          title: 1,
          text: 1,
          dateCreated: 1,
          dateDeleted: 1,
          userId: 1,
          isApproved: 1,
          heldBy: 1,
          heldReason: 1,
          deletedReason: 1,
          "user.id": 1,
          "user.email": {
            $cond: {
              "if": {
                $eq: ["$isAdminSafe", true],
              },
              then: "$user.email",
              "else": "$$REMOVE",
            },
          },
          "user.name": 1,
          "user.isVerified": {
            $cond: {
              "if": {
                $eq: ["$isAdminSafe", true],
              },
              then: "$user.isVerified",
              "else": "$$REMOVE",
            },
          },
          "user.privilege": 1,
          "replies.parentId": 1,
          "replies.id": 1,
          "replies.text": 1,
          "replies.dateCreated": 1,
          "replies.dateDeleted": 1,
          "replies.userId": 1,
          "replies.isApproved": 1,
          "replies.heldBy": 1,
          "replies.heldReason": 1,
          "replies.deletedReason": 1,
          "replies.user.id": 1,
          "replies.user.name": 1,
          "replies.user.privilege": 1,
          "replies.user.isVerified": {
            $cond: {
              "if": {
                $eq: ["$isAdminSafe", true],
              },
              then: "$replies.user.isVerified",
              "else": "$$REMOVE",
            },
          },
          "replies.user.email": {
            $cond: {
              "if": {
                $eq: ["$isAdminSafe", true],
              },
              then: "$replies.user.email",
              "else": "$$REMOVE",
            },
          },
        },
      },
      {
        $project: {
          "replies.userarr": 0,
          "replies.user.hash": 0,
          "user.hash": 0,
        },
      },
      {
        $group: {
          _id: "$_id",
          id: {
            $first: "$id",
          },
          parentId: {
            $first: "$parentId",
          },
          text: {
            $first: "$text",
          },
          title: {
            $first: "$title",
          },
          user: {
            $first: "$user",
          },
          replies: {
            $push: "$replies",
          },
          dateCreated: {
            $first: "$dateCreated",
          },
          dateDeleted: {
            $first: "$dateDeleted",
          },
          userId: { $first: "$userId" },
          isApproved: { $first: "$isApproved" },
          heldBy: { $first: "$heldBy" },
          heldReason: { $first: "$heldReason" },
          deletedReason: { $first: "$deletedReason" },
        },
      },
    ]

    const comment = await comments
      .aggregate<Comment>(fullCommentPipeline(targetId, isAdmin))
      .next()
    const notFound = {
      ...error404CommentNotFound,
      body: `Comment '${targetId}' not found`,
    }
    if (!comment) return notFound

    const body = toVisibleComment(comment, viewer)
    const replies = toVisibleReplies(comment.replies, viewer)
    if (
      body.isApproved === false &&
      !body.isManuallyHeld &&
      body.text === null &&
      !replies.length
    )
      return notFound
    return { ...success200OK, body: { ...body, replies } }
  }

  /**
   * Update a comment
   *
   * discussionId byte[]
   * commentId byte[]
   * returns Comment
   **/
  commentPUT = async (
    targetId: CommentId,
    text: string,
    authUserId?: UserId
  ): Promise<Success<Comment> | Error> => {
    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    const comments: Collection<Comment | Discussion> = (
      await this.getDb()
    ).collection("comments")
    const foundComment = (await comments
      .find({ id: targetId })
      .limit(1)
      .next()) as Comment

    if (
      !foundComment ||
      !isComment(foundComment) ||
      isDeletedComment(foundComment)
    ) {
      return {
        ...error404CommentNotFound,
        body: `Comment '${targetId}' not found`,
      }
    }

    if (authUser.id !== foundComment.userId) {
      return error403UserNotAuthorized
    }

    if (foundComment.text === text) {
      return error400NoUpdate
    }

    if (text.length > policy.maxCommentLengthChars) {
      return error413CommentTooLong
    }

    const { isAdmin, isModerator } = getUserRole(authUser)
    const publication = getCommentPublication(text, isModerator)
    const keepManualHold = {
      $and: [
        { $eq: ["$isApproved", false] },
        { $ne: [{ $ifNull: ["$heldBy", null] }, null] },
      ],
    }
    const automaticReason = publication.isApproved
      ? "$$REMOVE"
      : { $literal: publication.heldReason }
    const liveComment = {
      _id: foundComment._id,
      dateDeleted: { $exists: false },
    }
    const collation = { locale: "simple" }

    const modifyResult = await comments.findOneAndUpdate(
      { ...liveComment, text: { $ne: text } },
      [
        {
          $set: {
            text: { $literal: text },
            isApproved: {
              $cond: [keepManualHold, false, publication.isApproved],
            },
            heldBy: { $cond: [keepManualHold, "$heldBy", "$$REMOVE"] },
            heldReason: {
              $cond: [keepManualHold, "$heldReason", automaticReason],
            },
          },
        },
      ],
      { collation, returnDocument: "after" }
    )

    const updated = modifyResult.ok ? modifyResult.value : null
    const saved =
      updated ??
      (modifyResult.ok &&
        (await comments.findOne({ ...liveComment, text }, { collation })))

    if (!saved || !isComment(saved)) {
      if (isAdmin) {
        const errorMessage = modifyResult.lastErrorObject
          ? JSON.stringify(modifyResult.lastErrorObject)
          : "Unknown error"
        return { ...error500UpdateError, body: errorMessage }
      }
      return error500UpdateError
    }

    if (this._notificationService && updated) {
      try {
        const notification = await this._notificationService.notifyModerators(
          `Comment edited. Author: ${authUser.name} (${authUser.email})\n\n${saved.text}${describeCommentHold(saved)}`
        )
        if (notification && isError(notification)) {
          console.error("Comment edit notification failed", {
            commentId: targetId,
            statusCode: notification.statusCode,
          })
        }
      } catch {
        console.error("Comment edit notification failed", {
          commentId: targetId,
        })
      }
    }

    return {
      ...success200CommentUpdated,
      body: {
        ...toVisibleComment(
          { ...saved, user: toAdminSafeUser(authUser) },
          { id: authUser.id, isModerator }
        ),
        userId: authUser.id,
      },
    }
  }

  commentAPPROVE = async (
    targetId: CommentId,
    reviewedText: string,
    authUserId?: UserId
  ): Promise<Success | Error> => {
    if (!authUserId) return error401UserNotAuthenticated

    const db = await this.getDb()
    const reviewer = await this.findActiveUser(authUserId)
    if (!reviewer) return error401UserNotAuthenticated
    if (!getUserRole(reviewer).isModerator) return error403UserNotAuthorized

    const matchesReview = {
      $and: [
        { $eq: ["$isApproved", false] },
        { $eq: ["$text", { $literal: reviewedText }] },
      ],
    }
    const result = await db.collection<Comment>("comments").findOneAndUpdate(
      {
        id: targetId,
        parentId: { $exists: true },
        dateDeleted: { $exists: false },
      },
      [
        {
          $set: {
            isApproved: { $cond: [matchesReview, true, "$isApproved"] },
            heldReason: { $cond: [matchesReview, "$$REMOVE", "$heldReason"] },
            heldBy: { $cond: [matchesReview, "$$REMOVE", "$heldBy"] },
          },
        },
      ],
      { collation: { locale: "simple" }, returnDocument: "before" }
    )

    if (!result.ok) return error500UpdateError
    if (!result.value) return error404CommentNotFound
    if (
      result.value.isApproved === false &&
      result.value.text !== reviewedText
    ) {
      return error409ReviewedCommentChanged
    }
    return { ...success200OK, body: "Comment approved" }
  }

  commentHOLD = async (
    targetId: CommentId,
    reason: string,
    authUserId?: UserId
  ): Promise<Success | Error> => {
    const moderator = authUserId && (await this.findActiveUser(authUserId))
    if (!moderator) return error401UserNotAuthenticated
    if (!getUserRole(moderator).isModerator) return error403UserNotAuthorized

    const heldReason = reason.trim()
    if (!heldReason)
      return { ...error400BadRequest, body: "A hold reason is required" }

    const comments = (await this.getDb()).collection<Comment>("comments")
    const liveComment = {
      id: targetId,
      parentId: { $exists: true },
      dateDeleted: { $exists: false },
    }
    const result = await comments.updateOne(
      { ...liveComment, isApproved: { $ne: false } },
      { $set: { isApproved: false, heldBy: moderator.id, heldReason } }
    )
    if (!result.acknowledged) return error500UpdateError
    if (result.matchedCount) return { ...success200OK, body: "Comment hidden" }

    const existing = await comments.findOne(liveComment, {
      projection: { _id: 1 },
    })
    return existing
      ? { statusCode: 409, body: "Comment is already held" }
      : error404CommentNotFound
  }

  /**
   * Delete a comment
   *
   * discussionId byte[]
   * commentId byte[]
   * returns Success
   **/
  commentDELETE = async (
    targetId: CommentId,
    authUserId?: UserId,
    deletedReason?: string
  ): Promise<Success | Error> => {
    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    const comments: Collection<Comment | Discussion> = (
      await this.getDb()
    ).collection("comments")
    const foundComment = await comments.find({ id: targetId }).limit(1).next()
    const { isAdmin, isModerator } = getUserRole(authUser)

    const notFound = {
      ...error404CommentNotFound,
      body: `Comment '${targetId}' not found`,
    }
    if (!foundComment || !isComment(foundComment)) {
      return notFound
    }

    if (isDeletedComment(foundComment)) {
      return isModerator ? success202CommentDeleted : notFound
    }

    const isAuthor = authUser.id === foundComment.userId
    if (!isAuthor && !isModerator) {
      return error403UserNotAuthorized
    }

    const reason = deletedReason?.trim()
    if (!isAuthor && !reason) {
      return { ...error400BadRequest, body: "A deletion reason is required" }
    }

    try {
      const result = await comments.updateOne(
        { _id: foundComment._id, dateDeleted: { $exists: false } },
        {
          $set: {
            text: null,
            dateDeleted: new Date(),
            deletedBy: authUser.id,
            ...(!isAuthor && { deletedReason: reason }),
          },
          $unset: {
            user: "",
            heldBy: "",
            heldReason: "",
            isApproved: "",
            ...(isAuthor && { deletedReason: "" }),
          },
        }
      )
      if (!result.acknowledged) {
        return error500UpdateError
      }
      if (result.matchedCount) {
        return success202CommentDeleted
      }

      // A concurrent delete may have already recorded the deletion.
      if (
        isModerator &&
        (await comments.findOne({
          _id: foundComment._id,
          dateDeleted: { $exists: true },
        }))
      ) {
        return success202CommentDeleted
      }
      return notFound
    } catch (e) {
      return isAdmin
        ? { ...error500UpdateError, body: toErrorBody(e) }
        : error500UpdateError
    }
  }

  gauthPOST = async ({
    name,
    email,
  }: GuestProfile): Promise<Success<GuestSession> | Error> => {
    if (!policy.isGuestAccountAllowed) {
      return {
        ...error403Forbidden,
        body: "Guest accounts are forbidden according to policy `isGuestAccountAllowed:false`",
      }
    }
    if (!policy.canGuestCreateUser) {
      return {
        ...error403Forbidden,
        body: "Guest account creation is disabled by `canGuestCreateUser:false`",
      }
    }

    const trimmedName = normalizeDisplayName(name)
    const validation = joinValidations([
      validateDisplayName(trimmedName),
      validateEmail(email),
    ])
    if (!isValidResult(validation))
      return { ...error400BadRequest, body: validation.reason }

    const id = generateGuestId()
    if (id === simpleCommentModeratorId) return error409UserExists

    const users = await this.getAccounts()
    try {
      const result = await users.insertOne({
        id,
        ...initialName(trimmedName),
        email,
        privilege: Privilege.User,
        challenge: generateGuestChallenge(),
      })
      if (!result.acknowledged) return error500UpdateError
    } catch (error) {
      if (isDuplicateUserIdError(error)) return error409UserExists
      throw error
    }
    return { ...success200OK, body: { id, token: getAuthToken(id) } }
  }

  /**
   * Create a discussion
   *
   * Discussion
   *
   * discussionId
   * authUserId
   * returns Success 201
   **/
  topicPOST = async (
    newTopic: NewTopic,
    authUserId?: UserId
  ): Promise<Success<Topic> | Error> => {
    const authUser = await this.findActiveUser(authUserId)

    if (!authUser && !policy.canFirstVisitCreateTopic) {
      return error401UserNotAuthenticated
    }

    const { isAdmin } = getUserRole(authUser)
    if (!policy.canFirstVisitCreateTopic && !isAdmin) {
      return error403UserNotAuthorized
    }

    if (!isAdmin) {
      // User is anonymous, public can create topics, and referrer restrictions are true
      // Let's validate the topic. We do that by comparing the proposed topicId with the `referer` header
      // They should be the same. If not, reject it

      if (!newTopic.referer) {
        return error403UserNotAuthorized
      }

      const allowedOrigins = getAllowedOrigins()
      const normalizedAllowedOrigins = allowedOrigins.map(
        normalizeAllowedOrigin
      )
      const isAllowed = isAllowedReferer(newTopic.referer, allowedOrigins)

      if (!isAllowed) {
        const normalizedReferer = normalizeUrl(newTopic.referer)

        if (normalizedAllowedOrigins.length > 1) {
          const body = `The referer '${normalizedReferer}' does not match any of the expected patterns. Allowed patterns: '${normalizedAllowedOrigins.join(
            " or "
          )}'. Please ensure the referer matches one of the allowed patterns.`
          return { ...error403Forbidden, body }
        } else {
          const body = `The referer '${normalizedReferer}' does not match the expected pattern: '${normalizedAllowedOrigins.join()}'. Please ensure the referer matches the allowed pattern.`
          return { ...error403Forbidden, body }
        }
      }
    }

    const hasInvalidCharacters = newTopic.id.match(/[^a-z0-9-]/)
    if (hasInvalidCharacters) {
      const invalidChar = hasInvalidCharacters ? hasInvalidCharacters[0] : ""
      return {
        ...error400BadRequest,
        body: `Invalid character '${invalidChar}' in topicId`,
      }
    }

    // remove extraneous information like 'referer'
    const topic: Topic = { ...toTopic(newTopic), dateCreated: new Date() }

    const discussions: Collection<Discussion> = (await this.getDb()).collection(
      "comments"
    )
    const oldDiscussion = await discussions.findOne({ id: topic.id })

    if (oldDiscussion) {
      return error409DuplicateTopic
    }

    return discussions
      .insertOne(topic)
      .then(response => {
        if (response.acknowledged)
          return {
            statusCode: 201,
            body: `Topic ${topic.id}:'${topic.title}' created`,
          }
        else
          return {
            statusCode: 500,
            body: "Database insertion error",
          }
      })
      .catch(e => {
        console.error(e)
        return { statusCode: 500, body: "Server error" }
      })
  }

  /**
   * Read a discussion
   *
   * discussionId byte[]
   **/
  topicGET = async (
    targetId: TopicId,
    authUserId?: UserId
  ): Promise<Success<Discussion> | Error> => {
    const authUser = await this.findActiveUser(authUserId)

    if (!authUser && !policy.canPublicReadDiscussion) {
      return error401UserNotAuthenticated
    }

    const { isAdmin, isModerator } = getUserRole(authUser)
    const viewer = { id: authUser?.id, isModerator }
    const comments: Collection<Comment | DeletedComment | Discussion> = (
      await this.getDb()
    ).collection("comments")

    const discussion = await comments.findOne({ id: targetId })

    if (!discussion || isComment(discussion)) {
      return {
        ...error404CommentNotFound,
        body: `Topic '${targetId}' not found`,
      }
    }

    const fullTopicPipeline = (id: CommentId, isAdminSafe: boolean) => [
      {
        $match: { id },
      },
      {
        $addFields: { isAdminSafe },
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "id",
          as: "userarr",
        },
      },
      {
        $addFields: {
          user: firstActiveCommentAuthor("$userarr"),
        },
      },
      {
        $graphLookup: {
          from: "comments",
          startWith: "$id",
          connectFromField: "id",
          connectToField: "parentId",
          as: "replies",
        },
      },
      {
        $unwind: {
          path: "$replies",
          preserveNullAndEmptyArrays: true,
        },
      },
      ...replyAuthorStages,
      {
        $project: {
          "parentId": 1,
          "id": 1,
          "title": 1,
          "text": 1,
          "dateCreated": 1,
          "dateDeleted": 1,
          "user.id": 1,
          "user.email": {
            $cond: {
              if: { $eq: ["$isAdminSafe", true] },
              then: "$user.email",
              else: "$$REMOVE",
            },
          },
          "user.name": 1,
          "user.isVerified": {
            $cond: {
              if: { $eq: ["$isAdminSafe", true] },
              then: "$user.isVerified",
              else: "$$REMOVE",
            },
          },
          "user.privilege": 1,
          "replies.parentId": 1,
          "replies.id": 1,
          "replies.text": 1,
          "replies.dateCreated": 1,
          "replies.dateDeleted": 1,
          "replies.userId": 1,
          "replies.isApproved": 1,
          "replies.heldBy": 1,
          "replies.heldReason": 1,
          "replies.deletedReason": 1,
          "replies.user.id": 1,
          "replies.user.name": 1,
          "replies.user.privilege": 1,
          "replies.user.isVerified": {
            $cond: {
              if: { $eq: ["$isAdminSafe", true] },
              then: "$replies.user.isVerified",
              else: "$$REMOVE",
            },
          },
          "replies.user.email": {
            $cond: {
              if: { $eq: ["$isAdminSafe", true] },
              then: "$replies.user.email",
              else: "$$REMOVE",
            },
          },
        },
      },
      {
        $project: {
          "replies.userarr": 0,
          "replies.user.hash": 0,
          "user.hash": 0,
        },
      },
      {
        $group: {
          _id: "$_id",
          id: {
            $first: "$id",
          },
          parentId: {
            $first: "$parentId",
          },
          text: {
            $first: "$text",
          },
          title: {
            $first: "$title",
          },
          user: {
            $first: "$user",
          },
          replies: {
            $push: "$replies",
          },
          dateCreated: {
            $first: "$dateCreated",
          },
          dateDeleted: {
            $first: "$dateDeleted",
          },
        },
      },
      {
        $project: {
          id: 1,
          parentId: 1,
          text: 1,
          title: 1,
          user: 1,
          dateCreated: 1,
          dateDeleted: 1,
          replies: {
            $cond: {
              if: { $eq: [{ $size: "$replies.id" }, 0] },
              then: "$$REMOVE",
              else: "$replies",
            },
          },
        },
      },
    ]

    const comment = (await comments
      .aggregate(fullTopicPipeline(targetId, isAdmin))
      .next()) as Discussion & { user?: Comment["user"] }
    if (comment) {
      addCommentAuthorRole(comment)
      comment.replies = comment.replies
        ? toVisibleReplies(comment.replies, viewer)
        : undefined
    }
    const body = comment

    return { ...success200OK, body }
  }

  /**
   * Read the list of discussions
   * Discussion discovery
   *
   * mme
   * returns List
   **/
  topicListGET = async (
    authUserId?: UserId
  ): Promise<Success<Topic[]> | Error> => {
    const authUser = await this.findActiveUser(authUserId)

    if (!authUser && !policy.canPublicReadDiscussion) {
      return error401UserNotAuthenticated
    }

    const db = await this.getDb()

    const comments = db.collection("comments")

    const topicsCursor = await comments.find<WithId<Topic>>({
      parentId: null,
    })

    const topics = await topicsCursor.toArray()

    return { ...success200OK, body: topics }
  }

  /**
   * Update a discussion (lock it)
   *
   * discussionId byte[]
   * returns Success
   **/
  topicPUT = async (
    topicId: TopicId,
    topic: Pick<Topic, "title" | "isLocked">,
    authUserId?: UserId
  ): Promise<Success<Topic> | Error> => {
    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    const targetId = topicId
    const comments: Collection<Comment | Topic> = (
      await this.getDb()
    ).collection("comments")
    const foundTopic = await comments.findOne({ id: targetId })

    if (!foundTopic || isComment(foundTopic)) {
      return {
        ...error404CommentNotFound,
        body: `Topic '${targetId}' not found`,
      }
    }

    const { isAdmin } = getUserRole(authUser)
    if (!isAdmin) {
      return error403UserNotAuthorized
    }

    const { title, isLocked } = topic
    const updateTopic = { ...foundTopic, title, isLocked }

    return comments
      .findOneAndUpdate({ id: foundTopic.id }, { $set: updateTopic })
      .then(modifyResult => {
        if (modifyResult.ok)
          return { ...success204CommentUpdated, body: updateTopic }
        else
          return {
            statusCode: 500,
            body: isAdmin
              ? modifyResult.lastErrorObject
              : error500UpdateError.body,
          } as Error
      })
      .catch(e => {
        if (isAdmin) {
          const errorMessage = e ? JSON.stringify(e) : "Unknown error"
          return { ...error500UpdateError, body: errorMessage } as Error
        } else return error500UpdateError
      })
  }

  /**
   * Delete a discussion
   *
   * discussionId byte[]
   **/
  topicDELETE = async (
    topicId: TopicId,
    authUserId?: UserId
  ): Promise<Success | Error> => {
    const authUser = await this.findActiveUser(authUserId)
    if (!authUser) return error401UserNotAuthenticated

    const discussions: Collection<Comment | Topic> = (
      await this.getDb()
    ).collection("comments")
    const foundTopic = await discussions.findOne({ id: topicId })

    if (!foundTopic || isComment(foundTopic)) {
      return {
        ...error404TopicNotFound,
        body: `Topic '${topicId}' not found`,
      }
    }

    const { isAdmin } = getUserRole(authUser)
    if (!isAdmin) {
      return error403UserNotAuthorized
    }

    const getReplies = (id: TopicId) => [
      { $match: { id } },
      {
        $graphLookup: {
          from: "comments",
          startWith: "$id",
          connectFromField: "id",
          connectToField: "parentId",
          as: "replies",
        },
      },
    ]

    type TopicDescendants = {
      id: TopicId
      replies?: { id: CommentId }[]
    }

    try {
      const rawReplies = await discussions
        .aggregate<TopicDescendants>(getReplies(topicId))
        .toArray()
      const commentIds = Array.from(
        new Set(
          rawReplies.flatMap(replyThread => [
            replyThread.id,
            ...(replyThread.replies ?? []).map(reply => reply.id),
          ])
        )
      )

      await discussions.deleteMany({ id: { $in: commentIds } })
      return success202TopicDeleted
    } catch (e) {
      return isAdmin
        ? { ...error500UpdateError, body: toErrorBody(e) }
        : error500UpdateError
    }
  }

  authDELETE = (rawUrl?: string): Promise<Success> => {
    return Promise.resolve({
      ...success202LoggedOut,
      headers: { "Set-Cookie": expireSessionCookie(rawUrl) },
    })
  }

  verifyGET = async (
    token?: AuthToken | null
  ): Promise<Success<TokenClaim> | Error> => {
    if (!isDefined(token)) return error400BadRequest
    let claim: unknown
    try {
      claim = jwt.verify(token, jwtSecret)
    } catch (error) {
      console.error(error)
      if (error instanceof jwt.TokenExpiredError) {
        return {
          ...error403Forbidden,
          body: `token expired at ${error.expiredAt}`,
        }
      }
      return error400BadRequest
    }

    if (!isTokenClaim(claim)) return error400BadRequest
    if (!(await this.findActiveUser(claim.user)))
      return error401UserNotAuthenticated
    return { ...success200OK, body: claim }
  }

  close = async () => {
    await this.getClient().then(client => client.close())
  }
}
