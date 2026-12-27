import { MongoClient } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { Privilege } from "../../lib/simple-comment-types"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }
const client = new MongoClient(global.__MONGO_URI__)
const db = client.db(global.__MONGO_DB_NAME__)
const api = "https://server.example.org"
const site = "https://blog.example.org"
const path = "/.netlify/functions/topic"
const topics = db.collection("comments")
let nextId = 0

beforeAll(async () => {
  await client.connect()
  await db
    .collection("users")
    .insertMany([
      { id: "admin", privilege: Privilege.Admin },
      { id: "member" },
      { id: "guest-ab123-abc12" },
    ])
})
afterAll(async () => {
  await client.close()
})

const setup = (origins = "", pages?: string, enabled = true) => {
  const previous = process.env
  process.env = { ...previous, NODE_ENV: "production", ALLOW_ORIGIN: origins }
  if (pages === undefined) delete process.env.TOPIC_CREATION_ALLOWED_PAGES
  else process.env.TOPIC_CREATION_ALLOWED_PAGES = pages
  let handler!: typeof import("../../functions/topic").handler
  try {
    jest.isolateModules(() => {
      const { MongodbService } = jest.requireActual<
        typeof import("../../lib/MongodbService")
      >("../../lib/MongodbService")
      const service = new MongodbService("unused", "unused")
      jest.spyOn(service, "getDb").mockResolvedValue(db)
      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      jest.requireActual<typeof import("../../policy.json")>(
        "../../policy.json"
      ).canFirstVisitCreateTopic = enabled
      handler = jest.requireActual("../../functions/topic").handler
    })
  } finally {
    jest.dontMock("../../lib/MongodbService")
    process.env = previous
  }

  return async (
    headers: NetlifyRequest["headers"],
    status: number,
    multiValueHeaders = {}
  ) => {
    const discussionId = "/explicit-topic-" + nextId++
    const response = await handler({
      path,
      rawUrl: api + path,
      httpMethod: "POST",
      headers,
      multiValueHeaders,
      body:
        "discussionId=" +
        encodeURIComponent(discussionId) +
        "&title=Article&referer=https://blog.example.org/blog/post&trusted=true",
    } as NetlifyRequest)
    expect(response.statusCode).toBe(status)
    const saved = await topics.findOne({ discussionId })
    if (status === 201) {
      expect(saved).toMatchObject({ discussionId, title: "Article" })
      expect(saved).not.toHaveProperty("referer")
      expect(saved).not.toHaveProperty("trusted")
    } else expect(saved).toBeNull()
    return response
  }
}

test("empty allowlist permits only proven own-origin first visits", async () => {
  const post = setup()
  await post({ Origin: api }, 201)
  await post({ Referer: api + "/" }, 201)
  await post({ Origin: api, Referer: api + "/blog/nested" }, 201)
  await post({ "Sec-Fetch-Site": "same-origin" }, 201)
  await post({ Origin: site }, 403)
  await post({}, 403)
  await post({ Origin: "null", Referer: api }, 403)
  await post({ Origin: api, Referer: site }, 403)
  await post({ Origin: api, Referer: "bad" }, 403)
  await post({ Origin: api }, 403, { Referer: [api, api] })
})

test.each([undefined, "blog.example.org/blog/**,blog.example.org/news/**"])(
  "accepts commas in a single referrer with page list %s",
  async pages => {
    const post = setup(api + "," + site, pages)
    const article = site + "/blog/a,b"
    await post({ Origin: site, Referer: article }, 201, { referer: [article] })
    await post({ Referer: site + "/news/article?tags=a,b" }, 201)
    await post(
      { Origin: site, Referer: site + "/other/a,b?tags=c,d" },
      pages ? 403 : 201
    )
  }
)

test("allows a full same-origin referrer with commas and no external clients", async () => {
  const post = setup()
  await post(
    { "Sec-Fetch-Site": "same-origin", Referer: api + "/article?tags=a,b" },
    201
  )
})

