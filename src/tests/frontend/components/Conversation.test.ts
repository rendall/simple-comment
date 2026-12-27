import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { beforeEach, expect, test, vi } from "vitest"
import { tick } from "svelte"
import * as api from "../../../apiClient"
import { createAuthService } from "../../../lib/auth-service"
import type {
  User,
  Comment,
  Discussion,
} from "../../../lib/simple-comment-types"
import Conversation from "../../../entry/Conversation.svelte"

vi.mock("../../../apiClient", async orig => ({
  ...(await orig<typeof import("../../../apiClient")>()),
  getOneDiscussion: vi.fn(),
  createNewTopic: vi.fn(),
  deleteComment: vi.fn(),
  approveComment: vi.fn(),
  postComment: vi.fn(),
}))
vi.mock("../../../frontend-utilities", async orig => ({
  ...(await orig<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: () => "data:image/png;base64,",
}))

const moderator: User = {
  id: "moderator",
  name: "Moderator",
  email: "staff@example.test",
  isModerator: true,
  privilege: 1,
}
const author = { id: "author", name: "Reader" }
const when = new Date()
const rootId = "VWvscAzMyN19H_HO"
const discussionId = "/Books/a%2Fb/"
const parent: Comment = {
  id: "parent",
  text: "Parent comment",
  user: author,
  dateCreated: when,
  parentId: rootId,
}
const target: Comment = {
  ...parent,
  id: "held",
  text: "Review this text",
  parentId: parent.id,
  isApproved: false,
  heldReason: "Link",
}
const child: Comment = {
  ...parent,
  id: "child",
  text: "Follow-up comment",
  parentId: target.id,
}
const success = <T>(body: T) => ({
  ok: true as const,
  status: 200,
  statusText: "OK",
  body,
})
const discussion = (...replies: Comment[]) =>
  success<Discussion>({
    id: rootId,
    discussionId,
    title: "Book reviews",
    dateCreated: when,
    isLocked: false,
    replies,
  })
const read = vi.mocked(api.getOneDiscussion)
const open = (
  props: Partial<{
    commentId: string
    onAccessLost: () => void
    getViewerRevision: () => number
  }> = {}
) =>
  render(Conversation, {
    currentUser: moderator,
    authService: createAuthService({ initialUser: moderator }),
    viewerRevision: 1,
    getViewerRevision: () => 1,
    discussionId,
    ...props,
  })
const more = async (text: string) => {
  const row = within((await screen.findByText(text)).closest("article")!)
  await fireEvent.click(row.getByRole("button", { name: "Moderate" }))
  return row
}
beforeEach(() => {
  vi.resetAllMocks()
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.animate ??= vi.fn(() => ({
    cancel() {},
    finished: Promise.resolve(),
  })) as never
})
test("a missing discussion stays unavailable without a creation request", async () => {
  read.mockRejectedValueOnce({
    status: 404,
    body: `Topic '${discussionId}' not found`,
  })
  open()
  expect(await screen.findByRole("alert")).toHaveTextContent(/unavailable/i)
  expect(api.createNewTopic).not.toHaveBeenCalled()
  expect(screen.queryByRole("textbox")).toBeNull()
})
test.each([{ discussionId: "/Books/a/b/" }, { id: "" }])(
  "rejects a mismatched or incomplete root %j",
  async invalid => {
    const result = discussion(parent, target)
    read.mockResolvedValueOnce(success({ ...result.body, ...invalid }))
    open()
    expect(await screen.findByRole("alert")).toHaveTextContent(/unavailable/i)
    expect(screen.queryByText(target.text!)).toBeNull()
    expect(screen.queryByRole("textbox")).toBeNull()
    expect(api.createNewTopic).not.toHaveBeenCalled()
  }
)
test("keeps the reviewed reply highlighted with its ancestors and descendants after approval", async () => {
  read
    .mockResolvedValueOnce(discussion(parent, target, child))
    .mockResolvedValue(
      discussion(parent, { ...target, isApproved: true }, child)
    )
  vi.mocked(api.approveComment).mockResolvedValue(success("Comment approved"))
  open({ commentId: target.id })
  await screen.findByText(child.text!)
  const selected = document.getElementById("held")!
  expect(selected).toHaveAttribute("aria-current", "true")
  expect(document.activeElement).toBe(selected)
  expect(document.getElementById("parent")).toContainElement(selected)
  expect(selected).toContainElement(document.getElementById("child"))
  expect(screen.getByPlaceholderText("Your comment")).toBeVisible()
  expect(screen.queryByText("Write a comment")).toBeNull()
  const row = await more(target.text!)
  await fireEvent.click(row.getByRole("button", { name: "Approve" }))
  await screen.findByText("This comment is now published.")
  expect(api.approveComment).toHaveBeenCalledWith(target.id, target.text)
  expect(document.getElementById("held")).toBe(selected)
  expect(selected).toHaveAttribute("aria-current", "true")
  expect(screen.getByText(target.text!)).toBeVisible()
  expect(screen.getByText(child.text!)).toBeVisible()
})
test("keeps the reason on a failed deletion and the selected row on success", async () => {
  read
    .mockResolvedValueOnce(discussion(parent, target))
    .mockResolvedValue(discussion(parent))
  vi.mocked(api.deleteComment)
    .mockRejectedValueOnce({ status: 503 })
    .mockResolvedValueOnce(success("Deleted"))
  open({ commentId: target.id })
  const row = await more(target.text!)
  await fireEvent.click(row.getByRole("button", { name: "Remove" }))
  await fireEvent.input(
    screen.getByLabelText("Reason for removal (required)"),
    {
      target: { value: "Private reason" },
    }
  )
  await fireEvent.click(screen.getByRole("button", { name: "Remove comment" }))
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "could not be removed"
  )
  expect(screen.getByLabelText("Reason for removal (required)")).toHaveValue(
    "Private reason"
  )
  await fireEvent.click(screen.getByRole("button", { name: "Remove comment" }))
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(screen.getByText("Comment removed.")).toBeVisible()
  expect(screen.queryByText(target.text!)).not.toBeInTheDocument()
  expect(document.getElementById("held")).toHaveTextContent(/unavailable/i)
})
test("a rejected reply survives another row’s moderation refresh", async () => {
  read
    .mockResolvedValueOnce(discussion(parent, target))
    .mockResolvedValue(
      discussion({ ...parent }, { ...target, isApproved: true })
    )
  vi.mocked(api.approveComment).mockResolvedValue(success("Approved"))
  vi.mocked(api.postComment).mockRejectedValueOnce({ status: 503 })
  open()
  await screen.findByText(parent.text!)
  await fireEvent.click(screen.getByRole("button", { name: "Reply" }))
  await fireEvent.input(screen.getByPlaceholderText("Your reply"), {
    target: { value: "Unsaved reply" },
  })
  await fireEvent.click(
    within(
      screen.getByPlaceholderText("Your reply").closest("form")!
    ).getByRole("button", { name: "Reply" })
  )
  await screen.findByRole("alert")
  const row = await more(target.text!)
  await fireEvent.click(row.getByRole("button", { name: "Approve" }))
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(screen.getByPlaceholderText("Your reply")).toHaveValue("Unsaved reply")
  expect(api.postComment).toHaveBeenCalledTimes(1)
})
test("discards a late discussion response from a previous viewer", async () => {
  const pending = Promise.withResolvers<ReturnType<typeof discussion>>()
  read.mockReturnValueOnce(pending.promise)
  let revision = 1
  open({ getViewerRevision: () => revision })
  revision++
  pending.resolve(discussion(parent, target))
  await pending.promise
  await tick()
  expect(screen.queryByText(target.text!)).not.toBeInTheDocument()
})

