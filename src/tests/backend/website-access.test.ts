import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { Privilege } from "../../lib/simple-comment-types"
import type { MongodbService } from "../../lib/MongodbService"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const owner = "website-owner"
const home = "https://comments.example.org"
const blog = "https://blog.example.org"
const path = "/.netlify/functions/website-access"
let service: MongodbService
let handler: typeof import("../../functions/website-access").handler

beforeAll(async () => {
  const original = process.env
  try {
    process.env = {
      ...original,
      DB_CONNECTION_STRING: global.__MONGO_URI__,
      DATABASE_NAME: global.__MONGO_DB_NAME__ + "-website-access",
      SIMPLE_COMMENT_MODERATOR_ID: owner,
      PARTITIONED_COOKIES: "false",
      ALLOW_ORIGIN: "*, " + blog + ",https://*.review.example.org:8443",
      TOPIC_CREATION_ALLOWED_PAGES: "",
    }
    jest.isolateModules(() => {
      const { MongodbService } = jest.requireActual("../../lib/MongodbService")
      service = new MongodbService(
        process.env.DB_CONNECTION_STRING,
        process.env.DATABASE_NAME
      )
      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      handler = jest.requireActual("../../functions/website-access").handler
    })
  } finally {
    process.env = original
    jest.dontMock("../../lib/MongodbService")
  }
  await (await service.getDb())
    .collection("users")
    .insertMany([
      { id: owner },
      { id: "admin", privilege: Privilege.Admin },
      { id: "deleted", privilege: Privilege.Admin, dateDeleted: new Date() },
      { id: "moderator", privilege: Privilege.Moderator },
      { id: "reader" },
    ])
})

afterAll(async () => {
  await (await service.getDb()).dropDatabase()
  await service.close()
})

const request = (body: string, changes: Partial<NetlifyRequest> = {}) =>
  handler({
    path,
    httpMethod: "POST",
    rawUrl: home + path,
    headers: {
      Origin: home,
      Cookie: "simple_comment_token=" + getAuthToken(owner),
    },
    multiValueHeaders: {},
    body,
    ...changes,
  } as NetlifyRequest)

test.each([
  [home, true],
  [blog, true],
  ["http://blog.example.org", false],
  ["https://one.review.example.org:8443", true],
  ["https://one.review.example.org", false],
  ["https://two.one.review.example.org:8443", false],
  ["https://other.example.org", false],
] as const)("checks only the supplied website %s", async (origin, allowed) => {
  const result = await request(origin)
  expect(result.statusCode).toBe(200)
  expect(result.headers).toMatchObject({
    "Cache-Control": "private, no-store",
    "Content-Type": "application/json",
  })
  expect(JSON.parse(String(result.body))).toEqual({ allowed })
})

test("rechecks active administrator privileges and preserves caller CORS", async () => {
  const headers = {
    Authorization: "Bearer " + getAuthToken("admin"),
    Origin: blog,
  }
  const check = () => request("https://other.example.org", { headers })
  const result = await check()
  expect(result.statusCode).toBe(200)
  expect(result.headers["Access-Control-Allow-Origin"]).toBe(blog)
  expect(JSON.parse(String(result.body))).toEqual({ allowed: false })
  const db = await service.getDb()
  await db
    .collection("users")
    .updateOne({ id: "admin" }, { $set: { privilege: Privilege.User } })
  expect((await check()).statusCode).toBe(403)
  expect(await db.collection("comments").countDocuments()).toBe(0)
})

test.each([
  [undefined, 401],
  ["missing", 401],
  ["deleted", 401],
  ["reader", 403],
  ["moderator", 403],
] as const)("withholds access results from %s", async (user, status) => {
  const headers = user ? { Authorization: "Bearer " + getAuthToken(user) } : {}
  const denied = await request(blog, { headers })
  expect(denied.statusCode).toBe(status)
  expect(denied.body).not.toContain("allowed")
  expect(await request("https://other.example.org", { headers })).toEqual(
    denied
  )
})

test("a trusted target cannot authorize an untrusted caller or override a cookie", async () => {
  const headers = {
    Origin: "https://other.example.org",
    Cookie: "simple_comment_token=" + getAuthToken(owner),
  }
  expect((await request(blog, { headers })).statusCode).toBe(403)
  expect(
    (
      await request(blog, {
        headers: {
          Origin: home,
          Cookie: "simple_comment_token=" + getAuthToken("reader"),
          Authorization: "Bearer " + getAuthToken(owner),
        },
      })
    ).statusCode
  ).toBe(403)
})

test.each([
  "",
  "*",
  "https://*.example.org",
  "https://user@example.org",
  blog + "/",
  blog + "?q=private",
  blog + "#part",
  blog + ",https://example.org",
  "file:///tmp",
  blog + ":0",
])("rejects a non-origin %s", async value => {
  expect((await request(value)).statusCode).toBe(400)
})

test("only the exact operation can return an access decision", async () => {
  expect((await request(blog, { path: path + "/extra" })).statusCode).toBe(404)
  expect((await request(blog, { httpMethod: "GET" })).statusCode).toBe(405)
  const preflight = await request("", {
    httpMethod: "OPTIONS",
    headers: { Origin: blog },
  })
  expect(preflight.statusCode).toBe(200)
  expect(preflight.body).not.toContain("allowed")
})
