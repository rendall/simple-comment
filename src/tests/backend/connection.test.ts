import { MongoClient } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { SESSION_COOKIE_NAME } from "../../lib/session-cookie"
import { getBackendEnv } from "../../lib/env"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"
import policy from "../../policy.json"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__, { monitorCommands: true })
const db = client.db(global.__MONGO_DB_NAME__ + "-connection")
const comments = db.collection("comments")
const service = new MongodbService("unused", "unused")
const owner = getBackendEnv().moderatorId
const site = "https://blog.example.org"
const privateChild = "https://*.mythic-beasts.com"
const longestPattern = "https://*--" + "a".repeat(60) + ".example.org"
const api = "https://service.example.org"
const origin = { Origin: site }
const root = {
  id: "VWvscAzMyN19H_HO",
  discussionId: "spring",
  title: "Owner title",
  isLocked: false,
  dateCreated: new Date(),
}
const page = { url: site + encodeURI("/春/🌷/"), title: "Kevät · 春 🌷" }
const commands: string[] = []
let topic: typeof import("../../functions/topic").handler
let connection: typeof import("../../functions/connection").handler
const initialPolicy = { ...policy }

beforeAll(async () => {
  await client.connect()
  await comments.createIndex({ id: 1 }, { unique: true })
  await comments.createIndex(
    { discussionId: 1 },
    {
      unique: true,
      partialFilterExpression: { discussionId: { $exists: true } },
    }
  )
  await comments.createIndex({ parentId: 1 })
  await db
    .collection("users")
    .insertMany([
      { id: owner },
      { id: "admin", privilege: Privilege.Admin },
      { id: "reader" },
      { id: "mod", privilege: Privilege.Moderator },
      { id: "former", dateDeleted: new Date() },
    ])
  client.on("commandStarted", ({ commandName }) => commands.push(commandName))
  const previous = process.env
  process.env = {
    ...previous,
    ALLOW_ORIGIN: [
      site,
      api,
      "*",
      "https://*.example.com",
      privateChild,
      longestPattern,
      longestPattern.replace("*--", "*--a"),
      "https://*.netlify.app",
      "invalid",
    ].join(","),
  }
  try {
    jest.isolateModules(() => {
      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      topic = jest.requireActual("../../functions/topic").handler
      connection = jest.requireActual("../../functions/connection").handler
    })
  } finally {
    process.env = previous
  }
})
beforeEach(async () => {
  jest.spyOn(service, "getDb").mockResolvedValue(db)
  policy.canPublicReadDiscussion = true
  await comments.insertOne({ ...root })
  commands.length = 0
})
afterEach(async () => {
  jest.restoreAllMocks()
  Object.assign(policy, initialPolicy)
  await comments.deleteMany({})
})
afterAll(async () => {
  await db.dropDatabase()
  await client.close()
})

const auth = (id: string) => ({ Authorization: "Bearer " + getAuthToken(id) })
const event = (route: string, extra = {}) =>
  ({
    path: "/.netlify/functions/" + route,
    rawUrl: api + "/.netlify/functions/" + route,
    httpMethod: "GET",
    headers: {},
    ...extra,
  }) as NetlifyRequest
const report = (value: unknown = page, extra = {}) =>
  topic(
    event("topic/spring", {
      httpMethod: "POST",
      headers: origin,
      body: JSON.stringify(value),
      ...extra,
    })
  )
const check = (id = owner, query = {}, extra = {}) =>
  connection(
    event("connection", {
      headers: id ? auth(id) : {},
      queryStringParameters: query,
      ...extra,
    })
  )
const saved = () => comments.findOne({ id: root.id })
const detail = { id: root.id, index: "0" }

test("only a real read with a valid report appends once, even if the title changes", async () => {
  expect((await topic(event("topic/spring"))).statusCode).toBe(200)
  expect(await saved()).not.toHaveProperty("webpages")
  expect(JSON.parse((await check()).body as string)).toEqual({
    origins: [api, site, "https://*.example.com", privateChild, longestPattern],
    counts: [],
  })
  commands.length = 0
  const result = await report()
  expect(result.statusCode).toBe(200)
  expect(result.headers["Cache-Control"]).toBe("private, no-store")
  expect(commands).toEqual(["find", "aggregate", "update"])
  expect(await saved()).toMatchObject({ ...root, webpages: [page] })
  commands.length = 0
  await report({ ...page, title: "Different" })
  expect(commands).toEqual(["find", "aggregate"])
  expect(JSON.parse((await check()).body as string).counts).toEqual([
    { id: root.id, count: 1 },
  ])
  expect(JSON.parse((await check(owner, detail)).body as string)).toEqual(page)
  expect((await check(owner, { ...detail, index: "1" })).statusCode).toBe(404)
  const other = { url: site + "/%2F/", title: "Another" }
  await Promise.all(Array.from({ length: 6 }, () => report(other)))
  expect((await saved())?.webpages).toEqual([page, other])
})

