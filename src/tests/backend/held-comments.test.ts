import type { Db } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { getBackendEnv } from "../../lib/env"
import { heldCursor, type HeldPage } from "../../lib/held-comments"
import { parseHeldQuery } from "../../lib/held-query"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }

const owner = getBackendEnv().moderatorId
const guest = "guest-aa123-abcde"
const posted = new Date("2026-03-01T10:00:00.001Z")
const topic = {
  id: "VWvscAzMyN19H_HO",
  discussionId: "/Åland/a%2Fb/🌷/",
  title: "A discussion",
}
const held = (id: string, parentId = topic.id) => ({
  id,
  parentId,
  text: "Full **" + id + "**\ntext",
  userId: "author",
  isApproved: false,
  heldReason: "Review",
  dateCreated: posted,
})

const service = new MongodbService(
  global.__MONGO_URI__,
  global.__MONGO_DB_NAME__ + "-held-comments"
)
let db: Db
let handler: typeof import("../../functions/comment").handler
beforeAll(async () => {
  db = await service.getDb()
  await db.createCollection("comments", {
    collation: { locale: "en", strength: 2 },
  })
  jest.isolateModules(() => {
    jest.doMock("../../lib/MongodbService", () => ({
      MongodbService: jest.fn(() => service),
    }))
    handler = jest.requireActual("../../functions/comment").handler
  })
  jest.dontMock("../../lib/MongodbService")
})
beforeEach(async () => {
  await db.collection("comments").deleteMany({})
  await db.collection("users").deleteMany({})
  await db.collection("users").insertMany([
    { id: owner, privilege: Privilege.User },
    { id: "admin", privilege: Privilege.Admin },
    { id: "reviewer", privilege: Privilege.Moderator },
    { id: "disabled", privilege: Privilege.Moderator, dateDeleted: posted },
    {
      id: "author",
      name: "Person",
      privilege: Privilege.User,
      isModerator: true,
      email: "private@example.test",
      hash: "private",
      challenge: "private",
    },
    { id: guest, privilege: Privilege.Moderator },
  ])
  await db
    .collection("comments")
    .insertOne({
      ...topic,
      dateCreated: posted,
      webpages: [{ url: "https://private.example.org/", title: "Private" }],
    })
})
afterAll(async () => {
  await db.dropDatabase()
  await service.close()
})

type Params = Record<string, string>
const request = (
  params: Params,
  viewer?: string,
  suffix = "",
  httpMethod = "GET"
) =>
  handler({
    httpMethod,
    path: "/.netlify/functions/comment" + suffix,
    queryStringParameters: params,
    headers: viewer ? { Authorization: "Bearer " + getAuthToken(viewer) } : {},
  } as NetlifyRequest)
const list = async (params: Params, viewer = "reviewer"): Promise<HeldPage> => {
  const response = await request(params, viewer)
  expect(response.statusCode).toBe(200)
  expect(response.headers).toMatchObject({
    "Cache-Control": "private, no-store",
  })
  return JSON.parse(response.body as string)
}

test("requires an active moderator for each request and ignores untrusted roles", async () => {
  await db.collection("comments").insertOne(held("private"))
  for (const [viewer, status] of [
    [undefined, 401],
    ["disabled", 401],
    ["missing", 401],
    ["author", 403],
    [guest, 403],
  ] as const) {
    const response = await request({ held: "all" }, viewer)
    expect(response.statusCode).toBe(status)
    expect(response.headers).toMatchObject({
      "Cache-Control": "private, no-store",
    })
    expect(response.body).not.toContain("private")
  }
  for (const viewer of ["reviewer", "admin", owner])
    expect((await list({ held: "all" }, viewer)).items).toHaveLength(1)
  await db
    .collection("users")
    .updateOne({ id: "reviewer" }, { $set: { privilege: Privilege.User } })
  expect((await request({ held: "all" }, "reviewer")).statusCode).toBe(403)
})

test("classifies only live holds, resolves a nested reply through a deleted ancestor, and minimizes fields", async () => {
  await db.collection("comments").insertMany([
    { ...held("ancestor"), dateDeleted: posted, text: null },
    { ...held("child", "ancestor"), isApproved: true },
    { ...held("auto", "child"), heldBy: null },
    { ...held("manual"), heldBy: "private", userId: "disabled" },
    { ...topic, id: "topic-b", discussionId: "topic-b", isApproved: false },
    { ...held("deleted"), dateDeleted: posted },
  ])
  const automatic = await list({ held: "automatic" })
  expect(JSON.stringify(automatic)).not.toContain("private.example.org")
  expect(automatic).toEqual({
    items: [
      {
        id: "auto",
        parentId: "child",
        dateCreated: posted.toISOString(),
        text: held("auto").text,
        isManuallyHeld: false,
        heldReason: "Review",
        author: { id: "author", name: "Person" },
        topic,
      },
    ],
    nextCursor: null,
  })
  const manual = await list({ held: "manual" })
  expect(manual.items).toMatchObject([
    { id: "manual", isManuallyHeld: true, author: null },
  ])
  expect(JSON.stringify(manual)).not.toContain("private")
  expect((await list({ held: "all" })).items).toEqual([
    ...automatic.items,
    ...manual.items,
  ])
  const one = await request({}, "reviewer", "/auto")
  expect(JSON.parse(one.body as string)).toMatchObject({
    id: "auto",
    text: held("auto").text,
  })
})

