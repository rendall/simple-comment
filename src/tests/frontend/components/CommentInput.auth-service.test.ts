import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { Writable } from "svelte/store"
import { get, readable, writable } from "svelte/store"
import { beforeEach, describe, expect, test, vi } from "vitest"
import {
  createGuestSession,
  createUser,
  getOneDiscussion,
  getOneUser,
  postAuth,
  postComment,
  verifySelf,
} from "../../../apiClient"
import SimpleComment from "../../../components/SimpleComment.svelte"
import CommentInput from "../../../components/CommentInput.svelte"
import { createAuthService } from "../../../lib/auth-service"
import type {
  AuthOutcomeState,
  AuthRequestState,
  AuthRuntimeSnapshot,
  AuthService,
  AuthSessionState,
} from "../../../lib/auth-service"
import type {
  Comment,
  ServerResponse,
  User,
} from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", () => ({
  createUser: vi.fn(),
  deleteAuth: vi.fn(),
  createGuestSession: vi.fn(),
  getOneDiscussion: vi.fn(),
  getOneUser: vi.fn(),
  postAuth: vi.fn(),
  postComment: vi.fn(),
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

type AuthServiceStub = AuthService & {
  authOutcomeStore: Writable<AuthOutcomeState>
  authRequestStore: Writable<AuthRequestState>
}

const mockPostComment = vi.mocked(postComment)
const mockGetOneUser = vi.mocked(getOneUser)

const defaultUser: User = {
  id: "alice-user",
  name: "Alice Example",
  email: "alice@example.com",
}

const postedComment: Comment = {
  id: "comment-1",
  parentId: "topic-1",
  text: "Hello from the tests",
  userId: "alice-user",
  user: defaultUser,
  dateCreated: new Date("2026-01-01T00:00:00.000Z"),
}

const validPostCommentResponse: ServerResponse<Comment> = {
  status: 201,
  ok: true,
  statusText: "Created",
  body: postedComment,
}

const createAuthServiceStub = (): AuthServiceStub => {
  const authOutcomeStore = writable<AuthOutcomeState>({ status: "none" })
  const authRequestStore = writable<AuthRequestState>({ status: "idle" })

  return {
    sessionState: readable<AuthSessionState>("loggedOut"),
    currentUser: readable(undefined),
    authRequest: { subscribe: authRequestStore.subscribe },
    authOutcome: { subscribe: authOutcomeStore.subscribe },
    authRuntimeSnapshot: readable<AuthRuntimeSnapshot>({
      state: "loggedOut",
      nextEvents: ["LOGIN", "SIGNUP", "GUEST"],
    }),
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
    authOutcomeStore,
    authRequestStore,
  }
}

const renderCommentInput = ({
  authService = createAuthServiceStub(),
  currentUser,
  commentId = "topic-1",
}: {
  authService?: AuthServiceStub
  currentUser?: User
  commentId?: string
} = {}) => {
  const { rerender } = render(
    CommentInput as never,
    {
      authService,
      commentId,
      currentUser,
    } as never
  )

  return { authService, rerender }
}

