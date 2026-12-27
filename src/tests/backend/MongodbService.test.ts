import type {
  AdminSafeUser,
  AuthToken,
  Comment,
  CommentId,
  CreateUserPayload,
  DeletedComment,
  Discussion,
  Error,
  PublicSafeUser,
  Success,
  TokenClaim,
  Topic,
  UpdateUser,
  User,
} from "../../../src/lib/simple-comment-types"
import { Privilege } from "../../../src/lib/simple-comment-types"
import { MongodbService } from "../../../src/lib/MongodbService"
import {
  Collection,
  Db,
  FindOneAndUpdateOptions,
  MongoClient,
  MongoServerError,
} from "mongodb"
import {
  error401BadCredentials,
  error401UserNotAuthenticated,
  error403Forbidden,
  error403ForbiddenToModify,
  error403UserNotAuthorized,
  error404UserUnknown,
  error409DuplicateComment,
  error409UserExists,
  error413CommentTooLong,
  success202CommentDeleted,
  success202TopicDeleted,
  success202UserDeleted,
} from "../../../src/lib/messages"
import {
  comparePassword,
  getAuthToken,
  getExpirationTime,
  hashPassword,
} from "../../../src/lib/crypt"
import { getBackendEnv } from "../../../src/lib/env"
import * as jwt from "jsonwebtoken"
import policy from "../../policy.json"
import * as backendUtilities from "../../lib/backend-utilities"
import {
  generateGuestId,
  isComment,
  isDiscussion,
  toAdminSafeUser,
} from "../../../src/lib/backend-utilities"
import { validateRegisteredHandle } from "../../../src/lib/shared-utilities"
import * as fs from "fs"
import {
  alphaUserInput,
  chooseRandomElement,
  mockCommentTree,
  mockEmail,
  mockPassword,
  mockTopic,
  mockTopicsArray,
  mockUser,
  mockUserId,
  mockUsersArray,
  randomString,
} from "../mockData"

jest.mock("../../lib/moderation-terms", () => ({
  ...jest.requireActual("../../lib/moderation-terms"),
  readModerationTerms: () => ["willow beacon", "café zephyr"],
}))

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const MONGO_URI = global.__MONGO_URI__
const MONGO_DB = global.__MONGO_DB_NAME__

