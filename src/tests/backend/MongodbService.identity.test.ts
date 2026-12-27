import {
  Collection,
  type Document,
  MongoClient,
  MongoNetworkTimeoutError,
  MongoServerError,
  ObjectId,
} from "mongodb"
import * as utilities from "../../lib/backend-utilities"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__, { monitorCommands: true })
const db = client.db(global.__MONGO_DB_NAME__ + "-identity")
const comments = db.collection("comments")
const notifyModerators = jest.fn()
const service = new MongodbService(global.__MONGO_URI__, db.databaseName, {
  notifyModerators,
})
const admin = "test-admin"
const topic = { discussionId: "/spring/", title: "Spring", isLocked: false }
const existing = {
  ...topic,
  id: "VWvscAzMyN19HcHO",
  discussionId: "/winter/",
  dateCreated: new Date(),
}
const create = () => service.topicPOST(topic, admin)
const post = (parent: string, text: string) =>
  service.commentPOST(parent, text, admin)

// Observe actual writes, including attempts rejected by a unique index.
const writes: string[] = []
const inserts: Document[] = []
beforeAll(async () => {
  await client.connect()
  await db
    .collection("users")
    .insertOne({ id: admin, privilege: Privilege.Admin })
  await comments.createIndex({ id: 1 }, { unique: true })
  await comments.createIndex(
    { discussionId: 1 },
    {
      unique: true,
      partialFilterExpression: { discussionId: { $exists: true } },
    }
  )
  client.on("commandStarted", ({ commandName, command }) => {
    if (
      ["insert", "update", "delete", "findAndModify", "bulkWrite"].includes(
        commandName
      )
    )
      writes.push(commandName)
    if (commandName === "insert")
      for (const document of command.documents) inserts.push({ ...document })
  })
})

beforeEach(async () => {
  jest.spyOn(service, "getDb").mockResolvedValue(db)
  await comments.deleteMany({})
  await comments.insertOne({ ...existing })
  writes.length = inserts.length = 0
})

afterEach(() => {
  jest.restoreAllMocks()
})

afterAll(async () => {
  await db.dropDatabase()
  await client.close()
})

test("assigns independent IDs at each depth and stores only immediate parent links", async () => {
  expect((await create()).statusCode).toBe(201)
  const root = await comments.findOne({ discussionId: topic.discussionId })
  expect(root).toMatchObject({ ...topic, _id: expect.any(ObjectId) })
  expect(root).not.toHaveProperty("parentId")
  expect(root!.id).toMatch(/^[A-Za-z0-9_-]{16}$/)
  let parent = root!.id
  for (const text of ["A comment", "A reply", "A nested reply"]) {
    const response = await post(parent, text)
    const saved = await comments.findOne({ text })
    expect(saved).toMatchObject({
      id: expect.stringMatching(/^[A-Za-z0-9_-]{16}$/),
      parentId: parent,
      _id: expect.any(ObjectId),
    })
    expect(saved).not.toHaveProperty("discussionId")
    expect(response).toMatchObject({ statusCode: 201, body: { id: saved!.id } })
    parent = saved!.id
  }
})

test("copying the old name fills only missing root identifiers and preserves all records", async () => {
  const id = "old-topic"
  const child = "old-topic_tuw-26xt-c1m4i"
  await comments.insertMany([
    { id, title: "Old", isLocked: false, dateCreated: new Date() },
    { id: child, parentId: id, text: "Original" },
    { id: "tuw-26xt-c1m4i_abc-12-def34", parentId: child, text: "Reply" },
  ])
  const records = () => comments.find().sort({ _id: 1 }).toArray()
  const before = await records()
  const result = await comments.updateMany(
    { parentId: { $exists: false }, discussionId: { $exists: false } },
    [{ $set: { discussionId: "$id" } }]
  )
  expect(result.modifiedCount).toBe(1)
  expect(await records()).toEqual(
    before.map(record =>
      record.id === id ? { ...record, discussionId: id } : record
    )
  )
})