test("rejects malformed, combined and conflicting referrers despite a trusted Origin", async () => {
  const post = setup(site)
  const article = site + "/blog/a,b"
  for (const Referer of [
    site + ",other.example.org/blog",
    "https://user,name@blog.example.org/blog",
    site + ":443/blog/a,b",
    site + "/a,b#fragment",
    site + "/a,b\\other",
    article + ", " + api,
    article + "," + api,
    api + "/blog/a,b",
  ]) {
    await post({ Origin: site, Referer }, 403)
  }
  await post({ Origin: site, Referer: article, referer: article }, 403)
  await post({ Origin: site }, 403, { referer: [article, article] })
  await post({ Origin: site, Referer: article }, 403, {
    referer: [site + "/blog/b"],
  })
  await post({ Origin: site + "," + api, Referer: article }, 403)
})

test("creation can only narrow the permitted sites", async () => {
  const post = setup(site, "blog.example.org/blog/**,foreign.example.org/**")
  const article = site + "/blog/nested"
  await post({ Origin: site, Referer: article }, 201)
  await post({ Referer: article }, 201)
  await post({ Origin: site }, 403)
  await post({ Origin: site, Referer: site + "/" }, 403)
  await post({ Origin: site, Referer: site + "/news/item" }, 403)
  await post({ Origin: api, Referer: api + "/blog/item" }, 403)
  await post({ Origin: api, Referer: article }, 403)
  await post({ Referer: "https://foreign.example.org/page" }, 403)
  await post({ Origin: site, Referer: article }, 403, {
    referer: [site + "/other"],
  })
})

test("a configured origin works without a page list for ordinary callers", async () => {
  const post = setup(site)
  await post({ Origin: site }, 201)
  await post({ Origin: site, Referer: site + "/blog/1" }, 201)
  for (const id of ["member", "guest-ab123-abc12"]) {
    const Authorization = "Bearer " + getAuthToken(id)
    await post({ Authorization }, 403)
    await post({ Authorization, Origin: site }, 201)
  }
  await setup("*")({ Origin: site }, 403)
  await setup(site, "")({ Origin: site, Referer: site + "/blog/1" }, 403)
})

test("administrator exception respects the cookie guard and disabled policy", async () => {
  const post = setup("", "server.example.org/private/**", false)
  await post({ Origin: api }, 401)
  await post(
    { Origin: api, Authorization: "Bearer " + getAuthToken("member") },
    403
  )
  const admin = getAuthToken("admin")
  await post({ Authorization: "Bearer " + admin }, 201)
  const Cookie = "simple_comment_token=" + admin
  await post({ Origin: site, Cookie }, 403)
  await post({ Origin: api, Cookie }, 201)
})

test("bounded siblings can create nested topics but a lookalike cannot", async () => {
  const post = setup("https://*.example.org")
  await post({ Origin: site, Referer: site + "/blog/1" }, 201)
  await post({ Origin: site + ".evil.org" }, 403)
  await post({ Origin: site }, 403, { origin: [site, site] })
  await post({ Referer: "https://user@blog.example.org/blog/1" }, 403)
})

test("denial messages distinguish origin, page and policy without disclosing settings", async () => {
  const headers = { Origin: site, Referer: site + "/confidential" }
  const denied = setup(site, "blog.example.org/private/**")
  expect(
    (await denied({ Origin: "https://other.example.org" }, 403)).body
  ).toBe("Topic creation requires a trusted origin")
  expect((await denied(headers, 403)).body).toBe(
    "Topic creation is restricted on this page"
  )
  const disabled = setup(site, undefined, false)
  expect((await disabled(headers, 401)).body).toBe(
    "Only administrators can create topics"
  )
  expect(
    (
      await disabled(
        { ...headers, Authorization: "Bearer " + getAuthToken("member") },
        403
      )
    ).body
  ).toBe("Only administrators can create topics")
})
