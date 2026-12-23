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
  body = "id=prepared&title=Welcome",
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
    expect(
      (
        await post(
          user,
          "id=prepared&title=" + encodeURIComponent(title) + "&isLocked=false"
        )
      ).statusCode
    ).toBe(201)
    expect((await post(user)).statusCode).toBe(409)
    const result = await service.topicGET("prepared", "member")
    expect(result).toMatchObject({
      statusCode: 200,
      body: { title, id: "prepared" },
    })
    const records = await (await service.getDb())
      .collection("comments")
      .find({ id: "prepared" })
      .toArray()
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({ title, isLocked: false })
    expect(
      (await service.commentPOST("prepared", "A reader's comment", "member"))
        .statusCode
    ).toBe(201)
  }
)

test.each([
  "title=Story",
  "id=&title=Story",
  "id=Bad_ID&title=Story",
  "id=prepared",
  "id=prepared&title=%20",
  "id=prepared&title=%ZZ",
])("rejects malformed manual input %s", async body => {
  expect((await post("admin", body)).statusCode).toBe(400)
})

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
        "id=shared&title=Title-" + index,
        index % 2 ? "true" : null
      )
    )
  )
  const statuses = attempts.map(response => response.statusCode)
  expect(statuses.filter(status => status === 201)).toHaveLength(1)
  expect(statuses.filter(status => status === 409)).toHaveLength(9)
  const comments = (await service.getDb()).collection("comments")
  expect(await comments.countDocuments({ id: "shared" })).toBe(1)
  const result = await service.topicGET("shared", owner)
  expect(result).toMatchObject({
    statusCode: 200,
    body: {
      id: "shared",
      title: "Title-" + statuses.indexOf(201),
      _id: expect.any(ObjectId),
    },
  })
})

test("legacy topics keep their original ObjectId and title", async () => {
  const comments = (await service.getDb()).collection("comments")
  const legacy = {
    _id: new ObjectId(),
    id: "prepared",
    title: "Original",
    dateCreated: new Date(),
  }
  await comments.insertOne(legacy)
  expect((await post(owner)).statusCode).toBe(409)
  expect((await post("member", undefined, null)).statusCode).toBe(409)
  expect(await comments.find({}).toArray()).toEqual([legacy])
})

test("an unrelated database conflict does not offer a nonexistent discussion", async () => {
  const comments = (await service.getDb()).collection("comments")
  expect((await post(owner)).statusCode).toBe(201)
  await comments.updateOne({ id: "prepared" }, { $set: { id: "other" } })
  expect((await post(owner)).statusCode).toBe(500)
  expect(await comments.countDocuments({ id: "prepared" })).toBe(0)
})