test.each([401, 403])(
  "a %s on a nested approval clears private details and requests a session check",
  async status => {
    read.mockResolvedValueOnce(discussion(parent, target, child))
    vi.mocked(api.approveComment).mockRejectedValueOnce({ status })
    const onAccessLost = vi.fn()
    open({ commentId: target.id, onAccessLost })
    const row = await more(target.text!)
    await fireEvent.click(row.getByRole("button", { name: "Approve" }))
    await waitFor(() => expect(onAccessLost).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(target.text!)).toBeNull()
    expect(screen.queryByText(child.text!)).toBeNull()
    expect(read).toHaveBeenCalledTimes(1)
  }
)

test("a stale Publish stays disabled through a failed refresh until fresh text is reviewed", async () => {
  const manual = { ...target, isManuallyHeld: true }
  const changed = { ...manual, text: "Edited during review" }
  const refresh = Promise.withResolvers<ReturnType<typeof discussion>>()
  read
    .mockResolvedValueOnce(discussion(parent, manual))
    .mockReturnValueOnce(refresh.promise)
    .mockResolvedValueOnce(discussion(parent, changed))
    .mockResolvedValueOnce(discussion(parent, { ...changed, isApproved: true }))
  vi.mocked(api.approveComment)
    .mockRejectedValueOnce({ status: 409 })
    .mockResolvedValueOnce(success("Comment approved"))
  open({ commentId: target.id })
  const row = await more(manual.text!)
  const publish = () => row.getByRole("button", { name: "Publish" })
  await fireEvent.click(publish())
  await waitFor(() => expect(publish()).toBeDisabled())
  refresh.reject({ status: 503 })
  const retry = await screen.findByRole("button", { name: "Try again" })
  expect(publish()).toBeDisabled()
  expect(api.approveComment).toHaveBeenCalledOnce()
  await fireEvent.click(retry)
  await screen.findByText(changed.text)
  expect(publish()).toBeEnabled()
  await fireEvent.click(publish())
  expect(api.approveComment).toHaveBeenLastCalledWith(manual.id, changed.text)
  await screen.findByText("This comment is now published.")
})

