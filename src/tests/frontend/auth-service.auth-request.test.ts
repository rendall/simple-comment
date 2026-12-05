import { beforeEach, describe, expect, jest, test } from "@jest/globals"
import { get } from "svelte/store"
import {
  createGuestUser,
  createUser,
  getGuestToken,
  postAuth,
  verifySelf,
  verifyUser,
} from "../../apiClient"
import { createAuthService } from "../../lib/auth-service"
import type {
  AdminSafeUser,
  AuthToken,
  ServerResponse,
  TokenClaim,
} from "../../lib/simple-comment-types"

jest.mock("../../apiClient", () => ({
  createGuestUser: jest.fn(),
  createUser: jest.fn(),
  getGuestToken: jest.fn(),
  postAuth: jest.fn(),
  verifySelf: jest.fn(),
  verifyUser: jest.fn(),
}))

const mockCreateGuestUser = jest.mocked(createGuestUser)
const mockCreateUser = jest.mocked(createUser)
const mockGetGuestToken = jest.mocked(getGuestToken)
const mockPostAuth = jest.mocked(postAuth)
const mockVerifySelf = jest.mocked(verifySelf)
const mockVerifyUser = jest.mocked(verifyUser)

const verifiedUser: AdminSafeUser = {
  id: "alice",
  name: "Alice Example",
  email: "alice@example.com",
  isAdmin: false,
  isVerified: true,
  challenge: "verified-user-challenge",
}

const guestUser: AdminSafeUser = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Guest Example",
  email: "guest@example.com",
  isAdmin: false,
  isVerified: true,
  challenge: "guest-challenge",
}

const validAuthResponse: ServerResponse<AuthToken> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: "auth-token",
}

const validSignupResponse: ServerResponse<AdminSafeUser> = {
  status: 201,
  ok: true,
  statusText: "Created",
  body: verifiedUser,
}

const validGuestTokenResponse: ServerResponse<AuthToken> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: "guest-token",
}

const validTokenClaimResponse: ServerResponse<TokenClaim> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: { user: guestUser.id, exp: 9999999999 },
}

const validGuestCreateResponse: ServerResponse<AdminSafeUser> = {
  status: 201,
  ok: true,
  statusText: "Created",
  body: guestUser,
}

const remoteErrorResponse: ServerResponse<string> = {
  status: 401,
  ok: false,
  statusText: "Unauthorized",
  body: "Bad credentials",
}

const signupPayload = {
  userId: "alice",
  password: "password123",
  displayName: "Alice Example",
  email: "alice@example.com",
}

