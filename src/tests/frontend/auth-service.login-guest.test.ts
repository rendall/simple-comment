import { beforeEach, describe, expect, jest, test } from "@jest/globals"
import { get } from "svelte/store"
import { createAuthService } from "../../lib/auth-service"
import type {
  AdminSafeUser,
  AuthToken,
  ServerResponse,
  TokenClaim,
} from "../../lib/simple-comment-types"
import {
  createGuestSession,
  postAuth,
  updateUser,
  verifySelf,
  verifyUser,
} from "../../apiClient"

jest.mock("../../apiClient", () => ({
  createGuestSession: jest.fn(),
  postAuth: jest.fn(),
  updateUser: jest.fn(),
  verifySelf: jest.fn(),
  verifyUser: jest.fn(),
}))

const mockCreateGuestSession = jest.mocked(createGuestSession)
const mockPostAuth = jest.mocked(postAuth)
const mockUpdateUser = jest.mocked(updateUser)
const mockVerifySelf = jest.mocked(verifySelf)
const mockVerifyUser = jest.mocked(verifyUser)

const guestUser: AdminSafeUser = {
  id: "guest-ab123-abc12",
  name: "Guest Example",
  email: "guest@example.com",
  isAdmin: false,
  isVerified: true,
  challenge: "stored-guest-challenge",
}

const updatedGuestUser: AdminSafeUser = {
  ...guestUser,
  name: "Updated Guest",
  email: "updated@example.com",
}

const validAuthResponse: ServerResponse<AuthToken> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: "auth-token",
}

const validTokenClaimResponse: ServerResponse<TokenClaim> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: { user: guestUser.id, exp: 9999999999 },
}

const validGuestSessionResponse: ServerResponse<{ id: string }> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: { id: guestUser.id },
}

const validGuestUpdateResponse: ServerResponse<AdminSafeUser> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: updatedGuestUser,
}

const bootstrapLoggedOut = async () => {
  const authService = createAuthService()

  mockVerifySelf.mockRejectedValue({ status: 401 })
  await authService.init()

  expect(get(authService.sessionState)).toBe("loggedOut")
  expect(get(authService.currentUser)).toBeUndefined()

  jest.clearAllMocks()

  return authService
}

