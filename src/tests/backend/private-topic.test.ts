import { MongoClient } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { getBackendEnv } from "../../lib/env"
import { MongodbService } from "../../lib/MongodbService"
import { Privilege } from "../../lib/simple-comment-types"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__, { monitorCommands: true })
const db = client.db(global.__MONGO_DB_NAME__ + "-private-topic")
const service = new MongodbService("unused", "unused")
const owner = getBackendEnv().moderatorId
const site = "https://blog.example.org:8443"
const api = "https://service.example.org"
const pattern = "https://*.example.com"
const longPattern = "https://*--" + "a".repeat(60) + ".example.org"
const secret = "unrelated-setting"
const saved = { url: site + encodeURI("/春/🌷/"), title: "Kevät · 春 🌷" }
const commands: string[] = []
const bearer = (user = owner) => ({
  Authorization: "Bearer " + getAuthToken(user),
})
const load = (partitioned = false, disclosure?: string) => {
  const previous = process.env
  process.env = {
    ...previous,
    PARTITIONED_COOKIES: String(partitioned),
    ALLOW_ORIGIN: [
      site,
      api,
      "*",
      pattern,
      longPattern,
      "https://*.*.example.com",
      "https://**.example.org",
      "https://*.netlify.app",
      "invalid",
    ].join(","),
    UNRELATED_SETTING: secret,
  }
  if (disclosure === undefined) delete process.env.ALLOW_CONFIGURATION_READ
  else process.env.ALLOW_CONFIGURATION_READ = disclosure
  let topic: typeof import("../../functions/topic").handler
  let configuration: typeof import("../../functions/configuration").handler
  try {
    jest.isolateModules(() => {
      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      topic = jest.requireActual("../../functions/topic").handler
      configuration = jest.requireActual(
        "../../functions/configuration"
      ).handler
    })
  } finally {
    process.env = previous
  }
  return (
    route: string,
    query: Record<string, string>,
    headers: NetlifyRequest["headers"] = bearer(),
    extra = {}
  ) => {
    const path = "/.netlify/functions/" + route
    return (route === "configuration" ? configuration : topic)({
      path,
      rawUrl: api + path,
      httpMethod: "GET",
      headers,
      queryStringParameters: query,
      ...extra,
    } as NetlifyRequest)
  }
}
let call: ReturnType<typeof load>
beforeAll(async () => {
  await client.connect()
  client.on("commandStarted", ({ commandName }) => commands.push(commandName))
  await db
    .collection("users")
    .insertMany([
      { id: owner },
      { id: "admin", privilege: Privilege.Admin },
      { id: "reader" },
      { id: "mod", privilege: Privilege.Moderator },
      { id: "former", dateDeleted: new Date() },
    ])
  await db.collection("comments").insertOne({
    id: "root",
    discussionId: "spring",
    title: "Owner title",
    isLocked: false,
    dateCreated: new Date(),
    webpages: [{ ...saved, internal: "private" }],
  })
  call = load()
})
beforeEach(() => {
  jest.spyOn(service, "getDb").mockResolvedValue(db)
})
afterAll(async () => {
  await db.dropDatabase()
  await client.close()
})
const summary = { view: "summary", fields: "id,webpages" }
const routes: [string, Record<string, string>][] = [
  ["configuration", { fields: "allowedOrigins" }],
  ["topic", summary],
  [
    "topic",
    { view: "summary", hasWebpages: "true", q: "no matches", fields: "id" },
  ],
  ["topic/spring", { fields: "id,webpages" }],
  ["topic/missing", { fields: "webpages" }],
]
test.each([false, true])(
  "private reads require current owner and consistent browser evidence (partitioned %s)",
  async partitioned => {
    const read = load(partitioned)
    const name = partitioned
      ? "__Host-simple_comment_partitioned_token"
      : "simple_comment_token"
    const cookie = { Cookie: name + "=" + getAuthToken(owner) }
    const same = { "Sec-Fetch-Site": "same-origin" }
    for (const [route, query] of routes) {
      for (const headers of [
        {},
        bearer("former"),
        bearer("missing"),
        { ...same, ...bearer(), Cookie: name + "=" + getAuthToken(owner, 1) },
      ]) {
        expect((await read(route, query, headers)).statusCode).toBe(401)
      }
      for (const headers of [
        bearer("mod"),
        bearer("admin"),
        bearer("reader"),
        cookie,
        { ...cookie, Origin: site },
        { ...bearer(), Origin: site },
        { ...cookie, ...same, Origin: site },
        { ...cookie, Origin: api, Referer: site + "/" },
        { ...cookie, "Sec-Fetch-Site": "cross-site", Origin: api },
        { ...cookie, ...same, Origin: "null" },
        { ...cookie, Origin: api, origin: api },
      ]) {
        const response = await read(route, query, headers)
        expect(response.statusCode).toBe(403)
        expect(response.headers).toMatchObject({
          "Cache-Control": "private, no-store",
          Vary: "Origin",
        })
        expect(response.headers).not.toHaveProperty(
          "Access-Control-Allow-Origin"
        )
        expect(response.body).not.toContain(site)
      }
      const preflight = await read(
        route,
        query,
        { Origin: site },
        { httpMethod: "OPTIONS" }
      )
      expect(preflight.headers).not.toHaveProperty(
        "Access-Control-Allow-Origin"
      )
      expect(preflight.headers).not.toHaveProperty(
        "Access-Control-Allow-Credentials"
      )
      for (const headers of [
        bearer(),
        { ...cookie, ...same },
        { ...cookie, Origin: api },
        { ...cookie, Referer: api + "/home" },
      ]) {
        const response = await read(route, query, headers)
        expect(response.statusCode).toBe(route.endsWith("missing") ? 404 : 200)
        expect(response.headers).toMatchObject({
          "Cache-Control": "private, no-store",
          Vary: "Origin",
        })
        expect(response.headers).not.toHaveProperty(
          "Access-Control-Allow-Origin"
        )
      }
    }
  }
)
test("configuration only discloses effective origins, and can be disabled independently", async () => {
  for (const configured of [undefined, "true", "false", "", "tRuE"]) {
    const read = load(false, configured)
    for (const query of [{}, { fields: "allowedOrigins" }] as Record<
      string,
      string
    >[]) {
      const response = await read("configuration", query)
      const allowed = configured === undefined || configured === "true"
      expect(response.statusCode).toBe(allowed ? 200 : 403)
      expect(JSON.parse(response.body as string)).toEqual(
        allowed
          ? { allowedOrigins: [api, site, pattern, longPattern] }
          : { code: "configuration_read_disabled" }
      )
    }
    expect((await read("topic", summary)).statusCode).toBe(200)
  }
  expect(
    (await call("configuration", {}, bearer(), { httpMethod: "PUT" }))
      .statusCode
  ).toBe(405)
  for (const query of [
    { fields: "UNRELATED_SETTING" },
    { fields: "allowedOrigins,UNRELATED_SETTING" },
    { key: "UNRELATED_SETTING" },
  ] as Record<string, string>[]) {
    const res = await call("configuration", query)
    expect(res.statusCode).toBe(400)
    expect(res.body).not.toContain(secret)
  }
})
test("validate selection and filter names, duplicates and the unpaged boundary", async () => {
  for (const [route, valid] of routes) {
    for (const fields of [
      "",
      " ",
      "id,",
      "webpages.url",
      "ID",
      valid.fields + ", " + valid.fields,
      "unknown",
      valid.fields + "," + valid.fields,
    ]) {
      expect((await call(route, { ...valid, fields })).statusCode).toBe(400)
    }
    expect(
      (
        await call(route, valid, bearer(), {
          multiValueQueryStringParameters: {
            fields: [valid.fields, valid.fields],
          },
        })
      ).statusCode
    ).toBe(400)
  }
  for (const query of [
    { fields: "id" },
    { hasWebpages: "true" },
    { ...summary, hasWebpages: "false" },
  ] as Record<string, string>[])
    expect((await call("topic", query)).statusCode).toBe(400)
  expect(
    (
      await call("topic", { ...summary, hasWebpages: "true" }, bearer(), {
        multiValueQueryStringParameters: { hasWebpages: ["true", "true"] },
      })
    ).statusCode
  ).toBe(400)
})
test("private selection returns only URL and title and skips reply and count traversal", async () => {
  const detail = { id: "root", webpages: [saved] }
  commands.length = 0
  const one = await call("topic/spring", { fields: "id,webpages" })
  expect(JSON.parse(one.body as string)).toEqual(detail)
  expect(commands).toEqual(["find", "find"])
  commands.length = 0
  const page = await call("topic", summary)
  expect(JSON.parse(page.body as string)).toEqual({
    items: [detail],
    hasMore: false,
  })
  expect(commands).toEqual(["find", "find"])
  const missing = await call("topic", {
    view: "summary",
    fields: "title",
    hasWebpages: "true",
    q: "absent",
  })
  expect(JSON.parse(missing.body as string)).toEqual({
    items: [],
    hasMore: false,
  })
})
test("selected detail always includes requested fields on a sparse root", async () => {
  const comments = db.collection("comments")
  const { insertedId } = await comments.insertOne({
    id: "sparse-id",
    discussionId: "sparse",
    dateCreated: new Date(),
  })
  try {
    for (const [fields, expected] of Object.entries({
      title: "",
      isLocked: false,
      webpages: [],
    })) {
      const result = await call("topic/sparse", { fields })
      expect(JSON.parse(result.body as string)).toEqual({ [fields]: expected })
    }
  } finally {
    await comments.deleteOne({ _id: insertedId })
  }
})
test("ordinary reads keep publisher CORS, including with an owner cookie, without exposing saved pages", async () => {
  for (const [path, query] of [
    ["topic", {}],
    ["topic", { view: "summary" }],
    ["topic/spring", {}],
  ] as [string, Record<string, string>][]) {
    const result = await call(path, query, {
      Origin: site,
      Cookie: "simple_comment_token=" + getAuthToken(owner),
    })
    expect(result.statusCode).toBe(200)
    expect(result.body).not.toContain("webpages")
    expect(result.headers["Access-Control-Allow-Origin"]).toBe(site)
  }
  const changed = await service.topicPUT("spring", { title: "Changed" }, owner)
  expect(changed.body).not.toHaveProperty("webpages")
  expect(
    (await db.collection("comments").findOne({ id: "root" }))?.webpages[0]
  ).toMatchObject(saved)
})

test("the configuration resource has no subroutes", async () => {
  for (const path of [
    "/configuration/other",
    "/configuration/configuration",
    "/.netlify/functions/configuration/extra/configuration",
  ]) {
    const response = await call("configuration", {}, bearer(), { path })
    expect(response.statusCode).toBe(404)
    expect(response.headers).not.toHaveProperty("Access-Control-Allow-Origin")
  }
})
