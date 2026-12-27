import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"

const apiOrigin = "https://comments.example.test"
const embedOrigin = "https://blog.example.test"
const otherOrigin = "https://other.example.test"
const cookieUser = "cookie-user"
const bearerUser = "bearer-user"
const cookie = (partitioned?: string) => {
  const name =
    partitioned === "true"
      ? "__Host-simple_comment_partitioned_token"
      : "simple_comment_token"
  return `${name}=${getAuthToken(cookieUser)}`
}
const bearer = `Bearer ${getAuthToken(bearerUser)}`

const writeRoutes = [
  ["comment", "POST", "/parent", "commentPOST"],
  ["comment", "PUT", "/entry", "commentPUT"],
  ["comment", "DELETE", "/entry", "commentDELETE"],
  ["comment", "POST", "/entry/hold", "commentHOLD"],
  ["comment", "POST", "/entry/approve", "commentAPPROVE"],
  ["topic", "POST", "", "topicPOST"],
  ["topic", "PUT", "/discussion", "topicPUT"],
  ["topic", "DELETE", "/discussion", "topicDELETE"],
  ["user", "POST", "", "userPOST"],
  ["user", "PUT", "/account", "userPUT"],
  ["user", "DELETE", "/account", "userDELETE"],
  ["auth", "DELETE", "", "authDELETE"],
] as const

type Route = (typeof writeRoutes)[number][0]
type Handler = typeof import("../../functions/comment").handler

const setup = (partitioned: string | undefined, allowOrigin = embedOrigin) => {
  const write = jest.fn(async () => ({
    statusCode: 200,
    body: "Fixture write",
  }))
  const read = jest.fn(async () => ({ statusCode: 200, body: "Fixture read" }))
  const service = {
    ...Object.fromEntries(writeRoutes.map(route => [route[3], write])),
    commentGET: read,
  }
  let handlers!: Record<Route, Handler>
  const originalEnv = process.env
  process.env = {
    ...originalEnv,
    NODE_ENV: "production",
    ALLOW_ORIGIN: allowOrigin,
  }
  if (partitioned === undefined) delete process.env.PARTITIONED_COOKIES
  else process.env.PARTITIONED_COOKIES = partitioned

  try {
    jest.isolateModules(() => {
      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      jest.doMock("../../lib/getNotificationService", () => ({
        getNotificationService: () => undefined,
      }))
      handlers = {
        comment: jest.requireActual("../../functions/comment").handler,
        topic: jest.requireActual("../../functions/topic").handler,
        user: jest.requireActual("../../functions/user").handler,
        auth: jest.requireActual("../../functions/auth").handler,
      }
    })
  } finally {
    jest.dontMock("../../lib/MongodbService")
    jest.dontMock("../../lib/getNotificationService")
    process.env = originalEnv
  }

  const request = (
    route: Route,
    httpMethod: string,
    suffix: string,
    headers: NetlifyRequest["headers"],
    multiValueHeaders: NetlifyRequest["multiValueHeaders"] = {}
  ) => {
    const path = `/.netlify/functions/${route}${suffix}`
    return handlers[route]({
      httpMethod,
      path,
      rawUrl: `${apiOrigin}${path}`,
      headers,
      multiValueHeaders,
      body:
        route === "topic"
          ? (httpMethod === "POST" ? "discussionId=discussion&" : "") +
            "title=Fixture"
          : "Fixture input",
    } as NetlifyRequest)
  }
  return { request, write, read }
}

test.each(writeRoutes)(
  "blocks cookie writes through %s %s %s before the service",
  async (route, method, suffix) => {
    const { request, write } = setup("true", "*")
    expect(
      await request(route, method, suffix, {
        Cookie: cookie("true"),
        Origin: otherOrigin,
      })
    ).toMatchObject({
      statusCode: 403,
      body:
        route === "auth"
          ? "Session cookie changes require a trusted origin"
          : "Cookie-authenticated writes require a trusted origin",
    })
    expect(write).not.toHaveBeenCalled()
  }
)