test("follows exact permanent IDs across pages even on a case-insensitive collection", async () => {
  const other = { ...topic, id: topic.id.toLowerCase(), discussionId: "other" }
  await db
    .collection("comments")
    .insertMany([
      { ...other },
      { id: "Parent", parentId: topic.id },
      { id: "parent", parentId: other.id },
      held("Reply", "Parent"),
      held("reply", "parent"),
    ])
  const query = { held: "all", limit: "1" }
  const first = await list(query)
  expect(first.items).toMatchObject([
    { id: "Reply", parentId: "Parent", topic },
  ])
  const second = await list({ ...query, after: first.nextCursor! })
  expect(second.items).toMatchObject([
    { id: "reply", parentId: "parent", topic: other },
  ])
  expect(second.nextCursor).toBeNull()
})

test("keeps unavailable, cyclic and ambiguous context reviewable without guessing a topic", async () => {
  await db
    .collection("comments")
    .insertMany([
      held("broken", "gone"),
      held("loop", "loop"),
      held("missing-name", "unnamed"),
      { id: "unnamed", title: "No public identifier" },
      held("other", "duplicate"),
      held("removed", "deleted-root"),
      { ...topic, id: "deleted-root", dateDeleted: posted },
      { ...held("untitled", "legacy"), userId: "admin" },
      { id: "legacy", discussionId: "legacy", dateCreated: posted },
      { ...topic, id: "duplicate" },
      { ...topic, id: "duplicate", title: "Another title" },
    ])
  const page = await list({ held: "all" })
  // The legacy author lacks a display name. Other items remain readable.
  expect(page.items.find(row => row.id === "untitled")?.author).toBeNull()
  expect(page.items.map(row => [row.id, row.topic])).toEqual([
    ["broken", null],
    ["loop", null],
    ["missing-name", null],
    ["other", null],
    ["removed", null],
    ["untitled", { id: "legacy", discussionId: "legacy", title: "" }],
  ])
})

test.each(["oldest", "newest"])(
  "continues in %s posted order after a tie, approval and deletion",
  async order => {
    const values = [
      { ...held("z"), dateCreated: new Date(0) },
      held("a"),
      held("b"),
      held("c"),
      { ...held("d"), dateCreated: new Date(posted.valueOf() + 1) },
    ]
    await db.collection("comments").insertMany(values)
    const expected = values.map(v => v.id)
    if (order === "newest") expected.reverse()
    const query = { held: "automatic", limit: "2", order }
    const first = await list(query)
    expect(first.items.map(item => item.id)).toEqual(expected.slice(0, 2))
    expect(first.nextCursor).toBe(heldCursor(first.items[1]))
    const [approved, removed] = first.items
    expect(
      (await service.commentAPPROVE(approved.id, approved.text, "reviewer"))
        .statusCode
    ).toBe(200)
    expect((await service.commentDELETE(removed.id, "author")).statusCode).toBe(
      202
    )
    const second = await list({ ...query, after: first.nextCursor! })
    expect(second.items.map(item => item.id)).toEqual(expected.slice(2, 4))
    const last = await list({ ...query, after: second.nextCursor! })
    expect(last.items.map(item => item.id)).toEqual(expected.slice(4))
    expect(last.nextCursor).toBeNull()
    expect(await list({ ...query, after: heldCursor(last.items[0]) })).toEqual({
      items: [],
      nextCursor: null,
    })
  }
)

test("requires fresh review of text edited after the list read", async () => {
  await db.collection("comments").insertOne(held("changed"))
  const [item] = (await list({ held: "automatic" })).items
  await db
    .collection("comments")
    .updateOne({ id: item.id }, { $set: { text: "replacement" } })
  expect(
    (await service.commentAPPROVE(item.id, item.text, "reviewer")).statusCode
  ).toBe(409)
  expect((await list({ held: "automatic" })).items[0].text).toBe("replacement")
})

test("bounds pages and rejects malformed or unsupported selectors", async () => {
  await db
    .collection("comments")
    .insertMany(
      Array.from({ length: 51 }, (_, index) => held("comment-" + index))
    )
  expect((await list({ held: "automatic" })).items).toHaveLength(25)
  expect((await list({ held: "all", limit: "50" })).items).toHaveLength(50)
  const invalid: Params[] = [
    {},
    { held: "unknown" },
    { held: "all", order: "unknown" },
    { held: "all", role: "owner" },
    ...["0", "1.5", "51", "-1", "1e1", ""].map(limit => ({
      held: "all",
      limit,
    })),
    ...[
      "",
      "hello",
      "[1,2]",
      JSON.stringify([posted, {}]),
      JSON.stringify(["invalid", "id"]),
      "a".repeat(513),
    ].map(after => ({ held: "all", after })),
  ]
  for (const params of invalid)
    expect((await request(params, "reviewer")).statusCode).toBe(400)
  expect(
    parseHeldQuery({
      queryStringParameters: { held: "all" },
      multiValueQueryStringParameters: { held: ["all", "manual"] },
    })
  ).toBeUndefined()
  expect(
    parseHeldQuery({
      queryStringParameters: { held: "automatic" },
      multiValueQueryStringParameters: { held: ["manual"] },
    })
  ).toBeUndefined()
})

test("permits reads and preflight only on the list route", async () => {
  for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) {
    const response = await request({ held: "all" }, "reviewer", "", method)
    expect(response.statusCode).toBe(method === "OPTIONS" ? 200 : 405)
  }
})
