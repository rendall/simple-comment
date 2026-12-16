import { afterEach, beforeAll, expect, jest, test } from "@jest/globals"
import { get } from "svelte/store"
import type { AuthService } from "../../lib/auth-service"

const apiUrl = "https://comments.example.test"
const user = {
  id: "alice",
  name: "Alice Example",
  email: "alice@example.test",
  challenge: "test-challenge",
  isAdmin: false,
  isVerified: true,
}
const guest = { ...user, id: "guest-ab123-abc12" }
const login = { userId: user.id, password: "example-password" }
const signup = { ...login, displayName: user.name, email: user.email }
const guestForm = { displayName: guest.name, email: guest.email }
const savedMatchingGuest = { ...guest, name: " Ari Willow Beaconhurst " }
const recoveryForm = {
  displayName: savedMatchingGuest.name.trim(),
  email: savedMatchingGuest.email,
}
const newEmail = "changed@example.test"
const claim = (id: string) => ({ user: id, exp: 9999999999 })
let createAuthService: typeof import("../../lib/auth-service").createAuthService

beforeAll(async () => {
  const env = jest.replaceProperty(process, "env", {
    ...process.env,
    SIMPLE_COMMENT_API_URL: apiUrl,
  })
  try {
    const auth = await import("../../lib/auth-service")
    createAuthService = auth.createAuthService
  } finally {
    env.restore()
  }
})

afterEach(() => {
  jest.restoreAllMocks()
})

test.each<{
  scenario: string
  startingUser?: typeof user
  savedGuest?: typeof guest
  run: (service: AuthService) => Promise<unknown>
  steps: [string, unknown, number?][]
  finalId?: string
  expectedUpdateBody?: string
}>([
  {
    scenario: "startup",
    run: service => service.init(),
    steps: [
      ["GET /verify", claim(user.id)],
      ["GET /user/alice", user],
    ],
    finalId: user.id,
  },
  {
    scenario: "login",
    run: service => service.login(login),
    steps: [
      ["POST /auth", "token"],
      ["GET /verify", claim(user.id)],
      ["GET /user/alice", user],
    ],
    finalId: user.id,
  },
  {
    scenario: "signup",
    run: service => service.signup(signup),
    steps: [
      ["POST /user", user, 201],
      ["POST /auth", "token"],
      ["GET /verify", claim(user.id)],
      ["GET /user/alice", user],
    ],
    finalId: user.id,
  },
  {
    scenario: "fresh guest",
    run: service => service.loginGuest(guestForm),
    steps: [
      ["POST /gauth", { id: guest.id }],
      ["GET /verify", claim(guest.id)],
      [`GET /user/${guest.id}`, guest],
    ],
    finalId: guest.id,
  },
  {
    scenario: "returning guest",
    savedGuest: savedMatchingGuest,
    run: service => service.loginGuest(recoveryForm),
    steps: [
      ["POST /auth", "token"],
      ["GET /verify", claim(guest.id)],
      ["GET /verify", claim(guest.id)],
      [`GET /user/${guest.id}`, savedMatchingGuest],
    ],
    finalId: guest.id,
  },
  {
    scenario: "returning guest email edit",
    savedGuest: savedMatchingGuest,
    run: service => service.loginGuest({ ...recoveryForm, email: newEmail }),
    steps: [
      ["POST /auth", "token"],
      ["GET /verify", claim(guest.id)],
      [`PUT /user/${guest.id}`, null, 204],
      ["GET /verify", claim(guest.id)],
      [`GET /user/${guest.id}`, { ...savedMatchingGuest, email: newEmail }],
    ],
    finalId: guest.id,
    expectedUpdateBody: "email=changed%40example.test",
  },
  {
    scenario: "logout",
    startingUser: user,
    run: service => service.logout(),
    steps: [["DELETE /auth", "logged out"]],
  },
])(
  "preserves the ordinary $scenario request sequence",
  async ({
    scenario,
    savedGuest,
    startingUser,
    run,
    steps,
    finalId,
    expectedUpdateBody,
  }) => {
    // postAuth uses the browser's btoa. Install only that part of its environment.
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { btoa: globalThis.btoa },
    })
    const fetch = jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected request"))
    const service = createAuthService({
      initialUser: startingUser,
      persistence: {
        loadStoredGuestIdentity: () => savedGuest,
        loadStoredUser: () => startingUser,
        saveStoredUser: jest.fn(),
        clearStoredUser: jest.fn(),
      },
    })
    try {
      if (scenario !== "startup") {
        if (!startingUser)
          fetch.mockResolvedValueOnce(
            Response.json("unauthenticated", { status: 401 })
          )
        await service.init()
        fetch.mockClear()
      }
      for (const [, body, status] of steps)
        fetch.mockResolvedValueOnce(
          status === 204
            ? new Response(null, { status })
            : Response.json(body, { status: status ?? 200 })
        )

      await run(service)

      expect(
        fetch.mock.calls.map(
          ([url, request]) =>
            `${request?.method ?? "GET"} ${new URL(String(url)).pathname}`
        )
      ).toEqual(steps.map(([request]) => request))
      expect(get(service.currentUser)?.id).toBe(finalId)
      if (scenario === "fresh guest") {
        const request = fetch.mock.calls[0][1]
        expect(request?.body).toBe(
          "name=Alice%20Example&email=alice%40example.test"
        )
        expect(request?.headers).toBeUndefined()
      }
      if (expectedUpdateBody) {
        const request = fetch.mock.calls.find(
          ([, init]) => init?.method === "PUT"
        )?.[1]
        expect(request?.body).toBe(expectedUpdateBody)
      }
    } finally {
      Reflect.deleteProperty(globalThis, "window")
      service.destroy()
    }
  }
)

