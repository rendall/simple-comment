import { ObjectId } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { getBackendEnv } from "../../lib/env"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"
import policy from "../../policy.json"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const service = new MongodbService(
  global.__MONGO_URI__,
  global.__MONGO_DB_NAME__ + "-manual-topic"
)
const owner = getBackendEnv().moderatorId
const originalPolicy = policy.canFirstVisitCreateTopic
const origin = "https://comments.example.test"
const path = "/.netlify/functions/topic"
let handler: typeof import("../../functions/topic").handler

beforeAll(async () => {
  const db = await service.getDb()
  await db.collection("comments").createIndexes([
    { key: { id: 1 }, unique: true },
    {
      key: { discussionId: 1 },
      unique: true,
      partialFilterExpression: { discussionId: { $exists: true } },
    },
  ])
  await db
    .collection("users")
    .insertMany([
      { id: owner },
      { id: "admin", privilege: Privilege.Admin },
      { id: "moderator", privilege: Privilege.Moderator },
      { id: "member" },
      { id: "guest-ab123-abc12" },
      { id: "deleted", privilege: Privilege.Admin, dateDeleted: new Date() },
    ])
  jest.isolateModules(() => {
    jest.doMock("../../lib/MongodbService", () => ({
      MongodbService: jest.fn(() => service),
    }))
    handler = jest.requireActual("../../functions/topic").handler
  })
  jest.dontMock("../../lib/MongodbService")
})

beforeEach(async () => {
  policy.canFirstVisitCreateTopic = true
  await (await service.getDb()).collection("comments").deleteMany({})
})

afterAll(async () => {
  policy.canFirstVisitCreateTopic = originalPolicy
  await (await service.getDb()).dropDatabase()
  await service.close()
})

const post = (
  user?: string,
  body = "discussionId=prepared&title=Welcome",
  manual: string | null = "true",
  headers: NetlifyRequest["headers"] = {}
) => {
  const event: Partial<NetlifyRequest> = {
    path,
    rawUrl: origin + path + (manual === null ? "" : "?manual=" + manual),
    httpMethod: "POST",
    headers: {
      Origin: origin,
      ...(user && { Authorization: "Bearer " + getAuthToken(user) }),
      ...headers,
    },
    queryStringParameters: manual === null ? {} : { manual },
    multiValueQueryStringParameters:
      manual === null ? {} : { manual: [manual] },
    multiValueHeaders: {},
    body,
  }
  return handler(event as NetlifyRequest)
}

test.each([
  [undefined, 401],
  ["deleted", 401],
  ["member", 403],
  ["guest-ab123-abc12", 403],
  ["moderator", 403],
] as const)(
  "manual creation rejects %s even when first visits are allowed",
  async (user, status) => {
    expect((await post(user)).statusCode).toBe(status)
    expect(
      await (await service.getDb()).collection("comments").countDocuments()
    ).toBe(0)
  }
)

test.each(["admin", owner])(
  "allows %s to prepare an unlocked discussion when first visits are disabled",
  async user => {
    policy.canFirstVisitCreateTopic = false
    const title = "Fish & chips = 100% + café"
    const body = `discussionId=prepared&title=${encodeURIComponent(title)}&isLocked=false`
    expect((await post(user, body)).statusCode).toBe(201)
    expect((await post(user)).statusCode).toBe(409)
    const result = await service.topicGET("prepared", "member")
    expect(result).toMatchObject({
      statusCode: 200,
      body: { title, discussionId: "prepared" },
    })
    const records = await (await service.getDb())
      .collection("comments")
      .find({ discussionId: "prepared" })
      .toArray()
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({ title, isLocked: false })
    expect(
      (await service.commentPOST(records[0].id, "A reader's comment", "member"))
        .statusCode
    ).toBe(201)
  }
)

test.each(["discussionId=prepared", "discussionId=prepared&title=%20"])(
  "requires a nonblank title for manual creation (%s)",
  async body => {
    expect((await post("admin", body)).statusCode).toBe(400)
  }
)

test.each([
  "title=Story",
  "id=old&title=Story",
  "discussionId=one&id=two&title=Story",
  "discussionId=&title=Story",
  "discussionId=Bad_ID&title=Story",
  "discussionId=one&discussion%49d=two&title=Story",
  "discussionId=one&title=Story&title=Other",
  "discussionId=one&title=Story&isLocked=true&isLocked=false",
  "discussionId=one&title=Lost=part",
  "discussionId=one&title=%ZZ",
  "discussionId=%2Fbad%&title=Story",
])(
  "rejects malformed input %s before either creation path writes",
  async body => {
    expect((await post("admin", body)).statusCode).toBe(400)
    expect((await post("member", body, null)).statusCode).toBe(400)
    expect(
      await (await service.getDb()).collection("comments").countDocuments()
    ).toBe(0)
  }
)