test("removal requires a reason, keeps focus inside and can be dismissed without writing", async () => {
  read.mockResolvedValue(discussion(parent, target))
  open()
  const row = await more(target.text!)
  const trigger = row.getByRole("button", { name: "Remove" })
  await fireEvent.click(trigger)
  const modal = within(screen.getByRole("dialog", { name: "Remove comment" }))
  expect(modal.getByText(/original author and moderators/)).toBeVisible()
  const reason = modal.getByRole("textbox", {
    name: "Reason for removal (required)",
  })
  const cancel = modal.getByRole("button", { name: "Cancel" })
  expect(cancel).toHaveFocus()
  await fireEvent.keyDown(cancel, { key: "Tab" })
  expect(reason).toHaveFocus()
  await fireEvent.input(reason, { target: { value: "  " } })
  expect(modal.getByRole("button", { name: "Remove comment" })).toBeDisabled()
  await fireEvent.click(cancel)
  expect(trigger).toHaveFocus()
  expect(api.deleteComment).not.toHaveBeenCalled()
})

test("switches from a nested reply to its ancestor and returns focus there on Escape", async () => {
  read.mockResolvedValue(discussion(parent, target, child))
  open()
  await screen.findByText(child.text!)
  const trigger = (text: string) =>
    within(screen.getByText(text).closest("article")!).getByRole("button", {
      name: "Reply",
    })
  await fireEvent.click(trigger(child.text!))
  const nested = screen.getByPlaceholderText("Your reply")
  expect(nested).toHaveFocus()
  await fireEvent.input(nested, { target: { value: "A draft" } })
  await fireEvent.click(trigger(parent.text!))
  const field = screen.getByPlaceholderText("Your reply")
  expect(nested).not.toBeInTheDocument()
  expect(field).toHaveFocus()
  expect(field).toHaveValue("")
  await fireEvent.keyDown(field, { key: "Escape" })
  expect(trigger(parent.text!)).toHaveFocus()
  expect(api.postComment).not.toHaveBeenCalled()
})