describe("auth-service guest login", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test("reuses stored guest credentials and publishes authenticated user", async () => {
    const authService = await bootstrapLoggedOut()

    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: "Guest Example",
      email: "guest@example.com",
      storedGuest: {
        id: guestUser.id,
        challenge: "stored-guest-challenge",
        name: "Guest Example",
        email: "guest@example.com",
      },
    })

    expect(mockPostAuth).toHaveBeenCalledTimes(1)
    expect(mockPostAuth).toHaveBeenCalledWith(
      guestUser.id,
      "stored-guest-challenge"
    )
    expect(mockVerifyUser).toHaveBeenCalledTimes(1)
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(mockUpdateUser).not.toHaveBeenCalled()
    expect(mockVerifySelf).toHaveBeenCalledTimes(1)
    expect(get(authService.sessionState)).toBe("loggedIn")
    expect(get(authService.currentUser)).toEqual(guestUser)
  })

  test("email-only recovery omits the hydrated neutral name", async () => {
    const authService = await bootstrapLoggedOut()
    const profile = {
      ...guestUser,
      name: "Community member",
      nameModeration: { pendingName: "Private candidate" },
    }
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockUpdateUser.mockResolvedValue(validGuestUpdateResponse)
    mockVerifySelf.mockResolvedValue(profile)

    await authService.loginGuest({
      displayName: "Community member",
      nameEdited: false,
      email: "updated@example.com",
      storedGuest: { ...profile, challenge: "stored-guest-challenge" },
    })

    expect(mockUpdateUser).toHaveBeenCalledWith({
      id: guestUser.id,
      email: "updated@example.com",
    })
    expect(get(authService.currentUser)).toEqual(profile)
  })

  test("recovers an invalid legacy name without sending a name update", async () => {
    const authService = await bootstrapLoggedOut()
    const legacy = { ...guestUser, name: "  A  " }
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(legacy)

    await authService.loginGuest({
      storedGuest: legacy,
      displayName: legacy.name,
      nameEdited: false,
      email: legacy.email,
    })

    expect(mockPostAuth).toHaveBeenCalledWith(legacy.id, legacy.challenge)
    expect(mockUpdateUser).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.currentUser)).toEqual(legacy)
  })

  test("validates the name again before fallback guest creation", async () => {
    const authService = await bootstrapLoggedOut()
    mockPostAuth.mockRejectedValue({ status: 401, body: "Bad credentials" })

    await authService.loginGuest({
      storedGuest: { ...guestUser, name: "  A  " },
      displayName: "  A  ",
      nameEdited: false,
      email: guestUser.email,
    })

    expect(mockPostAuth).toHaveBeenCalledTimes(1)
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(mockUpdateUser).not.toHaveBeenCalled()
    expect(get(authService.currentUser)).toBeUndefined()
  })

  test("updates reused guest profile when submitted identity changes", async () => {
    const authService = await bootstrapLoggedOut()

    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockUpdateUser.mockResolvedValue(validGuestUpdateResponse)
    mockVerifySelf.mockResolvedValue(updatedGuestUser)

    await authService.loginGuest({
      displayName: "Updated Guest",
      email: "updated@example.com",
      storedGuest: {
        id: guestUser.id,
        challenge: "stored-guest-challenge",
        name: "Guest Example",
        email: "guest@example.com",
      },
    })

    expect(mockUpdateUser).toHaveBeenCalledTimes(1)
    expect(mockUpdateUser).toHaveBeenCalledWith({
      id: guestUser.id,
      name: "Updated Guest",
      email: "updated@example.com",
    })
    expect(get(authService.sessionState)).toBe("loggedIn")
    expect(get(authService.currentUser)).toEqual(updatedGuestUser)
  })

  test.each([
    undefined,
    { id: guestUser.id },
    { id: "alice", challenge: "a1B" },
    { id: guestUser.id, challenge: "déjà" },
  ])("creates a new guest with unusable credentials %j", async storedGuest => {
    const authService = await bootstrapLoggedOut()

    mockCreateGuestSession.mockResolvedValue(validGuestSessionResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: "Guest Example",
      email: "guest@example.com",
      storedGuest,
    })

    expect(mockPostAuth).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).toHaveBeenCalledTimes(1)
    expect(mockVerifyUser).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).toHaveBeenCalledWith({
      name: "Guest Example",
      email: "guest@example.com",
    })
    expect(get(authService.sessionState)).toBe("loggedIn")
    expect(get(authService.currentUser)).toEqual(guestUser)
  })

  test.each([
    { status: 401, statusText: "Unauthorized", body: "Bad credentials" },
    { status: 404, statusText: "Not Found", body: "Unknown user" },
  ])("falls back after stored guest sign-in returns $status", async error => {
    const authService = await bootstrapLoggedOut()

    mockPostAuth.mockRejectedValue({
      ...error,
      ok: false,
    })
    mockCreateGuestSession.mockResolvedValue(validGuestSessionResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: "Guest Example",
      email: "guest@example.com",
      storedGuest: {
        id: guestUser.id,
        challenge: "stale-challenge",
      },
    })

    expect(mockPostAuth).toHaveBeenCalledTimes(1)
    expect(mockCreateGuestSession).toHaveBeenCalledTimes(1)
    expect(get(authService.sessionState)).toBe("loggedIn")
    expect(get(authService.currentUser)).toEqual(guestUser)
  })

  test.each([
    ["transport failure", new Error("Request failed")],
    [
      "provenance rejection",
      { status: 403, body: "Session cookie changes require a trusted origin" },
    ],
    ["service failure", { status: 500, body: "Internal Server Error" }],
    ["unrelated 404", { status: 404, body: "Not Found" }],
  ])("keeps %s on the auth error path", async (_name, error) => {
    const authService = await bootstrapLoggedOut()
    const { requestId } = authService.requestAuth("comment-submit")
    mockPostAuth.mockRejectedValueOnce(error)

    await authService.loginGuest({
      requestId,
      displayName: guestUser.name,
      email: guestUser.email,
      storedGuest: guestUser,
    })

    expect(mockVerifyUser).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.sessionState)).toBe("error")
    expect(get(authService.authOutcome)).toEqual({
      status: "remoteError",
      requestId,
      error,
    })
  })

  test("retries the saved identity after verification fails following sign-in", async () => {
    const authService = await bootstrapLoggedOut()
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockRejectedValueOnce({
      status: 401,
      body: "Bad credentials",
    })
    mockVerifyUser.mockResolvedValueOnce(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    const input = {
      displayName: guestUser.name,
      email: guestUser.email,
      storedGuest: guestUser,
    }
    await authService.loginGuest(input)

    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.sessionState)).toBe("error")

    await authService.loginGuest(input)

    expect(mockPostAuth).toHaveBeenCalledTimes(2)
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.sessionState)).toBe("loggedIn")
    expect(get(authService.currentUser)).toEqual(guestUser)
  })

  test("rejects a mismatched session claim before updating the guest", async () => {
    const authService = await bootstrapLoggedOut()
    const { requestId } = authService.requestAuth("comment-submit")
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue({
      ...validTokenClaimResponse,
      body: { ...validTokenClaimResponse.body, user: "another-user" },
    })
    mockUpdateUser.mockResolvedValue(validGuestUpdateResponse)
    mockVerifySelf.mockResolvedValue(updatedGuestUser)

    await authService.loginGuest({
      requestId,
      displayName: updatedGuestUser.name,
      email: updatedGuestUser.email,
      storedGuest: guestUser,
    })

    expect(mockUpdateUser).not.toHaveBeenCalled()
    expect(mockVerifySelf).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.currentUser)).toBeUndefined()
    expect(get(authService.authOutcome)).toMatchObject({
      status: "remoteError",
      requestId,
    })
  })

  test("leaves currentUser undefined and transitions to error on guest login failure", async () => {
    const authService = await bootstrapLoggedOut()

    mockCreateGuestSession.mockRejectedValue({
      status: 403,
      ok: false,
      statusText: "Forbidden",
      body: "Guest login disabled",
    })

    await authService.loginGuest({
      displayName: "Guest Example",
      email: "guest@example.com",
    })

    expect(mockCreateGuestSession).toHaveBeenCalledTimes(1)
    expect(get(authService.sessionState)).toBe("error")
    expect(get(authService.currentUser)).toBeUndefined()
  })
})