test("private fields never escape in ordinary responses", async () => {
  await comments.updateOne({ id: root.id }, { $set: { webpages: [page] } })
  const responses = [
    await topic(event("topic")),
    await topic(event("topic", { queryStringParameters: { view: "summary" } })),
    await topic(
      event("topic", {
        headers: auth(owner),
        queryStringParameters: { view: "summary" },
      })
    ),
    await topic(event("topic/spring")),
    await report(),
    await topic(
      event("topic/spring", {
        headers: { ...origin, ...auth("admin") },
        httpMethod: "PUT",
        body: "title=Renamed",
      })
    ),
  ]
  expect(responses.map(r => r.statusCode)).toEqual([
    200, 200, 200, 200, 200, 204,
  ])
  for (const { body } of responses) {
    expect(body).not.toContain("webpages")
    expect(body).not.toContain(page.url)
    expect(body).not.toContain(page.title)
  }
  expect((await saved())?.webpages).toEqual([page])
})

test("missing, restricted and rejected requests cannot introduce a page", async () => {
  policy.canFirstVisitCreateTopic = false
  expect((await report(page, { path: "/topic/missing" })).statusCode).toBe(404)
  expect(
    (
      await topic(
        event("topic", {
          httpMethod: "POST",
          headers: origin,
          body: "discussionId=missing&title=New",
        })
      )
    ).statusCode
  ).toBe(401)
  policy.canPublicReadDiscussion = false
  expect((await report()).statusCode).toBe(401)
  expect(await saved()).not.toHaveProperty("webpages")
  expect(await comments.countDocuments()).toBe(1)
  expect(
    (await report(page, { headers: { ...origin, ...auth("reader") } }))
      .statusCode
  ).toBe(200)
  expect((await saved())?.webpages).toEqual([page])
})