test("keeps an interrupted top-level draft through nested cancellation and posting", async () => {
  read.mockResolvedValue(discussion(parent, target, child))
  open()
  const main = () => screen.getByPlaceholderText("Your comment")
  const text = "  First line\nالسطر الثاني  "
  await fireEvent.input(await screen.findByPlaceholderText("Your comment"), {
    target: { value: text },
  })
  const reply = async () =>
    fireEvent.click(
      within(screen.getByText(child.text!).closest("article")!).getByRole(
        "button",
        { name: "Reply" }
      )
    )
  await reply()
  expect(screen.queryByPlaceholderText("Your comment")).toBeNull()
  await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
  expect(main()).toHaveValue(text)
  await reply()
  const input = screen.getByPlaceholderText("Your reply")
  await fireEvent.input(input, { target: { value: "Answer" } })
  vi.mocked(api.postComment).mockResolvedValueOnce(
    success({ ...child, parentId: child.id, id: "answer", text: "Answer" })
  )
  await fireEvent.submit(input.closest("form")!)
  await screen.findByText("Answer")
  expect(api.postComment).toHaveBeenCalledExactlyOnceWith(child.id, "Answer")
  expect(main()).toHaveValue(text)
  vi.mocked(api.postComment).mockResolvedValueOnce(
    success({ ...parent, id: "added", text })
  )
  await fireEvent.submit(main().closest("form")!)
  await waitFor(() => expect(main()).toHaveValue(""))
  expect(api.postComment).toHaveBeenLastCalledWith(rootId, text)
  expect(read).toHaveBeenCalledExactlyOnceWith(discussionId)
})

test.each(["Unpublish", "Remove"])(
  "Escape protects a populated %s reason and restores focus only after erasure",
  async action => {
    read.mockResolvedValue(discussion(parent))
    open()
    const row = await more(parent.text!)
    const trigger = () => row.getByRole("button", { name: action })
    await fireEvent.click(trigger())
    const field = screen.getByRole("textbox", { name: /Reason for/ })
    field.focus()
    await fireEvent.keyDown(field, { key: "Escape", isComposing: true })
    expect(field).toHaveFocus()
    for (const value of ["   ", "Draft reason"]) {
      await fireEvent.input(field, { target: { value } })
      await fireEvent.keyDown(field, { key: "Escape" })
      if (action === "Remove")
        await fireEvent(
          screen.getByRole("dialog"),
          new Event("cancel", { cancelable: true })
        )
      expect(field).toHaveFocus()
      expect(field).toHaveValue(value)
    }
    await fireEvent.input(field, { target: { value: "" } })
    await fireEvent.keyDown(field, { key: "Escape" })
    expect(field).not.toBeInTheDocument()
    expect(trigger()).toHaveFocus()
    expect(row.getByRole("button", { name: "Moderate" })).toHaveAttribute(
      "aria-expanded",
      "true"
    )
    await fireEvent.click(trigger())
    await fireEvent.input(screen.getByRole("textbox", { name: /Reason for/ }), {
      target: { value: "Discard" },
    })
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await fireEvent.click(trigger())
    expect(screen.getByRole("textbox", { name: /Reason for/ })).toHaveValue("")
    expect(api.deleteComment).not.toHaveBeenCalled()
  }
)

test("keeps the Remove dialog through pending native cancellation and retryable failure", async () => {
  read.mockResolvedValue(discussion(parent))
  const write = Promise.withResolvers<ReturnType<typeof success<string>>>()
  vi.mocked(api.deleteComment).mockReturnValueOnce(write.promise)
  open()
  const row = await more(parent.text!)
  await fireEvent.click(row.getByRole("button", { name: "Remove" }))
  const reason = screen.getByRole("textbox", { name: /Reason for/ })
  await fireEvent.input(reason, { target: { value: "Required" } })
  await fireEvent.click(screen.getByRole("button", { name: "Remove comment" }))
  const dialog = screen.getByRole("dialog")
  await fireEvent(dialog, new Event("cancel", { cancelable: true }))
  expect(reason).toBeDisabled()
  write.reject({ status: 503 })
  await screen.findByRole("alert")
  expect(reason).toBeEnabled()
  expect(reason).toHaveValue("Required")
  expect(api.deleteComment).toHaveBeenCalledOnce()
})

test("Escape returns to Unpublish even after opening another reply", async () => {
  read.mockResolvedValue(discussion(parent, target, child))
  open()
  const row = await more(parent.text!)
  await fireEvent.click(row.getByRole("button", { name: "Unpublish" }))
  await fireEvent.click(
    within(screen.getByText(child.text!).closest("article")!).getByRole(
      "button",
      { name: "Reply" }
    )
  )
  const field = row.getByLabelText(/Reason for/)
  field.focus()
  await fireEvent.keyDown(field, { key: "Escape" })
  expect(row.getByRole("button", { name: "Unpublish" })).toHaveFocus()
  expect(screen.getByPlaceholderText("Your reply")).toBeVisible()
})
