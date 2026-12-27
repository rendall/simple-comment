import { MongoClient } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { MongodbService } from "../../lib/MongodbService"
import policy from "../../policy.json"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__)
const db = client.db(global.__MONGO_DB_NAME__ + "-topic-browser")
const comments = db.collection("comments")
const service = new MongodbService("unused", "unused")
const originalPolicy = policy.canPublicReadDiscussion
const created = new Date("2026-03-19T13:40:00Z")
const summary = { view: "summary" }

let handler: typeof import("../../functions/topic").handler
beforeAll(async () => {
  await client.connect()
  jest.doMock("../../lib/MongodbService", () => ({
    MongodbService: jest.fn(() => service),
  }))
  handler = (await import("../../functions/topic")).handler
  await db
    .collection("users")
    .insertMany([{ id: "reader" }, { id: "removed", dateDeleted: created }])
})

beforeEach(() => {
  jest.spyOn(service, "getDb").mockResolvedValue(db)
  policy.canPublicReadDiscussion = true
})
afterEach(async () => {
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
      parentId: null,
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
        dateCreated: created.toISOString(),
      },
      {
        id: "empty",
        discussionId: "empty",
        title: "",
        isLocked: false,
        dateCreated: created.toISOString(),
      },
    ],
    hasMore: false,
  })
  expect(JSON.parse((await get({})).body as string)).toContainEqual(
    expect.objectContaining(identity)
  )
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
  expect(await page({ page: "2" })).toMatchObject({
    items: [{ id: "topic-0" }],
    hasMore: false,
  })
})

test("summary access follows the active-account and public-read policy", async () => {
  policy.canPublicReadDiscussion = false
  for (const query of [summary, {}]) {
    expect((await get(query)).statusCode).toBe(401)
    expect((await get(query, "removed")).statusCode).toBe(401)
    expect((await get(query, "reader")).statusCode).toBe(200)
  }
})

test("rejects invalid queries before accessing storage", async () => {
  for (const options of [
    { view: "unknown" },
    { q: "a".repeat(101) },
    { q: "bad\0value" },
    { sort: "activity" },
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
