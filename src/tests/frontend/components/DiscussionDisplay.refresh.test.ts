import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { tick } from "svelte"
import { writable, type Writable } from "svelte/store"
import { beforeEach, expect, test, vi } from "vitest"
import { getOneDiscussion, postComment } from "../../../apiClient"
import SimpleComment from "../../../components/SimpleComment.svelte"
import * as auth from "../../../lib/auth-service"
import type {
  Comment,
  Discussion,
  ServerResponse,
  User,
} from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../apiClient")>()),
  getOneDiscussion: vi.fn(),
  postComment: vi.fn(),
}))

vi.mock("../../../frontend-utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: () => "data:image/png;base64,",
}))

const discussionId = "refresh-topic"
const dateCreated = new Date("2026-01-01T00:00:00Z")
const author: User = { id: "author", name: "Comment author" }
const original = {
  id: "existing-comment",
  parentId: discussionId,
  dateCreated,
  text: "Original comment text",
  isApproved: true,
  user: author,
}
const posted = {
  ...original,
  id: "new-comment",
  text: "Saved new comment",
  dateCreated: new Date("2026-01-01T00:01:00Z"),
}

const success = <T>(body: T, status = 200): ServerResponse<T> => ({
  ok: true,
  status,
  statusText: "Success",
  body,
})
const discussion = (...replies: Comment[]): ServerResponse<Discussion> =>
  success({
    id: discussionId,
    title: "Discussion refresh",
    isLocked: false,
    dateCreated,
    replies,
  })

const showDiscussion = async (initialUser?: User) => {
  const viewer = writable(initialUser)
  const authService = auth.createAuthService({ initialUser })
  vi.spyOn(auth, "createAuthService").mockReturnValueOnce({
    ...authService,
    currentUser: viewer,
    init: vi.fn().mockResolvedValue(undefined),
  })
  vi.mocked(getOneDiscussion).mockResolvedValueOnce(discussion(original))
  const widget = render(SimpleComment, {
    discussionId,
    title: "Discussion refresh",
    currentUser: initialUser,
  })
  await screen.findByText(original.text)
  return { viewer, widget }
}

const holdDiscussionRead = () => {
  const read = Promise.withResolvers<ServerResponse<Discussion>>()
  vi.mocked(getOneDiscussion).mockReturnValueOnce(read.promise)
  return read
}

const startSignInRefresh = async (viewer: Writable<User | undefined>) => {
  const read = holdDiscussionRead()
  viewer.set(author)
  await waitFor(() => expect(getOneDiscussion).toHaveBeenCalledTimes(2))
  return read
}

const submitPost = async () => {
  const write = Promise.withResolvers<ServerResponse<Comment>>()
  vi.mocked(postComment).mockReturnValueOnce(write.promise)
  await fireEvent.input(screen.getByPlaceholderText("Your comment"), {
    target: { value: posted.text },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Add comment" }))
  expect(postComment).toHaveBeenCalledWith(discussionId, posted.text)
  return write
}

beforeEach(() => {
  vi.resetAllMocks()
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.animate ??= vi.fn(
    () => ({ cancel: vi.fn(), finished: Promise.resolve() }) as never
  )
})

test("keeps one row when a read already contains the acknowledged POST", async () => {
  const { viewer } = await showDiscussion()
  const read = await startSignInRefresh(viewer)
  const write = await submitPost()
  read.resolve(discussion(original, posted))
  await screen.findByText(posted.text)

  write.resolve(success(posted, 201))
  await write.promise
  await tick()

  expect(screen.getAllByText(posted.text)).toHaveLength(1)
  expect(screen.getByPlaceholderText("Your comment")).toHaveValue("")
  expect(getOneDiscussion).toHaveBeenCalledTimes(2)
})
