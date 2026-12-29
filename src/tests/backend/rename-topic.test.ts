import {
  Collection,
  type Document,
  MongoClient,
  MongoServerError,
} from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { getBackendEnv } from "../../lib/env"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"
import { requiredDatabaseIndexes } from "../../../scripts/database-indexes"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__, { monitorCommands: true })
const db = client.db(global.__MONGO_DB_NAME__ + "-rename-topic")
const comments = db.collection("comments")
const service = new MongodbService("unused", "unused")
const owner = getBackendEnv().moderatorId
const commands: Document[] = []
let handler: typeof import("../../functions/topic").handler

const dateCreated = new Date("2026-03-19T13:40:00Z")
const source = {
  id: "Root_A",
  discussionId: "/Old/a%2Fb/",
  title: "Festival",
  isLocked: false,
  dateCreated,
}
const other = { ...source, id: "Root_B", discussionId: "other" }
const target = "/New path/a%252Fb/+&=/"
const records = () => comments.find().sort({ id: 1 }).toArray()

beforeAll(async () => {
  await client.connect()
  client.on("commandStarted", ({ command }) => {
    if (command.findAndModify === "comments" || command.find === "comments")
      commands.push(command)
  })
  for (const { collection, field, ...options } of requiredDatabaseIndexes)
    await db.collection(collection).createIndex({ [field]: 1 }, options)
  await db
    .collection("users")
    .insertMany([
      { id: owner },
      { id: "admin", privilege: Privilege.Admin },
      { id: "inactive", privilege: Privilege.Admin, dateDeleted: dateCreated },
      { id: "moderator", privilege: Privilege.Moderator },
      { id: "member" },
      { id: "guest-a" },
    ])
  jest.doMock("../../lib/MongodbService", () => ({
    MongodbService: jest.fn(() => service),
  }))
  handler = (await import("../../functions/topic")).handler
})
beforeEach(async () => {
  jest.spyOn(service, "getDb").mockResolvedValue(db)
  await comments.insertMany([{ ...source }, { ...other }])
  commands.length = 0
})
afterEach(async () => {
  jest.restoreAllMocks()
  await comments.deleteMany({})
})
afterAll(async () => {
  await db.dropDatabase()
  await client.close()
})

const put = (
  body: string,
  user: string | undefined,
  current = source.discussionId
) =>
  handler({
    httpMethod: "PUT",
    path: "/.netlify/functions/topic/" + encodeURIComponent(current),
    headers: user ? { Authorization: "Bearer " + getAuthToken(user) } : {},
    body,
  } as NetlifyRequest)
const rename = (destination: string, root = source, user = "admin") =>
  put(
    "newDiscussionId=" +
      encodeURIComponent(destination) +
      "&expectedId=" +
      encodeURIComponent(root.id),
    user,
    root.discussionId
  )

test("rejects malformed or mixed rename forms without modifying the source", async () => {
  const before = await records()
  const valid = "expectedId=Root_A&newDiscussionId=new"
  for (const body of [
    "expectedId=Root_A",
    "newDiscussionId=new",
    "expectedId=&newDiscussionId=new",
    "expectedId=Root_A&newDiscussionId=",
    "expectedId=Root_A&newDiscussionId=bad%2Fname",
    "expectedId=Root_A&newDiscussionId=%ZZ",
    "expectedId=%FF&newDiscussionId=new",
    valid + "&expectedId=X",
    valid + "&newDiscussionId=new",
    valid + "&unknown=x",
    valid + "&id=x",
    valid + "&discussionId=x",
    valid + "&title=Unexpected",
    valid + "&isLocked=true",
    "title=Unexpected&expectedId=Root_A",
    "isLocked=true&newDiscussionId=new",
  ])
    expect((await put(body, "admin")).statusCode).toBe(400)
  expect(await records()).toEqual(before)
})

test("rejects surrounding whitespace on rename without rewriting the destination", async () => {
  const before = await records()
  for (const id of [" name", "name ", " /blog/", "/blog/ ", "/blog/\u00a0"]) {
    expect((await rename(id)).statusCode).toBe(400)
  }
  expect(await records()).toEqual(before)
})

test("can move an exact space-suffixed source to a path ending with literal %20", async () => {
  const old = { ...source, discussionId: "/Old path " }
  await comments.updateOne(
    { id: old.id },
    { $set: { discussionId: old.discussionId } }
  )
  expect((await rename("/New path%20", old)).statusCode).toBe(204)
  expect(await comments.findOne({ id: old.id })).toMatchObject({
    ...source,
    discussionId: "/New path%20",
  })
})