test("invalid manual flag never falls through to automatic creation", async () => {
  expect((await post("member", undefined, "maybe")).statusCode).toBe(400)
})

test("an owner cookie still requires a trusted request", async () => {
  const Cookie = "simple_comment_token=" + getAuthToken(owner)
  expect(
    (
      await post(undefined, undefined, "true", {
        Cookie,
        Origin: "https://other.example.test",
      })
    ).statusCode
  ).toBe(403)
  expect(
    (await post(undefined, undefined, "true", { Cookie })).statusCode
  ).toBe(201)
})

test("manual and automatic creation compete for one unchanged topic", async () => {
  const attempts = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      post(
        index % 2 ? owner : "member",
        "discussionId=shared&title=Title-" + index,
        index % 2 ? "true" : null
      )
    )
  )
  const statuses = attempts.map(response => response.statusCode)
  expect(statuses.filter(status => status === 201)).toHaveLength(1)
  expect(statuses.filter(status => status === 409)).toHaveLength(9)
  const comments = (await service.getDb()).collection("comments")
  expect(await comments.countDocuments({ discussionId: "shared" })).toBe(1)
  const result = await service.topicGET("shared", owner)
  expect(result).toMatchObject({
    statusCode: 200,
    body: {
      discussionId: "shared",
      title: "Title-" + statuses.indexOf(201),
      _id: expect.any(ObjectId),
    },
  })
})

const read = (discussionId: string) =>
  handler({
    path: path + "/" + encodeURIComponent(discussionId),
    httpMethod: "GET",
    headers: {},
  } as NetlifyRequest)

test("first visits and manual requests select the same exact spelling", async () => {
  const title = "Spring + Summer & isLocked=50%"
  for (const discussionId of [
    "/",
    "/About",
    "/about",
    "/about/",
    "/about//",
    "/about/index.html",
    "/blog/Spring Festival",
    "/blog/Spring%20Festival",
    "/a/b/",
    "/a%2Fb/",
    "/a%2fb/",
    "/a%252Fb/",
    "/é🌷",
    "/e\u0301🌷",
    "/%C3%A9",
    "/a+b&title=50%",
    "/article/hold",
    "/article/approve",
    "winter-festival",
  ]) {
    const body = `discussionId=${encodeURIComponent(discussionId)}&title=${encodeURIComponent(title)}&isLocked=false`
    expect(await post("member", body, null)).toMatchObject({
      statusCode: 201,
      body: `Topic ${discussionId}:'${title}' created`,
    })
    expect((await post(owner, body)).statusCode).toBe(409)
    const result = await read(discussionId)
    expect(result.statusCode).toBe(200)
    expect(JSON.parse(String(result.body))).toMatchObject({
      discussionId,
      title,
      isLocked: false,
      id: expect.stringMatching(/^[A-Za-z0-9_-]{16}$/),
    })
  }
})

test("reopens the converted discussion with both old parent links intact", async () => {
  const comments = (await service.getDb()).collection("comments")
  const id = "old-topic"
  const child = "old-topic_tuw-26xt-c1m4i"
  const topic = {
    _id: new ObjectId(),
    id,
    discussionId: id,
    title: "Old",
    dateCreated: new Date(),
    isLocked: false,
  }
  const replies = [
    { id: child, parentId: id, text: "Original" },
    { id: "tuw-26xt-c1m4i_abc-12-def34", parentId: child, text: "Reply" },
  ]
  await comments.insertMany([topic, ...replies.map(reply => ({ ...reply }))])
  const body = "discussionId=old-topic&title=Replacement"
  expect((await post(owner, body)).statusCode).toBe(409)
  expect((await post("member", body, null)).statusCode).toBe(409)
  expect(await comments.findOne({ id })).toEqual(topic)
  const result = await read(id)
  expect(JSON.parse(String(result.body))).toMatchObject({
    id,
    discussionId: id,
    replies: expect.arrayContaining(
      replies.map(reply => expect.objectContaining(reply))
    ),
  })
})

test("an unrelated database conflict does not offer a nonexistent discussion", async () => {
  const comments = (await service.getDb()).collection("comments")
  const index = await comments.createIndex({ title: 1 }, { unique: true })
  try {
    expect((await post(owner)).statusCode).toBe(201)
    expect(
      (await post(owner, "discussionId=other&title=Welcome")).statusCode
    ).toBe(500)
    expect(await comments.countDocuments({ discussionId: "other" })).toBe(0)
  } finally {
    await comments.dropIndex(index)
  }
})