describe("User ID uniqueness", () => {
  const service = new MongodbService(MONGO_URI, `${MONGO_DB}-unique-user-ids`)
  const { moderatorId: ownerId, moderatorPassword: ownerPassword } =
    getBackendEnv()
  const registration = {
    id: "concurrent-signup",
    name: "Test Account",
    email: "account@example.com",
    password: mockPassword(),
  }
  let db: Db
  let users: Collection

  beforeAll(async () => {
    db = await service.getDb()
    users = db.collection("users")
    await users.createIndex(
      { id: 1 },
      { name: "custom_account_id", unique: true }
    )
  })

  beforeEach(async () => {
    await users.deleteMany({})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  afterAll(async () => {
    await db.dropDatabase()
    await service.close()
  })

  const waitForBothInserts = () => {
    const insertOne = Collection.prototype.insertOne
    let release!: () => void
    const bothReady = new Promise<void>(resolve => {
      release = resolve
    })
    let attempts = 0
    return jest
      .spyOn(Collection.prototype, "insertOne")
      .mockImplementation(async function (this: Collection, ...args) {
        attempts += 1
        if (attempts === 2) release()
        await bothReady
        return insertOne.apply(this, args)
      })
  }

  test.each([
    ["ordinary", undefined],
    ["guest", "guest-ab123-abcde"],
  ] as const)(
    "returns the existing conflict when two %s registrations reach the insert",
    async (_, guestId) => {
      const id = guestId ?? registration.id
      if (guestId)
        jest.spyOn(backendUtilities, "generateGuestId").mockReturnValue(guestId)
      const register = guestId
        ? () => service.gauthPOST(registration)
        : () => service.userPOST(registration)
      const inserts = waitForBothInserts()

      const responses = await Promise.all([register(), register()])
      const [created, conflict] = responses.sort(
        (left, right) => left.statusCode - right.statusCode
      )

      expect(inserts).toHaveBeenCalledTimes(2)
      expect(created).toMatchObject({
        statusCode: guestId ? 200 : 201,
        body: { id },
      })
      expect(conflict).toEqual(
        guestId
          ? error409UserExists
          : { ...error409UserExists, body: `UserId '${id}' exists` }
      )
      expect(await users.countDocuments({ id })).toBe(1)
    }
  )

  test.each(["isGuestAccountAllowed", "canGuestCreateUser"] as const)(
    "rejects guest creation when %s is disabled",
    async flag => {
      const disabled = jest.replaceProperty(policy, flag, false)
      try {
        expect(await service.gauthPOST(registration)).toMatchObject({
          statusCode: 403,
        })
        expect(await users.countDocuments()).toBe(0)
      } finally {
        disabled.restore()
      }
    }
  )

  test("rejects an invalid guest profile before inserting an account", async () => {
    expect(
      await service.gauthPOST({ ...registration, email: "" })
    ).toMatchObject({
      statusCode: 400,
    })
    expect(await users.countDocuments()).toBe(0)
  })

  test.each([
    [" \t ", "Display name is required."],
    [" A ", "Display name is too short."],
  ])("rejects guest name %j after trimming", async (name, reason) => {
    expect(await service.gauthPOST({ ...registration, name })).toMatchObject({
      statusCode: 400,
      body: reason,
    })
    expect(await users.countDocuments()).toBe(0)
  })

  test.each(["Ari Willow Beaconhurst", " CAFE\u0301 ZEPHYRSON "])(
    "rejects a matching guest display name before creating the account",
    async name => {
      const response = await service.gauthPOST({ ...registration, name })

      expect(response.statusCode).toBe(400)
      expect(response.body).toBe("Please choose another display name.")
      expect(await users.countDocuments()).toBe(0)
    }
  )

  test("rejects a matching registered display name before creating the account", async () => {
    const response = await service.userPOST({
      ...registration,
      name: " Ari Willow Beaconhurst ",
    })

    expect(response.statusCode).toBe(400)
    expect(response.body).toBe("Please choose another display name.")
    expect(await users.countDocuments()).toBe(0)
  })

  test("propagates a guest insert failure for an unrelated constraint", async () => {
    const failure = new MongoServerError({
      code: 11000,
      keyPattern: { email: 1 },
    })
    jest.spyOn(Collection.prototype, "insertOne").mockRejectedValueOnce(failure)

    await expect(service.gauthPOST(registration)).rejects.toBe(failure)
    expect(await users.countDocuments()).toBe(0)
  })

  test.each([
    ["an unrelated key", { email: 1 }],
    ["a compound key", { id: 1, email: 1 }],
    ["missing key metadata", undefined],
  ] as const)("preserves an insert error with %s", async (_, keyPattern) => {
    const failure = new MongoServerError({
      code: 11000,
      errmsg: "test duplicate key",
      ...(keyPattern && { keyPattern }),
    })
    jest.spyOn(Collection.prototype, "insertOne").mockRejectedValueOnce(failure)

    await expect(service.userPOST(registration)).rejects.toBe(failure)
    expect(await users.countDocuments()).toBe(0)
  })

  test("issues sessions for one stored owner when both sign-ins reach the insert", async () => {
    const inserts = waitForBothInserts()

    const [first, second] = await Promise.all([
      service.authPOST(ownerId, ownerPassword),
      service.authPOST(ownerId, ownerPassword),
    ])

    const accounts = await users.find<User>({ id: ownerId }).toArray()
    expect(inserts).toHaveBeenCalledTimes(2)
    expect(accounts).toHaveLength(1)
    expect(accounts[0].privilege).toBe(Privilege.Admin)
    for (const result of [first, second]) {
      expect(result.statusCode).toBe(200)
      expect(decodeAuthToken(result.body).user).toBe(ownerId)
    }
  })

  const arrangeWinningRecord = (
    record: User | { id: string; dateDeleted: Date }
  ) => {
    // Let the owner lookup see no record, then insert the fixture before its write.
    const insertOne = Collection.prototype.insertOne
    jest
      .spyOn(Collection.prototype, "insertOne")
      .mockImplementationOnce(async function (this: Collection, ...args) {
        await insertOne.call(this, { ...record })
        return insertOne.apply(this, args)
      })
  }

  test("uses the stored owner profile after an insert collision", async () => {
    const winner: User = {
      id: ownerId,
      name: "Existing Owner Profile",
      email: "stored-owner@example.com",
      hash: "stored-owner-hash",
      privilege: Privilege.Admin,
    }
    arrangeWinningRecord(winner)

    const result = await service.authPOST(ownerId, ownerPassword)
    expect(result.statusCode).toBe(200)
    expect(decodeAuthToken(result.body).user).toBe(ownerId)
    expect(
      await users.find({ id: ownerId }, { projection: { _id: 0 } }).toArray()
    ).toEqual([winner])
  })

  test("preserves a reservation when owner initialization collides with it", async () => {
    const reservation = { id: ownerId, dateDeleted: new Date("2026-01-01") }
    arrangeWinningRecord(reservation)

    await expect(service.authPOST(ownerId, ownerPassword)).rejects.toBe(
      error404UserUnknown
    )
    expect(
      await users.find({ id: ownerId }, { projection: { _id: 0 } }).toArray()
    ).toEqual([reservation])
  })

  test.each([
    ["the owner re-read has no match", { id: 1 }, 2],
    ["the error is for another field", { email: 1 }, 1],
  ] as const)(
    "preserves the owner insert error when %s",
    async (_, keyPattern, lookups) => {
      const failure = new MongoServerError({
        code: 11000,
        errmsg: "test owner insert error",
        keyPattern,
      })
      const reads = jest.spyOn(Collection.prototype, "findOne")
      jest
        .spyOn(Collection.prototype, "insertOne")
        .mockRejectedValueOnce(failure)

      await expect(service.authPOST(ownerId, ownerPassword)).rejects.toBe(
        failure
      )
      expect(reads).toHaveBeenCalledTimes(lookups)
      expect(await users.countDocuments()).toBe(0)
    }
  )
})

describe("Account privilege persistence and administration", () => {
  const service = new MongodbService(MONGO_URI, `${MONGO_DB}-account-privilege`)
  const { moderatorId: ownerId, moderatorPassword: originalOwnerPassword } =
    getBackendEnv()
  const account = (id: string, privilege?: Privilege): User => ({
    id,
    name: "Test Account",
    email: "account@example.com",
    hash: "stored-test-hash",
    ...(privilege !== undefined && { privilege }),
  })
  const regular = account("regular-account", Privilege.User)
  const moderator = account("moderator-account", Privilege.Moderator)
  const admin = account("admin-account", Privilege.Admin)
  const peer = account("peer-admin-account", Privilege.Admin)
  const owner = account(ownerId, Privilege.Admin)
  const guest = {
    ...account("guest-ds423-name4", Privilege.User),
    challenge: "fixture-challenge",
  }
  let db: Db

  beforeAll(async () => {
    db = await service.getDb()
    await db.collection("users").createIndex({ id: 1 }, { unique: true })
  })

  beforeEach(async () => {
    await db.collection("users").deleteMany({})
    await db.collection("comments").deleteMany({})
  })

  afterAll(async () => {
    await db.dropDatabase()
    await service.close()
  })

  test("requires the current owner password by ID and email after rotation", async () => {
    const users = db.collection<User>("users")
    const rotatedPassword = `${originalOwnerPassword}-rotated`
    const expectOwnerToken = async (
      identification: string,
      password: string
    ) => {
      const { body } = (await service.authPOST(
        identification,
        password
      )) as Success<AuthToken>
      expect(decodeAuthToken(body).user).toBe(ownerId)
    }

    await expect(service.authPOST(ownerId, rotatedPassword)).rejects.toBe(
      error401BadCredentials
    )
    expect(await service.userGET(ownerId, ownerId)).toBe(error404UserUnknown)
    expect(await users.findOne({ id: ownerId })).toBeNull()
    await expectOwnerToken(ownerId, originalOwnerPassword)

    const storedOwner = await users.findOne({ id: ownerId })
    if (!storedOwner?.hash)
      throw new Error("Expected a bootstrapped owner hash")
    expect(await service.userGET(ownerId, ownerId)).toMatchObject({
      statusCode: 200,
      body: { id: ownerId, isOwner: true },
    })

    await expect(
      comparePassword(originalOwnerPassword, storedOwner.hash)
    ).resolves.toBe(true)
    await expectOwnerToken(ownerId, originalOwnerPassword)
    await expectOwnerToken(storedOwner.email, originalOwnerPassword)

    try {
      process.env.SIMPLE_COMMENT_MODERATOR_PASSWORD = rotatedPassword

      for (const identification of [ownerId, storedOwner.email]) {
        await expect(
          service.authPOST(identification, originalOwnerPassword)
        ).rejects.toBe(error401BadCredentials)
        await expectOwnerToken(identification, rotatedPassword)
      }
      expect(await users.findOne({ id: ownerId })).toEqual(storedOwner)
    } finally {
      process.env.SIMPLE_COMMENT_MODERATOR_PASSWORD = originalOwnerPassword
    }
  })

  test("persists role 0 for regular registration and role 2 for owner bootstrap", async () => {
    const users = db.collection<User>("users")
    await service.authPOST(ownerId, originalOwnerPassword)
    expect(await service.userGET(ownerId, ownerId)).toMatchObject({
      statusCode: 200,
      body: { privilege: Privilege.Owner, isOwner: true },
    })
    expect(await users.findOne({ id: ownerId })).toMatchObject({
      privilege: Privilege.Admin,
    })

    const newUser = {
      id: regular.id,
      name: regular.name,
      email: regular.email,
      password: mockPassword(),
    }
    expect(await service.userPOST(newUser, ownerId)).toMatchObject({
      statusCode: 201,
      body: { privilege: Privilege.User, isModerator: false },
    })
    expect(await users.findOne({ id: regular.id })).toMatchObject({
      privilege: Privilege.User,
    })
  })

  test("initializes only a missing stored owner privilege", async () => {
    const users = db.collection<User>("users")
    await users.insertOne({ ...account(ownerId), isAdmin: false })

    expect(await service.userGET(ownerId)).toMatchObject({
      body: { privilege: Privilege.Owner, isOwner: true },
    })
    expect(await users.findOne({ id: ownerId })).not.toHaveProperty("privilege")

    await service.authPOST(ownerId, originalOwnerPassword)
    expect(await users.findOne({ id: ownerId })).toMatchObject({
      privilege: Privilege.Admin,
    })

    await users.updateOne(
      { id: ownerId },
      { $set: { privilege: Privilege.User } }
    )
    await service.authPOST(ownerId, originalOwnerPassword)
    expect(await service.userGET(ownerId, ownerId)).toMatchObject({
      body: { privilege: Privilege.Owner, isOwner: true },
    })
    expect(await users.findOne({ id: ownerId })).toMatchObject({
      privilege: Privilege.User,
    })
  })

  test("derives roles in account and discussion reads without rewriting legacy users", async () => {
    const users = db.collection<User>("users")
    const legacy = { ...account("legacy-account"), isAdmin: true }
    await users.insertMany([legacy, moderator, regular])
    const topic = mockTopic("privileges-")
    const parent = {
      id: "privilege-comment",
      parentId: topic.id,
      text: "A comment",
      userId: legacy.id,
      dateCreated: new Date(),
    }
    const reply = {
      ...parent,
      id: "privilege-reply",
      parentId: parent.id,
      userId: moderator.id,
    }
    await db.collection("comments").insertMany([topic, parent, reply])

    const legacyRole = { privilege: Privilege.User, isAdmin: false }
    const replyRole = { privilege: Privilege.Moderator, isModerator: true }
    expect(await service.userGET(legacy.id)).toMatchObject({ body: legacyRole })
    expect(await service.commentGET(parent.id)).toMatchObject({
      body: { user: legacyRole, replies: [{ user: replyRole }] },
    })
    expect(await service.topicGET(topic.id)).toMatchObject({
      body: {
        replies: expect.arrayContaining([
          expect.objectContaining({
            id: parent.id,
            user: expect.objectContaining(legacyRole),
          }),
          expect.objectContaining({
            id: reply.id,
            user: expect.objectContaining(replyRole),
          }),
        ]),
      },
    })
    expect(
      await service.userPUT(regular.id, { name: "Changed" }, legacy.id)
    ).toMatchObject({
      statusCode: 403,
    })
    expect(await users.findOne({ id: legacy.id })).not.toHaveProperty(
      "privilege"
    )
  })

  test.each([
    { actor: regular, target: moderator, allowed: false },
    { actor: moderator, target: regular, allowed: false },
    { actor: admin, target: regular, allowed: true },
    { actor: admin, target: moderator, allowed: true },
    { actor: admin, target: peer, allowed: false },
    { actor: admin, target: owner, allowed: false },
    { actor: owner, target: admin, allowed: true },
  ])(
    "allows $actor.id to administer $target.id only when authorized ($allowed)",
    async ({ actor, target, allowed }) => {
      const users = db.collection<User>("users")
      await users.insertMany([{ ...actor }, { ...target }])
      const name = "Updated Profile"
      const update = await service.userPUT(target.id, { name }, actor.id)

      expect(update.statusCode).toBe(allowed ? 204 : 403)
      expect(await users.findOne({ id: target.id })).toMatchObject({
        name: allowed ? name : target.name,
      })

      const deletion = await service.userDELETE(target.id, actor.id)
      expect(deletion.statusCode).toBe(allowed ? 202 : 403)
      expect(await users.findOne({ id: target.id })).toMatchObject(
        allowed ? { dateDeleted: expect.any(Date) } : { name: target.name }
      )
    }
  )

  test.each([
    { target: regular, actor: regular },
    { target: regular, actor: admin },
    { target: guest, actor: guest },
  ])(
    "rejects a matching rename of $target.id by $actor.id without changing the profile",
    async ({ target, actor }) => {
      const users = db.collection<User>("users")
      await users.insertMany([{ ...regular }, { ...admin }, { ...guest }])
      const previous = await users.findOne({ id: target.id })

      const response = await service.userPUT(
        target.id,
        {
          name: "Ari Willow Beaconhurst",
          email: "updated@example.com",
        },
        actor.id
      )

      expect(response.statusCode).toBe(400)
      expect(response.body).toBe("Please choose another display name.")
      expect(await users.findOne({ id: target.id })).toEqual(previous)
    }
  )

  test.each([{}, { name: "Ari Willow Beaconhurst" }])(
    "preserves the stored matching name on an email edit with %j",
    async fields => {
      const users = db.collection<User>("users")
      const name = " Ari Willow Beaconhurst "
      const email = "updated@example.com"
      await users.insertOne({ ...guest, name })

      expect(
        await service.userPUT(guest.id, { ...fields, email }, guest.id)
      ).toMatchObject({ statusCode: 204, body: { name, email } })
      expect(await users.findOne({ id: guest.id })).toMatchObject({
        name,
        email,
      })
    }
  )

  test("preserves a concurrent rename during an email-only update", async () => {
    const users = db.collection("users")
    await users.insertOne({ ...regular })
    const name = "Accepted Rename"
    const email = "updated@example.com"
    const update = jest
      .spyOn(Collection.prototype, "findOneAndUpdate")
      .mockImplementationOnce(
        async (filter, change, options?: FindOneAndUpdateOptions) => {
          update.mockRestore()
          expect(
            await service.userPUT(regular.id, { name }, regular.id)
          ).toMatchObject({ statusCode: 204, body: { name } })
          return users.findOneAndUpdate(filter, change, { ...options })
        }
      )

    try {
      expect(
        await service.userPUT(regular.id, { email }, regular.id)
      ).toMatchObject({
        statusCode: 204,
        body: { name, email },
      })
      expect(await users.findOne({ id: regular.id })).toMatchObject({
        name,
        email,
      })
    } finally {
      update.mockRestore()
    }
  })

  test("keeps ordinary and owner self-service available for permitted fields", async () => {
    const users = db.collection<User>("users")
    await users.insertMany([{ ...regular }, { ...owner }])
    const name = "Updated Profile"

    for (const user of [regular, owner]) {
      expect(await service.userPUT(user.id, { name }, user.id)).toMatchObject({
        statusCode: 204,
        body: { name },
      })
    }

    expect(
      await service.userPUT(ownerId, { email: "new@example.com" }, ownerId)
    ).toMatchObject({ statusCode: 403 })
    expect(
      await service.userPUT(
        ownerId,
        { password: "different-password" },
        ownerId
      )
    ).toMatchObject({ statusCode: 403 })
    expect(await service.userDELETE(ownerId, ownerId)).toMatchObject({
      statusCode: 403,
    })
    expect(await users.findOne({ id: ownerId })).toMatchObject({
      email: owner.email,
      hash: owner.hash,
    })
  })

  describe("Reserved deleted account IDs", () => {
    test("uses one active account read for the authenticated self profile", async () => {
      await db.collection("users").insertOne(regular)
      const read = jest.spyOn(Collection.prototype, "findOne")
      try {
        expect(await service.userGET(regular.id, regular.id)).toMatchObject({
          statusCode: 200,
          body: { id: regular.id, email: regular.email },
        })
        expect(read).toHaveBeenCalledTimes(1)
      } finally {
        read.mockRestore()
      }
    })

    test("applies public profile policy to a missing owner or guest", async () => {
      await db.collection("users").insertOne(regular)
      const publicRead = jest.replaceProperty(policy, "canPublicReadUser", true)
      const guestRead = jest.replaceProperty(policy, "canGuestReadUser", true)
      try {
        const anonymous = await service.userGET(regular.id)
        expect(anonymous.statusCode).toBe(200)
        expect(anonymous.body).not.toHaveProperty("email")
        const guestId = generateGuestId()
        for (const id of [ownerId, guestId]) {
          expect(await service.userGET(regular.id, id)).toEqual(anonymous)
        }
        publicRead.replaceValue(false)
        for (const id of [ownerId, guestId]) {
          expect(await service.userGET(regular.id, id)).toBe(
            error401UserNotAuthenticated
          )
        }
      } finally {
        publicRead.restore()
        guestRead.restore()
      }
    })

    test("verifies only the active account identified by the session", async () => {
      await db.collection("users").insertMany([regular, owner])
      const activeToken = getAuthToken(regular.id)
      const missingToken = getAuthToken("unknown-account")
      expect(await service.verifyGET(activeToken)).toMatchObject({
        statusCode: 200,
        body: { user: regular.id },
      })
      expect(await service.verifyGET(missingToken)).toBe(
        error401UserNotAuthenticated
      )

      expect(await service.userDELETE(regular.id, ownerId)).toBe(
        success202UserDeleted
      )
      expect(await service.verifyGET(activeToken)).toBe(
        error401UserNotAuthenticated
      )
    })

    const dateDeleted = new Date("2026-01-01T12:00:00Z")
    const signup = (id: string) => ({
      id,
      name: regular.name,
      email: regular.email,
      password: mockPassword(),
    })

    test("hides a seeded reservation from account reads and listings", async () => {
      const users = db.collection("users")
      await users.insertMany([{ ...admin }, { id: regular.id, dateDeleted }])

      expect(await service.userGET(regular.id, admin.id)).toBe(
        error404UserUnknown
      )
      for (const viewer of [undefined, admin.id]) {
        expect(await service.userListGET(viewer)).toMatchObject({
          statusCode: 200,
          body: [{ id: admin.id }],
        })
      }
    })

    test("rejects login and signup for a reserved ID", async () => {
      await db.collection("users").insertOne({ id: regular.id, dateDeleted })

      await expect(service.authPOST(regular.id, mockPassword())).rejects.toBe(
        error404UserUnknown
      )
      expect(await service.userPOST(signup(regular.id))).toMatchObject({
        statusCode: 409,
      })
    })

    test("rejects bootstrap using a reserved guest or owner ID", async () => {
      const guestId = generateGuestId()
      await db.collection("users").insertMany([
        { id: guestId, dateDeleted },
        { id: ownerId, dateDeleted },
      ])

      const generateId = jest
        .spyOn(backendUtilities, "generateGuestId")
        .mockReturnValueOnce(guestId)
      try {
        expect(await service.gauthPOST(signup(guestId))).toMatchObject({
          statusCode: 409,
        })
        expect(
          await db
            .collection("users")
            .countDocuments({ id: guestId, dateDeleted })
        ).toBe(1)
      } finally {
        generateId.mockRestore()
      }
      await expect(
        service.authPOST(ownerId, getBackendEnv().moderatorPassword)
      ).rejects.toBe(error404UserUnknown)
      expect(await service.userGET(ownerId, ownerId)).toBe(error404UserUnknown)
    })

    test("applies anonymous registration rules to an inactive actor", async () => {
      const { id } = moderator
      await db.collection("users").insertOne({ id, dateDeleted })
      const publicSignup = jest.replaceProperty(
        policy,
        "canPublicCreateUser",
        false
      )
      try {
        expect(await service.userPOST(signup(regular.id), id)).toMatchObject({
          statusCode: 401,
        })
        publicSignup.replaceValue(true)
        expect(
          await service.userPOST(
            { ...signup(regular.id), isVerified: true },
            id
          )
        ).toMatchObject({ statusCode: 403 })
        expect(await service.userPOST(signup(regular.id), id)).toMatchObject({
          statusCode: 201,
          body: { id: regular.id, privilege: Privilege.User },
        })
      } finally {
        publicSignup.restore()
      }
    })

    test("removes the reservation from comment authors and denies author access", async () => {
      await db
        .collection("users")
        .insertMany([{ ...moderator }, { id: regular.id, dateDeleted }])
      const topic = mockTopic("reserved-author-")
      const published: Comment = {
        id: "published-by-deleted-account",
        parentId: topic.id,
        userId: regular.id,
        text: "A public comment",
        dateCreated: new Date(),
      }
      const held: Comment = {
        ...published,
        id: "held-by-deleted-account",
        isApproved: false,
        heldReason: "Review required",
      }
      await db.collection("comments").insertMany([topic, published, held])

      expect(await service.commentGET(held.id, regular.id)).toMatchObject({
        statusCode: 404,
      })
      expect(await service.commentGET(held.id, moderator.id)).toMatchObject({
        statusCode: 200,
        body: { text: held.text, heldReason: held.heldReason },
      })
      const result = await service.topicGET(topic.id, regular.id)
      expect(result).toMatchObject({ statusCode: 200 })
      expect(result).toEqual(await service.topicGET(topic.id))
      const replies = (result.body as Discussion).replies
      expect(replies).toMatchObject([
        { id: published.id, text: published.text },
      ])
      expect(replies?.[0].user?.id).toBeUndefined()

      const direct = await service.commentGET(published.id)
      expect(direct).toMatchObject({
        statusCode: 200,
        body: { text: published.text },
      })
      expect((direct.body as Comment).user?.id).toBeUndefined()
      expect(
        await service.commentPUT(published.id, "An edit", regular.id)
      ).toBe(error401UserNotAuthenticated)
      expect(await service.commentDELETE(published.id, regular.id)).toBe(
        error401UserNotAuthenticated
      )
      expect(
        await service.commentPOST(topic.id, "A new comment", regular.id)
      ).toBe(error401UserNotAuthenticated)

      const publicRead = jest.replaceProperty(
        policy,
        "canPublicReadDiscussion",
        false
      )
      const publicCreate = jest.replaceProperty(
        policy,
        "canFirstVisitCreateTopic",
        false
      )
      try {
        expect(await service.topicGET(topic.id, regular.id)).toBe(
          error401UserNotAuthenticated
        )
        expect(await service.topicListGET(regular.id)).toBe(
          error401UserNotAuthenticated
        )
        expect(await service.topicPOST(topic, regular.id)).toEqual({
          statusCode: 401,
          body: "Only administrators can create topics",
        })
        expect(
          await service.topicPUT(
            topic.id,
            { title: "Changed", isLocked: true },
            regular.id
          )
        ).toBe(error401UserNotAuthenticated)
        expect(await service.topicDELETE(topic.id, regular.id)).toBe(
          error401UserNotAuthenticated
        )
      } finally {
        publicRead.restore()
        publicCreate.restore()
      }
    })

    test("keeps only the original ID and deletion time and prevents reuse", async () => {
      const users = db.collection("users")
      const { insertedId } = await users.insertOne({
        ...regular,
        challenge: "abc",
        isVerified: true,
      })
      const reservation = { _id: insertedId, id: regular.id }
      const comments = db.collection("comments")
      const comment = {
        id: "kept-after-account-deletion",
        parentId: "existing-topic",
        userId: regular.id,
        text: "A comment to preserve",
        dateCreated: new Date(),
      }
      await comments.insertOne({ ...comment })

      expect(await service.userDELETE(regular.id, regular.id)).toBe(
        success202UserDeleted
      )
      const deleted = await users.findOne(reservation)
      expect(deleted).toEqual({ ...reservation, dateDeleted: expect.any(Date) })
      expect(await comments.findOne({ id: comment.id })).toMatchObject(comment)
      expect(await service.userPOST(signup(regular.id))).toMatchObject({
        statusCode: 409,
      })
      expect(await service.userDELETE(regular.id, regular.id)).toBe(
        error401UserNotAuthenticated
      )
      expect(
        await service.userPUT(regular.id, { name: "Late edit" }, regular.id)
      ).toBe(error401UserNotAuthenticated)
      expect(await users.findOne(reservation)).toEqual(deleted)
    })

    test("rejects signup for the same ID during and after account deletion", async () => {
      const users = db.collection("users")
      await users.insertOne({ ...regular })
      const registration = signup(regular.id)
      let signupStatusDuringDeletion: number | undefined
      const replace = jest
        .spyOn(Collection.prototype, "replaceOne")
        .mockImplementationOnce(async (filter, replacement, options) => {
          replace.mockRestore()
          signupStatusDuringDeletion = (await service.userPOST(registration))
            .statusCode
          return users.replaceOne(filter, replacement, options)
        })

      try {
        expect(await service.userDELETE(regular.id, regular.id)).toBe(
          success202UserDeleted
        )
        expect(signupStatusDuringDeletion).toBe(409)
        expect((await service.userPOST(registration)).statusCode).toBe(409)
        expect(await users.countDocuments({ id: regular.id })).toBe(1)
      } finally {
        replace.mockRestore()
      }
    })

    test("preserves the first reservation when two deletions overlap", async () => {
      const users = db.collection("users")
      await users.insertMany([{ ...regular }, { ...admin }])
      let firstReservation: unknown
      const replace = jest
        .spyOn(Collection.prototype, "replaceOne")
        .mockImplementationOnce(async (filter, replacement, options) => {
          replace.mockRestore()
          expect(await service.userDELETE(regular.id, admin.id)).toBe(
            success202UserDeleted
          )
          firstReservation = await users.findOne({ id: regular.id })
          return users.replaceOne(filter, replacement, options)
        })

      try {
        expect(await service.userDELETE(regular.id, admin.id)).toBe(
          error404UserUnknown
        )
        expect(await users.findOne({ id: regular.id })).toEqual(
          firstReservation
        )
      } finally {
        replace.mockRestore()
      }
    })

    test("an update that reaches MongoDB after deletion leaves the reservation intact", async () => {
      const users = db.collection("users")
      const { insertedId } = await users.insertOne({ ...regular })
      const reservation = { _id: insertedId, id: regular.id }
      const update = jest
        .spyOn(Collection.prototype, "findOneAndUpdate")
        .mockImplementationOnce(
          async (filter, change, options?: FindOneAndUpdateOptions) => {
            update.mockRestore()
            expect(await service.userDELETE(regular.id, regular.id)).toBe(
              success202UserDeleted
            )
            return users.findOneAndUpdate(filter, change, { ...options })
          }
        )

      try {
        expect(
          await service.userPUT(regular.id, { name: "Late update" }, regular.id)
        ).toBe(error404UserUnknown)
        expect(await users.findOne(reservation)).toEqual({
          ...reservation,
          dateDeleted: expect.any(Date),
        })
      } finally {
        update.mockRestore()
      }
    })
  })
})

const longFile = `${process.cwd()}/src/tests/veryLongRandomTestString`
const veryLongString = fs.readFileSync(longFile, "utf8")

const adminUnsafeUserProperties: (keyof User | "password")[] = [
  "hash",
  "_id",
  "password",
]
const publicUnsafeUserProperties: (keyof User | "password")[] = [
  ...adminUnsafeUserProperties,
  "email",
  "isVerified",
]
const yearSeconds = 60 * 60 * 24 * 365

const decodeAuthToken = (token: AuthToken): TokenClaim => {
  const jwtSecret = process.env.JWT_SECRET
  if (jwtSecret === undefined)
    throw new Error("JWT_SECRET is not set in the environment variables")
  return jwt.verify(token, jwtSecret) as TokenClaim
}

// Verification functions
const isPublicSafeUser = (u: Partial<User>): u is PublicSafeUser =>
  (Object.keys(u) as (keyof User)[]).every(
    key => !publicUnsafeUserProperties.includes(key)
  )

const isAdminSafeUser = (u: Partial<User>): u is AdminSafeUser =>
  (Object.keys(u) as (keyof User)[]).every(
    key => !adminUnsafeUserProperties.includes(key)
  )

// Fake data objects

const testUsers = mockUsersArray(100).map(user =>
  user.isAdmin ? { ...user, privilege: Privilege.Admin } : user
)

const mockUserInput = (prefix = ""): CreateUserPayload => {
  const { id, name, email } = mockUser(prefix)
  return { id, name, email, password: mockPassword() }
}
const testNewTopic = mockTopic("new-")
const testNewUser = mockUserInput("new-")

// This is a topic + comments that will be deleted
const testDeleteTopic: Topic = mockTopic("delete-")
const testDeleteTopicComments = mockCommentTree(20, testUsers, [
  testDeleteTopic,
])

const testTopics: Topic[] = mockTopicsArray()
const testComments = mockCommentTree(500, testUsers, testTopics)

// This user tests that login happens
const authUserTest = {
  ...mockUser("auth-"),
  isAdmin: true,
  privilege: Privilege.Admin,
  password: mockPassword(),
  email: mockEmail(),
}

// Testing randomly from testGroupUsers causes test fails if the user has been
// deleted or otherwise altered. Using this function ensures that users are not
// used again
const usedUsersTest: User[] = []
/** Return user from the mock pool, filtered optionally by a predicate
 * and then add the user to used pool
 */
const getTargetUser = (p: (u: User) => boolean = () => true) => {
  const user = getAuthUser(p)
  usedUsersTest.push(user)
  return user
}
/** Return user from the unused pool, filtered optionally by a predicate */
const getAuthUser = (p: (u: User) => boolean = (_u: User) => true) => {
  const user = chooseRandomElement(
    testUsers
      .filter(t => !usedUsersTest.map(u => u.id).includes(t.id))
      .filter(p)
  )
  return user
}

// This comment will be inserted
const newCommentAuthor = getTargetUser()
const newCommentTest: Pick<Comment, "text" | "userId" | "parentId"> = {
  text: randomString(alphaUserInput, policy.maxCommentLengthChars - 1),
  parentId: chooseRandomElement(testComments).id,
  userId: newCommentAuthor.id,
}

describe("Full API service test", () => {
  let testAllUsers: User[] = []
  let service: MongodbService
  let _client: MongoClient
  let db: Db

  beforeAll(async () => {
    const connectionString = MONGO_URI
    const databaseName = MONGO_DB

    service = new MongodbService(connectionString, databaseName)
    _client = await service.getClient()
    db = await service.getDb()

    // authUserTest needs a real hash
    const hash = await hashPassword(authUserTest.password)

    testAllUsers = [...testUsers, { ...authUserTest, hash }]
    const users = db.collection("users")
    await users.insertMany(testAllUsers)
    const comments = db.collection<Comment | DeletedComment | Discussion>(
      "comments"
    )

    // This insert includes both topics and comments
    await comments.insertMany([...testComments, ...testDeleteTopicComments])
  }, 120000)

  afterAll(async () => {
    await db.dropDatabase()
    await service.close()
  }, 120000)

  test("POST to auth with unknown credentials should return error 404", () => {
    expect.assertions(1)
    const unknownUserId = randomString()
    const unknownPassword = randomString(alphaUserInput)
    return service
      .authPOST(unknownUserId, unknownPassword)
      .catch(e => expect(e).toEqual(error404UserUnknown))
  })
  test("POST to auth with incorrect password should 401", () => {
    expect.assertions(1)
    const testAdmin = getAuthUser(u => u.isAdmin!)
    const badPassword = mockPassword()
    return service
      .authPOST(testAdmin.id, badPassword)
      .catch(e => expect(e).toEqual(error401BadCredentials))
  })
  test("POST to auth with user id and correct password should return auth token", () => {
    const lowerBoundExp = getExpirationTime(yearSeconds)
    return service
      .authPOST(authUserTest.id, authUserTest.password)
      .then((value: Success<AuthToken>) => {
        const claim = decodeAuthToken(value.body)
        const upperBoundExp = getExpirationTime(yearSeconds)
        expect(claim.user).toBe(authUserTest.id)
        expect([lowerBoundExp, upperBoundExp]).toContain(claim.exp)
      })
  })
  test("POST to auth with email and correct password should return auth token", () => {
    const lowerBoundExp = getExpirationTime(yearSeconds)
    return service
      .authPOST(authUserTest.email, authUserTest.password)
      .then((value: Success<AuthToken>) => {
        const claim = decodeAuthToken(value.body)
        const upperBoundExp = getExpirationTime(yearSeconds)
        expect(claim.user).toBe(authUserTest.id)
        expect([lowerBoundExp, upperBoundExp]).toContain(claim.exp)
      })
  })
  // hardcoded moderator should always be able to log in
  test("POST to auth with hardcoded credentials should return auth token", () => {
    const moderatorId = process.env.SIMPLE_COMMENT_MODERATOR_ID
    if (!moderatorId) throw "SIMPLE_COMMENT_MODERATOR_ID is not defined"
    const moderatorPassword = process.env.SIMPLE_COMMENT_MODERATOR_PASSWORD
    if (!moderatorPassword)
      throw "SIMPLE_COMMENT_MODERATOR_PASSWORD is not defined"
    return service
      .authPOST(moderatorId, moderatorPassword)
      .then((value: Success<AuthToken>) =>
        expect(value.statusCode).toEqual(200)
      )
  })
  // User Create
  test("POST to /user with id should return user with same id and 201 User created", () => {
    const adminUser = getAuthUser(u => u.isAdmin!)
    return service.userPOST(testNewUser, adminUser.id).then(value => {
      expect(value).toHaveProperty("statusCode", 201)
      expect(value).toHaveProperty("body")
      expect(value.body).toHaveProperty("email", testNewUser.email)
      expect(value.body).toHaveProperty("id", testNewUser.id)
    })
  })

  test("POST to /user without id should return 400: Invalid user id 'undefined'", () => {
    const adminUser = getAuthUser(u => u.isAdmin!)
    const testUserWithoutId = { ...testNewUser } as Partial<CreateUserPayload>
    delete testUserWithoutId.id
    return service
      .userPOST(testUserWithoutId as CreateUserPayload, adminUser.id)
      .then(value => {
        expect(value).toEqual({
          "body": "Invalid user id 'undefined'",
          "statusCode": 400,
        })
      })
  })

  test.each(["ab1-_", "a".repeat(36)])(
    "POST to /user saves the valid registered handle %s unchanged",
    async id => {
      const adminUser = getAuthUser(u => u.isAdmin!)
      const account = { ...testNewUser, id, email: mockEmail() }
      const result = await service.userPOST(account, adminUser.id)
      expect(result).toMatchObject({ statusCode: 201, body: { id } })
      expect(await db.collection("users").findOne({ id })).toMatchObject({ id })
    }
  )

  test.each(["abc", "abcd", "a".repeat(37), "Abcde", "abc d", "abc.d"])(
    "POST to /user rejects the invalid registered handle %s",
    async id => {
      const result = await service.userPOST({ ...testNewUser, id })
      expect(result).toEqual({
        statusCode: 400,
        body: expect.any(String),
      })
      expect(validateRegisteredHandle(id)).toEqual({
        isValid: false,
        reason: result.body,
      })
    }
  )

  test("POST to /user with guest id and admin credentials should fail", async () => {
    const guestUser = { ...testNewUser, id: generateGuestId() }
    const authUser = getAuthUser(u => u.isAdmin!)
    const e = await service.userPOST(guestUser, authUser.id)
    expect(e).toHaveProperty("statusCode", 403)
    expect(validateRegisteredHandle(guestUser.id)).toEqual({
      isValid: false,
      reason: e.body,
    })
  })
  test("creates an active guest and its recovery credentials before issuing a session", async () => {
    const profile = { name: "Guest Account", email: "guest@example.test" }
    const created = await service.gauthPOST({
      ...profile,
      name: ` ${profile.name} `,
    })
    if (typeof created.body === "string") throw new Error(created.body)
    const { id, token } = created.body

    expect(created.statusCode).toBe(200)
    const stored = await service.userGET(id, id)
    expect(stored).toMatchObject({
      statusCode: 200,
      body: { id, ...profile, challenge: expect.any(String) },
    })
    expect(decodeAuthToken(token).user).toBe(id)
    expect(
      await service.userPOST({ ...profile, id, password: "" }, id)
    ).toMatchObject({ statusCode: 403 })
  })
  if (policy.canPublicCreateUser === true) {
    test("POST to /user without credentials should create user", async () => {
      const id = mockUserId()
      const name = randomString(alphaUserInput).trim()
      const email = mockEmail()
      const newUser = {
        id,
        name,
        email,
        password: mockPassword(),
      }
      expect.assertions(1)
      const response = await service.userPOST(newUser)
      expect(response).toEqual({
        body: {
          email,
          id,
          name,
          privilege: Privilege.User,
          isModerator: false,
          isAdmin: false,
          isOwner: false,
        },
        statusCode: 201,
      })
    })
    test("POST to /user with admin-only properties without credentials should error 403", async () => {
      const newUser = { ...mockUserInput(), isVerified: true }
      expect.assertions(1)
      const e = await service.userPOST(newUser)
      expect(e).toEqual({
        statusCode: 403,
        body: "Forbidden to modify isVerified",
      })
    })
    test("POST to /user with admin-only properties without admin credentials should error 403", async () => {
      const newUser = { ...mockUserInput(), isVerified: true }
      const ordinaryUser = getAuthUser(u => !u.isAdmin)
      expect.assertions(1)
      const e = await service.userPOST(newUser, ordinaryUser.id)
      expect(e).toEqual({
        statusCode: 403,
        body: "Forbidden to modify isVerified",
      })
    })
  } else {
    // policy is canPublicCreateUser = false
    test("POST to /user without admin credentials should fail", async () => {
      const newUser = { ...mockUserInput(), isVerified: false }
      expect.assertions(1)
      const e = await service.userPOST(newUser)
      expect(e).toHaveProperty("statusCode", 401)
    })
    test("POST to /user without admin credentials should fail", () => {
      const newUser = { ...mockUserInput(), isVerified: false }
      const ordinaryUser = getAuthUser(u => !u.isAdmin)
      expect.assertions(1)
      return service
        .userPOST(newUser, ordinaryUser.id)
        .catch(error => expect(error).toHaveProperty("statusCode", 403))
    })
  }
  test("POST to /user with a guestUserId as targetId should fail", async () => {
    const newUser = {
      ...mockUserInput(),
      id: generateGuestId(),
    }

    const adminUser = getAuthUser(u => u.isAdmin!)
    expect.assertions(1)
    const e = await service.userPOST(newUser, adminUser.id)
    expect(e).toHaveProperty("statusCode", 403)
  })
  test("POST to /user with existing username should return 409 user exists", async () => {
    const authUser = getAuthUser(u => u.isAdmin!)
    const duplicateUser = mockUserInput("duplicate-")
    expect.assertions(1)
    await service.userPOST(duplicateUser, authUser.id)
    const e = await service.userPOST(duplicateUser, authUser.id)
    expect(e).toEqual({
      ...error409UserExists,
      body: `UserId '${duplicateUser.id}' exists`,
    })
  })
  test("GET to /auth with newly created user should return authtoken", () => {
    const lowerBoundExp = getExpirationTime(yearSeconds)
    return service
      .authPOST(testNewUser.id!, testNewUser.password)
      .then((value: Success<AuthToken>) => {
        const claim = decodeAuthToken(value.body)
        const upperBoundExp = getExpirationTime(yearSeconds)
        expect(claim.user).toBe(testNewUser.id)
        expect([lowerBoundExp, upperBoundExp]).toContain(claim.exp)
      })
  })

  // User Read
  test("GET to /user/{userId} with an unknown target user should return 404 unknown user", () => {
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    const unknownTargetUser = mockUser()
    expect.assertions(1)
    return service
      .userGET(unknownTargetUser.id, adminUserTest.id)
      .then(e => expect(e).toBe(error404UserUnknown))
  })
  test("returns 401 for a profile read with an inactive actor when public reads are disabled", async () => {
    const targetUser = getAuthUser()
    const unknownAuthUser = mockUser()
    const originalCanPublicReadUser = policy.canPublicReadUser

    policy.canPublicReadUser = false

    try {
      expect.assertions(1)
      const e = await service.userGET(targetUser.id, unknownAuthUser.id)
      expect(e).toBe(error401UserNotAuthenticated)
    } finally {
      policy.canPublicReadUser = originalCanPublicReadUser
    }
  })
  test("GET to /user/{userId} with an unknown authenticating user and public user reads enabled should return public user and 200", async () => {
    const targetUser = getAuthUser(u => !u.isAdmin)
    const unknownAuthUser = mockUser()
    const originalCanPublicReadUser = policy.canPublicReadUser

    policy.canPublicReadUser = true

    try {
      const res = await service.userGET(targetUser.id, unknownAuthUser.id)
      expect(res).toHaveProperty("statusCode", 200)
      expect(res.body).toHaveProperty("id", targetUser.id)
      expect(res.body).toHaveProperty("name", targetUser.name)
      expect(res.body).not.toHaveProperty("hash")
      expect(res.body).not.toHaveProperty("email")
    } finally {
      policy.canPublicReadUser = originalCanPublicReadUser
    }
  })
  test("GET to /user/{userId} with admin credentials should return user and 200", () => {
    const targetUser = getTargetUser()
    const authAdminUser = getAuthUser(u => u.isAdmin!)
    return service
      .userGET(targetUser.id, authAdminUser.id)
      .then((res: Success<PublicSafeUser | AdminSafeUser> | Error) => {
        expect(res).toHaveProperty("statusCode", 200)
        expect(res).toHaveProperty("body")
        expect(res.body).toHaveProperty("id", targetUser.id)
        expect(res.body).toHaveProperty("name", targetUser.name)
        expect(res.body).not.toHaveProperty("hash")
        expect(res.body).toHaveProperty("email")
      })
  })
  test("GET to /user should return list of users", () => {
    return service
      .userListGET()
      .then((res: Success<AdminSafeUser[] | PublicSafeUser[]> | Error) => {
        if (res instanceof Error) return // Type guard. This will never be an Error in practice, which would instead by passed to .catch

        const resBody = res.body as Record<string, unknown>[]

        expect(res.statusCode).toBe(200)
        expect(resBody.map(u => u.id)).toEqual(
          expect.arrayContaining(testAllUsers.map(u => u.id))
        )
        const checkProp = (prop: string) => resBody.some(u => u[prop])
        expect(checkProp("email")).toBe(false)
        expect(checkProp("hash")).toBe(false)
      })
  })
  test("GET to /user with admin credentials can return list of users with email", () => {
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    return service
      .userListGET(adminUserTest.id)
      .then((res: Success<AdminSafeUser[] | PublicSafeUser[]> | Error) => {
        if (res instanceof Error) return // type guard only, res will never be Error here
        const resbody = res.body as Record<string, unknown>[]
        expect(res.statusCode).toBe(200)
        expect(resbody.map(u => u.id)).toEqual(
          expect.arrayContaining(testAllUsers.map(u => u.id))
        )
        const checkProp = (prop: string) => resbody.some(u => u[prop])
        expect(checkProp("email")).toBe(true)
        expect(checkProp("hash")).toBe(false)
      })
  }) // get to /user/{userId} should return user

  test("GET to /user/{userId} with public user", () => {
    const user = getAuthUser()
    return service
      .userGET(user.id)
      .then((res: Success<PublicSafeUser | AdminSafeUser> | Error) => {
        expect(res).toHaveProperty("statusCode", 200)
        expect(res.body).toHaveProperty("id", user.id)
        expect(res.body).toHaveProperty("name", user.name)
        expect(res.body).not.toHaveProperty("hash")
        expect(res.body).not.toHaveProperty("email")
      })
  })
  // User Update
  test("PUT to /user/{userId} with no credentials should return 401", async () => {
    const targetUser = getTargetUser()
    expect.assertions(1)
    const e = await service.userPUT(targetUser.id, targetUser)
    expect(e).toBe(error401UserNotAuthenticated)
  })
  test("PUT to /user/{userId} with improper credentials should return 403", async () => {
    const targetUser = getTargetUser()
    const ordinaryUser = getAuthUser(u => !u.isAdmin)
    expect.assertions(1)
    const e = await service.userPUT(
      targetUser.id,
      { name: targetUser.name },
      ordinaryUser.id
    )
    expect(e.statusCode).toBe(403)
  })
  test("PUT to /user/{userId} with public, own credentials cannot modify isAdmin", async () => {
    const ordinaryUser = getTargetUser(u => !u.isAdmin)
    const updatedUser = { ...ordinaryUser, isAdmin: true }
    expect.assertions(1)
    const e = await service.userPUT(
      updatedUser.id,
      updatedUser,
      ordinaryUser.id
    )
    expect(e).toBe(error403ForbiddenToModify)
  })
  test("PUT to /user/{userId} with public, own credentials cannot modify isVerified", async () => {
    const ordinaryUser = getTargetUser(u => !u.isAdmin)
    expect.assertions(1)
    const e = await service.userPUT(
      ordinaryUser.id,
      { isVerified: true },
      ordinaryUser.id
    )
    expect(e).toBe(error403ForbiddenToModify)
  })
  test("PUT to /user/{userId} with own credentials should alter user return 204 User updated", () => {
    const targetUser = getTargetUser()
    const updatedUser = {
      id: targetUser.id,
      name: randomString(alphaUserInput, 25),
    }
    return service
      .userPUT(updatedUser.id, updatedUser, targetUser.id)
      .then((res: Success<PublicSafeUser | AdminSafeUser> | Error) => {
        if (res instanceof Error) return // type guard only, res will never be Error here
        const resbody = res.body as { name: string }

        expect(res).toHaveProperty("statusCode", 204)
        expect(res).toHaveProperty("body")
        expect(resbody.name).toBe(updatedUser.name)
        expect(isAdminSafeUser(resbody)).toBe(true)
      })
  })
  test("PUT to /user/{userId} with very long password should not timeout", () => {
    const targetUser = getTargetUser()
    const updatedUser = {
      id: targetUser.id,
      name: randomString(alphaUserInput, 25),
      password: veryLongString,
    }
    return service
      .userPUT(updatedUser.id, updatedUser, targetUser.id)
      .then((res: Success<AdminSafeUser> | Error) => {
        if (res instanceof Error) return
        const resbody = res.body as Partial<User>
        expect(res).toHaveProperty("statusCode", 204)
        expect(res).toHaveProperty("body")
        expect(resbody.name).toBe(updatedUser.name)
        expect(isAdminSafeUser(resbody)).toBe(true)
      })
  })
  test("PUT to /user/{userId} with invalid name, email, password should fail", async () => {
    const targetUser = getTargetUser(u => !u.isAdmin && !u.isVerified)
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    const updatedUser: UpdateUser = {
      name: " ",
      email: " ",
      password: " ",
      isVerified: true,
    }
    expect.assertions(1)
    const e = await service.userPUT(
      targetUser.id,
      updatedUser,
      adminAuthUser.id
    )
    expect(e).toHaveProperty("statusCode", 400)
  })
  test("PUT to /user/{userId} with admin credentials should alter user return 204 User updated", () => {
    const targetUser = getTargetUser(u => !u.isAdmin && !u.isVerified)
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    const updatedUser: User = {
      id: targetUser.id,
      email: targetUser.email,
      name: randomString(alphaUserInput, 25),
      isVerified: true,
    }
    return service
      .userPUT(updatedUser.id, updatedUser, adminAuthUser.id)
      .then((res: Success<AdminSafeUser> | Error) => {
        expect(res).toHaveProperty("statusCode", 204)
        expect(res).toHaveProperty("body", toAdminSafeUser(updatedUser))
        expect(res.body).toHaveProperty("isAdmin", false)
        expect(res.body).toHaveProperty("isVerified", true)
      })
  })

  test("Admins should be able to modify guest users", async () => {
    const guestUser = { name: "Guest for update", email: mockEmail() }
    const created = await service.gauthPOST(guestUser)
    if (typeof created.body === "string") throw new Error(created.body)
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    const updatedGuestUser: User = {
      ...guestUser,
      id: created.body.id,
      name: randomString(alphaUserInput, 25),
    }

    expect.assertions(1)
    return service
      .userPUT(updatedGuestUser.id, updatedGuestUser, adminAuthUser.id)
      .then((res: Success<AdminSafeUser> | Error) => {
        expect(res).toMatchObject({
          statusCode: 204,
          body: toAdminSafeUser(updatedGuestUser),
        })
      })
  })

  test("Guest users should never be made into admins", async () => {
    const guestUser = { name: "Guest for role check", email: mockEmail() }
    const created = await service.gauthPOST(guestUser)
    if (typeof created.body === "string") throw new Error(created.body)
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    const updatedGuestUser: User = {
      ...guestUser,
      id: created.body.id,
      name: randomString(alphaUserInput, 25),
      isAdmin: true,
    }
    expect.assertions(1)

    const e = await service.userPUT(
      updatedGuestUser.id,
      updatedGuestUser,
      adminAuthUser.id
    )

    expect(e).toBe(error403ForbiddenToModify)
  })
  test("PUT to /user/{userId} where userId does not exist (and admin credentials) should return 404", async () => {
    const targetUser = mockUser()
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    expect.assertions(1)
    const e = await service.userPUT(
      targetUser.id,
      { name: targetUser.name },
      adminAuthUser.id
    )
    expect(e).toBe(error404UserUnknown)
  })

  // User Delete
  test("DELETE to /user/{userId} with no credentials should return 401", async () => {
    const user = getTargetUser()
    expect.assertions(1)
    const e = await service.userDELETE(user.id)
    expect(e).toBe(error401UserNotAuthenticated)
  })
  test("DELETE to /user/{userId} with improper credentials should return 403", async () => {
    const userToDelete = getTargetUser()
    const improperAuthUser = getAuthUser(
      u => !u.isAdmin && u.id !== userToDelete.id
    )
    expect.assertions(1)
    const e = await service.userDELETE(userToDelete.id, improperAuthUser.id)
    expect(e).toBe(error403UserNotAuthorized)
  })
  test("DELETE to /user/{userId} where userId does not exist and admin credentials should return 404", async () => {
    const nonExistentUser = mockUser()
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    expect.assertions(1)
    const e = await service.userDELETE(nonExistentUser.id, adminAuthUser.id)
    expect(e).toBe(error404UserUnknown)
  })
  test("DELETE to /user/{userId} with hardcoded admin userId should return 403", async () => {
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    const simpleCommentModeratorId = process.env.SIMPLE_COMMENT_MODERATOR_ID
    if (!simpleCommentModeratorId)
      throw "SIMPLE_COMMENT_MODERATOR_ID is not defined"
    expect.assertions(1)
    const e = await service.userDELETE(
      simpleCommentModeratorId,
      adminAuthUser.id
    )
    expect(e).toBe(error403Forbidden)
  })
  test("DELETE to /user/{userId} should delete user and return 202 User deleted", () => {
    const userToDelete = getTargetUser(user => !user.isAdmin)
    const adminAuthUser = getAuthUser(u => u.isAdmin!)
    expect.assertions(2)
    return service
      .userDELETE(userToDelete.id, adminAuthUser.id)
      .then(async res => {
        expect(res).toBe(success202UserDeleted)
        const user = await db
          .collection("users")
          .findOne({ id: userToDelete.id })
        expect(user).toMatchObject({
          id: userToDelete.id,
          dateDeleted: expect.any(Date),
        })
      })
  })
  test("DELETE to /user/{userId} by self", () => {
    const userToDelete = getTargetUser()
    expect.assertions(2)
    return service
      .userDELETE(userToDelete.id, userToDelete.id)
      .then(async res => {
        expect(res).toBe(success202UserDeleted)
        const user = await db
          .collection("users")
          .findOne({ id: userToDelete.id })
        expect(user).toMatchObject({
          id: userToDelete.id,
          dateDeleted: expect.any(Date),
        })
      })
  })
  // Comment Create
  test("POST comment to comment to /discussion/{discussionId} with too long comment should return 413 Comment too long", async () => {
    const parentComment = chooseRandomElement(testComments)
    const user = getAuthUser()

    try {
      await service.commentPOST(parentComment.id, veryLongString, user.id)
    } catch (error) {
      expect(error).toBe(error413CommentTooLong)
    }
  })
  test("POST comment to /comment/{commentId} should return comment and 201 Comment created", async () => {
    const postResponse = await service.commentPOST(
      newCommentTest.parentId,
      newCommentTest.text!,
      newCommentTest.userId!
    )

    const resbody = postResponse.body as Comment
    expect(postResponse).toHaveProperty("statusCode", 201)
    expect(postResponse).toHaveProperty("body")
    expect(resbody).toHaveProperty("text", newCommentTest.text)
    expect(resbody).toHaveProperty("user")
    expect(resbody?.user?.id).toBe(newCommentTest.userId)
  })
  test("POST comment to /comment/{commentId} without credentials should fail", async () => {
    const parentComment = chooseRandomElement(testComments)
    const text = randomString(alphaUserInput, 400)
    expect.assertions(1)
    const e = await service.commentPOST(parentComment.id, text)
    expect(e).toBe(error401UserNotAuthenticated)
  })

  test("POST comment to /comment/{commentId} with identical information within a short length of time should return 425 Possible duplicate comment", async () => {
    const originalComment = {
      parentId: chooseRandomElement(testComments).id,
      text: randomString(alphaUserInput, 400),
      userId: getAuthUser().id,
    }
    expect.assertions(1)
    await service.commentPOST(
      originalComment.parentId,
      originalComment.text,
      originalComment.userId
    )
    const e = await service.commentPOST(
      originalComment.parentId,
      originalComment.text,
      originalComment.userId
    )
    expect(e).toBe(error409DuplicateComment)
  })

  // Comment Read
  test("GET comment to /comment/{commentId} where commentId does not exist should return 404", async () => {
    const parentCommentId = generateGuestId()
    const user = getAuthUser()
    expect.assertions(1)
    const e = await service.commentGET(parentCommentId, user.id)
    expect(e).toHaveProperty("statusCode", 404)
  })
  test("GET comment to /comment/{commentId} should return the comment with 200 OK", async () => {
    const commentsWithChildren = testComments
      .filter(isComment)
      .reduce(
        (withChildren: Comment[], comment: Comment, i, arr) =>
          arr.some(c => c.parentId === comment.id)
            ? [...withChildren, comment]
            : withChildren,
        []
      )
    const randomComment = chooseRandomElement(commentsWithChildren)
    const targetComment = { ...randomComment, userId: randomComment.userId }
    const getChildren = (
      commentId: CommentId,
      allComments: (Discussion | Comment)[]
    ) =>
      allComments
        .filter(c => isComment(c))
        .filter((c: Comment | Discussion) =>
          isDiscussion(c) ? false : c.parentId === commentId
        )
    const targetChildren = getChildren(
      targetComment.id,
      testComments
    ) as Comment[]

    const res = (await service.commentGET(targetComment.id)) as Success<Comment>

    expect.assertions(10)

    const allUsers = (comments: Comment[]) => comments.map(c => c.user)
    expect(res).toHaveProperty("statusCode", 200)
    expect(res).toHaveProperty("body")
    expect(res.body).toHaveProperty("id", targetComment.id)
    expect(res.body).toHaveProperty("text", targetComment.text)
    expect(isPublicSafeUser(res.body.user!)).toBe(true)
    expect(res.body).toHaveProperty("replies")
    expect(res.body.replies?.length).toBeGreaterThan(0)
    expect(
      getChildren(res.body.id, res.body.replies!).map(r => r.id.toLowerCase())
    ).toEqual(
      expect.arrayContaining(targetChildren.map(t => t.id.toLowerCase()))
    )
    expect(res.body).toHaveProperty("user")
    expect(allUsers(res.body.replies!).every(u => isPublicSafeUser(u!))).toBe(
      true
    )
  })

  // Comment Update
  test("PUT comment to /comment/{commentId} with no credentials should return 401", async () => {
    const randomComment = chooseRandomElement(testComments.filter(isComment))
    const updateText = randomString(alphaUserInput)
    expect.assertions(1)
    const e = await service.commentPUT(randomComment.id, updateText)
    expect(e).toBe(error401UserNotAuthenticated)
  })
  test("PUT comment to /comment/{commentId} with improper credentials should return 403", async () => {
    const randomComment = chooseRandomElement(
      testComments.filter(c => !("isLocked" in c))
    ) as Comment
    const updateText = randomString(alphaUserInput)
    const improperAuthUser = getAuthUser(
      u => !u.isAdmin && u.id !== randomComment.userId
    )
    expect.assertions(1)
    const e = await service.commentPUT(
      randomComment.id,
      updateText,
      improperAuthUser.id
    )
    expect(e).toBe(error403UserNotAuthorized)
  })
  test("PUT comment to /comment/{commentId} where Id does not exist should return 404", async () => {
    const unknownComment = { text: randomString(), id: generateGuestId() }
    const adminUserTest = authUserTest
    expect.assertions(1)
    const e = await service.commentPUT(
      unknownComment.id,
      unknownComment.text,
      adminUserTest.id
    )
    expect(e).toHaveProperty("statusCode", 404)
  })
  test("PUT comment to /comment/{commentId} returns the saved comment with 200 OK", async () => {
    const author: User = {
      id: "comment-edit-fixture-author",
      name: "Comment Edit Fixture Author",
      email: "comment-edit-fixture@example.test",
      privilege: Privilege.User,
    }
    const targetComment: Comment = {
      id: "comment-edit-fixture",
      parentId: testTopics[0].id,
      userId: author.id,
      dateCreated: new Date("2026-01-01T00:00:00.000Z"),
      text: "Original comment text.",
    }
    const updatedText = "Updated comment text."
    const users = db.collection<User>("users")
    const comments = db.collection<Comment>("comments")

    try {
      await users.insertOne(author)
      await comments.insertOne(targetComment)

      expect(
        await service.commentPUT(targetComment.id, updatedText, author.id)
      ).toEqual(
        expect.objectContaining({
          body: expect.objectContaining({
            dateCreated: expect.any(Object),
            id: targetComment.id,
            parentId: targetComment.parentId,
            text: updatedText,
            user: expect.objectContaining({ id: author.id }),
            userId: author.id,
          }),
          statusCode: 200,
        })
      )
    } finally {
      await Promise.all([
        comments.deleteOne({ id: targetComment.id }),
        users.deleteOne({ id: author.id }),
      ])
    }
  })

  // Comment Delete
  test("DELETE comment to /comment/{commentId} with no credentials should return 401", async () => {
    const targetComment = chooseRandomElement(testComments.filter(isComment))
    expect.assertions(1)
    const e = await service.commentDELETE(targetComment.id)
    expect(e).toBe(error401UserNotAuthenticated)
  })
  test("DELETE comment to /comment/{commentId} with improper credentials should return 403", async () => {
    const targetComment = chooseRandomElement(testComments.filter(isComment))
    // improper user is neither an admin nor the comment poster
    const improperUser = getAuthUser(
      u => !u.isAdmin && u.id !== targetComment.userId
    )
    expect.assertions(1)
    const e = await service.commentDELETE(targetComment.id, improperUser.id)
    expect(e).toBe(error403UserNotAuthorized)
  })
  test("DELETE comment to /comment/{commentId} where Id does not exist should return 404", async () => {
    const commentId = randomString()
    const adminUser = getAuthUser(u => u.isAdmin!)
    expect.assertions(1)
    const e = await service.commentDELETE(commentId, adminUser.id)
    expect(e).toHaveProperty("statusCode", 404)
  })
  test("DELETE comment to /comment/{commentId} by an admin should delete the comment and return 202 Comment deleted", () => {
    const targetComment = chooseRandomElement(testComments.filter(isComment))
    const adminUser = getAuthUser(u => u.isAdmin!)
    return service
      .commentDELETE(targetComment.id, adminUser.id, "Moderator removal")
      .then(value =>
        expect(value).toEqual(expect.objectContaining(success202CommentDeleted))
      )
  })
  describe("comment soft deletion", () => {
    const author: User = {
      id: "soft-delete-author",
      name: "Comment Author",
      email: "soft-delete-author@example.com",
    }
    const topic: Topic = {
      id: "soft-delete-topic",
      discussionId: "soft-delete-topic",
      title: "Comment deletion",
      isLocked: false,
      dateCreated: new Date("2026-01-01T00:00:00Z"),
    }
    const ancestor: Comment = {
      id: "soft-delete-ancestor",
      parentId: topic.id,
      dateCreated: new Date("2026-01-02T00:00:00Z"),
      userId: author.id,
      text: "A live ancestor",
    }
    const target = {
      id: "soft-delete-target",
      parentId: ancestor.id,
      dateCreated: new Date("2026-01-03T00:00:00Z"),
      userId: author.id,
      text: "The original comment text",
    } satisfies Comment
    const reply: Comment = {
      id: "soft-delete-live-reply",
      parentId: target.id,
      dateCreated: new Date("2026-01-04T00:00:00Z"),
      userId: author.id,
      text: "A surviving reply",
    }
    const dateDeleted = new Date("2026-01-05T00:00:00Z")
    let comments: Collection<Topic | Comment>

    beforeEach(async () => {
      await db.collection<User>("users").insertOne({ ...author })
      comments = db.collection<Topic | Comment>("comments")
      await comments.insertMany([{ ...topic }, { ...ancestor }, { ...target }])
    })

    afterEach(async () => {
      await comments.deleteMany({
        $or: [
          { id: topic.id },
          { parentId: { $in: [topic.id, ancestor.id, target.id] } },
        ],
      })
      await db.collection<User>("users").deleteOne({ id: author.id })
    })

    test("returns 202 when the author deletes a comment without a reason", async () => {
      expect(await service.commentDELETE(target.id, author.id)).toHaveProperty(
        "statusCode",
        202
      )
    })

    const expectRetainedDeletion = async (deletedBy: User["id"]) => {
      expect(
        await service.commentDELETE(target.id, deletedBy, "Moderator removal")
      ).toEqual(success202CommentDeleted)
      const deleted = await comments.findOne<Comment>({ id: target.id })
      expect(deleted).toMatchObject({
        id: target.id,
        parentId: target.parentId,
        userId: author.id,
        dateCreated: target.dateCreated,
        deletedBy,
        dateDeleted: expect.any(Date),
      })
      expect(deleted?.text ?? null).toBeNull()
    }

    test("retains the record when the author deletes a leaf comment", async () => {
      await expectRetainedDeletion(author.id)
      const response = await service.commentGET(target.id, authUserTest.id)
      expect(response).toMatchObject({
        statusCode: 200,
        body: {
          id: target.id,
          parentId: target.parentId,
          text: null,
          dateDeleted: expect.any(Date),
          replies: [],
        },
      })
      expect(response.body).not.toHaveProperty("deletedReason")
    })

    test("retains the original author and live reply when an admin deletes a parent comment", async () => {
      await comments.insertOne({ ...reply })

      await expectRetainedDeletion(authUserTest.id)
      expect(await comments.findOne({ id: reply.id })).toMatchObject(reply)
    })

    test("returns a deletion record when it is the only comment in a discussion", async () => {
      await comments.deleteOne({ id: target.id })
      expect(await service.commentDELETE(ancestor.id, author.id)).toEqual(
        success202CommentDeleted
      )

      expect(await service.topicGET(topic.id, author.id)).toMatchObject({
        statusCode: 200,
        body: {
          replies: [
            {
              id: ancestor.id,
              parentId: topic.id,
              text: null,
              dateDeleted: expect.any(Date),
            },
          ],
        },
      })
    })

    test.each([author.id, null])(
      "preserves an existing deletion with stored userId %p",
      async userId => {
        const deletion = { text: null, dateDeleted, userId }
        await comments.updateOne({ id: target.id }, { $set: deletion })

        expect(
          await service.commentDELETE(target.id, author.id)
        ).toHaveProperty("statusCode", 404)
        expect(await service.commentDELETE(target.id, authUserTest.id)).toEqual(
          success202CommentDeleted
        )
        expect(await comments.findOne({ id: target.id })).toMatchObject(
          deletion
        )
      }
    )

    test("keeps the first deletion timestamp when administrator deletes overlap", async () => {
      const storedComments = db.collection("comments")
      const updateSpy = jest
        .spyOn(Collection.prototype, "updateOne")
        .mockImplementationOnce(async (filter, update) => {
          updateSpy.mockRestore()
          // Persist a competing deletion after the in-flight request has read
          // the live comment, and then let its original update reach MongoDB.
          await storedComments.updateOne(
            { id: target.id },
            { $set: { text: null, dateDeleted } }
          )
          return storedComments.updateOne(filter, update)
        })

      try {
        expect(
          await service.commentDELETE(
            target.id,
            authUserTest.id,
            "Moderator removal"
          )
        ).toEqual(success202CommentDeleted)
        expect(await comments.findOne({ id: target.id })).toMatchObject({
          text: null,
          dateDeleted,
          userId: author.id,
        })
      } finally {
        updateSpy.mockRestore()
      }
    })

    test.each(["discussion", "ancestor comment"])(
      "keeps the author of a deleted comment private when reading its %s",
      async readFrom => {
        await comments.updateOne(
          { id: target.id },
          { $set: { text: null, dateDeleted } }
        )
        await comments.insertOne({ ...reply })

        const response =
          readFrom === "discussion"
            ? await service.topicGET(topic.id, author.id)
            : await service.commentGET(ancestor.id, author.id)

        expect(response.statusCode).toBe(200)
        const deleted = (response.body as Discussion | Comment).replies?.find(
          comment => comment.id === target.id
        )
        expect(deleted).toMatchObject({
          id: target.id,
          parentId: ancestor.id,
          text: null,
          dateDeleted,
        })
        expect(deleted).not.toHaveProperty("userId")
        expect(deleted?.user ?? {}).toEqual({})
      }
    )

    test("rejects a duplicate of the latest live comment when the author has a newer deleted comment", async () => {
      await comments.insertOne({
        ...target,
        id: "soft-delete-newer-comment",
        dateCreated: reply.dateCreated,
        text: null,
        dateDeleted,
      })

      expect(
        await service.commentPOST(target.parentId, target.text, author.id)
      ).toEqual(error409DuplicateComment)
    })
  })

  // Topic Create
  if (!policy.canFirstVisitCreateTopic)
    test("POST to /topic with no credentials and policy.canFirstVisitCreateTopic===false should return 401", () => {
      expect.assertions(2)
      const newTopic = mockTopic()
      return service.topicPOST(newTopic).catch(async value => {
        const deletedTopic = await db
          .collection<Comment | Discussion>("comments")
          .findOne({ discussionId: newTopic.discussionId })
        expect(deletedTopic).toBeNull()
        expect(value).toHaveProperty("statusCode", 401)
      })
    })
  test("POST to /topic with improper credentials should return 403", async () => {
    const newTopic = mockTopic()
    const ordinaryUser = getAuthUser(u => !u.isAdmin)
    expect.assertions(2)
    const postResponse = await service.topicPOST(newTopic, ordinaryUser.id)
    const deletedTopic = await db
      .collection<Comment | Discussion>("comments")
      .findOne({ discussionId: newTopic.discussionId })
    expect(deletedTopic).toBeNull()
    expect(postResponse).toHaveProperty("statusCode", 403)
  })
  test("POST to /topic creates a root with a server-generated ID", () => {
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    return service
      .topicPOST(testNewTopic, adminUserTest.id)
      .then(async value => {
        const insertedTopic: Discussion | null = await db
          .collection<Discussion>("comments")
          .findOne({ discussionId: testNewTopic.discussionId })
        expect(insertedTopic?.id).toMatch(/^[a-zA-Z0-9_-]{16}$/)
        expect(insertedTopic?.id).not.toBe(testNewTopic.id)
        expect(insertedTopic?.title).toBe(testNewTopic.title)
        expect(insertedTopic?.isLocked).toBe(testNewTopic.isLocked)
        expect(value).toHaveProperty("statusCode", 201)
      })
  })

  // Topic Read
  test("GET to /topic should return a list of topics and 200 OK", () => {
    return service.topicListGET().then((res: Success<Topic[]> | Error) => {
      const resbody = res.body as Topic[]
      expect(resbody.map(i => i.discussionId)).toEqual(
        [...testTopics, testDeleteTopic, testNewTopic].map(i => i.discussionId)
      )
    })
  })

  test("GET to /topic/{topicId} should return the topic and expose a replies array for seeded topics with replies", async () => {
    const commentsCollection = db.collection("comments")
    const seededTopicIds = testTopics.map(topic => topic.id)
    const topicIdsWithReplies = (
      await commentsCollection.distinct("parentId", {
        parentId: { $in: seededTopicIds },
      })
    ).filter((id): id is string => Boolean(id))

    expect(topicIdsWithReplies.length).toBeGreaterThan(0)

    const targetTopicId = chooseRandomElement(topicIdsWithReplies)
    const res = await service.topicGET(targetTopicId)
    const resbody = res.body as { id: string; replies: unknown[] }
    expect(resbody.id).toBe(targetTopicId)
    expect(Array.isArray(resbody.replies)).toBe(true)
  })

  // Discussion Update
  test("PUT topic to /topic/{topicId} should preserve dateCreated when non-editable fields are submitted", () => {
    const topic = chooseRandomElement(testTopics)
    const putTopic = {
      ...topic,
      dateCreated: new Date(),
      title: randomString(),
    }
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    return service
      .topicPUT(putTopic.id, putTopic, adminUserTest.id)
      .then((res: Success<Topic> | Error) => {
        const resbody = res.body as Topic
        expect(res).toHaveProperty("statusCode", 204)
        expect(resbody.dateCreated.toDateString()).toBe(
          topic.dateCreated.toDateString()
        )
      })
  })
  test("PUT topic to /topic/{topicId} with no credentials should return 401", async () => {
    const topic = chooseRandomElement(testTopics)
    const putTopic = {
      ...topic,
      isLocked: !topic.isLocked,
      title: randomString(alphaUserInput, 500),
    }
    expect.assertions(1)
    const e = await service.topicPUT(putTopic.id, putTopic)
    expect(e).toBe(error401UserNotAuthenticated)
  })
  test("PUT topic to /topic/{topicId} with improper credentials should return 403", async () => {
    const topic = chooseRandomElement(testTopics)
    const putTopic = {
      ...topic,
      isLocked: !topic.isLocked,
      title: randomString(alphaUserInput, 500),
    }
    expect.assertions(1)
    const e = await service.topicPUT(putTopic.id, putTopic, testNewUser.id)
    expect(e).toBe(error403UserNotAuthorized)
  })
  test("PUT to /topic/{topicId} where Id does not exist should return 404", async () => {
    const topic = chooseRandomElement(testTopics)
    const putTopic = { ...topic, id: randomString() }
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    expect.assertions(1)
    const e = await service.topicPUT(putTopic.id, putTopic, adminUserTest.id)
    expect(e).toHaveProperty("statusCode", 404)
  })
  test("PUT topic with {topicId} to /topic/{topicId} should return topic and 204 Discussion updated", () => {
    const topic = chooseRandomElement(testTopics)
    const putTopic = { ...topic, title: randomString() }
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    return service
      .topicPUT(putTopic.id, putTopic, adminUserTest.id)
      .then((res: Success<Topic> | Error) => {
        expect(res).toHaveProperty("statusCode", 204)
        expect(res).toHaveProperty("body", putTopic)
      })
  })

  // Discussion Delete
  test("DELETE topic to /topic/{topicId} with no credentials should return 401", () => {
    const topic = chooseRandomElement(testTopics)
    return service
      .topicDELETE(topic.id)
      .catch(e => expect(e).toBe(error401UserNotAuthenticated))
  })
  test("DELETE topic to /topic/{topicId} with improper credentials should return 403", () => {
    const topic = chooseRandomElement(testTopics)
    return service
      .topicDELETE(topic.id, testNewUser.id)
      .catch(e => expect(e).toBe(error403UserNotAuthorized))
  })
  test("DELETE to /topic/{topicId} where Id does not exist should return 404", () => {
    const deleteTopicId = generateGuestId()
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    return service
      .topicDELETE(deleteTopicId, adminUserTest.id)
      .catch(e => expect(e).toHaveProperty("statusCode", 404))
  })
  test("DELETE to /topic/{topicId} should delete the topic and return 202 Discussion deleted", () => {
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    return service
      .topicDELETE(testDeleteTopic.id, adminUserTest.id)
      .then((res: Success) => expect(res).toBe(success202TopicDeleted))
  })
  test("DELETE topic to /topic/{topicId} should delete descended comments", async () => {
    const adminUserTest = getAuthUser(u => u.isAdmin!)
    const commentAuthor = getAuthUser()
    const topicToDelete = mockTopic("delete-descendants-")
    await service.topicPOST(topicToDelete, adminUserTest.id)
    const saved = await db.collection<Discussion>("comments").findOne({
      discussionId: topicToDelete.discussionId,
    })
    const createdTopicId = saved!.id
    const firstComment = await service.commentPOST(
      createdTopicId,
      randomString(alphaUserInput, 200),
      commentAuthor.id
    )
    const firstCommentId = (firstComment.body as Comment).id
    const secondComment = await service.commentPOST(
      firstCommentId,
      randomString(alphaUserInput, 200),
      commentAuthor.id
    )
    const secondCommentId = (secondComment.body as Comment).id

    const deleteResponse = await service.topicDELETE(
      topicToDelete.discussionId,
      adminUserTest.id
    )
    expect(deleteResponse).toBe(success202TopicDeleted)

    const comments = await db
      .collection<Comment | Discussion>("comments")
      .find({ id: { $in: [firstCommentId, secondCommentId] } })
      .toArray()

    expect(comments).toEqual([])
  })
})

//TODO: These require 'policy' to be implemented
// get to /topic with improper credentials and users-can-view-topics=false should return 403 // test('GET to /topic with improper credentials and users-can-view-topics=false', () => { })
// get to /topic with no credentials and public-can-view-topics=false policy should return 401 // test('GET to /topic with no credentials and public-can-view-topics=false', () => { })
// get to /user with improper credentials and users-can-view-users false should return 403 // test('GET to /user with improper credentials and users-can-view-users false', () => { })
// get to /user with no credentials and public-can-view-users set to false should return 401 // test('GET to /user with no credentials and public-can-view-users set to false', () => { })
// get to /user/{userId} with no credentials and public-view-users=false should return 401 // test('GET to /user/{userId} with no credentials and public-view-users=false', () => { })
// get to /user/{userId} without admin credentials and users-can-view-users=false should return 403 // test('GET to /user/{userId} without admin credentials and users-can-view-users=false', () => { })
// post comment to /topic/{topicId} with improper credentials and public-can-post-comment false policy should return 401 // test('POST to /topic/{topicId} with improper credentials and public-can-post-comment false policy', () => { })
// post to /topic too often should return 429 Too much topic (only makes sense if public-can-create-topic=true or users-can-create-topic=true) // test('POST to /topic too often', () => { })
// post to /user too quickly should return 425 too early // test('POST to /user too quickly', () => { })
// post to /user with improper credentials and admin-only-create-user policy should return 401 // test('POST to /user with improper credentials and admin-only-create-user policy', () => { })
// post to comment /topic/{topicId} too often should return 429 Too many comments // test('POST to /topic/{topicId} too often', () => { })
// post to /topic with no credentials and public-can-create-topic false policy should return 401
// post to /topic with improper credentials and user-can-create-topic false policy should return 403
// get comment to /comment/{commentId}/{commentId} with no credentials and public-view-comment false should return 401 // test('GET comment to /comment/{commentId} with no credentials and public-view-comment false', () => { })
// get comment to /comment/{commentId} with improper credentials and public-view-comment false should return 403 // test('GET comment to /comment/{commentId} with improper credentials and public-view-comment false', () => { })
