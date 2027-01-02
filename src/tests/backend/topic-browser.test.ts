import { getBackendEnv } from "../../lib/env"
import { Collection, type Document, MongoClient } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"
import policy from "../../policy.json"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__, { monitorCommands: true })
const db = client.db(global.__MONGO_DB_NAME__ + "-topic-browser")
const comments = db.collection("comments")
const service = new MongodbService("unused", "unused")
const originalPolicy = policy.canPublicReadDiscussion
const created = new Date("2026-03-19T13:40:00Z")
const summary = { view: "summary" }

const aggregations: Document[] = []
let handler: typeof import("../../functions/topic").handler
beforeAll(async () => {
  await client.connect()
  client.on("commandStarted", ({ commandName, command }) => {
    if (commandName === "aggregate") aggregations.push(command)
  })
  jest.doMock("../../lib/MongodbService", () => ({
    MongodbService: jest.fn(() => service),
  }))
  handler = (await import("../../functions/topic")).handler
  await db
    .collection("users")
    .insertMany([
      { id: "reader" },
      { id: getBackendEnv().moderatorId },
      { id: "removed", dateDeleted: created },
      { id: "moderator", privilege: Privilege.Moderator },
    ])
})

beforeEach(() => {
  jest.spyOn(service, "getDb").mockResolvedValue(db)
  aggregations.length = 0
  policy.canPublicReadDiscussion = true
})
afterEach(async () => {
  jest.restoreAllMocks()
  policy.canPublicReadDiscussion = originalPolicy
  await comments.deleteMany({})
})
afterAll(async () => {
  await db.dropDatabase()
  await client.close()
})

const get = (
  query: Record<string, string | undefined>,
  user?: string,
  extras = {}
) =>
  handler({
    path: "/.netlify/functions/topic",
    httpMethod: "GET",
    headers: user ? { Authorization: "Bearer " + getAuthToken(user) } : {},
    queryStringParameters: query,
    ...extras,
  } as NetlifyRequest)

const page = async (options: Record<string, string> = {}) => {
  const response = await get({ ...summary, ...options })
  expect(response.statusCode).toBe(200)
  expect(response.headers).toMatchObject({
    "Cache-Control": "private, no-store",
  })
  return JSON.parse(response.body as string)
}

test("summary pages exclude replies, deleted topics and non-public fields", async () => {
  const identity = { id: "VWvscAzMyN19H_HO", discussionId: "/Åland/a%2Fb/🌷/" }
  await comments.insertMany([
    {
      ...identity,
      title: "A topic",
      isLocked: "true",
      dateCreated: created,
      heldReason: "private",
      text: "never return",
    },
    {
      id: "empty",
      discussionId: "empty",
      isLocked: "false",
      dateCreated: created,
    },
    { id: "child", parentId: identity.id, text: "reply", dateCreated: created },
    {
      id: "deleted",
      discussionId: "deleted",
      dateDeleted: created,
      dateCreated: created,
    },
  ])
  expect(await page()).toEqual({
    items: [
      {
        ...identity,
        title: "A topic",
        isLocked: true,
        commentCount: 1,
        dateCreated: created.toISOString(),
      },
      {
        id: "empty",
        discussionId: "empty",
        title: "",
        isLocked: false,
        commentCount: 0,
        dateCreated: created.toISOString(),
      },
    ],
    hasMore: false,
  })
  const legacy = JSON.parse((await get({})).body as string)
  expect(legacy).toContainEqual(expect.objectContaining(identity))
  expect(legacy[0]).not.toHaveProperty("commentCount")
  const detail = await service.topicGET(identity.discussionId)
  expect(detail.statusCode).toBe(200)
  expect(detail.body).not.toHaveProperty("commentCount")
})

test("literal search matches titles and public identifiers, never permanent IDs", async () => {
  await comments.insertMany([
    {
      id: "first-topic",
      discussionId: "/Articles/Path.+/%2F/",
      title: "FI[N]D.*(this)? + \\here",
      dateCreated: created,
    },
    {
      id: "second-topic",
      discussionId: "news",
      title: "Find here",
      dateCreated: created,
    },
    {
      id: "third-topic",
      discussionId: "/Articles/Path123/%2F/",
      title: "Other",
      user: { name: "Find" },
      dateCreated: created,
    },
    {
      id: "reply",
      parentId: "first-topic",
      text: "Find",
      dateCreated: created,
    },
  ])
  expect((await page({ q: " i[n]d.*(this)? + \\HERE " })).items).toMatchObject([
    { id: "first-topic" },
  ])
  expect((await page({ q: "path.+/%2f" })).items).toMatchObject([
    { id: "first-topic", discussionId: "/Articles/Path.+/%2F/" },
  ])
  expect((await page({ q: "FIRST-TO" })).items).toEqual([])
  expect((await page({ q: "find" })).items).toMatchObject([
    { id: "second-topic" },
  ])
  expect(await page({ q: "not found" })).toEqual({ items: [], hasMore: false })
})