const creationReport = (url: string, title = "Kevät 🌷", id = "spring") =>
  "discussionId=" +
  id +
  "&title=Chosen&webpageUrl=" +
  encodeURIComponent(url) +
  "&webpageTitle=" +
  encodeURIComponent(title)
const savedTopic = async (discussionId = "spring") =>
  (await service.getDb()).collection("comments").findOne({ discussionId })
const spring = origin + encodeURI("/春/🌷/") + "%2F/%25/"

test("only the winning creation reports a page, with no follow-up writes or title replacement", async () => {
  const alternatives = [spring, origin + "/other/"]
  const responses = await Promise.all(
    alternatives.map(url => post(undefined, creationReport(url), null))
  )
  expect(responses.map(r => r.statusCode).sort()).toEqual([201, 409])
  const winner = alternatives[responses.findIndex(r => r.statusCode === 201)]
  const before = await savedTopic()
  expect(before).toMatchObject({
    title: "Chosen",
    webpages: [{ url: winner, title: "Kevät 🌷" }],
  })
  for (const method of ["GET", "GET", "POST"]) {
    const event: Partial<NetlifyRequest> = {
      path: path + "/spring",
      rawUrl: origin + path + "/spring",
      headers: { Origin: origin },
      httpMethod: method,
      body: method === "POST" ? creationReport(spring, "replacement") : null,
    }
    const res = await handler(event as NetlifyRequest)
    expect(res.statusCode).toBe(method === "GET" ? 200 : 404)
    expect(res.body).not.toContain("webpages")
  }
  expect(await savedTopic()).toEqual(before)
})
test.each([2047, 2048, 2049])(
  "creation with an international serialized address of %i bytes",
  async size => {
    const url = spring + "x".repeat(size - Buffer.byteLength(spring))
    expect(Buffer.byteLength(url)).toBe(size)
    expect(
      (await post(undefined, creationReport(url, "🌷".repeat(260)), null))
        .statusCode
    ).toBe(201)
    const topic = await savedTopic()
    expect(topic?.webpages).toEqual(
      size > 2048 ? undefined : [{ url, title: "🌷".repeat(256) }]
    )
    expect(
      (await service.commentPOST(topic?.id, "Welcome", "member")).statusCode
    ).toBe(201)
  }
)
test.each(["?private=1", "#secret", "/../oops", "?", "#"])(
  "unsafe report %s leaves an ordinary topic",
  async suffix => {
    expect(
      (await post(undefined, creationReport(spring + suffix), null)).statusCode
    ).toBe(201)
    expect(await savedTopic()).not.toHaveProperty("webpages")
  }
)
test("manual and API-only creation, incomplete reports and untrusted evidence leave no association", async () => {
  const samples: [string, string | null, NetlifyRequest["headers"]][] = [
    [creationReport(spring), "true", {}],
    ["discussionId=spring", null, {}],
    ["discussionId=spring&webpageTitle=Only", null, {}],
    ["discussionId=spring&webpageUrl=" + encodeURIComponent(spring), null, {}],
    [creationReport("https://user:pass@comments.example.test/"), null, {}],
    [creationReport("https://other.invalid/"), null, {}],
    [
      creationReport(spring),
      null,
      { Origin: undefined, Referer: origin + "/" },
    ],
    [creationReport(spring), null, { Referer: "https://other.invalid/" }],
    [creationReport(spring), null, { origin }],
    [
      creationReport("https://other.invalid/"),
      null,
      { Origin: "https://other.invalid" },
    ],
  ]
  for (const [body, manual, headers] of samples) {
    expect((await post(owner, body, manual, headers)).statusCode).toBe(201)
    expect(await savedTopic()).not.toHaveProperty("webpages")
    await (await service.getDb()).collection("comments").deleteMany({})
  }
})
test("a report never grants permission and malformed pairs reject before writing", async () => {
  for (const extra of [
    "&webpageUrl=other",
    "&webpage%54itle=other",
    "&unknown=%ZZ",
  ])
    expect(
      (await post(undefined, creationReport(spring) + extra, null)).statusCode
    ).toBe(400)
  expect(
    (
      await post(undefined, creationReport(spring), null, {
        Origin: "https://other.invalid",
      })
    ).statusCode
  ).toBe(403)
  policy.canFirstVisitCreateTopic = false
  expect((await post(undefined, creationReport(spring), null)).statusCode).toBe(
    401
  )
  expect(await savedTopic()).toBeNull()
  expect(
    (await post(owner, creationReport(spring, "   "), null)).statusCode
  ).toBe(201)
  expect((await savedTopic())?.webpages).toEqual([
    { url: spring, title: spring },
  ])
})