test.each([
  {
    name: "an explicitly allowed embed",
    enabled: "true",
    headers: { Origin: embedOrigin },
    allowed: true,
  },
  {
    name: "an embed with partitioning disabled",
    enabled: "false",
    headers: { Origin: embedOrigin },
    allowed: true,
  },
  {
    name: "an embed with partitioning unset",
    enabled: undefined,
    headers: { Origin: embedOrigin },
    allowed: true,
  },
  {
    name: "a same-origin request in partitioned mode",
    enabled: "true",
    headers: { Origin: apiOrigin },
    allowed: true,
  },
  {
    name: "a same-origin request in strict-cookie mode",
    enabled: "false",
    headers: { Origin: apiOrigin },
    allowed: true,
  },
  {
    name: "a sibling origin in strict-cookie mode",
    enabled: "false",
    headers: { Origin: otherOrigin, "Sec-Fetch-Site": "same-site" },
    allowed: false,
  },
  {
    name: "a same-origin browser request behind a local proxy",
    enabled: "false",
    headers: {
      Origin: "http://localhost:5000",
      "Sec-Fetch-Site": "same-origin",
    },
    allowed: true,
  },
  {
    name: "a request with a trusted Referer and no Origin",
    enabled: "false",
    headers: { Referer: `${apiOrigin}/discussion` },
    allowed: true,
  },
  {
    name: "a trusted Referer containing commas and no Origin",
    enabled: "false",
    headers: { Referer: `${embedOrigin}/a,b?tags=c,d` },
    allowed: true,
  },
  {
    name: "two joined referrer URLs and no Origin",
    enabled: "false",
    headers: { Referer: `${embedOrigin}/a,b,${otherOrigin}/page` },
    allowed: false,
  },
  {
    name: "a request with no trusted origin evidence",
    enabled: "true",
    headers: {},
    allowed: false,
  },
  {
    name: "an opaque Origin with an otherwise trusted Referer",
    enabled: "true",
    headers: { Origin: "null", Referer: `${apiOrigin}/discussion` },
    allowed: false,
  },
  {
    name: "an untrusted Origin with an otherwise trusted Referer",
    enabled: "true",
    headers: { Origin: otherOrigin, Referer: `${apiOrigin}/discussion` },
    allowed: false,
  },
  {
    name: "a host that only begins with the allowed origin",
    enabled: "true",
    headers: { Origin: `${embedOrigin}.other.test` },
    allowed: false,
  },
])("checks origin policy for $name", async ({ enabled, headers, allowed }) => {
  const { request, write } = setup(enabled)
  const result = await request("comment", "POST", "/entry/hold", {
    Cookie: cookie(enabled),
    ...headers,
  })
  expect(result.statusCode).toBe(allowed ? 200 : 403)
  expect(write).toHaveBeenCalledTimes(allowed ? 1 : 0)
})

test("uses the selected credential and leaves bearer-only clients usable", async () => {
  const { request, write } = setup("true")
  expect(
    (
      await request("comment", "POST", "/entry/hold", {
        Authorization: bearer,
        Origin: otherOrigin,
      })
    ).statusCode
  ).toBe(200)
  expect(write).toHaveBeenLastCalledWith("entry", "Fixture input", bearerUser)

  expect(
    (
      await request("comment", "POST", "/entry/hold", {
        Cookie: cookie(),
        Authorization: bearer,
        Origin: otherOrigin,
      })
    ).statusCode
  ).toBe(200)
  expect(write).toHaveBeenLastCalledWith("entry", "Fixture input", bearerUser)

  expect(
    (
      await request("comment", "POST", "/entry/hold", {
        Cookie: cookie("true"),
        Authorization: bearer,
        Origin: otherOrigin,
      })
    ).statusCode
  ).toBe(403)
  expect(write).toHaveBeenCalledTimes(2)

  expect(
    (
      await request("comment", "POST", "/entry/hold", {
        Cookie: cookie("true"),
        Authorization: bearer,
        Origin: embedOrigin,
      })
    ).statusCode
  ).toBe(200)
  expect(write).toHaveBeenLastCalledWith("entry", "Fixture input", cookieUser)
})

