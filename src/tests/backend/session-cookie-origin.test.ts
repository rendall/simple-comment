import type { NetlifyRequest } from "../../lib/backend-utilities"
import { getAuthToken } from "../../lib/crypt"
import { error401BadCredentials } from "../../lib/messages"
import type { Headers, Success } from "../../lib/simple-comment-types"

const apiOrigin = "https://comments.example.test"
const embedOrigin = "https://publisher.example.test"
const siblingOrigin = "https://sibling.example.test"
const newMemberToken = getAuthToken("member")
const activeCookie = `simple_comment_token=${getAuthToken("existing-member")}`
const staleCookie = "simple_comment_token=logged-out"
const basic = `Basic ${Buffer.from("member:fixture-password").toString("base64")}`
const bearer = `Bearer ${getAuthToken("bearer-user")}`

const routes = [
  ["auth", "POST", "authPOST", 200],
  ["gauth", "POST", "gauthPOST", 200],
  ["auth", "DELETE", "authDELETE", 202],
] as const

const setup = (
  crossSite = false,
  allowOrigin = embedOrigin,
  guestsAllowed = true
) => {
  const service = {
    authPOST: jest.fn(async (_user: string, _password: string) => ({
      statusCode: 200,
      body: newMemberToken,
    })),
    gauthPOST: jest.fn<Promise<Success>, []>(),
    authDELETE: jest.fn<Promise<Success>, []>(),
  }
  const originalEnv = process.env
  process.env = {
    ...originalEnv,
    NODE_ENV: "production",
    IS_CROSS_SITE: String(crossSite),
    ALLOW_ORIGIN: allowOrigin,
  }
  let handlers!: {
    auth: typeof import("../../functions/auth").handler
    gauth: typeof import("../../functions/gauth").handler
  }

  try {
    jest.isolateModules(() => {
      jest.doMock("../../policy.json", () => ({
        ...jest.requireActual("../../policy.json"),
        isGuestAccountAllowed: guestsAllowed,
      }))
      const { MongodbService } = jest.requireActual<
        typeof import("../../lib/MongodbService")
      >("../../lib/MongodbService")
      const cookieService = new MongodbService(
        "mongodb://127.0.0.1:27017",
        "fixture"
      )
      service.gauthPOST.mockImplementation(cookieService.gauthPOST)
      service.authDELETE.mockImplementation(cookieService.authDELETE)

      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      handlers = {
        auth: jest.requireActual("../../functions/auth").handler,
        gauth: jest.requireActual("../../functions/gauth").handler,
      }
    })
  } finally {
    jest.dontMock("../../policy.json")
    jest.dontMock("../../lib/MongodbService")
    process.env = originalEnv
  }

  const request = async (
    route: keyof typeof handlers,
    method: string,
    headers: NetlifyRequest["headers"] = {},
    extra: Partial<NetlifyRequest> = {}
  ) => {
    const path = `/.netlify/functions/${route}`
    const response = await handlers[route]({
      path,
      httpMethod: method,
      rawUrl: `${apiOrigin}${path}`,
      headers,
      ...extra,
    } as NetlifyRequest)
    const responseHeaders: Headers = response.headers
    return { ...response, headers: responseHeaders }
  }
  const expectNoServiceCalls = () => {
    Object.values(service).forEach(operation =>
      expect(operation).not.toHaveBeenCalled()
    )
  }
  return { request, service, expectNoServiceCalls }
}