const submitComment = async (text = "Hello from the tests") => {
  await fireEvent.input(screen.getByPlaceholderText("Your comment"), {
    target: { value: text },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Add comment" }))
}

describe("CommentInput auth-service delegation", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    globalThis.ResizeObserver = class ResizeObserver {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    } as never

    Element.prototype.animate =
      Element.prototype.animate ??
      vi.fn(() => ({ cancel: vi.fn(), finished: Promise.resolve() }) as never)
    mockGetOneUser.mockResolvedValue({ ok: true, body: defaultUser } as never)
    mockPostComment.mockResolvedValue(validPostCommentResponse)
  })

  test.each(["top-level", "inline"])(
    "carries a submitted %s guest post through the widget’s identity change",
    async kind => {
      const guest = {
        ...defaultUser,
        id: "guest-ab123-abc12",
        challenge: "test-only",
      }
      const topic = {
        id: "topic-1",
        discussionId: "/test/",
        title: "Test",
        isLocked: false,
        dateCreated: new Date(),
        replies: [{ ...postedComment, id: "parent", text: "A question" }],
      }
      vi.mocked(getOneDiscussion).mockResolvedValue({
        ...validPostCommentResponse,
        body: topic,
      })
      vi.mocked(verifySelf)
        .mockRejectedValueOnce({ status: 401 })
        .mockResolvedValueOnce(guest)
      vi.mocked(createGuestSession).mockResolvedValueOnce({
        ...validPostCommentResponse,
        body: { id: guest.id },
      })
      mockPostComment.mockClear()
      render(SimpleComment, {
        discussionId: topic.discussionId,
        title: topic.title,
      })
      await screen.findByText("A question")
      if (kind === "inline")
        await fireEvent.click(screen.getByRole("button", { name: "Reply" }))
      await fireEvent.input(await screen.findByLabelText("Display Name"), {
        target: { value: guest.name },
      })
      await fireEvent.input(screen.getByLabelText("Email"), {
        target: { value: guest.email },
      })
      const input = screen.getByPlaceholderText(
        kind === "inline" ? "Your reply" : "Your comment"
      )
      await fireEvent.input(input, { target: { value: postedComment.text } })
      await fireEvent.submit(input.closest("form")!)
      await waitFor(() =>
        expect(mockPostComment).toHaveBeenCalledExactlyOnceWith(
          kind === "inline" ? "parent" : topic.id,
          postedComment.text
        )
      )
      await waitFor(() =>
        expect(screen.getByPlaceholderText("Your comment")).toHaveValue("")
      )
      localStorage.removeItem("simple_comment_user")
    }
  )

  test.each([
    ["Login", "Log in"],
    ["Signup", "Sign up"],
    ["Guest", "Continue as guest"],
  ])(
    "%s after a denied read authenticates without posting an existing draft",
    async (tab, action) => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      const user =
        tab === "Guest"
          ? { ...defaultUser, id: "guest-ab123-abc12", challenge: "test-only" }
          : defaultUser
      const root = {
        id: postedComment.parentId!,
        discussionId: "/private/",
        title: "Private",
        isLocked: false,
        dateCreated: new Date(),
      }
      const read = Promise.withResolvers<ServerResponse<typeof root>>()
      vi.mocked(getOneDiscussion)
        .mockRejectedValueOnce({ status: 401 })
        .mockReturnValueOnce(read.promise)
      vi.mocked(verifySelf)
        .mockRejectedValueOnce({ status: 401 })
        .mockResolvedValueOnce(user)
      vi.mocked(createGuestSession).mockResolvedValueOnce({
        ...validPostCommentResponse,
        body: { id: user.id },
      })
      vi.mocked(postAuth).mockResolvedValueOnce({ ok: true } as never)
      vi.mocked(createUser).mockResolvedValueOnce({ ok: true } as never)
      mockGetOneUser.mockRejectedValueOnce({ status: 404 })

      render(SimpleComment, {
        discussionId: root.discussionId,
        title: root.title,
      })
      await screen.findByRole("alert")
      const draft = screen.getByPlaceholderText("Your comment")
      await fireEvent.input(draft, { target: { value: postedComment.text } })
      await fireEvent.click(await screen.findByRole("button", { name: tab }))
      const fill = (label: string, value: string) =>
        fireEvent.input(screen.getByLabelText(label), { target: { value } })
      if (tab !== "Login") {
        await fill(
          tab === "Guest" ? "Display Name" : "Display name",
          user.name!
        )
        await fill("Email", user.email!)
      }
      if (tab !== "Guest") {
        await fill("User handle", user.id)
        await fill("Password", "secret")
        if (tab === "Signup") await fill("Confirm password", "secret")
      }
      const authenticate = screen.getByRole("button", { name: action })
      expect(authenticate).toBeEnabled()
      await fireEvent.click(authenticate)
      await waitFor(() => expect(getOneDiscussion).toHaveBeenCalledTimes(2))
      expect(getOneDiscussion).toHaveBeenLastCalledWith(root.discussionId)
      expect(createUser).toHaveBeenCalledTimes(tab === "Signup" ? 1 : 0)
      expect(createGuestSession).toHaveBeenCalledTimes(tab === "Guest" ? 1 : 0)
      expect(postAuth).toHaveBeenCalledTimes(tab === "Guest" ? 0 : 1)
      const post = screen.getByRole("button", { name: "Add comment" })
      expect(post).toBeDisabled()
      await fireEvent.submit(draft.closest("form")!)
      expect(mockPostComment).not.toHaveBeenCalled()
      read.resolve({ ...validPostCommentResponse, status: 200, body: root })
      await waitFor(() => expect(post).toBeEnabled())
      expect(draft).toHaveValue(postedComment.text)
      expect(mockPostComment).not.toHaveBeenCalled()
      await fireEvent.click(post)
      expect(mockPostComment).toHaveBeenCalledExactlyOnceWith(
        root.id,
        postedComment.text
      )
      await waitFor(() => expect(draft).toHaveValue(""))
    }
  )

  test("a root arriving during sign-in cannot turn login into a post", async () => {
    const { authService, rerender } = renderCommentInput({ commentId: "" })
    const draft = screen.getByPlaceholderText("Your comment")
    await fireEvent.input(draft, { target: { value: postedComment.text } })
    await fireEvent.click(await screen.findByRole("button", { name: "Login" }))
    await fireEvent.click(screen.getByRole("button", { name: "Log in" }))
    expect(authService.requestAuth).toHaveBeenCalledOnce()
    await rerender({ commentId: postedComment.parentId })
    authService.authOutcomeStore.set({
      status: "success",
      requestId: "request-1",
      user: defaultUser,
    })
    await rerender({ currentUser: defaultUser })
    expect(draft).toHaveValue(postedComment.text)
    expect(mockPostComment).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Add comment" })).toBeEnabled()
  })

  test("allows sign-in while the root is loading and waits for its ID to post", async () => {
    const { authService, rerender } = renderCommentInput({ commentId: "" })
    await fireEvent.click(await screen.findByRole("button", { name: "Login" }))
    await fireEvent.click(screen.getByRole("button", { name: "Log in" }))
    expect(authService.requestAuth).toHaveBeenCalledOnce()
    authService.authOutcomeStore.set({
      status: "success",
      requestId: "request-1",
      user: defaultUser,
    })
    await rerender({ currentUser: defaultUser })

    const draft = screen.getByPlaceholderText("Your comment")
    await fireEvent.input(draft, { target: { value: postedComment.text } })
    const submit = screen.getByRole("button", { name: "Add comment" })
    expect(submit).toBeDisabled()
    await fireEvent.submit(draft.closest("form")!)
    expect(mockPostComment).not.toHaveBeenCalled()

    await rerender({ commentId: postedComment.parentId })
    expect(submit).toBeEnabled()
    expect(draft).toHaveValue(postedComment.text)
    await fireEvent.click(submit)
    expect(mockPostComment).toHaveBeenCalledExactlyOnceWith(
      postedComment.parentId,
      postedComment.text
    )
    expect(authService.requestAuth).toHaveBeenCalledOnce()
  })

  test("requests auth through authService for unauthenticated comment submit", async () => {
    const { authService } = renderCommentInput()

    await submitComment()

    await waitFor(() => {
      expect(authService.requestAuth).toHaveBeenCalledWith("comment-submit")
    })
  })

  test("reports a busy draft and allows a deliberate retry", async () => {
    const { authService } = renderCommentInput()
    vi.mocked(authService.requestAuth).mockReturnValueOnce({
      rejection: "busy",
    })

    await submitComment()

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Authentication is already in progress."
    )
    expect(mockPostComment).not.toHaveBeenCalled()
    await submitComment()
    expect(authService.requestAuth).toHaveBeenCalledTimes(2)
  })

  test("does not process an abandoned auth request when switching reply forms", async () => {
    const authService = createAuthService()
    vi.mocked(verifySelf).mockRejectedValueOnce({ status: 401 })
    await authService.init()

    let finishGuestLogin!: () => void
    const guestLogin = new Promise<void>(resolve => {
      finishGuestLogin = resolve
    })
    const loginGuest = vi
      .spyOn(authService, "loginGuest")
      .mockReturnValue(guestLogin)
    const requestAuth = vi.spyOn(authService, "requestAuth")
    const reportLocalValidationError = vi.spyOn(
      authService,
      "reportLocalValidationError"
    )

    try {
      const { unmount } = render(
        CommentInput as never,
        {
          authService,
          commentId: "comment-a",
          currentUser: undefined,
        } as never
      )
      await fireEvent.input(await screen.findByLabelText("Display Name"), {
        target: { value: "Guest Example" },
      })
      await fireEvent.input(screen.getByLabelText("Email"), {
        target: { value: "guest@example.com" },
      })
      await submitComment()

      expect(loginGuest).toHaveBeenCalledTimes(1)
      const { requestId } = requestAuth.mock.results[0].value
      expect(get(authService.authRequest)).toEqual({
        status: "pending",
        reason: "comment-submit",
        requestId,
      })
      expect(reportLocalValidationError).not.toHaveBeenCalled()

      // Opening another reply replaces the input but keeps the same auth service.
      await unmount()
      render(
        CommentInput as never,
        {
          authService,
          commentId: "comment-b",
          currentUser: undefined,
        } as never
      )
      await screen.findByLabelText("Display Name")

      expect(reportLocalValidationError).not.toHaveBeenCalled()
      expect(loginGuest).toHaveBeenCalledTimes(1)
      expect(mockPostComment).not.toHaveBeenCalled()
      expect(get(authService.authRequest)).toEqual({ status: "idle" })
      expect(get(authService.authOutcome)).toEqual({
        status: "cancelled",
        requestId,
      })
    } finally {
      finishGuestLogin()
      authService.destroy()
    }
  })

  test("continues posting after matching auth success outcome", async () => {
    const { authService } = renderCommentInput()

    await submitComment()
    await waitFor(() => {
      expect(authService.requestAuth).toHaveBeenCalledWith("comment-submit")
    })

    authService.authOutcomeStore.set({
      status: "success",
      user: defaultUser,
      requestId: "request-1",
    })

    await waitFor(() => {
      expect(mockPostComment).toHaveBeenCalledWith(
        "topic-1",
        "Hello from the tests"
      )
    })
  })

  test("requests authentication again after a successful submission followed by logout", async () => {
    const { authService, rerender } = renderCommentInput()
    vi.mocked(authService.clearAuthOutcome).mockImplementation(() => {
      authService.authOutcomeStore.set({ status: "none" })
    })

    await submitComment()
    authService.authOutcomeStore.set({
      status: "success",
      user: defaultUser,
      requestId: "request-1",
    })

    await waitFor(() => {
      expect(mockPostComment).toHaveBeenCalledTimes(1)
      expect(screen.getByPlaceholderText("Your comment")).toHaveValue("")
    })

    // The authenticated user reaches this component, then logout clears it.
    await rerender({ currentUser: defaultUser })
    await rerender({ currentUser: undefined })
    await submitComment("Another comment after logout")

    await waitFor(() => {
      expect(authService.requestAuth).toHaveBeenCalledTimes(2)
    })
    expect(mockPostComment).toHaveBeenCalledTimes(1)
  })

  test("leaves processing state after matching auth failure outcome", async () => {
    const { authService } = renderCommentInput()

    await submitComment()
    await waitFor(() => {
      expect(authService.requestAuth).toHaveBeenCalledWith("comment-submit")
    })

    authService.authOutcomeStore.set({
      status: "remoteError",
      error: "Login error",
      requestId: "request-1",
    })

    await waitFor(() => {
      expect(document.querySelector("form.comment-form")).not.toHaveClass(
        "is-hidden"
      )
    })
  })

  test("leaves processing state when local validation fails before requestAuth returns", async () => {
    const authService = createAuthServiceStub()
    const requestId = "request-1"

    vi.mocked(authService.requestAuth).mockImplementation(() => {
      // Login can publish a validation error before the caller receives the ID.
      authService.authOutcomeStore.set({
        status: "localValidationError",
        message: "Email is invalid.",
        requestId,
      })
      return { requestId }
    })

    renderCommentInput({ authService })
    await submitComment()

    expect(authService.requestAuth).toHaveBeenCalledTimes(1)
    expect(authService.requestAuth).toHaveBeenCalledWith("comment-submit")
    expect(mockPostComment).not.toHaveBeenCalled()

    await waitFor(() => {
      expect(document.querySelector("form.comment-form")).not.toHaveClass(
        "is-hidden"
      )
    })
    expect(authService.clearAuthOutcome).toHaveBeenCalledWith(requestId)
  })

  test("preserves selected-tab dependent button copy", async () => {
    renderCommentInput()

    await fireEvent.click(await screen.findByRole("button", { name: "Login" }))

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument()
  })

  test("posts immediately for already authenticated users", async () => {
    const { authService } = renderCommentInput({ currentUser: defaultUser })

    await submitComment()

    await waitFor(() => {
      expect(mockPostComment).toHaveBeenCalledWith(
        "topic-1",
        "Hello from the tests"
      )
    })
    expect(authService.requestAuth).not.toHaveBeenCalled()
  })

  test("does not import legacy login relay stores", () => {
    const commentInputSource = readFileSync(
      resolve(process.cwd(), "src/components/CommentInput.svelte"),
      "utf8"
    )

    expect(commentInputSource).not.toMatch(/\bdispatchableStore\b/)
    expect(commentInputSource).not.toMatch(/\bloginStateStore\b/)
  })
})