test.each(["unexpected claim", "public profile"] as const)(
  "keeps saved guest credentials when a replacement returns a %s",
  async failure => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { btoa: globalThis.btoa },
    })
    const newId = "guest-cd456-def34"
    const fetch = jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected request"))
      .mockResolvedValueOnce(new Response("Unauthenticated", { status: 401 }))
      .mockResolvedValueOnce(new Response("Bad credentials", { status: 401 }))
      .mockResolvedValueOnce(Response.json({ id: newId }))
      .mockResolvedValueOnce(
        Response.json(claim(failure === "unexpected claim" ? guest.id : newId))
      )
    if (failure === "public profile") {
      fetch.mockResolvedValueOnce(
        Response.json({ id: newId, name: guest.name })
      )
    }
    const saveStoredUser = jest.fn()
    const clearStoredUser = jest.fn()
    const service = createAuthService({
      persistence: {
        loadStoredUser: () => guest,
        loadStoredGuestIdentity: () => guest,
        saveStoredUser,
        clearStoredUser,
      },
    })
    try {
      await service.init()
      await service.loginGuest(guestForm)

      const expected = ["/verify", "/auth", "/gauth", "/verify"]
      if (failure === "public profile") expected.push(`/user/${newId}`)
      expect(
        fetch.mock.calls.map(([url]) => new URL(String(url)).pathname)
      ).toEqual(expected)
      expect(get(service.currentUser)).toBeUndefined()
      expect(get(service.sessionState)).toBe("error")
      expect(saveStoredUser).not.toHaveBeenCalled()
      expect(clearStoredUser).not.toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(globalThis, "window")
      service.destroy()
    }
  }
)

test("destroying during token verification prevents the profile request", async () => {
  const verification = Promise.withResolvers<Response>()
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockReturnValueOnce(verification.promise)
  fetch.mockResolvedValueOnce(Response.json(user))
  const service = createAuthService()
  const startup = service.init()
  expect(fetch).toHaveBeenCalledWith(`${apiUrl}/verify`, {
    credentials: "include",
  })
  service.destroy()
  verification.resolve(Response.json(claim(user.id)))
  await startup

  expect(fetch).toHaveBeenCalledTimes(1)
  expect(get(service.currentUser)).toBeUndefined()
})

test.each([
  null,
  {},
  { user: "", exp: 9999999999 },
  { user: "owner", exp: "tomorrow" },
  { user: "owner", exp: 1 },
])("invalid or expired claim %j cannot start a profile request", async body => {
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json(body))
  const service = createAuthService({ onSessionExpiry: jest.fn() })
  await service.init()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(get(service.currentUser)).toBeUndefined()
  service.destroy()
})

test("claim expiry while waiting for the profile prevents admission", async () => {
  const expires = Date.now() + 10000
  const accepted = jest.fn()
  jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      Response.json({ user: user.id, exp: expires / 1000 })
    )
    .mockImplementationOnce(async () => {
      jest.spyOn(Date, "now").mockReturnValue(expires + 1)
      return Response.json(user)
    })
  const service = createAuthService({ onSessionExpiry: accepted })
  await service.init()
  expect(accepted).not.toHaveBeenCalled()
  expect(get(service.currentUser)).toBeUndefined()
  expect(get(service.sessionState)).toBe("loggedOut")
  service.destroy()
})

test("init remains one-shot and an obsolete recheck cannot publish a viewer", async () => {
  const profile = Promise.withResolvers<Response>()
  const requested = Promise.withResolvers<void>()
  jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response("Signed out", { status: 401 }))
    .mockResolvedValueOnce(Response.json(claim(user.id)))
    .mockImplementationOnce(() => {
      requested.resolve()
      return profile.promise
    })
  const service = createAuthService()
  await service.init()
  expect(await service.init()).toBe("unavailable")
  const pending = service.reverify()
  await requested.promise
  service.destroy()
  profile.resolve(Response.json(user))
  await pending
  expect(get(service.currentUser)).toBeUndefined()
})
