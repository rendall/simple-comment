import { beforeEach, describe, expect, jest, test } from "@jest/globals"
import { get } from "svelte/store"
import { createAuthService } from "../../lib/auth-service"
import type { StoredGuestIdentity } from "../../lib/auth-service"
import type { AuthPersistence } from "../../lib/auth-persistence"
import type {
  AdminSafeUser,
  AuthToken,
  ServerResponse,
  TokenClaim,
} from "../../lib/simple-comment-types"
import {
  createUser,
  deleteAuth,
  createGuestSession,
  postAuth,
  updateUser,
  verifySelf,
  verifyUser,
} from "../../apiClient"

jest.mock("../../apiClient", () => ({
  createUser: jest.fn(),
  deleteAuth: jest.fn(),
  createGuestSession: jest.fn(),
  postAuth: jest.fn(),
  updateUser: jest.fn(),
  verifySelf: jest.fn(),
  verifyUser: jest.fn(),
}))

const mockCreateUser = jest.mocked(createUser)
const mockDeleteAuth = jest.mocked(deleteAuth)
const mockCreateGuestSession = jest.mocked(createGuestSession)
const mockPostAuth = jest.mocked(postAuth)
const mockUpdateUser = jest.mocked(updateUser)
const mockVerifySelf = jest.mocked(verifySelf)
const mockVerifyUser = jest.mocked(verifyUser)

const verifiedUser: AdminSafeUser = {
  id: "alice",
  name: "Alice Example",
  email: "alice@example.com",
  isAdmin: false,
  isVerified: true,
  challenge: "challenge-token",
}

const guestUser: AdminSafeUser = {
  id: "guest-ab123-abc12",
  name: "Guest Example",
  email: "guest@example.com",
  isAdmin: false,
  isVerified: true,
  challenge: "stored-guest-challenge",
}

const persistedGuest: StoredGuestIdentity = {
  id: guestUser.id,
  challenge: "stored-guest-challenge",
  name: "Guest Example",
  email: "guest@example.com",
}

const explicitGuest: StoredGuestIdentity = {
  id: guestUser.id,
  challenge: "explicit-guest-challenge",
  name: "Explicit Guest",
  email: "explicit@example.com",
}

