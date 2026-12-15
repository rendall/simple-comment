import type { Context } from "aws-lambda"
import type { Db } from "mongodb"
import type { NetlifyRequest } from "../../lib/backend-utilities"
import { sign } from "jsonwebtoken"
import { getAuthToken, getExpirationTime } from "../../lib/crypt"
import {
  error401BadCredentials,
  error403Forbidden,
  error500InternalServerError,
} from "../../lib/messages"
import type {
  AuthToken,
  Error,
  GuestProfile,
  GuestSession,
  Headers,
  Success,
  TokenClaim,
} from "../../lib/simple-comment-types"

const apiOrigin = "https://comments.example.test"
const embedOrigin = "https://publisher.example.test"
const siblingOrigin = "https://sibling.example.test"
const newMemberToken = getAuthToken("member")
const activeCookie = `simple_comment_token=${getAuthToken("existing-member")}`
const staleCookie = "simple_comment_token=logged-out"
const basic = `Basic ${Buffer.from("member:fixture-password").toString("base64")}`
const bearer = `Bearer ${getAuthToken("bearer-user")}`
const guestProfile = { name: "Guest Example", email: "guest@example.test" }
const guestBody = "name=Guest%20Example&email=guest%40example.test"
const guestId = "guest-ab123-abc12"
const guestToken = getAuthToken(guestId)

const routes = [
  ["auth", "POST", "authPOST", 200],
  ["gauth", "POST", "gauthPOST", 200],
  ["auth", "DELETE", "authDELETE", 202],
] as const

