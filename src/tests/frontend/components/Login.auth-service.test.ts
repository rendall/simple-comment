import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/svelte"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { Writable } from "svelte/store"
import { readable, writable } from "svelte/store"
import { beforeEach, describe, expect, test, vi } from "vitest"
import {
  createUser,
  createGuestSession,
  getOneUser,
  postAuth,
  updateUser,
  verifySelf,
  verifyUser,
} from "../../../apiClient"
import Login from "../../../components/Login.svelte"
import type {
  AuthRequestState,
  AuthService,
  AuthSessionState,
} from "../../../lib/auth-service"
import type { User } from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", () => ({
  createUser: vi.fn(),
  createGuestSession: vi.fn(),
  getOneUser: vi.fn(),
  postAuth: vi.fn(),
  updateUser: vi.fn(),
  verifySelf: vi.fn(),
  verifyUser: vi.fn(),
}))

vi.mock("../../../frontend-utilities", async importOriginal => {
  const actual =
    await importOriginal<typeof import("../../../frontend-utilities")>()

  return {
    ...actual,
    idIconDataUrl: vi.fn(
      () =>
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
    ),
  }
})

type AuthRuntimeSnapshot = {
  state: AuthSessionState
  nextEvents: string[]
  error?: unknown
}

type AuthServiceUnderTest = AuthService & {
  authRequest: Writable<AuthRequestState>
  authRuntimeSnapshot: Writable<AuthRuntimeSnapshot>
}

const mockVerifySelf = vi.mocked(verifySelf)
const mockPostAuth = vi.mocked(postAuth)
const mockCreateUser = vi.mocked(createUser)
const mockCreateGuestSession = vi.mocked(createGuestSession)
const mockGetOneUser = vi.mocked(getOneUser)
const mockUpdateUser = vi.mocked(updateUser)
const mockVerifyUser = vi.mocked(verifyUser)
const directAuthCommandNames = [
  "verifySelf",
  "verifyUser",
  "postAuth",
  "createUser",
  "createGuestSession",
  "updateUser",
  "deleteAuth",
] as const

const createAuthServiceStub = ({
  currentUser,
  snapshot = { state: "loggedOut", nextEvents: ["LOGIN", "SIGNUP", "GUEST"] },
}: {
  currentUser?: User
  snapshot?: AuthRuntimeSnapshot
} = {}): AuthServiceUnderTest => ({
  sessionState: readable(snapshot.state),
  currentUser: readable(currentUser),
  authRequest: writable({ status: "idle" }),
  authOutcome: readable({ status: "none" }),
  authRuntimeSnapshot: writable(snapshot),
  init: vi.fn().mockResolvedValue(undefined),
  requestAuth: vi.fn(() => ({ requestId: "request-1" })),
  clearAuthOutcome: vi.fn(),
  cancelAuthRequest: vi.fn(),
  reportLocalValidationError: vi.fn(),
  login: vi.fn().mockResolvedValue(undefined),
  signup: vi.fn().mockResolvedValue(undefined),
  loginGuest: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
  destroy: vi.fn(),
})

const renderLogin = ({
  authService = createAuthServiceStub(),
  currentUser,
}: {
  authService?: AuthServiceUnderTest
  currentUser?: User
} = {}) => {
  render(
    Login as never,
    {
      authService,
      currentUser,
    } as never
  )

  return { authService }
}

const submitForm = async (selector: string): Promise<void> => {
  const form = document.querySelector(selector)

  expect(form).toBeInTheDocument()
  await fireEvent.submit(form as HTMLFormElement)
}

const fillSignupDetails = async () => {
  await fireEvent.input(screen.getByLabelText("Display name"), {
    target: { value: "Alice Example" },
  })
  await fireEvent.input(screen.getByLabelText("Email"), {
    target: { value: "alice@example.com" },
  })
  await fireEvent.input(screen.getByLabelText("Password"), {
    target: { value: "secret" },
  })
  await fireEvent.input(screen.getByLabelText("Confirm password"), {
    target: { value: "secret" },
  })
}