const guestLoginPayload = {
  displayName: "Guest Example",
  email: "guest@example.com",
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

const mockSuccessfulLogin = () => {
  mockPostAuth.mockResolvedValue(validAuthResponse)
  mockVerifySelf.mockResolvedValue(verifiedUser)
}

const mockSuccessfulSignup = () => {
  mockCreateUser.mockResolvedValue(validSignupResponse)
  mockPostAuth.mockResolvedValue(validAuthResponse)
  mockVerifySelf.mockResolvedValue(verifiedUser)
}

const mockSuccessfulGuestLogin = () => {
  mockGetGuestToken.mockResolvedValue(validGuestTokenResponse)
  mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
  mockCreateGuestUser.mockResolvedValue(validGuestCreateResponse)
  mockVerifySelf.mockResolvedValue(guestUser)
}

describe("auth-service auth requests", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test("rejects a second draft without replacing the first", async () => {
    const authService = await bootstrapLoggedOut()
    const first = authService.requestAuth("comment-submit")

    expect(authService.requestAuth("reply-submit")).toEqual({
      rejection: "busy",
    })
    expect(get(authService.authRequest)).toEqual({
      status: "pending",
      reason: "comment-submit",
      requestId: first.requestId,
    })
  })

  test.each([
    {
      command: "login",
      payload: signupPayload,
      prepare: mockSuccessfulLogin,
      user: verifiedUser,
      requests: [1, 0, 0, 0, 0],
    },
    {
      command: "signup",
      payload: signupPayload,
      prepare: mockSuccessfulSignup,
      user: verifiedUser,
      requests: [1, 1, 0, 0, 0],
    },
    {
      command: "loginGuest",
      payload: guestLoginPayload,
      prepare: mockSuccessfulGuestLogin,
      user: guestUser,
      requests: [0, 0, 1, 1, 1],
    },
  ] as const)(
    "detaches a draft during $command verification",
    async ({ command, payload, prepare, user, requests }) => {
      for (const verified of [true, false]) {
        const service = await bootstrapLoggedOut()
        const { requestId } = service.requestAuth("comment-submit")
        if (!requestId) throw new Error("Expected an admitted draft")
        prepare()
        const verification = Promise.withResolvers<AdminSafeUser>()
        const reachedVerification = Promise.withResolvers<void>()
        mockVerifySelf.mockImplementationOnce(() => {
          reachedVerification.resolve()
          return verification.promise
        })

        const operation = service[command]({
          ...signupPayload,
          ...payload,
          requestId,
        })
        await reachedVerification.promise
        service.cancelAuthRequest(requestId)
        expect(service.requestAuth("reply-submit")).toEqual({
          rejection: "busy",
        })
        expect(await service.login({ ...signupPayload, requestId })).toBe(
          "busy"
        )

        if (verified) verification.resolve(user)
        else verification.reject(remoteErrorResponse)
        await operation

        expect(get(service.authOutcome)).toEqual({
          status: "cancelled",
          requestId,
        })
        expect(get(service.currentUser)).toEqual(verified ? user : undefined)
        expect(get(service.sessionState)).toBe(verified ? "loggedIn" : "error")
        expect(mockVerifySelf).toHaveBeenCalledTimes(1)
        expect(
          [
            mockPostAuth,
            mockCreateUser,
            mockGetGuestToken,
            mockVerifyUser,
            mockCreateGuestUser,
          ].map(mock => mock.mock.calls.length)
        ).toEqual(requests)

        if (!verified) {
          const second = service.requestAuth("reply-submit")
          expect(second.requestId).toBeDefined()
          expect(second.requestId).not.toBe(requestId)
          await service[command]({
            ...signupPayload,
            ...payload,
            requestId: second.requestId,
          })
          expect(get(service.authOutcome)).toEqual({
            status: "success",
            requestId: second.requestId,
            user,
          })
        }
        service.destroy()
      }
    }
  )

  test("ignores stale callbacks while a different draft is pending", async () => {
    const service = await bootstrapLoggedOut()
    const first = service.requestAuth("comment-submit").requestId
    if (!first) throw new Error("Expected an admitted draft")
    service.cancelAuthRequest(first)
    const second = service.requestAuth("reply-submit").requestId
    if (!second) throw new Error("Expected an admitted draft")
    mockSuccessfulLogin()

    expect(await service.login({ ...signupPayload, requestId: first })).toBe(
      "unavailable"
    )
    expect(await service.login(signupPayload)).toBe("busy")
    service.cancelAuthRequest(first)
    service.reportLocalValidationError({
      message: "old error",
      requestId: first,
    })
    expect(mockPostAuth).not.toHaveBeenCalled()
    expect(get(service.authRequest)).toMatchObject({
      status: "pending",
      requestId: second,
    })
    expect(get(service.authOutcome)).toEqual({ status: "none" })

    await service.login({ ...signupPayload, requestId: second })
    service.clearAuthOutcome(first)
    expect(get(service.authOutcome)).toEqual({
      status: "success",
      user: verifiedUser,
      requestId: second,
    })
  })

  test("publishes matching success outcome for pending login request", async () => {
    const authService = await bootstrapLoggedOut()
    const { requestId } = authService.requestAuth("comment-submit")

    mockSuccessfulLogin()

    await authService.login({
      userId: "alice",
      password: "password123",
      requestId,
    })

    expect(get(authService.authRequest)).toEqual({ status: "idle" })
    expect(get(authService.authOutcome)).toEqual({
      status: "success",
      user: verifiedUser,
      requestId,
    })
  })

  test("publishes matching remote error outcome for failed pending login request", async () => {
    const authService = await bootstrapLoggedOut()
    const { requestId } = authService.requestAuth("comment-submit")

    mockPostAuth.mockRejectedValue(remoteErrorResponse)

    await authService.login({
      userId: "alice",
      password: "wrong-password",
      requestId,
    })

    expect(get(authService.authRequest)).toEqual({ status: "idle" })
    expect(get(authService.authOutcome)).toEqual({
      status: "remoteError",
      error: remoteErrorResponse,
      requestId,
    })
  })

  test("publishes matching request outcome for pending signup request", async () => {
    const authService = await bootstrapLoggedOut()
    const { requestId } = authService.requestAuth("comment-submit")

    mockSuccessfulSignup()

    await authService.signup({ ...signupPayload, requestId })

    expect(get(authService.authRequest)).toEqual({ status: "idle" })
    expect(get(authService.authOutcome)).toEqual({
      status: "success",
      user: verifiedUser,
      requestId,
    })

    const failedService = await bootstrapLoggedOut()
    const failedRequest = failedService.requestAuth("comment-submit")
    mockCreateUser.mockRejectedValue(remoteErrorResponse)

    await failedService.signup({
      ...signupPayload,
      requestId: failedRequest.requestId,
    })

    expect(get(failedService.authRequest)).toEqual({ status: "idle" })
    expect(get(failedService.authOutcome)).toEqual({
      status: "remoteError",
      error: remoteErrorResponse,
      requestId: failedRequest.requestId,
    })
  })

  test("publishes matching request outcome for pending guest login request", async () => {
    const authService = await bootstrapLoggedOut()
    const { requestId } = authService.requestAuth("comment-submit")

    mockSuccessfulGuestLogin()

    await authService.loginGuest({ ...guestLoginPayload, requestId })

    expect(get(authService.authRequest)).toEqual({ status: "idle" })
    expect(get(authService.authOutcome)).toEqual({
      status: "success",
      user: guestUser,
      requestId,
    })

    const failedService = await bootstrapLoggedOut()
    const failedRequest = failedService.requestAuth("comment-submit")
    mockGetGuestToken.mockRejectedValue(remoteErrorResponse)

    await failedService.loginGuest({
      ...guestLoginPayload,
      requestId: failedRequest.requestId,
    })

    expect(get(failedService.authRequest)).toEqual({ status: "idle" })
    expect(get(failedService.authOutcome)).toEqual({
      status: "remoteError",
      error: remoteErrorResponse,
      requestId: failedRequest.requestId,
    })
  })

  test("preserves command behavior when no auth request is pending", async () => {
    const authService = await bootstrapLoggedOut()

    mockSuccessfulLogin()

    await authService.login({ userId: "alice", password: "password123" })

    expect(get(authService.authRequest)).toEqual({ status: "idle" })
    expect(get(authService.authOutcome)).toEqual({ status: "none" })
    expect(get(authService.sessionState)).toBe("loggedIn")
    expect(get(authService.currentUser)).toEqual(verifiedUser)
  })
})