describe("reply submission", () => {
  beforeEach(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    } as never
    mockPostComment.mockReset().mockResolvedValue(validPostCommentResponse)
  })

  test("keeps Cancel available and checks trimmed input without changing the saved text", async () => {
    const authService = createAuthServiceStub()
    render(
      CommentInput as never,
      {
        authService,
        currentUser: defaultUser,
        commentId: "parent",
        onCancel: vi.fn(),
      } as never
    )
    const field = screen.getByPlaceholderText("Your comment")
    const submit = screen.getByRole("button", { name: "Reply" })
    for (const value of ["", "  \n", "first draft", ""]) {
      await fireEvent.input(field, { target: { value } })
      expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled()
      if (value.trim()) expect(submit).toBeEnabled()
      else {
        expect(submit).toBeDisabled()
        await fireEvent.submit(field.closest("form")!)
      }
    }
    expect(mockPostComment).not.toHaveBeenCalled()
    await fireEvent.input(field, { target: { value: "  Hello  " } })
    await fireEvent.click(submit)
    expect(mockPostComment).toHaveBeenCalledExactlyOnceWith(
      "parent",
      "  Hello  "
    )
  })

  test.each([
    ["Login", "Log in"],
    ["Signup", "Sign up"],
  ])(
    "allows an empty reply to request %s without posting",
    async (tab, action) => {
      const authService = createAuthServiceStub()
      mockPostComment.mockClear()
      render(
        CommentInput as never,
        { authService, commentId: "parent", onCancel: vi.fn() } as never
      )
      await fireEvent.click(await screen.findByRole("button", { name: tab }))
      const submit = screen.getByRole("button", { name: action })
      expect(submit).toBeEnabled()
      await fireEvent.click(submit)
      expect(authService.requestAuth).toHaveBeenCalledOnce()
      authService.authOutcomeStore.set({
        requestId: "request-1",
        status: "success",
        user: defaultUser,
      })
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Reply" })).toBeDisabled()
      )
      expect(mockPostComment).not.toHaveBeenCalled()
    }
  )
})