test("discard unusable reports without changing the public discussion read", async () => {
  for (const extra of [
    { headers: {} },
    { headers: { Origin: "null" } },
    { headers: { Origin: api } },
    { headers: { ...origin, Referer: api + "/" } },
    { multiValueHeaders: { Origin: [site, site] } },
    { multiValueHeaders: { Origin: [api] } },
    {
      headers: {
        Origin: "https://other.example.net",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify({ ...page, url: "https://other.example.net/" }),
    },
    { body: "{" },
    { body: "x".repeat(9000) },
    { body: '{"url":42,"title":null}' },
  ])
    expect((await report(page, extra)).statusCode).toBe(200)
  for (const url of [
    site + "/?a",
    site + "/#",
    site + "/#a",
    "https://user:pass@blog.example.org/",
    site + "/" + "x".repeat(2050),
    "javascript:alert(1)",
    site + "/../",
    site + "/a\\b",
  ])
    await report({ url, title: "Title" })
  expect(await saved()).not.toHaveProperty("webpages")
  expect(commands).not.toContain("update")
  const sub = "https://test.example.com"
  await report({ url: sub + "/", title: "" }, { headers: { Origin: sub } })
  await report(
    { url: api + "/", title: "🌷".repeat(257) },
    { headers: { Origin: api } }
  )
  expect((await saved())?.webpages).toEqual([
    { url: sub + "/", title: sub + "/" },
    { url: api + "/", title: "🌷".repeat(256) },
  ])
})

test("a private suffix at one child does not hide an otherwise trusted wildcard", async () => {
  for (const label of ["x", "blog"]) {
    const Origin = privateChild.replace("*", label)
    await report({ url: Origin + "/", title: label }, { headers: { Origin } })
  }
  expect((await saved())?.webpages).toEqual([
    { url: "https://blog.mythic-beasts.com/", title: "blog" },
  ])
})

test("cookie evidence gates reports and long fallback titles preserve the link", async () => {
  const Cookie = SESSION_COOKIE_NAME + "=" + getAuthToken("reader")
  for (const headers of [
    { Cookie },
    { Cookie, Origin: "https://other.invalid" },
  ]) {
    expect((await report(page, { headers })).statusCode).toBe(403)
  }
  expect(
    (
      await report(page, {
        headers: { Cookie, "Sec-Fetch-Site": "same-origin" },
      })
    ).statusCode
  ).toBe(200)
  expect(await saved()).not.toHaveProperty("webpages")
  const url = site + "/" + "a".repeat(900)
  expect(
    (await report({ url, title: "  " }, { headers: { ...origin, Cookie } }))
      .statusCode
  ).toBe(200)
  expect((await saved())?.webpages).toEqual([{ url, title: url.slice(0, 256) }])
  const response = await check(
    "",
    {},
    {
      headers: {
        Cookie: SESSION_COOKIE_NAME + "=" + getAuthToken(owner),
        ...origin,
      },
    }
  )
  expect(response.headers).not.toHaveProperty("Access-Control-Allow-Origin")
})

test("capacity is atomic and full roots bypass updates", async () => {
  const existing = Array.from({ length: 31 }, (_, i) => ({
    url: site + "/" + i,
    title: "Earlier",
  }))
  await comments.updateOne({ id: root.id }, { $set: { webpages: existing } })
  await Promise.all([report(), report({ ...page, url: site + "/new" })])
  const pages = (await saved())?.webpages
  expect(pages).toHaveLength(32)
  expect(pages.slice(0, 31)).toEqual(existing)
  commands.length = 0
  expect((await report({ ...page, url: site + "/one-more" })).statusCode).toBe(
    200
  )
  expect(commands).toEqual(["find", "aggregate"])
})

test("owner summaries keep the existing page and count query with only the saved titles and URLs", async () => {
  const other = { url: site + "/%2F/", title: "Another page" }
  await comments.updateOne(
    { id: root.id },
    { $set: { webpages: [{ ...page, extra: "not shared" }, other] } }
  )
  await comments.insertMany([
    {
      ...root,
      id: "unconnected",
      discussionId: "unconnected",
      title: "A different title",
    },
    { id: "reply", parentId: root.id, isApproved: true },
  ])
  const query = { view: "summary", sort: "title", limit: "1" }
  const first = await check(owner, query)
  expect(JSON.parse(first.body as string)).toMatchObject({
    items: [{ id: "unconnected", webpages: [], commentCount: 0 }],
    hasMore: true,
  })
  commands.length = 0
  const result = await check(
    owner,
    { ...query, page: "2" },
    { headers: { ...origin, ...auth(owner) } }
  )
  expect(commands).toEqual(["find", "find", "aggregate"])
  expect(result.statusCode).toBe(200)
  expect(result.headers["Cache-Control"]).toBe("private, no-store")
  expect(result.headers).not.toHaveProperty("Access-Control-Allow-Origin")
  expect(JSON.parse(result.body as string)).toEqual({
    items: [
      {
        ...root,
        dateCreated: root.dateCreated.toISOString(),
        commentCount: 1,
        webpages: [page, other],
      },
    ],
    hasMore: false,
  })
  const filtered = await check(owner, { ...query, q: "absent" })
  expect(JSON.parse(filtered.body as string)).toEqual({
    items: [],
    hasMore: false,
  })
  for (const params of [
    { ...query, ...detail },
    { ...query, limit: "51" },
    { view: "other" },
  ]) {
    expect((await check(owner, params)).statusCode).toBe(400)
  }
  expect(
    (
      await check(owner, query, {
        multiValueQueryStringParameters: { view: ["summary", "summary"] },
      })
    ).statusCode
  ).toBe(400)
})

test("private reads require a current owner every time", async () => {
  for (const query of [{}, detail, { view: "summary" }]) {
    for (const [id, status] of [
      ["", 401],
      ["admin", 403],
      ["mod", 403],
      ["reader", 403],
      ["former", 401],
    ] as const) {
      const response = await check(id, query)
      expect(response.statusCode).toBe(status)
      expect(response.headers["Cache-Control"]).toBe("private, no-store")
      expect(response.body).not.toContain(site)
    }
  }
  expect((await check(owner, { id: root.id })).statusCode).toBe(400)
  expect((await check(owner, { ...detail, index: "-1" })).statusCode).toBe(400)
  expect(
    (
      await check(owner, detail, {
        multiValueQueryStringParameters: { id: [root.id, root.id] },
      })
    ).statusCode
  ).toBe(400)
  expect((await check(owner, {}, { httpMethod: "POST" })).statusCode).toBe(405)
  await db
    .collection("users")
    .updateOne({ id: owner }, { $set: { dateDeleted: new Date() } })
  expect((await check()).statusCode).toBe(401)
  expect((await check(owner, { view: "summary" })).statusCode).toBe(401)
})
