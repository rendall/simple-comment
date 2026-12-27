import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { tick } from "svelte"
import { writable, type Writable } from "svelte/store"
import { beforeEach, expect, test, vi } from "vitest"
import { getOneDiscussion, postComment, putComment } from "../../../apiClient"
import SimpleComment from "../../../components/SimpleComment.svelte"
import DiscussionDisplay from "../../../components/DiscussionDisplay.svelte"
import * as frontendUtilities from "../../../frontend-utilities"
import * as auth from "../../../lib/auth-service"
import { pathnameDiscussion } from "../../mockData"
import type {
  Comment,
  Discussion,
  ServerResponse,
  ServerResponseError,
  ServerResponseSuccess,
  User,
} from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../apiClient")>()),
  getOneDiscussion: vi.fn(),
  postComment: vi.fn(),
  putComment: vi.fn(),
}))

vi.mock("../../../frontend-utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: () => "data:image/png;base64,",
}))

const discussionId = "refresh-topic"
const dateCreated = new Date()
const author: User = {
  id: "author",
  name: "Comment author",
  email: "author@example.test",
}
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
  dateCreated: new Date(dateCreated.valueOf() + 1000),
}
const edited = { ...original, text: "Saved comment edit" }

const success = <T>(body: T, status = 200): ServerResponseSuccess<T> => ({
  ok: true,
  status,
  statusText: "Success",
  body,
})
const unavailable = (body: string): ServerResponseError => ({
  ok: false,
  status: 503,
  statusText: "Service Unavailable",
  body,
})
const discussion = (...replies: Comment[]): ServerResponseSuccess<Discussion> =>
  success({
    id: discussionId,
    discussionId,
    title: "Discussion refresh",
    isLocked: false,
    dateCreated,
    replies,
  })