test.each([
  ["newest", ["second", "third", "first"]],
  ["oldest", ["third", "first", "second"]],
  ["title", ["second", "first", "third"]],
] as const)("uses deterministic %s order across pages", async (sort, ids) => {
  await comments.insertMany([
    { id: "third", discussionId: "/a/", title: "Beta", dateCreated: created },
    {
      id: "second",
      discussionId: "/b/",
      title: "alpha",
      dateCreated: new Date(created.valueOf() + 1),
    },
    { id: "first", discussionId: "/c/", title: "Alpha", dateCreated: created },
  ])
  const options = { sort, limit: "2" }
  expect(await page(options)).toMatchObject({
    items: ids.slice(0, 2).map(id => ({ id })),
    hasMore: true,
  })
  expect(await page({ ...options, page: "2" })).toMatchObject({
    items: [{ id: ids[2] }],
    hasMore: false,
  })
  expect(await page({ ...options, page: "3" })).toEqual({
    items: [],
    hasMore: false,
  })
})

test("defaults to 25 topics and includes the extra result only on the next page", async () => {
  await comments.insertMany(
    Array.from({ length: 26 }, (_, n) => ({
      id: "topic-" + n,
      discussionId: "/topic/" + n,
      dateCreated: new Date(created.valueOf() + n),
    }))
  )
  const first = await page()
  expect(first.items).toHaveLength(25)
  expect(first.items[0].id).toBe("topic-25")
  expect(first.hasMore).toBe(true)
  expect(aggregations).toHaveLength(1)
  expect(aggregations[0].pipeline[0].$match.id.$in).toEqual(
    first.items.map((row: { id: string }) => row.id)
  )
  expect(await page({ page: "2" })).toMatchObject({
    items: [{ id: "topic-0" }],
    hasMore: false,
  })
})

test("summary access follows the active-account and public-read policy", async () => {
  await comments.insertOne({
    id: "one",
    discussionId: "one",
    dateCreated: created,
  })
  policy.canPublicReadDiscussion = false
  for (const query of [summary, {}]) {
    expect((await get(query)).statusCode).toBe(401)
    expect((await get(query, "removed")).statusCode).toBe(401)
  }
  expect(aggregations).toHaveLength(0)
  for (const query of [summary, {}]) {
    expect((await get(query, "reader")).statusCode).toBe(200)
  }
})

test("rejects invalid queries before accessing storage", async () => {
  for (const options of [
    { view: "unknown" },
    { q: "a".repeat(101) },
    { q: "bad\0value" },
    { sort: "activity" },
    { sort: "popularity" },
    { page: "0" },
    { page: "-1" },
    { page: "10001" },
    { limit: "51" },
    { limit: "1.2" },
    { limit: "0" },
    { unrecognized: "title" },
  ]) {
    expect((await get({ ...summary, ...options })).statusCode).toBe(400)
  }
  expect(
    (
      await get({ ...summary, q: "one" }, undefined, {
        multiValueQueryStringParameters: { q: ["one", "two"] },
      })
    ).statusCode
  ).toBe(400)
  expect(service.getDb).not.toHaveBeenCalled()
})

test("updates public counts on the next fetch without losing replies beneath a hidden or deleted parent", async () => {
  await comments.insertOne({
    id: "root",
    discussionId: "/event/",
    dateCreated: created,
  })
  const count = async () => (await page()).items[0].commentCount
  const post = async (parent: string, text: string) => {
    const result = await service.commentPOST(parent, text, "reader")
    expect(result.statusCode).toBe(201)
    if (typeof result.body === "string") throw new Error(result.body)
    return result.body.id
  }
  const parent = await post("root", "Hello")
  expect(await count()).toBe(1)
  await post(parent, "First")
  await post(parent, "Second")
  expect(await count()).toBe(3)
  await post("root", "See https://example.org")
  expect(await count()).toBe(3)
  expect(
    (await service.commentHOLD(parent, "Private reason", "moderator"))
      .statusCode
  ).toBe(200)
  expect(await count()).toBe(2)
  const publicPage = await page()
  for (const viewer of ["reader", "moderator"]) {
    const response = await get(summary, viewer)
    expect(JSON.parse(response.body as string)).toEqual(publicPage)
  }
  expect(
    (await service.commentAPPROVE(parent, "Hello", "moderator")).statusCode
  ).toBe(200)
  expect(await count()).toBe(3)
  expect((await service.commentDELETE(parent, "reader")).statusCode).toBe(202)
  expect(await count()).toBe(2)
})