describe("Login auth-service delegation", () => {
  beforeEach(() => {
    Element.prototype.animate =
      Element.prototype.animate ??
      vi.fn(() => ({ cancel: vi.fn(), finished: Promise.resolve() }) as never)
    mockVerifySelf.mockRejectedValue({ status: 401 })
    mockPostAuth.mockResolvedValue({ ok: true } as never)
    mockCreateUser.mockResolvedValue({ ok: true } as never)
    mockCreateGuestSession.mockResolvedValue({ ok: true } as never)
    mockGetOneUser.mockReset().mockRejectedValue({ status: 404 })
    mockUpdateUser.mockResolvedValue({ ok: true } as never)
    mockVerifyUser.mockResolvedValue({ ok: true } as never)
  })

  test("mounting and remounting Login does not initialize authentication", async () => {
    const authService = createAuthServiceStub()
    const { unmount } = render(Login as never, { authService } as never)

    await waitFor(() => {
      expect(
        document.querySelector("section.simple-comment-login")
      ).not.toHaveClass("is-loading")
    })
    expect(authService.init).not.toHaveBeenCalled()

    await unmount()
    renderLogin({ authService })

    await waitFor(() => {
      expect(
        document.querySelector("section.simple-comment-login")
      ).not.toHaveClass("is-loading")
    })
    expect(authService.init).not.toHaveBeenCalled()
    expect(mockVerifySelf).not.toHaveBeenCalled()
  })

  test("delegates valid login submissions to authService.login", async () => {
    const { authService } = renderLogin()

    await fireEvent.click(await screen.findByRole("button", { name: "Login" }))
    await fireEvent.input(screen.getByLabelText("User handle"), {
      target: { value: "alice-user" },
    })
    await fireEvent.input(screen.getByLabelText("Password"), {
      target: { value: "secret" },
    })
    await submitForm("#user-login-form")

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith({
        userId: "alice-user",
        password: "secret",
      })
    })
    expect(mockPostAuth).not.toHaveBeenCalled()
  })

  test.each([
    [
      503,
      { message: "private details" },
      "The comment service is temporarily unavailable.",
    ],
    [
      401,
      { message: "Bad credentials" },
      "The password you entered is incorrect.",
    ],
    [500, "private details", "Something went wrong with the comment service."],
    [
      400,
      "secret is too easily guessed",
      "This password is too easily guessed.",
    ],
  ] as const)(
    "shows safe authentication guidance for %s",
    async (status, body, expected) => {
      const { authService } = renderLogin()
      await fireEvent.click(
        await screen.findByRole("button", { name: "Login" })
      )
      await act(() =>
        authService.authRuntimeSnapshot.set({
          state: "error",
          nextEvents: ["LOGIN"],
          error: { status, body, statusText: "private details", ok: false },
        })
      )
      expect(document.querySelector("#status-display")).toHaveTextContent(
        expected
      )
      expect(document.body).not.toHaveTextContent(
        /private details|object Object|secret/
      )
    }
  )

  test("explains reserved owner signup and still lets the owner select Login", async () => {
    const { authService } = renderLogin()
    const ownerHandle = "site-owner"
    vi.mocked(authService.signup).mockImplementationOnce(async () => {
      authService.authRuntimeSnapshot.set({
        state: "error",
        nextEvents: ["LOGIN", "SIGNUP"],
        error: {
          status: 403,
          ok: false,
          statusText: "Forbidden",
          body: "Cannot modify root credentials",
        },
      })
    })

    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    await fillSignupDetails()
    await fireEvent.input(screen.getByLabelText("User handle"), {
      target: { value: ownerHandle },
    })
    await submitForm("#signup-form")

    expect(authService.signup).toHaveBeenCalledWith(
      expect.objectContaining({ userId: ownerHandle })
    )
    expect(
      await screen.findByText(
        "This user handle is reserved. If you already have an account, select Login instead. Otherwise, choose another handle."
      )
    ).toBeVisible()
    expect(authService.login).not.toHaveBeenCalled()

    await fireEvent.click(
      screen.getByRole("button", { name: "Switch to Login" })
    )
    expect(authService.login).not.toHaveBeenCalled()
    expect(screen.getByLabelText("User handle")).toHaveValue(ownerHandle)
    expect(screen.getByLabelText("Password")).toHaveValue("secret")
    await submitForm("#user-login-form")
    expect(authService.login).toHaveBeenCalledExactlyOnceWith({
      userId: ownerHandle,
      password: "secret",
    })
  })

  test("clears signup recovery when the handle changes or another error arrives", async () => {
    const { authService } = renderLogin()
    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    const handle = screen.getByLabelText("User handle")
    await fireEvent.input(handle, { target: { value: "alice-user" } })
    const reject = (status: number, body: string) =>
      act(() =>
        authService.authRuntimeSnapshot.set({
          state: "error",
          nextEvents: ["LOGIN", "SIGNUP"],
          error: { status, body, ok: false },
        })
      )
    const recovery = () =>
      screen.queryByRole("button", { name: "Switch to Login" })

    await reject(409, "UserId 'alice-user' exists")
    expect(recovery()).toBeVisible()
    expect(screen.queryByText(/UserId .* exists/)).not.toBeInTheDocument()
    await fireEvent.input(handle, { target: { value: "another-user" } })
    expect(recovery()).not.toBeInTheDocument()
    await reject(409, "UserId 'another-user' exists")
    expect(recovery()).toBeVisible()
    await reject(403, "Forbidden")
    expect(recovery()).not.toBeInTheDocument()
  })

  test("submits a manual underscore handle without draft attribution", async () => {
    const { authService } = renderLogin()

    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    await fillSignupDetails()
    await fireEvent.input(screen.getByLabelText("User handle"), {
      target: { value: "alice_user" },
    })
    await submitForm("#signup-form")

    await waitFor(() => {
      expect(authService.signup).toHaveBeenCalledExactlyOnceWith({
        userId: "alice_user",
        password: "secret",
        displayName: "Alice Example",
        email: "alice@example.com",
      })
    })
    expect(mockCreateUser).not.toHaveBeenCalled()
  })

  test("binds invalid signup and corrected retry to their own drafts", async () => {
    const { authService } = renderLogin()
    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    await fillSignupDetails()
    const handle = screen.getByLabelText("User handle")
    const error =
      "'abcd' has only 4 characters, but it must be at least 5 characters long."
    await fireEvent.input(handle, { target: { value: "abcd" } })
    expect(handle.closest(".input-field")).toHaveTextContent(error)

    authService.authRequest.set({
      status: "pending",
      reason: "comment-submit",
      requestId: "invalid-draft",
    })
    await waitFor(() => {
      expect(authService.reportLocalValidationError).toHaveBeenCalledWith({
        message: error,
        requestId: "invalid-draft",
      })
    })
    expect(authService.signup).not.toHaveBeenCalled()

    authService.authRequest.set({ status: "idle" })
    await fireEvent.input(handle, { target: { value: "alice_user" } })
    authService.authRequest.set({
      status: "pending",
      reason: "comment-submit",
      requestId: "corrected-draft",
    })
    await waitFor(() => {
      expect(authService.signup).toHaveBeenCalledExactlyOnceWith({
        userId: "alice_user",
        password: "secret",
        displayName: "Alice Example",
        email: "alice@example.com",
        requestId: "corrected-draft",
      })
    })
    expect(authService.reportLocalValidationError).toHaveBeenCalledTimes(1)
  })

  test.each([
    ["abcd", /at least 5 characters/],
    ["guest-aa123-abc12", /reserved for guest accounts/],
  ])(
    "explains an invalid signup handle before submission (%s)",
    async (handle, error) => {
      const { authService } = renderLogin()

      await fireEvent.click(
        await screen.findByRole("button", { name: "Signup" })
      )
      expect(screen.getByText(/5–36 characters.*underscores/)).toBeVisible()

      await fillSignupDetails()
      await fireEvent.input(screen.getByLabelText("User handle"), {
        target: { value: handle },
      })
      expect(await screen.findByText(error)).toBeVisible()
      await submitForm("#signup-form")

      expect(mockGetOneUser).not.toHaveBeenCalledWith(handle)
      expect(authService.signup).not.toHaveBeenCalled()
    }
  )

  test("validates the handle suggested on signup tab entry and after a name edit", async () => {
    renderLogin()
    await fireEvent.input(screen.getByLabelText("Display Name"), {
      target: { value: "Alice Example" },
    })
    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))

    expect(screen.getByLabelText("User handle")).toHaveValue("alice-example")
    await waitFor(() =>
      expect(mockGetOneUser).toHaveBeenCalledWith("alice-example")
    )

    await fireEvent.input(screen.getByLabelText("Display name"), {
      target: { value: "Abcd" },
    })
    expect(screen.getByLabelText("User handle")).toHaveValue("abcd")
    expect(screen.getByText(/at least 5 characters/)).toBeVisible()
    expect(mockGetOneUser).not.toHaveBeenCalledWith("abcd")
  })

  test("keeps the current handle error when an older availability request finishes", async () => {
    let rejectAvailability!: (reason: unknown) => void
    mockGetOneUser.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectAvailability = reject
        })
    )
    renderLogin()
    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    const handle = screen.getByLabelText("User handle")
    await fireEvent.input(handle, { target: { value: "alice-example" } })
    await waitFor(() =>
      expect(mockGetOneUser).toHaveBeenCalledWith("alice-example")
    )

    await fireEvent.input(handle, { target: { value: "abcd" } })
    await act(() => rejectAvailability({ status: 404 }))

    expect(screen.getByText(/at least 5 characters/)).toBeVisible()
    expect(
      screen.queryByText("This handle is available.")
    ).not.toBeInTheDocument()
  })

  test("a late signup availability check cannot mark the Login handle invalid", async () => {
    let finishAvailability!: () => void
    mockGetOneUser.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finishAvailability = () => resolve({ ok: true } as never)
        })
    )
    renderLogin()
    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    await fireEvent.input(screen.getByLabelText("User handle"), {
      target: { value: "alice-example" },
    })
    await waitFor(() =>
      expect(mockGetOneUser).toHaveBeenCalledWith("alice-example")
    )
    await fireEvent.click(screen.getByRole("button", { name: "Login" }))
    await act(() => finishAvailability())
    expect(
      screen.getByLabelText("User handle").closest(".input-field")
    ).not.toHaveClass("is-error")
  })

  test("preserves manual handle edits and submits a corrected underscore handle", async () => {
    const { authService } = renderLogin()
    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    await fillSignupDetails()
    const handle = screen.getByLabelText("User handle")

    await fireEvent.input(handle, { target: { value: "A B_cd" } })
    expect(handle).toHaveValue("A B_cd")
    expect(screen.getByText(/only lower-case letters/)).toBeVisible()
    await submitForm("#signup-form")
    expect(authService.signup).not.toHaveBeenCalled()

    await fireEvent.input(handle, { target: { value: "ab" } })
    await fireEvent.input(screen.getByLabelText("Display name"), {
      target: { value: "Alice Changed" },
    })
    expect(handle).toHaveValue("ab")
    expect(handle.closest(".input-field")).toHaveTextContent(
      "at least 5 characters"
    )

    await fireEvent.input(handle, { target: { value: "a1_b-" } })
    await submitForm("#signup-form")
    expect(authService.signup).toHaveBeenCalledExactlyOnceWith({
      userId: "a1_b-",
      password: "secret",
      displayName: "Alice Changed",
      email: "alice@example.com",
    })
  })

  test("delegates new guest submissions to authService.loginGuest", async () => {
    const { authService } = renderLogin()

    await fireEvent.input(await screen.findByLabelText("Display Name"), {
      target: { value: "Guest Example" },
    })
    await fireEvent.input(screen.getByLabelText("Email"), {
      target: { value: "guest@example.com" },
    })
    await submitForm("#guest-login-form")

    await waitFor(() => {
      expect(authService.loginGuest).toHaveBeenCalledWith({
        displayName: "Guest Example",
        email: "guest@example.com",
      })
    })
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
  })

  test.each(["signup", "guest"] as const)(
    "shows the server's display-name error and lets the visitor retry %s",
    async flow => {
      const { authService } = renderLogin()
      if (flow === "signup") {
        await fireEvent.click(
          await screen.findByRole("button", { name: "Signup" })
        )
        await fillSignupDetails()
      } else {
        await fireEvent.input(await screen.findByLabelText("Email"), {
          target: { value: "guest@example.com" },
        })
      }
      const input = screen.getByLabelText(
        flow === "signup" ? "Display name" : "Display Name"
      )
      const form = flow === "signup" ? "#signup-form" : "#guest-login-form"
      const command =
        flow === "signup" ? authService.signup : authService.loginGuest
      vi.mocked(command).mockImplementationOnce(async () => {
        authService.authRuntimeSnapshot.set({
          state: "error",
          nextEvents: ["SIGNUP", "GUEST"],
          error: {
            status: 400,
            ok: false,
            statusText: "Bad Request",
            body: "Please choose another display name.",
          },
        })
      })

      await fireEvent.input(input, {
        target: { value: "Ari Willow Beaconhurst" },
      })
      await submitForm(form)
      expect(
        await screen.findByText(/Please choose another display name\./)
      ).toBeVisible()

      await fireEvent.input(input, { target: { value: "Ari Example" } })
      await submitForm(form)
      expect(command).toHaveBeenCalledTimes(2)
      expect(command).toHaveBeenLastCalledWith(
        expect.objectContaining({ displayName: "Ari Example" })
      )
    }
  )

  test("submits selected auth form when authService has a pending auth request", async () => {
    const { authService } = renderLogin()

    await fireEvent.input(await screen.findByLabelText("Display Name"), {
      target: { value: "Guest Example" },
    })
    await fireEvent.input(screen.getByLabelText("Email"), {
      target: { value: "guest@example.com" },
    })

    authService.authRequest.set({
      status: "pending",
      reason: "comment-submit",
      requestId: "request-1",
    })

    await waitFor(() => {
      expect(authService.loginGuest).toHaveBeenCalledWith({
        displayName: "Guest Example",
        email: "guest@example.com",
        requestId: "request-1",
      })
    })
    expect(authService.reportLocalValidationError).not.toHaveBeenCalled()
  })

  test("reports local validation failures for pending auth requests", async () => {
    const { authService } = renderLogin()

    authService.authRequest.set({
      status: "pending",
      reason: "comment-submit",
      requestId: "request-1",
    })

    await waitFor(() => {
      expect(authService.reportLocalValidationError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("Display name is required."),
          requestId: "request-1",
        })
      )
    })
    expect(authService.loginGuest).not.toHaveBeenCalled()
  })

  test("omits stored guest identity from guest submissions", async () => {
    const storedGuest = {
      id: "guest-ab123-abc12",
      challenge: "stored-challenge",
      name: "Stored Guest",
      email: "stored@example.com",
    }
    localStorage.setItem("simple_comment_user", JSON.stringify(storedGuest))
    const { authService } = renderLogin()

    await fireEvent.input(await screen.findByLabelText("Display Name"), {
      target: { value: "Updated Guest" },
    })
    await fireEvent.input(screen.getByLabelText("Email"), {
      target: { value: "updated@example.com" },
    })
    await submitForm("#guest-login-form")

    await waitFor(() => {
      expect(authService.loginGuest).toHaveBeenCalledWith({
        displayName: "Updated Guest",
        email: "updated@example.com",
      })
    })
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
  })

  test("keeps login validation local before authService.login", async () => {
    const { authService } = renderLogin()

    await fireEvent.click(await screen.findByRole("button", { name: "Login" }))
    await submitForm("#user-login-form")

    expect(await screen.findByText("User handle is required.")).toBeVisible()
    expect(screen.getByText("Password is required.")).toBeVisible()
    expect(authService.login).not.toHaveBeenCalled()
  })

  test("keeps signup validation local before authService.signup", async () => {
    const { authService } = renderLogin()

    await fireEvent.click(await screen.findByRole("button", { name: "Signup" }))
    await submitForm("#signup-form")

    const displayNameErrors = await screen.findAllByText(
      /Display name is required/
    )

    expect(displayNameErrors[0]).toBeVisible()
    expect(authService.signup).not.toHaveBeenCalled()
  })

  test("keeps guest validation local before authService.loginGuest", async () => {
    const { authService } = renderLogin()

    await submitForm("#guest-login-form")

    const displayNameErrors = await screen.findAllByText(
      /Display name is required/
    )

    expect(displayNameErrors[0]).toBeVisible()
    expect(authService.loginGuest).not.toHaveBeenCalled()
  })

  test("does not call direct auth API commands from Login.svelte", () => {
    const loginSource = readFileSync(
      resolve(process.cwd(), "src/components/Login.svelte"),
      "utf8"
    )

    directAuthCommandNames.forEach(commandName => {
      expect(loginSource).not.toMatch(new RegExp(`\\b${commandName}\\s*\\(`))
    })
  })

  test("does not import or handle legacy auth relay stores", () => {
    const loginSource = readFileSync(
      resolve(process.cwd(), "src/components/Login.svelte"),
      "utf8"
    )

    expect(loginSource).not.toMatch(/\bdispatchableStore\b/)
    expect(loginSource).not.toMatch(/\bloginStateStore\b/)
    expect(loginSource).not.toMatch(/\bloginIntent\b/)
    expect(loginSource).not.toMatch(/\blogoutIntent\b/)
  })
})