const showDiscussion = async (initialUser?: User, ...replies: Comment[]) => {
  const viewer = writable(initialUser)
  const authService = auth.createAuthService({ initialUser })
  vi.spyOn(auth, "createAuthService").mockReturnValueOnce({
    ...authService,
    currentUser: viewer,
    init: vi.fn().mockResolvedValue(undefined),
  })
  vi.mocked(getOneDiscussion).mockResolvedValueOnce(
    discussion(original, ...replies)
  )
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

const respond = async <T>(
  request: PromiseWithResolvers<ServerResponse<T>>,
  response: ServerResponse<T>
) => {
  request.resolve(response)
  await request.promise
  await tick()
}

const loadingIndicator = (container: HTMLElement) =>
  container.querySelector(".simple-comment-discussion > .skeleton-comment")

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

const submitEdit = async () => {
  const write = Promise.withResolvers<ServerResponse<Comment>>()
  vi.mocked(putComment).mockReturnValueOnce(write.promise)
  const row = within(screen.getByText(original.text).closest("article")!)
  await fireEvent.click(row.getByRole("button", { name: /more options/ }))
  await fireEvent.click(row.getByRole("button", { name: "Edit" }))
  await fireEvent.input(screen.getByPlaceholderText("Your edit"), {
    target: { value: edited.text },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Save changes" }))
  expect(putComment).toHaveBeenCalledWith(original.id, edited.text)
  return write
}

const successfulWrites = [
  {
    method: "POST",
    submit: submitPost,
    response: success(posted, 201),
    replies: [original, posted],
  },
  {
    method: "PUT",
    submit: submitEdit,
    response: success(edited),
    replies: [edited],
  },
]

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

const openDiscussion = (discussionId: string) =>
  render(DiscussionDisplay, {
    discussionId,
    authService: auth.createAuthService({ initialUser: author }),
    currentUser: author,
  })

test("waits for one discussion read, then posts to the root and replies to the saved comment", async () => {
  const { replies, ...root } = pathnameDiscussion
  const [comment, reply] = replies
  expect(comment.parentId).toBe(root.id)
  expect(reply.parentId).toBe(comment.id)
  expect(comment).not.toHaveProperty("discussionId")
  expect(reply).not.toHaveProperty("discussionId")

  const read = holdDiscussionRead()
  openDiscussion(root.discussionId)
  const draft = screen.getByPlaceholderText("Your comment")
  await fireEvent.input(draft, { target: { value: comment.text } })
  const submit = screen.getByRole("button", { name: "Add comment" })
  expect(submit).toBeDisabled()
  await fireEvent.click(submit)
  await fireEvent.submit(draft.closest("form")!)
  expect(postComment).not.toHaveBeenCalled()

  await respond(read, success(root))
  expect(draft).toHaveValue(comment.text)
  expect(submit).toBeEnabled()
  expect(postComment).not.toHaveBeenCalled()
  vi.mocked(postComment)
    .mockResolvedValueOnce(success(comment, 201))
    .mockResolvedValueOnce(success(reply, 201))
  await fireEvent.click(submit)
  await screen.findByText(comment.text)
  expect(postComment).toHaveBeenCalledExactlyOnceWith(root.id, comment.text)

  await fireEvent.click(screen.getByRole("button", { name: "Reply" }))
  const editor = screen.getByPlaceholderText("Your reply")
  await fireEvent.input(editor, { target: { value: reply.text } })
  await fireEvent.submit(editor.closest("form")!)
  await screen.findByText(reply.text)
  expect(postComment).toHaveBeenCalledTimes(2)
  expect(postComment).toHaveBeenLastCalledWith(comment.id, reply.text)
  expect(getOneDiscussion).toHaveBeenCalledExactlyOnceWith(root.discussionId)
})

test("a public name equal to a comment ID never opens that reply editor by itself", async () => {
  const response = discussion(original)
  response.body.discussionId = original.id
  vi.mocked(getOneDiscussion).mockResolvedValueOnce(response)
  openDiscussion(original.id)
  await screen.findByText(original.text)
  expect(screen.getByPlaceholderText("Your comment")).toBeVisible()
  expect(screen.queryByPlaceholderText("Your reply")).toBeNull()
  await fireEvent.click(screen.getByRole("button", { name: "Reply" }))
  expect(screen.getByPlaceholderText("Your reply")).toBeVisible()
  expect(screen.queryByPlaceholderText("Your comment")).toBeNull()
  await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
  expect(screen.queryByPlaceholderText("Your reply")).toBeNull()
  expect(screen.getByPlaceholderText("Your comment")).toBeVisible()
})

test("keeps one row when a read already contains the acknowledged POST", async () => {
  const { viewer } = await showDiscussion()
  const read = await startSignInRefresh(viewer)
  const write = await submitPost()
  read.resolve(discussion(original, posted))
  await screen.findByText(posted.text)

  await respond(write, success(posted, 201))

  expect(screen.getAllByText(posted.text)).toHaveLength(1)
  expect(screen.getByPlaceholderText("Your comment")).toHaveValue("")
  expect(getOneDiscussion).toHaveBeenCalledTimes(2)
})

test.each(successfulWrites)(
  "$method stays visible after an older discussion read resolves",
  async ({ submit, response, replies }) => {
    const { viewer, widget } = await showDiscussion()
    const olderRead = await startSignInRefresh(viewer)
    const replacement = holdDiscussionRead()
    await respond(await submit(), response)
    const savedText = response.body.text
    expect(await screen.findByText(savedText)).toBeInTheDocument()

    await respond(olderRead, discussion(original))
    expect(screen.getByText(savedText)).toBeInTheDocument()
    expect(getOneDiscussion).toHaveBeenCalledTimes(3)
    expect(loadingIndicator(widget.container)).toBeInTheDocument()

    await respond(replacement, discussion(...replies))
    expect(screen.getByText(savedText)).toBeInTheDocument()
    expect(loadingIndicator(widget.container)).not.toBeInTheDocument()
    expect(getOneDiscussion).toHaveBeenCalledTimes(3)
  }
)

test("a second confirmed write supersedes the first replacement read", async () => {
  const { viewer, widget } = await showDiscussion()
  const olderRead = await startSignInRefresh(viewer)
  const firstReplacement = holdDiscussionRead()
  await respond(await submitPost(), success(posted, 201))
  expect(screen.getByText(posted.text)).toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(3)

  const secondReplacement = holdDiscussionRead()
  await respond(await submitEdit(), success(edited))
  expect(screen.getByText(posted.text)).toBeInTheDocument()
  expect(screen.getByText(edited.text)).toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(4)

  await respond(firstReplacement, discussion(original, posted))
  expect(screen.queryByText(original.text)).not.toBeInTheDocument()
  expect(screen.getByText(edited.text)).toBeInTheDocument()
  expect(screen.getByText(posted.text)).toBeInTheDocument()
  expect(loadingIndicator(widget.container)).toBeInTheDocument()

  const otherComment = {
    ...posted,
    id: "other-comment",
    text: "A comment only in the current response",
  }
  await respond(secondReplacement, discussion(edited, posted, otherComment))
  expect(await screen.findByText(otherComment.text)).toBeInTheDocument()
  expect(loadingIndicator(widget.container)).not.toBeInTheDocument()

  await respond(olderRead, discussion(original))
  expect(screen.getAllByText(posted.text)).toHaveLength(1)
  expect(screen.getByText(edited.text)).toBeInTheDocument()
  expect(screen.getByText(otherComment.text)).toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(4)
})

test("ignores a superseded error and keeps the saved comment when the current read fails", async () => {
  const errorLog = vi
    .spyOn(console, "error")
    .mockImplementation(() => undefined)
  const { viewer, widget } = await showDiscussion()
  const olderRead = await startSignInRefresh(viewer)
  const replacement = holdDiscussionRead()
  await respond(await submitPost(), success(posted, 201))

  const oldError = unavailable("Obsolete discussion error")
  olderRead.reject(oldError)
  await expect(olderRead.promise).rejects.toBe(oldError)
  await tick()
  expect(errorLog).not.toHaveBeenCalled()
  expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  expect(loadingIndicator(widget.container)).toBeInTheDocument()
  expect(screen.getByText(posted.text)).toBeInTheDocument()

  await respond(replacement, unavailable("Current discussion error"))
  expect(errorLog).toHaveBeenCalledOnce()
  expect(errorLog).toHaveBeenCalledWith(expect.stringContaining("(503)"))
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The comment service is temporarily unavailable. Please try again later. (503)"
  )
  expect(screen.queryByText(/Current discussion error/)).not.toBeInTheDocument()
  expect(loadingIndicator(widget.container)).not.toBeInTheDocument()
  expect(screen.getByText(posted.text)).toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(3)
})

test("removes a comment omitted from the valid replacement discussion", async () => {
  const { viewer } = await showDiscussion()
  const olderRead = await startSignInRefresh(viewer)
  const replacement = holdDiscussionRead()
  await respond(await submitPost(), success(posted, 201))
  expect(screen.getByText(original.text)).toBeInTheDocument()

  await respond(replacement, discussion(posted))
  expect(screen.queryByText(original.text)).not.toBeInTheDocument()
  await respond(olderRead, discussion(original))
  expect(screen.queryByText(original.text)).not.toBeInTheDocument()
  expect(screen.getByText(posted.text)).toBeInTheDocument()
})

test.each(successfulWrites)(
  "$method with no pending read does not fetch again",
  async ({ submit, response }) => {
    const { widget } = await showDiscussion(author)
    expect(loadingIndicator(widget.container)).not.toBeInTheDocument()
    expect(getOneDiscussion).toHaveBeenCalledTimes(1)

    await respond(await submit(), response)
    expect(screen.getByText(response.body.text)).toBeInTheDocument()
    expect(getOneDiscussion).toHaveBeenCalledTimes(1)
  }
)

test.each(successfulWrites)(
  "$method keeps a rejected draft and clears its error on explicit resubmission",
  async ({ method, submit, response }) => {
    await showDiscussion(author)
    const write = await submit()
    const failure = {
      ...unavailable(""),
      body: {
        message: "Cannot connect to the database.",
        stack: "private details",
      },
    }
    write.reject(failure)
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(
      "Cannot connect to the database. If this continues, please contact the site owner. (503)"
    )
    expect(alert).not.toHaveTextContent("private details")
    expect(alert).toHaveTextContent("Your draft is still here.")
    const editing = method === "PUT"
    const field = screen.getByPlaceholderText(
      editing ? "Your edit" : "Your comment"
    )
    expect(field).toHaveValue(response.body.text)
    const action = editing ? putComment : postComment
    expect(action).toHaveBeenCalledTimes(1)
    vi.mocked(action).mockResolvedValueOnce(response)
    await fireEvent.click(
      screen.getByRole("button", {
        name: editing ? "Save changes" : "Add comment",
      })
    )
    expect(await screen.findByText(response.body.text)).toBeVisible()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(action).toHaveBeenCalledTimes(2)
  }
)

test.each(["refresh", "rejection"])(
  "keeps a rejected edit during a sign-in refresh when the %s arrives first",
  async first => {
    const { viewer } = await showDiscussion()
    const read = await startSignInRefresh(viewer)
    const write = await submitEdit()
    const refresh = () => respond(read, discussion({ ...original }))
    const reject = async () => {
      write.reject(unavailable(""))
      expect(await screen.findByRole("alert")).toHaveTextContent("(503)")
    }

    if (first === "refresh") {
      await refresh()
      await reject()
    } else {
      await reject()
      await refresh()
    }

    expect(screen.getByPlaceholderText("Your edit")).toHaveValue(edited.text)
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your draft is still here."
    )
    expect(putComment).toHaveBeenCalledTimes(1)
    vi.mocked(putComment).mockResolvedValueOnce(success(edited))
    await fireEvent.click(screen.getByRole("button", { name: "Save changes" }))
    expect(putComment).toHaveBeenNthCalledWith(2, original.id, edited.text)
    expect(await screen.findByText(edited.text)).toBeVisible()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(putComment).toHaveBeenCalledTimes(2)
  }
)

test("a failed write leaves the pending discussion read in place", async () => {
  const { viewer, widget } = await showDiscussion()
  const read = await startSignInRefresh(viewer)
  const write = await submitPost()
  const writeError = unavailable("Comment could not be saved")
  write.reject(writeError)
  await expect(write.promise).rejects.toBe(writeError)
  await tick()
  expect(loadingIndicator(widget.container)).toBeInTheDocument()

  const refreshed = { ...original, text: "Text from the pending read" }
  await respond(read, discussion(refreshed))
  expect(screen.getByText(refreshed.text)).toBeInTheDocument()
  expect(screen.queryByText(posted.text)).not.toBeInTheDocument()
  expect(loadingIndicator(widget.container)).not.toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(2)
})

test("a delayed edit acknowledgement cannot restore a deleted parent", async () => {
  const child = {
    ...posted,
    id: "surviving-reply",
    parentId: original.id,
    text: "A reply to the deleted comment",
  }
  const { viewer } = await showDiscussion(undefined, child)
  const read = await startSignInRefresh(viewer)
  const write = await submitEdit()
  const deleted = { ...original, text: null, dateDeleted: new Date() }

  await respond(read, discussion(deleted, child))
  expect(screen.getByText(/Comment unavailable since/)).toBeInTheDocument()
  await respond(write, success(edited))

  expect(screen.getByText(/Comment unavailable since/)).toBeInTheDocument()
  expect(screen.getByText(child.text)).toBeInTheDocument()
  expect(screen.queryByText(edited.text)).not.toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(2)
})

test("drops the replacement response after destroying the widget", async () => {
  const { viewer, widget } = await showDiscussion()
  const olderRead = await startSignInRefresh(viewer)
  const replacement = holdDiscussionRead()
  await respond(await submitPost(), success(posted, 201))
  expect(getOneDiscussion).toHaveBeenCalledTimes(3)
  const threadComments = vi.spyOn(frontendUtilities, "threadComments")

  widget.unmount()
  await respond(replacement, discussion(original, posted))
  await respond(olderRead, discussion(original))
  expect(threadComments).not.toHaveBeenCalled()
  expect(screen.queryByText(posted.text)).not.toBeInTheDocument()
  expect(getOneDiscussion).toHaveBeenCalledTimes(3)
})

test("restores only the current viewer's top-level draft after replying", async () => {
  const { viewer } = await showDiscussion(author)
  const editor = () => screen.getByPlaceholderText("Your comment")
  const respondToRow = () =>
    fireEvent.click(
      within(screen.getByText(original.text).closest("article")!).getByRole(
        "button",
        { name: "Reply" }
      )
    )
  const cancel = () =>
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
  await fireEvent.input(editor(), { target: { value: "Private draft" } })
  await respondToRow()
  viewer.set({ ...author })
  await tick()
  await cancel()
  expect(editor()).toHaveValue("Private draft")
  await respondToRow()
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(original))
  viewer.set({ ...author, id: "someone-else" })
  await tick()
  await cancel()
  expect(editor()).toHaveValue("")
  await fireEvent.input(editor(), { target: { value: "Another draft" } })
  viewer.set(undefined)
  await tick()
  expect(editor()).toHaveValue("")
})

test.each([true, false])(
  "opening Reply during a post keeps the correct top-level result (saved=%s)",
  async saved => {
    await showDiscussion(author)
    const pending = await submitPost()
    const row = within(screen.getByText(original.text).closest("article")!)
    await fireEvent.click(row.getByRole("button", { name: "Reply" }))
    const reply = screen.getByPlaceholderText("Your reply")
    await fireEvent.input(reply, { target: { value: "Other text" } })
    await respond(
      pending,
      saved ? success(posted, 201) : unavailable("Try later")
    )
    if (saved) expect(await screen.findByText(posted.text)).toBeVisible()
    expect(reply).toHaveValue("Other text")
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.getByPlaceholderText("Your comment")).toHaveValue(
      saved ? "" : posted.text
    )
    expect(postComment).toHaveBeenCalledOnce()
  }
)

test("removes the previous account's reply text on logout", async () => {
  const { viewer } = await showDiscussion(author)
  await fireEvent.click(screen.getByRole("button", { name: "Reply" }))
  await fireEvent.input(screen.getByPlaceholderText("Your reply"), {
    target: { value: "Private reply" },
  })
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(original))
  viewer.set(undefined)
  await tick()
  expect(screen.queryByDisplayValue("Private reply")).toBeNull()
})
