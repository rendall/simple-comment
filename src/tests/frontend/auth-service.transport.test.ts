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
      ["POST /gauth", "token"],
      ["GET /verify", claim(guest.id)],
      ["POST /user", guest, 201],
      ["GET /verify", claim(guest.id)],
      [`GET /user/${guest.id}`, guest],
    ],
    finalId: guest.id,
  },
  {
    scenario: "returning guest",
    savedGuest: guest,
    run: service => service.loginGuest(guestForm),
    steps: [
      ["POST /auth", "token"],
      ["GET /verify", claim(guest.id)],
      ["GET /verify", claim(guest.id)],
      [`GET /user/${guest.id}`, guest],
    ],
    finalId: guest.id,
  },
  {
    scenario: "logout",
    startingUser: user,
    run: service => service.logout(),
    steps: [["DELETE /auth", "logged out"]],
  },
])(
  "preserves the ordinary $scenario request sequence",
  async ({ scenario, savedGuest, startingUser, run, steps, finalId }) => {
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
          Response.json(body, { status: status ?? 200 })
        )

      await run(service)

      expect(
        fetch.mock.calls.map(
          ([url, request]) =>
            `${request?.method ?? "GET"} ${new URL(String(url)).pathname}`
        )
      ).toEqual(steps.map(([request]) => request))
      expect(get(service.currentUser)?.id).toBe(finalId)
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