test("applies the origin guard to an active cookie supplied only as multi-value headers", async () => {
  const { request, write } = setup("true")
  const response = await request(
    "comment",
    "POST",
    "/entry/hold",
    { Origin: otherOrigin },
    { Cookie: [cookie("true")] }
  )
  expect(response).toMatchObject({
    statusCode: 403,
    body: "Cookie-authenticated writes require a trusted origin",
  })
  expect(write).not.toHaveBeenCalled()
})

test("authorizes a trusted write with an active cookie in split cookie fields", async () => {
  const { request, write } = setup("true")
  const response = await request(
    "comment",
    "POST",
    "/entry/hold",
    { Origin: embedOrigin, Authorization: bearer },
    { Cookie: [cookie(), cookie("true")] }
  )
  expect(response.statusCode).toBe(200)
  expect(write).toHaveBeenCalledWith("entry", "Fixture input", cookieUser)
})

test("does not assign a resource identity for repeated active cookies", async () => {
  const { request, read } = setup("true")
  const current = cookie("true")
  const response = await request(
    "comment",
    "GET",
    "/entry",
    { Cookie: current, Authorization: bearer },
    { Cookie: [current, current] }
  )
  expect(response.statusCode).toBe(200)
  expect(read).toHaveBeenCalledWith("entry", undefined)
})

test("keeps public reads and preflight requests available", async () => {
  const { request, read, write } = setup("true")
  for (const headers of [
    { Origin: otherOrigin },
    { Cookie: cookie("true"), Origin: otherOrigin },
  ]) {
    expect(
      (await request("comment", "GET", "/entry", headers)).statusCode
    ).toBe(200)
  }
  const preflight = await request("comment", "OPTIONS", "/entry/hold", {
    Origin: embedOrigin,
  })
  expect(preflight).toMatchObject({
    statusCode: 200,
    headers: { "Access-Control-Allow-Origin": embedOrigin },
  })
  expect(read).toHaveBeenNthCalledWith(1, "entry", undefined)
  expect(read).toHaveBeenNthCalledWith(2, "entry", cookieUser)
  expect(write).not.toHaveBeenCalled()
})

test.each(["true", "false"])(
  "bounds writes and CORS together (partitioned %s)",
  async enabled => {
    const { request, write } = setup(enabled, "https://*.preview.example.org")
    const Origin = "https://review.preview.example.org"
    for (const [route, method, suffix] of writeRoutes) {
      const accepted = await request(route, method, suffix, {
        Origin,
        Cookie: cookie(enabled),
      })
      expect(accepted.statusCode).toBe(200)
      expect(accepted.headers).toMatchObject({
        "Access-Control-Allow-Origin": Origin,
        "Access-Control-Allow-Credentials": "true",
      })
      const denied = await request(route, method, suffix, {
        Origin: Origin + ".evil.org",
        Cookie: cookie(enabled),
      })
      expect(denied.statusCode).toBe(403)
      expect(denied.headers).not.toHaveProperty("Access-Control-Allow-Origin")
      expect(denied.headers).not.toHaveProperty(
        "Access-Control-Allow-Credentials"
      )
    }
    expect(write).toHaveBeenCalledTimes(writeRoutes.length)
  }
)

test("varies resource preflights for trusted and untrusted origins", async () => {
  const { request, write } = setup("false", "https://*.example.org")
  const site = "https://review.example.org"
  for (const route of ["user", "comment", "topic"] as const) {
    for (const Origin of [otherOrigin, site]) {
      const response = await request(route, "OPTIONS", "", { Origin })
      expect(response.statusCode).toBe(200)
      expect(response.headers?.Vary).toBe("Origin")
      expect(response.headers?.["Access-Control-Allow-Origin"]).toBe(
        Origin === site ? site : undefined
      )
      expect(response.headers?.["Access-Control-Allow-Credentials"]).toBe(
        Origin === site ? "true" : undefined
      )
    }
  }
  expect(write).not.toHaveBeenCalled()
})