describe.each(routes)(
  "%s %s session cookie",
  (route, method, operation, status) => {
    test.each([
      ["no credentials", {}],
      ["an existing session", { Cookie: activeCookie }],
      ["a stale session", { Cookie: staleCookie }],
      ["Basic credentials", { Authorization: basic }],
      ["a Bearer token", { Authorization: bearer }],
      [
        "both a cookie and Bearer token",
        { Cookie: activeCookie, Authorization: bearer },
      ],
    ])("requires provenance with %s", async (_name, credentials) => {
      const { request, expectNoServiceCalls } = setup()
      const response = await request(route, method, credentials)

      expect(response.statusCode).toBe(403)
      expect(response.headers).not.toHaveProperty("Set-Cookie")
      expectNoServiceCalls()
    })

    test.each([
      { name: "same origin", headers: { Origin: apiOrigin }, crossSite: false },
      {
        name: "same origin in cross-site mode",
        headers: { Origin: apiOrigin },
        crossSite: true,
      },
      {
        name: "an exact embed origin",
        headers: { Origin: embedOrigin },
        crossSite: true,
      },
      {
        name: "same origin through a local proxy",
        headers: {
          Origin: "http://localhost:5000",
          "Sec-Fetch-Site": "same-origin",
        },
        crossSite: false,
      },
      {
        name: "a trusted Referer without Origin",
        headers: { Referer: `${apiOrigin}/discussion` },
        crossSite: false,
      },
    ])("allows $name", async ({ headers, crossSite }) => {
      const { request, service } = setup(crossSite)
      const response = await request(route, method, {
        ...headers,
        Authorization: basic,
      })

      expect(response.statusCode).toBe(status)
      expect(service[operation]).toHaveBeenCalledTimes(1)
      expect(response.headers?.["Set-Cookie"]).toMatch(
        /^simple_comment_token=.+; path=\//
      )
      expect(response.headers?.["Set-Cookie"]).toContain(
        crossSite
          ? "SameSite=None; Secure; HttpOnly"
          : "SameSite=Strict; HttpOnly"
      )
      if (method === "POST") {
        expect(response.body).toBe("OK")
        expect(response.headers?.["Cache-Control"]).toBe("no-store")
        expect(response.headers?.["Set-Cookie"]).toContain("Max-Age=31536000")
      } else {
        expect(response.headers?.["Set-Cookie"]).toContain(
          "Expires=Thu, 01 Jan 1970 00:00:00 GMT"
        )
      }
    })

    test.each([
      {
        name: "a sibling origin",
        allowOrigin: embedOrigin,
        headers: { Origin: siblingOrigin, "Sec-Fetch-Site": "same-site" },
      },
      {
        name: "wildcard-only configuration",
        allowOrigin: "*",
        headers: { Origin: embedOrigin },
      },
      {
        name: "a topic-creation pattern",
        allowOrigin: "publisher.example.test/**",
        headers: { Origin: embedOrigin },
      },
      {
        name: "an opaque Origin with trusted Referer",
        allowOrigin: embedOrigin,
        headers: { Origin: "null", Referer: apiOrigin },
      },
      {
        name: "an untrusted Origin with trusted Referer",
        allowOrigin: embedOrigin,
        headers: { Origin: siblingOrigin, Referer: apiOrigin },
      },
      {
        name: "a malformed Origin with same-origin metadata",
        allowOrigin: embedOrigin,
        headers: {
          Origin: `${apiOrigin}/path`,
          "Sec-Fetch-Site": "same-origin",
        },
      },
      {
        name: "repeated Origin fields",
        allowOrigin: embedOrigin,
        headers: { Origin: apiOrigin, origin: apiOrigin },
      },
    ])("denies $name before the service", async ({ headers, allowOrigin }) => {
      const { request, expectNoServiceCalls } = setup(true, allowOrigin)
      const response = await request(route, method, {
        ...headers,
        Authorization: basic,
      })

      expect(response.statusCode).toBe(403)
      expect(response.headers).not.toHaveProperty("Set-Cookie")
      expectNoServiceCalls()
    })

    test("rejects repeated values in Netlify's multi-value Origin header", async () => {
      const { request, expectNoServiceCalls } = setup()
      const response = await request(
        route,
        method,
        { Origin: apiOrigin },
        {
          multiValueHeaders: { origin: [apiOrigin, apiOrigin] },
        }
      )

      expect(response.statusCode).toBe(403)
      expect(response.headers).not.toHaveProperty("Set-Cookie")
      expectNoServiceCalls()
    })
  }
)

