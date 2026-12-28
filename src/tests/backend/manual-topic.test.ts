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
let commentHandler: typeof import("../../functions/comment").handler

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
    commentHandler = jest.requireActual("../../functions/comment").handler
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
  "discussionId=Spring&title=Story",
  "discussionId=%CC%81accent&title=Story",
  "discussionId=word-%CC%81word&title=Story",
  "discussionId=two%20words&title=Story",
  "discussionId=%20%2Fpage&title=Story",
  "discussionId=%2Fpage%20&title=Story",
  "discussionId=%2Fpage%C2%A0&title=Story",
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
    "kevät-juhla",
    "keva\u0308t-juhla",
    "京都",
    "أهلاً-٢٠٢٦",
    "नमस्ते",
    "/kev%C3%A4t/",
    "/New path%20",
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

test("a prepared Unicode name opens the same root after a comment and nested reply", async () => {
  const reply = (parentId: string, body: string) => {
    const event: Partial<NetlifyRequest> = {
      path: "/.netlify/functions/comment/" + parentId,
      httpMethod: "POST",
      headers: { Authorization: "Bearer " + getAuthToken("member") },
      body,
    }
    return commentHandler(event as NetlifyRequest)
  }
  const discussionId = "kevät-京都"
  const body = "discussionId=kev%C3%A4t-%E4%BA%AC%E9%83%BD&title=Festival"
  expect((await post(owner, body)).statusCode).toBe(201)
  const { id } = JSON.parse(String((await read(discussionId)).body))
  const comment = await reply(id, "Hello")
  expect(comment.statusCode).toBe(201)
  const parentId = JSON.parse(String(comment.body)).id
  expect((await reply(parentId, "Reply")).statusCode).toBe(201)
  expect((await post(owner, body)).statusCode).toBe(409)
  expect(JSON.parse(String((await read(discussionId)).body))).toMatchObject({
    id,
    discussionId,
    replies: expect.arrayContaining([
      expect.objectContaining({ parentId: id, id: parentId, text: "Hello" }),
      expect.objectContaining({ parentId, text: "Reply" }),
    ]),
  })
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