describe.each(["root", "comment"])("%s insertion", kind => {
  const submit =
    kind === "root" ? create : () => post(existing.id, "First comment")
  const fresh = "Km7pQ2nRx8Ld4sZa"
  const expectFailure = async () => {
    jest.spyOn(console, "error").mockImplementation(() => {})
    if (kind === "root") await expect(submit()).rejects.toBeInstanceOf(Error)
    else expect((await submit()).statusCode).toBe(500)
    expect(notifyModerators).not.toHaveBeenCalled()
  }

  test("retries a permanent ID collision once, changing only that ID", async () => {
    jest
      .spyOn(utilities, "generateCommentId")
      .mockReturnValueOnce(existing.id)
      .mockReturnValueOnce(fresh)
    const result = await submit()
    expect(result.statusCode).toBe(201)
    expect(inserts).toHaveLength(2)
    expect(inserts[0].id).toBe(existing.id)
    expect(inserts[1]).toEqual({ ...inserts[0], id: fresh })
    expect(await comments.countDocuments()).toBe(2)
    expect(await comments.findOne({ id: fresh })).toEqual(inserts[1])
    if (kind === "comment") expect(result.body).toMatchObject({ id: fresh })
    expect(notifyModerators).toHaveBeenCalledTimes(kind === "comment" ? 1 : 0)
  })

  test("stops after the second confirmed collision", async () => {
    jest
      .spyOn(utilities, "generateCommentId")
      .mockReturnValueOnce(existing.id)
      .mockReturnValueOnce(existing.id)
    await expectFailure()
    expect(inserts.map(record => record.id)).toEqual([existing.id, existing.id])
    expect(await comments.countDocuments()).toBe(1)
  })

  test.each([
    Object.assign(new Error("Not a server rejection"), {
      code: 11000,
      keyPattern: { id: 1 },
      keyValue: { id: fresh },
    }),
    new MongoServerError({
      code: 11000,
      keyPattern: { id: 1 },
      keyValue: { id: "other" },
    }),
    new MongoServerError({
      code: 11000,
      keyPattern: { title: 1 },
      keyValue: { title: "Spring" },
    }),
    new Error("Unrelated failure"),
  ])("does not retry unrelated errors (%#)", async error => {
    jest.spyOn(utilities, "generateCommentId").mockReturnValueOnce(fresh)
    const insert = jest
      .spyOn(Collection.prototype, "insertOne")
      .mockRejectedValueOnce(error)
    await expectFailure()
    expect(insert).toHaveBeenCalledTimes(1)
    expect(await comments.countDocuments()).toBe(1)
  })

  test("does not retry or notify on an unacknowledged insert", async () => {
    const insert = jest
      .spyOn(Collection.prototype, "insertOne")
      .mockResolvedValueOnce({
        acknowledged: false,
        insertedId: new ObjectId(),
      })
    expect((await submit()).statusCode).toBe(500)
    expect(insert).toHaveBeenCalledTimes(1)
    expect(notifyModerators).not.toHaveBeenCalled()
  })

  test("does not replay a write when the acknowledgement is lost", async () => {
    const insert = Collection.prototype.insertOne
    jest
      .spyOn(Collection.prototype, "insertOne")
      .mockImplementationOnce(async function (this: Collection, ...args) {
        await insert.apply(this, args)
        throw new MongoNetworkTimeoutError("Lost acknowledgement")
      })
    await expectFailure()
    expect(writes).toEqual(["insert"])
    expect(await comments.countDocuments()).toBe(2)
  })
})

test("racing creations yield one root and one public identifier conflict", async () => {
  const results = await Promise.all([create(), create()])
  expect(results.map(r => r.statusCode).sort()).toEqual([201, 409])
  expect(writes).toEqual(["insert", "insert"])
  expect(
    await comments.countDocuments({ discussionId: topic.discussionId })
  ).toBe(1)
})

test("concurrent comments each require just one insert and one notification", async () => {
  const texts = ["First comment", "Second comment", "Third comment"]
  const results = await Promise.all(texts.map(text => post(existing.id, text)))
  results.forEach((result, index) => {
    expect(result).toMatchObject({
      statusCode: 201,
      body: { text: texts[index], parentId: existing.id },
    })
  })
  expect(writes).toEqual(texts.map(() => "insert"))
  const saved = await comments.find({ parentId: existing.id }).toArray()
  expect(saved.map(record => record.text).sort()).toEqual(texts)
  expect(notifyModerators).toHaveBeenCalledTimes(texts.length)
})