test("trusted Basic sign-in can replace an existing session", async () => {
  const { request, service } = setup()
  const response = await request(
    "auth",
    "POST",
    {
      Origin: apiOrigin,
      Cookie: activeCookie,
      Authorization: basic,
    },
    { multiValueHeaders: { origin: [apiOrigin] } }
  )

  expect(response.statusCode).toBe(200)
  expect(response.headers?.["Set-Cookie"]).toContain(
    `simple_comment_token=${newMemberToken};`
  )
  expect(service.authPOST).toHaveBeenCalledWith("member", "fixture-password")
})

test("trusted Basic sign-in preserves the challenge and credential failure", async () => {
  const { request, service, expectNoServiceCalls } = setup()
  const challenge = await request("auth", "POST", { Origin: apiOrigin })
  expect(challenge.statusCode).toBe(401)
  expect(challenge.headers?.["WWW-Authenticate"]).toMatch(/^Basic /)
  expect(challenge.headers).not.toHaveProperty("Set-Cookie")
  expectNoServiceCalls()

  service.authPOST.mockRejectedValueOnce(error401BadCredentials)
  const failure = await request("auth", "POST", {
    Origin: apiOrigin,
    Authorization: basic,
  })
  expect(failure).toMatchObject(error401BadCredentials)
  expect(failure.headers).not.toHaveProperty("Set-Cookie")
})

test.each([
  ["gauth", "GET", 405],
  ["gauth", "HEAD", 405],
  ["gauth", "OPTIONS", 200],
  ["auth", "OPTIONS", 200],
] as const)("%s %s is side-effect-free", async (route, method, status) => {
  const { request, expectNoServiceCalls } = setup(true)
  const response = await request(
    route,
    method,
    { Origin: embedOrigin },
    {
      queryStringParameters: { token: "true" },
    }
  )

  expect(response.statusCode).toBe(status)
  expect(response.headers).not.toHaveProperty("Set-Cookie")
  if (route === "gauth") {
    expect(response.headers?.["Access-Control-Allow-Methods"]).toBe(
      "POST, OPTIONS"
    )
    if (status === 405) expect(response.headers?.Allow).toBe("POST, OPTIONS")
  }
  expectNoServiceCalls()
})

test.each([{}, { Origin: apiOrigin }])(
  "explicit guest token mode never sets a cookie with %j",
  async headers => {
    const { request, service } = setup()
    const response = await request("gauth", "POST", headers, {
      queryStringParameters: { token: "true" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers?.["Content-Type"]).toBe("text/plain")
    expect(response.headers?.["Cache-Control"]).toBe("no-store")
    expect(response.headers).not.toHaveProperty("Set-Cookie")
    expect(response.body).toBe(
      (await service.gauthPOST.mock.results[0].value).body
    )
  }
)

test.each([
  { Origin: siblingOrigin },
  { Origin: "null" },
  { Referer: `${siblingOrigin}/discussion` },
  { "Sec-Fetch-Site": "cross-site" },
])(
  "token-only mode rejects untrusted supplied provenance %j",
  async headers => {
    const { request, expectNoServiceCalls } = setup(true)
    const response = await request("gauth", "POST", headers, {
      queryStringParameters: { token: "true" },
    })

    expect(response.statusCode).toBe(403)
    expect(response.headers).not.toHaveProperty("Set-Cookie")
    expectNoServiceCalls()
  }
)

test.each([false, true])(
  "preserves disabled guest policy with token-only=%s",
  async tokenOnly => {
    const { request, service } = setup(false, embedOrigin, false)
    const response = await request(
      "gauth",
      "POST",
      { Origin: apiOrigin },
      {
        queryStringParameters: { token: tokenOnly ? "true" : "" },
      }
    )

    expect(response.statusCode).toBe(403)
    expect(response.body).toContain("isGuestAccountAllowed:false")
    expect(response.headers).not.toHaveProperty("Set-Cookie")
    expect(service.gauthPOST).toHaveBeenCalledTimes(1)
  }
)