test("title collation never merges exact parent IDs and hidden ancestors do not cut off traversal", async () => {
  await comments.insertMany([
    { id: "Root", discussionId: "one", title: "a", dateCreated: created },
    { id: "root", discussionId: "two", title: "B", dateCreated: created },
    { id: "held", parentId: "root", isApproved: false },
    ...Array.from({ length: 70 }, (_, n) => ({
      id: "reply" + n,
      parentId: n ? "reply" + (n - 1) : "held",
    })),
  ])
  expect((await page({ sort: "title" })).items).toMatchObject([
    { id: "Root", commentCount: 0 },
    { id: "root", commentCount: 70 },
  ])
})

test("skips empty pages and fails the read when counting fails", async () => {
  await page()
  expect(aggregations).toHaveLength(0)
  await comments.insertOne({
    id: "one",
    discussionId: "one",
    dateCreated: created,
  })
  jest.spyOn(Collection.prototype, "aggregate").mockImplementationOnce(() => {
    throw new Error("count unavailable")
  })
  expect((await get(summary)).statusCode).toBe(500)
})

test("filter before paging, break ties by permanent id and skip counts until selected", async () => {
  const webpages = [{ title: "Hello", url: "https://example.org/" }]
  await comments.insertMany([
    { id: "later", discussionId: "new", dateCreated: new Date(), webpages: [] },
    {
      id: "lost",
      discussionId: "old",
      dateCreated: new Date(),
      dateDeleted: created,
      webpages,
    },
    {
      id: "hidden",
      parentId: "B",
      dateCreated: new Date(),
      webpages,
      isApproved: false,
    },
    {
      id: "public",
      parentId: "B",
      dateCreated: new Date(),
      isApproved: true,
      text: "A reply",
    },
    { id: "a", discussionId: "a", dateCreated: created, webpages },
    { id: "B", discussionId: "z", dateCreated: created, webpages },
  ])
  const owner = getBackendEnv().moderatorId
  const filter = { ...summary, hasWebpages: "true", fields: "id", limit: "1" }
  const first = await get(filter, owner)
  expect(JSON.parse(first.body as string)).toEqual({
    items: [{ id: "B" }],
    hasMore: true,
  })
  const second = await get({ ...filter, page: "2" }, owner)
  expect(JSON.parse(second.body as string)).toEqual({
    items: [{ id: "a" }],
    hasMore: false,
  })
  expect(aggregations).toHaveLength(0)
  expect(await page({ q: "z", fields: "commentCount" })).toEqual({
    items: [{ commentCount: 1 }],
    hasMore: false,
  })
  expect(aggregations).toHaveLength(1)
  const detail = await get({ fields: "replies" }, undefined, {
    path: "/.netlify/functions/topic/z",
  })
  expect(JSON.parse(detail.body as string)).toEqual({
    replies: [expect.objectContaining({ id: "public" })],
  })
  const selected = await get({ fields: "webpages,replies" }, owner, {
    path: "/.netlify/functions/topic/z",
  })
  const body = JSON.parse(selected.body as string)
  expect(body.webpages).toEqual(webpages)
  expect(body.replies).toHaveLength(2)
  expect(body.replies.every((reply: object) => !("webpages" in reply))).toBe(
    true
  )
})

test("only filtered newest order overrides the collection's tie collation", async () => {
  const local = client.db(db.databaseName + "-locale")
  try {
    const roots = await local.createCollection("comments", {
      collation: { locale: "en", strength: 2 },
    })
    await roots.insertMany(
      ["B", "a"].map(id => ({
        id,
        discussionId: "/" + id,
        dateCreated: created,
        webpages: [{ url: "https://site.test/" + id, title: id }],
      }))
    )
    await local
      .collection("users")
      .insertOne({ id: getBackendEnv().moderatorId })
    jest.spyOn(service, "getDb").mockResolvedValue(local)
    for (const sort of ["newest", "oldest"]) {
      expect((await page({ sort, fields: "id" })).items).toEqual([
        { id: "a" },
        { id: "B" },
      ])
    }
    const result = await get(
      { ...summary, hasWebpages: "true", fields: "id" },
      getBackendEnv().moderatorId
    )
    expect(JSON.parse(result.body as string).items).toEqual([
      { id: "B" },
      { id: "a" },
    ])
  } finally {
    await local.dropDatabase()
  }
})