const setup = (partitioned = false, allowOrigin = embedOrigin) => {
  const findAccount = jest.fn(async ({ id }: { id: string }) =>
    id === "member" || id === "bearer-user" ? { id } : null
  )
  const service = {
    authPOST: jest.fn(async (_user: string, _password: string) => ({
      statusCode: 200,
      body: newMemberToken,
    })),
    gauthPOST: jest.fn<Promise<Success<GuestSession> | Error>, [GuestProfile]>(
      async () => ({
        statusCode: 200,
        body: { id: guestId, token: guestToken },
      })
    ),
    authDELETE: jest.fn<Promise<Success>, [rawUrl?: string]>(),
    verifyGET: jest.fn<
      Promise<Success<TokenClaim> | Error>,
      [token?: AuthToken | null]
    >(),
  }
  const originalEnv = process.env
  process.env = {
    ...originalEnv,
    NODE_ENV: "production",
    PARTITIONED_COOKIES: String(partitioned),
    ALLOW_ORIGIN: allowOrigin,
  }
  let handlers!: {
    auth: typeof import("../../functions/auth").handler
    gauth: typeof import("../../functions/gauth").handler
    verify: typeof import("../../functions/verify").handler
  }

  try {
    jest.isolateModules(() => {
      const { MongodbService } = jest.requireActual<
        typeof import("../../lib/MongodbService")
      >("../../lib/MongodbService")
      const cookieService = new MongodbService("unused", "fixture")
      jest.spyOn(cookieService, "getDb").mockResolvedValue({
        collection: () => ({ findOne: findAccount }),
      } as unknown as Db)
      service.authDELETE.mockImplementation(cookieService.authDELETE)
      service.verifyGET.mockImplementation(cookieService.verifyGET)

      jest.doMock("../../lib/MongodbService", () => ({
        MongodbService: jest.fn(() => service),
      }))
      handlers = {
        auth: jest.requireActual("../../functions/auth").handler,
        gauth: jest.requireActual("../../functions/gauth").handler,
        verify: jest.requireActual("../../functions/verify").handler,
      }
    })
  } finally {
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
    const response = await handlers[route](
      {
        path,
        httpMethod: method,
        rawUrl: `${apiOrigin}${path}`,
        headers,
        body: route === "gauth" && method === "POST" ? guestBody : null,
        ...extra,
      } as NetlifyRequest,
      {} as Context,
      jest.fn()
    )
    const responseHeaders: Headers = response.headers
    return { ...response, headers: responseHeaders }
  }
  const expectNoServiceCalls = () => {
    Object.values(service).forEach(operation =>
      expect(operation).not.toHaveBeenCalled()
    )
  }
  return { request, service, findAccount, expectNoServiceCalls }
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
      {
        name: "same origin",
        headers: { Origin: apiOrigin },
        partitioned: false,
      },
      {
        name: "same origin in partitioned mode",
        headers: { Origin: apiOrigin },
        partitioned: true,
      },
      {
        name: "an exact embed origin with partitioning",
        headers: { Origin: embedOrigin },
        partitioned: true,
      },
      {
        name: "an exact embed origin with a Strict cookie",
        headers: { Origin: embedOrigin },
        partitioned: false,
      },
      {
        name: "same origin through a local proxy",
        headers: {
          Origin: "http://localhost:5000",
          "Sec-Fetch-Site": "same-origin",
        },
        partitioned: false,
      },
      {
        name: "a trusted Referer without Origin",
        headers: { Referer: `${apiOrigin}/discussion` },
        partitioned: false,
      },
    ])("allows $name", async ({ headers, partitioned }) => {
      const { request, service } = setup(partitioned)
      const response = await request(route, method, {
        ...headers,
        Authorization: basic,
      })

      expect(response.statusCode).toBe(status)
      expect(service[operation]).toHaveBeenCalledTimes(1)
      const name = partitioned
        ? "__Host-simple_comment_partitioned_token"
        : "simple_comment_token"
      expect(response.headers?.["Set-Cookie"]).toMatch(
        new RegExp(`^${name}=.+; path=/`)
      )
      expect(response.headers?.["Set-Cookie"]).toContain(
        partitioned
          ? "SameSite=None; Secure; Partitioned; HttpOnly"
          : "SameSite=Strict; Secure; HttpOnly"
      )
      if (method === "POST") {
        if (route === "gauth") {
          expect(response.body).toBe(JSON.stringify({ id: guestId }))
          expect(response.headers?.["Content-Type"]).toBe("application/json")
          expect(response.headers?.["Set-Cookie"]).toContain(
            `${name}=${guestToken};`
          )
          expect(service.gauthPOST).toHaveBeenCalledWith(guestProfile)
        } else {
          expect(response.body).toBe("OK")
        }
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
        name: "a subdomain pattern",
        allowOrigin: "https://*.example.test",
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
      for (const partitioned of [false, true]) {
        const { request, expectNoServiceCalls } = setup(
          partitioned,
          allowOrigin
        )
        const response = await request(route, method, {
          ...headers,
          Authorization: basic,
        })

        expect(response.statusCode).toBe(403)
        expect(response.headers).not.toHaveProperty("Set-Cookie")
        expectNoServiceCalls()
      }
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
    expect(response.body).toBe(guestToken)
    expect(service.gauthPOST).toHaveBeenCalledWith(guestProfile)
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
    const { request, service } = setup()
    service.gauthPOST.mockResolvedValueOnce(error403Forbidden)
    const response = await request(
      "gauth",
      "POST",
      { Origin: apiOrigin },
      {
        queryStringParameters: { token: tokenOnly ? "true" : "" },
      }
    )

    expect(response.statusCode).toBe(403)
    expect(response.body).toBe(error403Forbidden.body)
    expect(response.headers).not.toHaveProperty("Set-Cookie")
    expect(service.gauthPOST).toHaveBeenCalledTimes(1)
  }
)

test.each([false, true])(
  "returns a plain display-name rejection without credentials with token-only=%s",
  async tokenOnly => {
    const { request, service } = setup()
    const message = "Please choose another display name."
    service.gauthPOST.mockResolvedValueOnce({ statusCode: 400, body: message })

    const response = await request(
      "gauth",
      "POST",
      { Origin: apiOrigin },
      { queryStringParameters: { token: tokenOnly ? "true" : "" } }
    )

    expect(response.statusCode).toBe(400)
    expect(response.body).toBe(message)
    expect(response.headers?.["Content-Type"]).toBe("text/plain")
    expect(response.headers).not.toHaveProperty("Set-Cookie")
  }
)

test.each([
  null,
  "name=Guest%20Example",
  "name=%XX&email=guest%40example.test",
])(
  "rejects a missing or malformed guest profile before the service (%p)",
  async body => {
    const { request, expectNoServiceCalls } = setup()
    const response = await request(
      "gauth",
      "POST",
      { Origin: apiOrigin },
      { body }
    )
    expect(response.statusCode).toBe(400)
    expect(response.headers).not.toHaveProperty("Set-Cookie")
    expectNoServiceCalls()
  }
)

describe.each([false, true])("verify sessions with partitioning=%s", mode => {
  const active = mode
    ? "__Host-simple_comment_partitioned_token"
    : "simple_comment_token"
  const inactive = mode
    ? "simple_comment_token"
    : "__Host-simple_comment_partitioned_token"
  const expired = getAuthToken("expired-member", getExpirationTime(-60))
  const retired = sign(
    { user: "retired-member", exp: getExpirationTime(60) },
    "retired-fixture-signing-key"
  )

  it("uses the active cookie regardless of order and preserves Bearer access", async () => {
    const { request, service } = setup(mode)
    const current = `${active}=${newMemberToken}`
    const other = `${inactive}=${getAuthToken("other-member")}`
    for (const Cookie of [`${current}; ${other}`, `${other}; ${current}`]) {
      const response = await request("verify", "GET", {
        Cookie,
        Authorization: bearer,
      })
      expect(response.statusCode).toBe(200)
      expect(response.headers?.["Cache-Control"]).toBe("no-store")
      expect(service.verifyGET).toHaveBeenLastCalledWith(newMemberToken)
    }
    expect((await request("verify", "GET", { Cookie: other })).statusCode).toBe(
      401
    )
    expect(
      (await request("verify", "GET", { Cookie: other, Authorization: bearer }))
        .statusCode
    ).toBe(200)
    expect(service.verifyGET).toHaveBeenLastCalledWith(bearer.slice(7))
  })

  it("accepts one active cookie mirrored in both header maps", async () => {
    const { request, service } = setup(mode)
    const current = `${active}=${newMemberToken}`
    const response = await request(
      "verify",
      "GET",
      { Cookie: current, Authorization: bearer },
      { multiValueHeaders: { cookie: [current] } }
    )
    expect(response.statusCode).toBe(200)
    expect(service.verifyGET).toHaveBeenCalledWith(newMemberToken)
  })

  it("signs out an ambiguous active cookie even when one value is mirrored", async () => {
    const { request, service } = setup(mode)
    const current = `${active}=${newMemberToken}`
    const response = await request(
      "verify",
      "GET",
      { Cookie: current, Authorization: bearer },
      { multiValueHeaders: { cookie: [`${active}=previous`, current] } }
    )
    expect(response.statusCode).toBe(401)
    expect(service.verifyGET).not.toHaveBeenCalled()
  })

  it("treats unusable cookies as signed out and keeps Bearer errors", async () => {
    const { request, findAccount } = setup(mode)
    for (const Cookie of [
      `${active}=`,
      `${active}=malformed`,
      `${active}=${expired}`,
      `${active}=${retired}`,
      `${active}=${newMemberToken}; ${active}=${newMemberToken}`,
    ]) {
      expect(
        (await request("verify", "GET", { Cookie, Authorization: bearer }))
          .statusCode
      ).toBe(401)
    }
    expect(
      (await request("verify", "GET", { Authorization: "Bearer malformed" }))
        .statusCode
    ).toBe(400)
    expect(
      (await request("verify", "GET", { Authorization: `Bearer ${expired}` }))
        .statusCode
    ).toBe(403)
    expect(findAccount).not.toHaveBeenCalled()
  })

  it("rejects an inactive subject without falling back to another credential", async () => {
    const { request, findAccount } = setup(mode)
    const token = getAuthToken("inactive-member")
    const response = await request("verify", "GET", {
      Cookie: `${active}=${token}`,
      Authorization: bearer,
    })
    expect(response.statusCode).toBe(401)
    expect(response.headers?.["Cache-Control"]).toBe("no-store")
    expect(findAccount).toHaveBeenCalledTimes(1)
    expect(findAccount).toHaveBeenCalledWith(
      { id: "inactive-member", dateDeleted: { $exists: false } },
      { readPreference: "primary" }
    )
    expect(
      (await request("verify", "GET", { Authorization: `Bearer ${token}` }))
        .statusCode
    ).toBe(401)
  })

  it("preserves lookup failures as service errors", async () => {
    const { request, findAccount } = setup(mode)
    findAccount.mockRejectedValueOnce(new Error("Database unavailable"))
    const response = await request("verify", "GET", {
      Cookie: `${active}=${newMemberToken}`,
    })
    expect(response).toMatchObject(error500InternalServerError)
  })
})

test.each([true, false])(
  "uses bounded trust for session changes (partitioned %s)",
  async partitioned => {
    const { request } = setup(
      partitioned,
      " https://*.preview.example.org , * "
    )
    const origin = "https://a.preview.example.org"
    for (const [route, method, , status] of routes) {
      const allowed = await request(
        route,
        method,
        { Origin: origin, Authorization: basic },
        { multiValueHeaders: { origin: [origin] } }
      )
      expect(allowed.statusCode).toBe(status)
      expect(allowed.headers).toMatchObject({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
      })
      const denied = await request(route, method, {
        Origin: siblingOrigin,
        Authorization: basic,
      })
      expect(denied.statusCode).toBe(403)
      expect(denied.headers?.["Access-Control-Allow-Origin"]).toBe("*")
      expect(
        denied.headers?.["Access-Control-Allow-Credentials"]
      ).toBeUndefined()
      expect(denied.headers?.["Set-Cookie"]).toBeUndefined()
    }
  }
)

test("allows credential-free preflight and exposes the signed-out 401", async () => {
  const { request, expectNoServiceCalls } = setup(
    false,
    "https://*.example.org"
  )
  const Origin = "https://review.example.org"
  for (const route of ["verify", "auth", "gauth"] as const) {
    for (const source of [Origin, siblingOrigin]) {
      const response = await request(route, "OPTIONS", { Origin: source })
      expect(response.statusCode).toBe(200)
      expect(response.headers?.Vary).toBe("Origin")
      expect(response.headers?.["Access-Control-Allow-Origin"]).toBe(
        source === Origin ? Origin : undefined
      )
      expect(response.headers?.["Access-Control-Allow-Credentials"]).toBe(
        source === Origin ? "true" : undefined
      )
    }
  }
  expect(await request("verify", "GET", { Origin })).toMatchObject({
    statusCode: 401,
    headers: {
      "Cache-Control": "no-store",
      Vary: "Origin",
      "Access-Control-Allow-Origin": Origin,
      "Access-Control-Allow-Credentials": "true",
    },
  })
  expectNoServiceCalls()
})