const signupPayload = {
  userId: verifiedUser.id,
  password: "password123",
  displayName: verifiedUser.name,
  email: verifiedUser.email,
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

const validLogoutResponse: ServerResponse<string> = {
  status: 200,
  ok: true,
  statusText: "OK",
  body: "logged out",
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

const createPersistence = ({
  storedGuest,
}: {
  storedGuest?: StoredGuestIdentity
} = {}): jest.Mocked<AuthPersistence> => ({
  loadStoredUser: jest.fn(),
  saveStoredUser: jest.fn(),
  clearStoredUser: jest.fn(),
  loadStoredGuestIdentity: jest.fn(() => storedGuest),
})

const createStatefulPersistence = (initialUser: AdminSafeUser) => {
  const persistence = createPersistence()
  let stored: AdminSafeUser | undefined = initialUser
  persistence.loadStoredUser.mockImplementation(() => stored)
  persistence.loadStoredGuestIdentity.mockImplementation(() => stored)
  persistence.saveStoredUser.mockImplementation(user => {
    stored = user
  })
  persistence.clearStoredUser.mockImplementation(() => {
    stored = undefined
  })
  return persistence
}

const bootstrapLoggedOut = async (
  persistence: jest.Mocked<AuthPersistence>
) => {
  const authService = createAuthService({ persistence })

  mockVerifySelf.mockRejectedValue({ status: 401 })
  await authService.init()

  jest.clearAllMocks()

  return authService
}

describe("auth-service persistence integration", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test("stops a destroyed signup before its next request", async () => {
    const persistence = createPersistence()
    const authService = createAuthService({ persistence })
    mockVerifySelf.mockRejectedValueOnce({ status: 401 })
    await authService.init()
    const response = Promise.withResolvers<ServerResponse<AdminSafeUser>>()
    mockCreateUser.mockReturnValueOnce(response.promise)
    mockPostAuth.mockResolvedValueOnce(validAuthResponse)
    mockVerifySelf.mockResolvedValueOnce(verifiedUser)

    const { requestId } = authService.requestAuth("comment-submit")
    const signup = authService.signup({ ...signupPayload, requestId })
    expect(mockCreateUser).toHaveBeenCalledTimes(1)
    authService.destroy()
    response.resolve(validSignupResponse)
    await signup

    expect(mockPostAuth).not.toHaveBeenCalled()
    expect(mockVerifySelf).toHaveBeenCalledTimes(1)
    expect(get(authService.currentUser)).toBeUndefined()
    expect(get(authService.authOutcome)).toEqual({ status: "none" })
    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
    expect(await authService.login(signupPayload)).toBe("unavailable")
    expect(authService.requestAuth("reply-submit")).toEqual({
      rejection: "unavailable",
    })
  })

  test("ignores verification success after destroying a sign-in", async () => {
    const persistence = createPersistence()
    const authService = createAuthService({ persistence })
    mockVerifySelf.mockRejectedValueOnce({ status: 401 })
    await authService.init()
    const response = Promise.withResolvers<AdminSafeUser>()
    const reached = Promise.withResolvers<void>()
    mockPostAuth.mockResolvedValueOnce(validAuthResponse)
    mockVerifySelf.mockImplementationOnce(() => {
      reached.resolve()
      return response.promise
    })

    const { requestId } = authService.requestAuth("comment-submit")
    const login = authService.login({ ...signupPayload, requestId })
    await reached.promise
    authService.destroy()
    response.resolve(verifiedUser)
    await login

    expect(get(authService.currentUser)).toBeUndefined()
    expect(get(authService.sessionState)).toBe("verifying")
    expect(get(authService.authOutcome)).toEqual({ status: "none" })
    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
  })

  test("ignores startup 401 after destroying the auth service", async () => {
    const persistence = createPersistence()
    const authService = createAuthService({ persistence })
    const response = Promise.withResolvers<AdminSafeUser>()
    mockVerifySelf.mockReturnValueOnce(response.promise)

    const startup = authService.init()
    expect(mockVerifySelf).toHaveBeenCalledTimes(1)
    authService.destroy()
    response.reject({ status: 401 })
    await startup

    expect(get(authService.sessionState)).toBe("verifying")
    expect(get(authService.currentUser)).toBeUndefined()
    expect(persistence.clearStoredUser).not.toHaveBeenCalled()
    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
  })

  test("ignores logout success after destroying the auth service", async () => {
    const persistence = createPersistence({ storedGuest: persistedGuest })
    const authService = createAuthService({
      persistence,
      initialUser: guestUser,
    })
    await authService.init()
    const response = Promise.withResolvers<ServerResponse<string>>()
    mockDeleteAuth.mockReturnValueOnce(response.promise)

    const logout = authService.logout()
    expect(mockDeleteAuth).toHaveBeenCalledTimes(1)
    authService.destroy()
    response.resolve(validLogoutResponse)
    await logout

    expect(get(authService.sessionState)).toBe("loggingOut")
    expect(get(authService.currentUser)).toEqual(guestUser)
    expect(persistence.clearStoredUser).not.toHaveBeenCalled()
  })

  test("saves verified users after successful init", async () => {
    const persistence = createPersistence()
    const authService = createAuthService({ persistence })

    mockVerifySelf.mockResolvedValue(verifiedUser)

    await authService.init()

    expect(persistence.saveStoredUser).toHaveBeenCalledWith(verifiedUser)
  })

  test("clears stored user data after unauthenticated initial verification", async () => {
    const persistence = createPersistence()
    const authService = createAuthService({ persistence })

    mockVerifySelf.mockRejectedValue({ status: 401 })

    await authService.init()

    expect(persistence.clearStoredUser).toHaveBeenCalledTimes(1)
    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
  })

  test("keeps a recoverable guest on startup 401 and reuses that identity", async () => {
    const persistence = createStatefulPersistence(guestUser)
    const authService = createAuthService({ persistence })
    mockVerifySelf.mockRejectedValueOnce({ status: 401 })

    await authService.init()

    expect(get(authService.sessionState)).toBe("loggedOut")
    expect(get(authService.currentUser)).toBeUndefined()
    expect(persistence.loadStoredUser()).toEqual(guestUser)
    expect(mockVerifySelf).toHaveBeenCalledTimes(1)
    expect(mockPostAuth).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()

    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: guestUser.name,
      email: guestUser.email,
    })

    expect(mockPostAuth).toHaveBeenCalledWith(guestUser.id, guestUser.challenge)
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.currentUser)).toEqual(guestUser)
    expect(persistence.loadStoredUser()).toEqual(guestUser)
  })

  test.each([verifiedUser, { ...guestUser, challenge: undefined }])(
    "clears a cached profile without a usable guest pair on startup 401",
    async stored => {
      const persistence = createStatefulPersistence(stored)
      mockVerifySelf.mockRejectedValueOnce({ status: 401 })

      await createAuthService({ persistence }).init()

      expect(persistence.loadStoredUser()).toBeUndefined()
    }
  )

  test("preserves the record on a startup service failure", async () => {
    const persistence = createStatefulPersistence(guestUser)
    const authService = createAuthService({ persistence })
    mockVerifySelf.mockRejectedValueOnce({ status: 503 })

    await authService.init()

    expect(get(authService.sessionState)).toBe("error")
    expect(get(authService.currentUser)).toBeUndefined()
    expect(persistence.loadStoredUser()).toEqual(guestUser)
    expect(mockPostAuth).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
  })

  test("does not publish or save a mismatched recovered self profile", async () => {
    const persistence = createStatefulPersistence(guestUser)
    const authService = await bootstrapLoggedOut(persistence)
    const { requestId } = authService.requestAuth("comment-submit")
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(verifiedUser)

    await authService.loginGuest({
      requestId,
      displayName: guestUser.name,
      email: guestUser.email,
      storedGuest: guestUser,
    })

    expect(get(authService.currentUser)).toBeUndefined()
    expect(get(authService.authOutcome)).toMatchObject({
      status: "remoteError",
      requestId,
    })
    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
    expect(persistence.loadStoredUser()).toEqual(guestUser)
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
  })

  test("keeps the saved guest and ends the draft after a rejected name edit", async () => {
    const persistence = createStatefulPersistence(guestUser)
    const authService = await bootstrapLoggedOut(persistence)
    const { requestId } = authService.requestAuth("comment-submit")
    const error = { status: 400, body: "Please choose another display name." }
    const displayName = "Ari Willow Beaconhurst"
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockUpdateUser.mockRejectedValueOnce(error)

    await authService.loginGuest({
      requestId,
      displayName,
      email: guestUser.email,
    })

    expect(mockUpdateUser).toHaveBeenCalledWith({
      id: guestUser.id,
      name: displayName,
    })
    expect(get(authService.authOutcome)).toEqual({
      status: "remoteError",
      requestId,
      error,
    })
    expect(persistence.loadStoredGuestIdentity()).toEqual(guestUser)
    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(mockVerifySelf).not.toHaveBeenCalled()
  })

  test("keeps a rejected pair until a replacement is verified", async () => {
    const persistence = createStatefulPersistence(guestUser)
    const authService = await bootstrapLoggedOut(persistence)
    const replacement = {
      ...guestUser,
      id: "guest-cd456-def34",
      challenge: "n2C",
    }
    mockPostAuth.mockRejectedValue({ status: 401, body: "Bad credentials" })
    mockCreateGuestSession.mockRejectedValueOnce({ status: 503 })
    const payload = { displayName: guestUser.name, email: guestUser.email }

    await authService.loginGuest(payload)

    expect(persistence.loadStoredUser()).toEqual(guestUser)
    expect(get(authService.currentUser)).toBeUndefined()
    expect(mockCreateGuestSession).toHaveBeenCalledTimes(1)

    mockCreateGuestSession.mockResolvedValue({
      ...validGuestSessionResponse,
      body: { id: replacement.id },
    })
    mockVerifySelf.mockResolvedValue(replacement)

    await authService.loginGuest(payload)

    expect(mockCreateGuestSession).toHaveBeenCalledTimes(2)
    expect(persistence.loadStoredUser()).toEqual(replacement)
    expect(get(authService.currentUser)).toEqual(replacement)
  })

  test("keeps the saved guest on a temporary authentication failure", async () => {
    const persistence = createStatefulPersistence(guestUser)
    const authService = await bootstrapLoggedOut(persistence)
    mockPostAuth.mockRejectedValue({ status: 503 })

    await authService.loginGuest({
      displayName: guestUser.name,
      email: guestUser.email,
    })

    expect(persistence.loadStoredUser()).toEqual(guestUser)
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(get(authService.currentUser)).toBeUndefined()
  })

  test.each([false, true])(
    "changes the guest record only on successful account switching (%s)",
    async succeeds => {
      const persistence = createStatefulPersistence(guestUser)
      const authService = await bootstrapLoggedOut(persistence)
      mockPostAuth.mockResolvedValue(validAuthResponse)
      if (succeeds) mockVerifySelf.mockResolvedValue(verifiedUser)
      else mockVerifySelf.mockRejectedValue({ status: 503 })

      await authService.login({
        userId: verifiedUser.id,
        password: "example-password",
      })

      expect(persistence.loadStoredUser()).toEqual(
        succeeds ? verifiedUser : guestUser
      )
    }
  )

  test.each([false, true])(
    "forgets the guest only on successful logout (%s)",
    async succeeds => {
      const persistence = createStatefulPersistence(guestUser)
      const authService = createAuthService({
        initialUser: guestUser,
        persistence,
      })
      await authService.init()
      if (succeeds) mockDeleteAuth.mockResolvedValue(validLogoutResponse)
      else mockDeleteAuth.mockRejectedValue({ status: 503 })

      await authService.logout()

      expect(persistence.loadStoredUser()).toEqual(
        succeeds ? undefined : guestUser
      )
    }
  )

  test("saves verified users after successful login", async () => {
    const persistence = createPersistence()
    const authService = await bootstrapLoggedOut(persistence)

    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifySelf.mockResolvedValue(verifiedUser)

    await authService.login({ userId: "alice", password: "password123" })

    expect(persistence.saveStoredUser).toHaveBeenCalledWith(verifiedUser)
  })

  test("saves verified users after successful signup", async () => {
    const persistence = createPersistence()
    const authService = await bootstrapLoggedOut(persistence)

    mockCreateUser.mockResolvedValue(validSignupResponse)
    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifySelf.mockResolvedValue(verifiedUser)

    await authService.signup({
      userId: "alice",
      password: "password123",
      displayName: "Alice Example",
      email: "alice@example.com",
    })

    expect(persistence.saveStoredUser).toHaveBeenCalledWith(verifiedUser)
  })

  test("saves verified users after successful guest login", async () => {
    const persistence = createPersistence()
    const authService = await bootstrapLoggedOut(persistence)

    mockCreateGuestSession.mockResolvedValue(validGuestSessionResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: "Guest Example",
      email: "guest@example.com",
    })

    expect(persistence.saveStoredUser).toHaveBeenCalledWith(guestUser)
  })

  test("clears stored user data after successful logout", async () => {
    const persistence = createPersistence()
    const authService = createAuthService({
      initialUser: verifiedUser,
      persistence,
    })

    mockDeleteAuth.mockResolvedValue(validLogoutResponse)

    await authService.logout()

    expect(persistence.clearStoredUser).toHaveBeenCalledTimes(1)
  })

  test("does not save a new stored user after failed login", async () => {
    const persistence = createPersistence()
    const authService = await bootstrapLoggedOut(persistence)

    mockPostAuth.mockRejectedValue({
      status: 401,
      ok: false,
      statusText: "Unauthorized",
      body: "Bad credentials",
    })

    await authService.login({ userId: "alice", password: "wrong-password" })

    expect(persistence.saveStoredUser).not.toHaveBeenCalled()
  })

  test("uses persisted guest identity when guest command input omits storedGuest", async () => {
    const persistence = createPersistence({ storedGuest: persistedGuest })
    const authService = await bootstrapLoggedOut(persistence)

    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: "Guest Example",
      email: "guest@example.com",
    })

    expect(persistence.loadStoredGuestIdentity).toHaveBeenCalledTimes(1)
    expect(mockPostAuth).toHaveBeenCalledWith(
      guestUser.id,
      "stored-guest-challenge"
    )
  })

  test("prefers explicit storedGuest input over persisted guest identity", async () => {
    const persistence = createPersistence({ storedGuest: persistedGuest })
    const authService = await bootstrapLoggedOut(persistence)

    mockPostAuth.mockResolvedValue(validAuthResponse)
    mockVerifyUser.mockResolvedValue(validTokenClaimResponse)
    mockVerifySelf.mockResolvedValue(guestUser)

    await authService.loginGuest({
      displayName: "Explicit Guest",
      email: "explicit@example.com",
      storedGuest: explicitGuest,
    })

    expect(persistence.loadStoredGuestIdentity).not.toHaveBeenCalled()
    expect(mockPostAuth).toHaveBeenCalledWith(
      guestUser.id,
      "explicit-guest-challenge"
    )
  })
})