test.each([
  [undefined, 401],
  ["inactive", 401],
  ["moderator", 403],
  ["member", 403],
  ["guest-a", 403],
] as const)("rejects a rename by %s", async (user, status) => {
  const before = await records()
  expect(
    (await put("newDiscussionId=new&expectedId=Root_A", user)).statusCode
  ).toBe(status)
  expect(await records()).toEqual(before)
})

test.each([false, true])(
  "changes only the selected identifier (locked %s)",
  async isLocked => {
    const post = async (parent: string) => {
      const result = await service.commentPOST(parent, "Hello", "member")
      expect(result.statusCode).toBe(201)
      if (typeof result.body === "string") throw new Error(result.body)
      return result.body.id
    }
    const held = await post(source.id)
    const nested = await post(held)
    const deleted = await post(nested)
    await service.commentHOLD(held, "Private reason", "moderator")
    await service.commentDELETE(deleted, "member")
    await comments.updateOne({ id: source.id }, { $set: { isLocked } })
    const summary = async () => {
      const page = await service.topicPageGET(
        { q: "", page: 1, limit: 25, sort: "newest" },
        "member"
      )
      if (typeof page.body === "string") throw new Error(page.body)
      return page.body.items.find(row => row.id === source.id)
    }
    const read = async (id: string) => {
      const result = await service.topicGET(id, "member")
      expect(result.statusCode).toBe(200)
      if (typeof result.body === "string") throw new Error(result.body)
      // MongoDB does not promise traversal order.
      result.body.replies?.sort((a, b) => a.id.localeCompare(b.id))
      return result.body
    }
    const old = await read(source.discussionId)
    const previous = await summary()
    expect(previous?.commentCount).toBe(1)
    const before = await records()
    expect(before).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: held, isApproved: false }),
        expect.objectContaining({ id: deleted, dateDeleted: expect.any(Date) }),
      ])
    )
    commands.length = 0
    expect(
      (await rename(target, source, isLocked ? owner : "admin")).statusCode
    ).toBe(204)
    expect(commands).toHaveLength(1)
    expect(commands[0].query).toEqual({
      id: source.id,
      discussionId: source.discussionId,
      parentId: { $exists: false },
    })
    expect(commands[0].update).toEqual({ $set: { discussionId: target } })
    expect(commands[0].collation).toEqual({ locale: "simple" })
    const after = before.map(row =>
      row.id === source.id ? { ...row, discussionId: target } : row
    )
    expect(await records()).toEqual(after)
    expect(
      (await service.topicGET(source.discussionId, "member")).statusCode
    ).toBe(404)
    expect(await read(target)).toEqual({ ...old, discussionId: target })
    expect(await summary()).toEqual({ ...previous, discussionId: target })
    expect(
      (await rename(target, { ...source, discussionId: target })).statusCode
    ).toBe(204)
    expect(await records()).toEqual(after)
    if (!isLocked) {
      await post(source.id)
      await post(nested)
    }
  }
)

test("refuses a stale edit even if the old path has been reclaimed", async () => {
  expect((await rename("moved")).statusCode).toBe(204)
  const stale = async () => {
    const before = await records()
    expect((await rename("wrong")).statusCode).toBe(404)
    expect(await records()).toEqual(before)
  }
  await stale()
  await comments.insertOne({ ...source, id: source.id.toLowerCase() })
  await stale()
  expect(
    (
      await rename("wrong", {
        ...source,
        id: source.id.toLowerCase(),
        discussionId: source.discussionId.toLowerCase(),
      })
    ).statusCode
  ).toBe(404)
})

test.each([false, true])(
  "occupied destination with replies %s stays intact",
  async populated => {
    if (populated)
      await comments.insertOne({
        id: "reply",
        parentId: other.id,
        text: "Hello",
        dateCreated,
      })
    const before = await records()
    expect(await rename(other.discussionId)).toMatchObject({
      statusCode: 409,
      body: "Discussion already exists",
    })
    expect(await records()).toEqual(before)
  }
)

test("does not mistake another index failure for an occupied name", async () => {
  jest.spyOn(Collection.prototype, "findOneAndUpdate").mockRejectedValueOnce(
    new MongoServerError({
      message: "unrelated",
      code: 11000,
      keyPattern: { id: 1 },
      keyValue: { id: target },
    })
  )
  expect((await rename(target)).statusCode).toBe(500)
})

test("only one simultaneous claimant moves", async () => {
  const roots = [source, other]
  const before = await records()
  const responses = await Promise.all(roots.map(root => rename(target, root)))
  const codes = responses.map(response => response.statusCode)
  expect([...codes].sort()).toEqual([204, 409])
  const winner = roots[codes.indexOf(204)]
  expect(await records()).toEqual(
    before.map(row =>
      row.id === winner.id ? { ...row, discussionId: target } : row
    )
  )
})
