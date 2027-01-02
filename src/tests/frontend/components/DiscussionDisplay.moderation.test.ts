import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { tick } from "svelte"
import { writable } from "svelte/store"
import { beforeEach, expect, test, vi } from "vitest"
import {
  approveComment,
  createNewTopic,
  deleteComment,
  getOneDiscussion,
  holdComment,
  postComment,
  putComment,
  verifySelf,
} from "../../../apiClient"
import DiscussionDisplay from "../../../components/DiscussionDisplay.svelte"
import SimpleComment from "../../../components/SimpleComment.svelte"
import * as auth from "../../../lib/auth-service"
import { ApiNetworkError } from "../../../lib/public-error"
import type { Webpage } from "../../../lib/webpage"
import type {
  Comment,
  Discussion,
  ServerResponse,
  User,
} from "../../../lib/simple-comment-types"
import { Privilege } from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", () => ({
  approveComment: vi.fn(),
  createNewTopic: vi.fn(),
  createUser: vi.fn(),
  deleteAuth: vi.fn(),
  deleteComment: vi.fn(),
  createGuestSession: vi.fn(),
  getOneDiscussion: vi.fn(),
  getOneUser: vi.fn(),
  holdComment: vi.fn(),
  postAuth: vi.fn(),
  postComment: vi.fn(),
  putComment: vi.fn(),
  updateUser: vi.fn(),
  verifySelf: vi.fn(),
  verifyUser: vi.fn(),
}))

vi.mock("../../../frontend-utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: () => "data:image/png;base64,",
}))

const dateCreated = new Date()
const yesterday = new Date(dateCreated.valueOf() - 24 * 60 * 60 * 1000)
const rootId = "moderation-topic"
const discussionId = "/moderation/a%2Fb/"
const author: User = {
  id: "author",
  name: "Comment author",
  email: "author@example.test",
}
const moderator: User = {
  id: "reviewer",
  name: "Reviewer",
  email: "reviewer@example.test",
  privilege: Privilege.Moderator,
  isModerator: true,
  isAdmin: false,
}
const comment: Comment = {
  id: "first-comment",
  parentId: rootId,
  dateCreated,
  text: "Original published text",
  isApproved: true,
  user: author,
}
const held: Comment = {
  ...comment,
  text: "Private held text",
  isApproved: false,
  heldReason: "Contains a link.",
}
const child: Comment = {
  ...comment,
  id: "child-comment",
  parentId: comment.id,
  text: "Independently visible reply",
}
const success = <T>(body: T, status = 200): ServerResponse<T> => ({
  ok: true,
  status,
  statusText: "Success",
  body,
})
const discussion = (...replies: Comment[]): ServerResponse<Discussion> =>
  success({
    id: rootId,
    discussionId,
    title: "Moderation",
    isLocked: false,
    dateCreated,
    replies,
  })

const showDiscussion = (currentUser?: User, webpage?: Webpage) => {
  const authService = auth.createAuthService({ initialUser: currentUser })
  return render(DiscussionDisplay, {
    webpage,
    discussionId,
    title: "Moderation",
    authService,
    currentUser,
  })
}

const rowFor = (text: string) =>
  within(screen.getByText(text).closest("article")!)
const openMenu = (text: string) =>
  fireEvent.click(
    rowFor(text).getByRole("button", { name: /more options|Moderate/ })
  )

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

test("shows the saved publication state of a create and a nested edit", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment, child))
  vi.mocked(postComment).mockResolvedValue(
    success({ ...held, id: "new-held" }, 201)
  )
  const updated = {
    ...child,
    text: "The saved edit from the server",
    isApproved: false,
    heldReason: "Contains a private term.",
  }
  vi.mocked(putComment).mockResolvedValue(success(updated))
  showDiscussion(author)
  await screen.findByText(child.text!)

  await fireEvent.input(screen.getByPlaceholderText("Your comment"), {
    target: { value: "Submitted draft" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Add comment" }))
  await screen.findByText(held.text!)
  expect(postComment).toHaveBeenCalledWith(rootId, "Submitted draft")
  expect(rowFor(held.text!).getByRole("status")).toHaveTextContent(
    held.heldReason!
  )
  expect(
    rowFor(held.text!).queryByRole("button", { name: "Reply" })
  ).not.toBeInTheDocument()
  await openMenu(held.text!)
  expect(
    rowFor(held.text!).queryByRole("button", { name: "Approve" })
  ).not.toBeInTheDocument()

  await openMenu(child.text!)
  await fireEvent.click(
    rowFor(child.text!).getByRole("button", { name: "Edit" })
  )
  await fireEvent.input(screen.getByPlaceholderText("Your edit"), {
    target: { value: "Submitted edit" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Save changes" }))
  await screen.findByText(updated.text)
  expect(putComment).toHaveBeenCalledWith(child.id, "Submitted edit")
  expect(rowFor(updated.text).getByRole("status")).toHaveTextContent(
    updated.heldReason
  )
  expect(
    rowFor(updated.text).queryByRole("button", { name: "Reply" })
  ).not.toBeInTheDocument()
  expect(screen.queryByText(child.text!)).not.toBeInTheDocument()
})

test("keeps the original two-hour boundary for published and legacy comments", async ({
  onTestFinished,
}) => {
  const cutoff = dateCreated.valueOf() + 2 * 60 * 60 * 1000
  vi.setSystemTime(cutoff)
  onTestFinished(() => {
    vi.useRealTimers()
  })
  const legacy = { ...child, isApproved: undefined }
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment, legacy))
  showDiscussion(author)
  await screen.findByText(legacy.text!)

  for (const text of [comment.text!, legacy.text!]) {
    await openMenu(text)
    expect(rowFor(text).getByRole("button", { name: "Edit" })).toBeEnabled()
    await openMenu(text)
  }

  vi.setSystemTime(cutoff + 1)
  for (const text of [comment.text!, legacy.text!]) {
    await openMenu(text)
    expect(rowFor(text).getByRole("button", { name: "Delete" })).toBeEnabled()
    expect(rowFor(text).queryByRole("button", { name: "Edit" })).toBeNull()
  }
})

test.each([
  ["Approve", undefined, moderator],
  [
    "Publish",
    true,
    { ...moderator, privilege: Privilege.Owner, isOwner: true, isAdmin: true },
  ],
] as const)(
  "offers Edit only to the author of yesterday's held comment until %s",
  async (action, isManuallyHeld, reviewer) => {
    const saved = { ...held, dateCreated: yesterday, isManuallyHeld }
    const published = { ...comment, text: saved.text, dateCreated: yesterday }
    vi.mocked(getOneDiscussion).mockResolvedValue(discussion(saved))
    vi.mocked(approveComment).mockResolvedValue(success("Comment approved"))
    const { rerender } = showDiscussion(author)
    await screen.findByText(saved.text!)
    await openMenu(saved.text!)
    expect(
      rowFor(saved.text!).getByRole("button", { name: "Edit" })
    ).toBeEnabled()

    await rerender({ currentUser: reviewer, viewerRevision: 1 })
    await screen.findByText(saved.text!)
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull()
    await openMenu(saved.text!)
    const row = rowFor(saved.text!)
    expect(row.queryByRole("button", { name: "Edit" })).toBeNull()
    vi.mocked(getOneDiscussion).mockResolvedValue(discussion(published))
    await fireEvent.click(row.getByRole("button", { name: action }))
    await row.findByRole("button", { name: "Reply" })

    await rerender({ currentUser: author, viewerRevision: 2 })
    await openMenu(saved.text!)
    expect(row.getByRole("button", { name: "Delete" })).toBeEnabled()
    expect(row.queryByRole("button", { name: "Edit" })).toBeNull()
  }
)

test.each([
  [yesterday, true],
  [dateCreated, false],
] as const)(
  "rechecks an open held edit after a refresh publishes the comment from %s",
  async (created, expired) => {
    const own = { ...held, user: moderator, dateCreated: created }
    const other = { ...held, id: "another-hold", text: "Other held text" }
    vi.mocked(getOneDiscussion)
      .mockResolvedValueOnce(discussion(own, other))
      .mockResolvedValue(
        discussion(
          { ...own, isApproved: true, heldReason: undefined },
          { ...other, isApproved: true, heldReason: undefined }
        )
      )
    vi.mocked(approveComment).mockResolvedValue(success("Comment approved"))
    showDiscussion(moderator)
    await screen.findByText(own.text!)
    await openMenu(own.text!)
    await fireEvent.click(
      rowFor(own.text!).getByRole("button", { name: "Edit" })
    )
    const field = screen.getByPlaceholderText("Your edit")
    await fireEvent.input(field, { target: { value: "Keep my draft" } })

    // Reviewing another row refreshes this discussion without switching users.
    await openMenu(other.text)
    const review = rowFor(other.text)
    await fireEvent.click(review.getByRole("button", { name: "Approve" }))
    await review.findByRole("button", { name: "Reply" })
    expect(field).toHaveValue("Keep my draft")
    const save = screen.getByRole("button", { name: "Save changes" })
    if (expired) {
      expect(save).toBeDisabled()
      expect(field).toHaveAttribute("readonly")
      expect(screen.getByRole("status")).toHaveTextContent(/copy your draft/i)
      await fireEvent.submit(field.closest("form")!)
      expect(putComment).not.toHaveBeenCalled()
      await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
      await openMenu(own.text!)
      expect(
        rowFor(own.text!).queryByRole("button", { name: "Edit" })
      ).toBeNull()
    } else {
      expect(save).toBeEnabled()
      expect(field).not.toHaveAttribute("readonly")
    }
  }
)

test("lets a level-one moderator re-review changed text after a stale approval", async () => {
  const refresh = Promise.withResolvers<ReturnType<typeof discussion>>()
  const revised = { ...held, text: "New held text after moderator review" }
  const published = { ...revised, isApproved: true, heldReason: undefined }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(held))
    .mockReturnValueOnce(refresh.promise)
    .mockResolvedValue(discussion(published))
  vi.mocked(approveComment)
    .mockRejectedValueOnce({ status: 409 })
    .mockResolvedValueOnce(success("Comment approved"))
  showDiscussion(moderator)
  await screen.findByText(held.text!)

  await openMenu(held.text!)
  await fireEvent.click(
    rowFor(held.text!).getByRole("button", { name: "Approve" })
  )
  expect(approveComment).toHaveBeenNthCalledWith(1, held.id, held.text)
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Review the updated text"
  )
  expect(
    rowFor(held.text!).getByRole("button", { name: "Approve" })
  ).toBeDisabled()
  expect(approveComment).toHaveBeenCalledOnce()
  refresh.resolve(discussion(revised))
  await screen.findByText(revised.text)
  const revisedRow = rowFor(revised.text)
  if (!revisedRow.queryByRole("button", { name: "Approve" }))
    await openMenu(revised.text)
  await fireEvent.click(revisedRow.getByRole("button", { name: "Approve" }))
  expect(approveComment).toHaveBeenNthCalledWith(2, revised.id, revised.text)
  expect(
    await revisedRow.findByRole("button", { name: "Reply" })
  ).toBeInTheDocument()
  expect(revisedRow.queryByRole("status")).not.toBeInTheDocument()
})

test.each(["Unpublish", "Approve", "Remove"])(
  "shows route guidance when only the %s request fails",
  async action => {
    const target = action === "Approve" ? held : comment
    vi.mocked(getOneDiscussion).mockResolvedValue(discussion(target))
    const failure = new ApiNetworkError("private")
    vi.mocked(approveComment).mockRejectedValueOnce(failure)
    vi.mocked(holdComment).mockRejectedValueOnce(failure)
    vi.mocked(deleteComment).mockRejectedValueOnce(failure)
    showDiscussion(moderator)
    await screen.findByText(target.text!)
    await openMenu(target.text!)
    const row = rowFor(target.text!)
    await fireEvent.click(row.getByRole("button", { name: action }))
    if (action !== "Approve") {
      const hide = action === "Unpublish"
      await fireEvent.input(
        screen.getByLabelText(
          hide
            ? "Reason for unpublishing (required)"
            : "Reason for removal (required)"
        ),
        {
          target: { value: "Reason" },
        }
      )
      await fireEvent.click(
        screen.getByRole("button", {
          name: hide ? "Unpublish comment" : "Remove comment",
        })
      )
    }
    const error = await screen.findByRole("alert")
    expect(error).toHaveTextContent(/API route.*trailing slash/)
    expect(error).not.toHaveTextContent(/private|redirect/)
    expect(getOneDiscussion).toHaveBeenCalledTimes(1)
  }
)

test("requires a moderator removal reason and refreshes the remaining thread", async () => {
  const reason = "Reason shown only to authorized readers"
  const tombstone: Comment = {
    id: comment.id,
    parentId: rootId,
    dateCreated,
    dateDeleted: dateCreated,
    text: null,
    deletedReason: reason,
  }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(held, child))
    .mockResolvedValue(discussion(tombstone, child))
  vi.mocked(deleteComment).mockResolvedValue(success("Comment deleted", 202))
  showDiscussion(moderator)
  await screen.findByText(held.text!)
  await openMenu(held.text!)
  await fireEvent.click(
    rowFor(held.text!).getByRole("button", { name: "Remove" })
  )
  const remove = screen.getByRole("button", { name: "Remove comment" })
  expect(remove).toBeDisabled()
  await fireEvent.input(
    screen.getByLabelText("Reason for removal (required)"),
    {
      target: { value: ` ${reason} ` },
    }
  )
  await fireEvent.click(remove)

  expect(deleteComment).toHaveBeenCalledWith(held.id, reason)
  await screen.findByText(reason)
  expect(rowFor(reason).queryByRole("button")).toBeNull()
  expect(screen.queryByText(held.text!)).not.toBeInTheDocument()
  expect(screen.getByText(child.text!)).toBeInTheDocument()
})

test("keeps visible replies beneath a redacted held ancestor", async () => {
  const placeholder: Comment = {
    id: held.id,
    parentId: rootId,
    dateCreated,
    isApproved: false,
    text: null,
  }
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(placeholder, child))
  showDiscussion()
  const label = "Awaiting moderation"
  await screen.findByText(label)
  expect(screen.queryByText(held.heldReason!)).not.toBeInTheDocument()
  expect(screen.getByText(label).closest("li")?.id).toBe(held.id)
  expect(
    rowFor(label).queryByRole("button", { name: "Reply" })
  ).not.toBeInTheDocument()
  expect(
    rowFor(child.text!).getByRole("button", { name: "Reply" })
  ).toBeInTheDocument()
})

test("lets a moderator unpublish a published comment and publish the current text", async () => {
  const reason = "Please revise this comment"
  const published: Comment = {
    ...comment,
    dateCreated: yesterday,
    isApproved: undefined,
  }
  const savedHold: Comment = {
    ...published,
    text: "Text returned by the refreshed discussion",
    isApproved: false,
    isManuallyHeld: true,
    heldReason: reason,
  }
  const released = {
    ...savedHold,
    isApproved: true,
    isManuallyHeld: undefined,
    heldReason: undefined,
  }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(published, child))
    .mockResolvedValueOnce(discussion(savedHold, child))
    .mockResolvedValue(discussion(released, child))
  vi.mocked(holdComment)
    .mockRejectedValueOnce({ status: 500 })
    .mockResolvedValueOnce(success("Comment hidden"))
  vi.mocked(approveComment).mockResolvedValue(success("Comment approved"))

  showDiscussion(moderator)
  await screen.findByText(published.text!)
  await openMenu(published.text!)
  await fireEvent.click(
    rowFor(published.text!).getByRole("button", { name: "Unpublish" })
  )
  const hideButton = screen.getByRole("button", { name: "Unpublish comment" })
  const reasonField = screen.getByRole("textbox", {
    name: "Reason for unpublishing (required)",
  })
  expect(hideButton).toBeDisabled()
  await fireEvent.input(reasonField, { target: { value: "  " } })
  expect(hideButton).toBeDisabled()
  await fireEvent.input(reasonField, { target: { value: ` ${reason} ` } })
  await fireEvent.click(hideButton)
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The comment could not be unpublished"
  )
  expect(getOneDiscussion).toHaveBeenCalledTimes(1)
  await fireEvent.click(hideButton)

  await screen.findByText(savedHold.text!)
  expect(holdComment).toHaveBeenCalledTimes(2)
  expect(holdComment).toHaveBeenLastCalledWith(comment.id, reason)
  const heldRow = rowFor(savedHold.text!)
  const status = within(heldRow.getByRole("status"))
  expect(status.getByText("Unpublished").tagName).toBe("STRONG")
  expect(status.getByText("Reason")).toBeVisible()
  expect(status.getByText(reason).tagName).toBe("BDI")
  expect(
    heldRow.queryByRole("button", { name: "Reply" })
  ).not.toBeInTheDocument()
  expect(screen.getByText(child.text!)).toBeInTheDocument()
  expect(
    screen.queryByRole("textbox", {
      name: "Reason for unpublishing (required)",
    })
  ).not.toBeInTheDocument()
  if (!heldRow.queryByRole("button", { name: "Publish" }))
    await openMenu(savedHold.text!)
  expect(
    heldRow.queryByRole("button", { name: "Unpublish" })
  ).not.toBeInTheDocument()

  await fireEvent.click(heldRow.getByRole("button", { name: "Publish" }))
  expect(approveComment).toHaveBeenCalledWith(comment.id, savedHold.text)
  expect(
    await heldRow.findByRole("button", { name: "Reply" })
  ).toBeInTheDocument()
  expect(heldRow.queryByRole("status")).not.toBeInTheDocument()
})

test("clears the Unpublish conflict after approving the refreshed comment", async () => {
  const manuallyHeld: Comment = {
    ...comment,
    text: "Refreshed text under review",
    isApproved: false,
    isManuallyHeld: true,
    heldReason: "Reason supplied by another moderator",
  }
  const republished: Comment = { ...comment, text: manuallyHeld.text }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(comment))
    .mockResolvedValueOnce(discussion(manuallyHeld))
    .mockResolvedValue(discussion(republished))
  vi.mocked(holdComment).mockRejectedValueOnce({ status: 409 })
  vi.mocked(approveComment).mockResolvedValueOnce(success("Comment approved"))

  showDiscussion(moderator)
  await screen.findByText(comment.text!)
  await openMenu(comment.text!)
  await fireEvent.click(
    rowFor(comment.text!).getByRole("button", { name: "Unpublish" })
  )
  await fireEvent.input(
    screen.getByRole("textbox", { name: "Reason for unpublishing (required)" }),
    {
      target: { value: "Reason for my hold request" },
    }
  )
  await fireEvent.click(
    screen.getByRole("button", { name: "Unpublish comment" })
  )

  await screen.findByText(manuallyHeld.text!)
  const heldRow = rowFor(manuallyHeld.text!)
  expect(heldRow.getByRole("alert")).toHaveTextContent(
    "This comment is already out of public view"
  )
  expect(heldRow.getByRole("status")).toHaveTextContent(
    manuallyHeld.heldReason!
  )
  if (!heldRow.queryByRole("button", { name: "Publish" }))
    await openMenu(manuallyHeld.text!)
  await fireEvent.click(heldRow.getByRole("button", { name: "Publish" }))

  expect(approveComment).toHaveBeenCalledWith(
    manuallyHeld.id,
    manuallyHeld.text
  )
  expect(
    await heldRow.findByRole("button", { name: "Reply" })
  ).toBeInTheDocument()
  expect(heldRow.queryByRole("status")).not.toBeInTheDocument()
  expect(heldRow.queryByRole("alert")).not.toBeInTheDocument()
})

test("keeps the Unpublish action from ordinary authors", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment))
  showDiscussion(author)
  await screen.findByText(comment.text!)
  await openMenu(comment.text!)
  expect(
    rowFor(comment.text!).getByRole("button", { name: "Delete" })
  ).toBeInTheDocument()
  expect(
    rowFor(comment.text!).queryByRole("button", { name: "Unpublish" })
  ).not.toBeInTheDocument()
})

test("keeps a redacted manually hidden leaf beneath an automatically held ancestor", async () => {
  const ancestor: Comment = {
    id: "automatic-ancestor",
    parentId: comment.id,
    dateCreated,
    isApproved: false,
    text: null,
  }
  const leaf: Comment = {
    id: "manual-leaf",
    parentId: ancestor.id,
    dateCreated,
    isApproved: false,
    isManuallyHeld: true,
    text: null,
  }
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion(comment, ancestor, leaf)
  )
  showDiscussion()

  const hidden = "Unpublished"
  const leafRow = (await screen.findByText(hidden)).closest("li")!
  expect(leafRow.id).toBe(leaf.id)
  const ancestorRow = screen.getByText("Awaiting moderation").closest("li")!
  expect(ancestorRow.id).toBe(ancestor.id)
  expect(ancestorRow).toContainElement(leafRow)
  expect(screen.getByText(comment.text!).closest("li")).toContainElement(
    ancestorRow
  )
  expect(
    rowFor(hidden).queryByRole("button", { name: "Reply" })
  ).not.toBeInTheDocument()
})

test("clears a moderator's edit and Unpublish form when switching directly to an ordinary account", async () => {
  const currentUser = writable<User | undefined>(moderator)
  const authService = auth.createAuthService({ initialUser: moderator })
  vi.spyOn(auth, "createAuthService").mockReturnValueOnce({
    ...authService,
    currentUser,
    init: vi.fn().mockResolvedValue(undefined),
  })
  const outsider: User = {
    id: "outside-reader",
    name: "Outside reader",
    email: "outside@example.test",
  }
  const ownHold: Comment = {
    ...held,
    id: "moderators-own-hold",
    dateCreated: yesterday,
    user: moderator,
    isManuallyHeld: true,
    heldReason: "A private moderation reason",
  }
  const placeholder: Comment = {
    id: ownHold.id,
    parentId: rootId,
    dateCreated: yesterday,
    text: null,
    isApproved: false,
    isManuallyHeld: true,
  }
  const second = {
    ...comment,
    id: "second-target",
    text: "Another public comment",
  }
  const nextViewer = {
    ...comment,
    id: "current-viewer-only",
    text: "Refreshed by the new account",
  }
  const staleRead = Promise.withResolvers<ServerResponse<Discussion>>()
  const staleHold = Promise.withResolvers<ServerResponse<string>>()
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(ownHold, comment, second))
    .mockReturnValueOnce(staleRead.promise)
    .mockResolvedValue(discussion(placeholder, comment, second, nextViewer))
  vi.mocked(holdComment)
    .mockResolvedValueOnce(success("Comment hidden"))
    .mockReturnValueOnce(staleHold.promise)

  render(SimpleComment, {
    discussionId,
    title: "Moderation",
    currentUser: moderator,
  })
  await screen.findByText(ownHold.text!)
  const submitHold = async (text: string, reason: string) => {
    await openMenu(text)
    await fireEvent.click(
      rowFor(text).getByRole("button", { name: "Unpublish" })
    )
    await fireEvent.input(
      screen.getByRole("textbox", {
        name: "Reason for unpublishing (required)",
      }),
      { target: { value: reason } }
    )
    await fireEvent.click(
      screen.getByRole("button", { name: "Unpublish comment" })
    )
  }

  await submitHold(comment.text!, "Reason for the first hold")
  await waitFor(() => expect(getOneDiscussion).toHaveBeenCalledTimes(2))
  await openMenu(ownHold.text!)
  await fireEvent.click(
    rowFor(ownHold.text!).getByRole("button", { name: "Edit" })
  )
  const editDraft = "Private edit draft"
  await fireEvent.input(screen.getByPlaceholderText("Your edit"), {
    target: { value: editDraft },
  })
  const holdDraft = "Private Unpublish reason draft"
  await submitHold(second.text, holdDraft)
  expect(screen.getByDisplayValue(editDraft)).toBeInTheDocument()
  expect(screen.getByDisplayValue(holdDraft)).toBeInTheDocument()

  currentUser.set(outsider)
  await screen.findByText(nextViewer.text)
  expect(screen.getByText("Unpublished")).toBeInTheDocument()
  expect(screen.queryByText(ownHold.heldReason!)).not.toBeInTheDocument()
  expect(screen.queryByPlaceholderText("Your edit")).not.toBeInTheDocument()
  expect(
    screen.queryByRole("textbox", {
      name: "Reason for unpublishing (required)",
    })
  ).not.toBeInTheDocument()

  staleRead.resolve(discussion(ownHold, comment, second))
  staleHold.resolve(success("Comment hidden"))
  await Promise.all([staleRead.promise, staleHold.promise])
  await tick()
  expect(getOneDiscussion).toHaveBeenCalledTimes(3)
  expect(screen.getByText(nextViewer.text)).toBeInTheDocument()
  expect(screen.queryByText(ownHold.text!)).not.toBeInTheDocument()
  expect(screen.queryByText(ownHold.heldReason!)).not.toBeInTheDocument()
  expect(screen.queryByDisplayValue(editDraft)).not.toBeInTheDocument()
  expect(screen.queryByDisplayValue(holdDraft)).not.toBeInTheDocument()
})

test("discards private content on logout and ignores requests from older identities", async () => {
  const currentUser = writable<User | undefined>(moderator)
  const authService = auth.createAuthService({ initialUser: moderator })
  vi.spyOn(auth, "createAuthService").mockReturnValueOnce({
    ...authService,
    currentUser,
    init: vi.fn().mockResolvedValue(undefined),
  })
  const staleRead = Promise.withResolvers<ServerResponse<Discussion>>()
  const stalePost = Promise.withResolvers<ServerResponse<Comment>>()
  const outsider: User = {
    id: "outsider",
    name: "Another reader",
    email: "outsider@example.test",
  }
  const publicComment = {
    ...comment,
    id: "public-comment",
    text: "Visible to the next account",
  }
  const removed: Comment = {
    ...comment,
    id: "removed-comment",
    dateDeleted: dateCreated,
    text: null,
    deletedReason: "Private removal reason from the previous identity",
  }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(held, removed))
    .mockReturnValueOnce(staleRead.promise)
    .mockResolvedValue(discussion(publicComment))
  vi.mocked(postComment).mockReturnValueOnce(stalePost.promise)

  render(SimpleComment, {
    discussionId,
    title: "Moderation",
    currentUser: moderator,
  })
  await screen.findByText(held.text!)
  expect(screen.getByText(removed.deletedReason!)).toBeInTheDocument()
  await fireEvent.input(screen.getByPlaceholderText("Your comment"), {
    target: { value: "Old session draft" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Add comment" }))
  expect(postComment).toHaveBeenCalledWith(rootId, "Old session draft")

  currentUser.set(undefined)
  await waitFor(() => expect(getOneDiscussion).toHaveBeenCalledTimes(2))
  expect(screen.queryByText(held.text!)).not.toBeInTheDocument()
  expect(screen.queryByText(removed.deletedReason!)).not.toBeInTheDocument()

  currentUser.set(outsider)
  await screen.findByText(publicComment.text)
  const lateText = "Private mutation response from the previous identity"
  stalePost.resolve(
    success({ ...held, id: "old-session-post", text: lateText }, 201)
  )
  staleRead.resolve(discussion(held, removed))
  await Promise.all([staleRead.promise, stalePost.promise])
  await tick()
  expect(screen.getByText(publicComment.text)).toBeInTheDocument()
  expect(screen.queryByText(held.text!)).not.toBeInTheDocument()
  expect(screen.queryByText(removed.deletedReason!)).not.toBeInTheDocument()
  expect(screen.queryByText(lateText)).not.toBeInTheDocument()
})

const missingTopic: ServerResponse<Discussion> = {
  status: 404,
  ok: false,
  statusText: "Not Found",
  body: `Topic '${discussionId}' not found`,
}

test("loads a missing discussion after one successful creation", async () => {
  const initial = Promise.withResolvers<ServerResponse<Discussion>>()
  vi.mocked(getOneDiscussion)
    .mockReturnValueOnce(initial.promise)
    .mockResolvedValueOnce(discussion(comment))
  vi.mocked(createNewTopic).mockResolvedValueOnce(success("Topic created", 201))

  const webpage = { url: "https://example.org/a%2Fb/", title: "Spring" }
  vi.mocked(verifySelf).mockRejectedValueOnce({ status: 401 })
  render(SimpleComment, { discussionId, title: "Moderation", webpage })
  const draft = screen.getByPlaceholderText("Your comment")
  await fireEvent.input(draft, { target: { value: "First visit" } })
  initial.reject(missingTopic)
  expect(await screen.findByText(comment.text!)).toBeInTheDocument()
  expect(draft).toHaveValue("First visit")
  expect(createNewTopic).toHaveBeenCalledExactlyOnceWith(
    discussionId,
    "Moderation",
    false,
    webpage
  )
  expect(vi.mocked(getOneDiscussion).mock.calls).toEqual([
    [discussionId],
    [discussionId],
  ])
})

const duplicateTopic = { status: 409, body: "Discussion already exists" }

test("two first visitors keep their drafts and post to the same permanent root", async () => {
  const reads = [0, 1].map(() =>
    Promise.withResolvers<ServerResponse<Discussion>>()
  )
  for (const read of reads)
    vi.mocked(getOneDiscussion).mockReturnValueOnce(read.promise)
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion())
  vi.mocked(createNewTopic)
    .mockResolvedValueOnce(success("Topic created", 201))
    .mockRejectedValueOnce(duplicateTopic)
  const pages = [
    { url: "https://example.org/a/", title: "First" },
    { url: "https://example.org/b/", title: "Second" },
  ]
  const readers = pages.map(page =>
    within(showDiscussion(author, page).container)
  )
  const drafts = ["First draft", "Second draft"]
  for (const [i, reader] of readers.entries()) {
    await fireEvent.input(reader.getByPlaceholderText("Your comment"), {
      target: { value: drafts[i] },
    })
  }
  for (const read of reads) read.reject(missingTopic)
  await waitFor(() => expect(getOneDiscussion).toHaveBeenCalledTimes(4))
  expect(vi.mocked(createNewTopic).mock.calls).toEqual(
    pages.map(page => [discussionId, "Moderation", false, page])
  )
  expect(vi.mocked(getOneDiscussion).mock.calls).toEqual(
    Array(4).fill([discussionId])
  )
  expect(postComment).not.toHaveBeenCalled()
  for (const [i, reader] of readers.entries()) {
    const input = reader.getByPlaceholderText("Your comment")
    expect(input).toHaveValue(drafts[i])
    const button = reader.getByRole("button", { name: "Add comment" })
    expect(button).toBeEnabled()
    vi.mocked(postComment).mockResolvedValueOnce(
      success({ ...comment, id: "post-" + i, text: drafts[i] }, 201)
    )
    await fireEvent.click(button)
    await reader.findByText(drafts[i])
  }
  expect(vi.mocked(postComment).mock.calls).toEqual(
    drafts.map(text => [rootId, text])
  )
})

test.each([
  [duplicateTopic, 2, 404],
  [duplicateTopic, 2, 401],
  [{ status: 409, body: "Another conflict" }, 1, 409],
  [{ status: 503, body: duplicateTopic.body }, 1, 503],
] as const)(
  "creation failure %j stops after %i reads with status %i",
  async (failure, reads, status) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const initial = Promise.withResolvers<ServerResponse<Discussion>>()
    vi.mocked(getOneDiscussion)
      .mockReturnValueOnce(initial.promise)
      .mockRejectedValue(status === 401 ? { status } : missingTopic)
    vi.mocked(createNewTopic)
      .mockRejectedValueOnce(failure)
      .mockRejectedValue(missingTopic)
    showDiscussion(author)
    const draft = screen.getByPlaceholderText("Your comment")
    await fireEvent.input(draft, { target: { value: "No parent yet" } })
    initial.reject(missingTopic)
    expect(await screen.findByRole("alert")).toHaveTextContent(`(${status})`)
    expect(draft).toHaveValue("No parent yet")
    expect(getOneDiscussion).toHaveBeenCalledTimes(reads)
    expect(createNewTopic).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Add comment" })).toBeDisabled()
  }
)

test("shows the error from a failed creation without creating again", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  try {
    vi.mocked(getOneDiscussion).mockRejectedValueOnce(missingTopic)
    vi.mocked(createNewTopic)
      .mockRejectedValueOnce(missingTopic)
      .mockRejectedValue({
        ...missingTopic,
        body: "Creation route unavailable",
      })

    const { container } = showDiscussion()

    const alert = await screen.findByRole("alert")
    expect(createNewTopic).toHaveBeenCalledTimes(1)
    expect(alert).toHaveTextContent("(404)")
    expect(getOneDiscussion).toHaveBeenCalledTimes(1)
    expect(container.querySelector(".skeleton-comment")).toBeNull()
  } finally {
    log.mockRestore()
  }
})

test.each([
  [
    403,
    "Topic creation is restricted on this page",
    "TOPIC_CREATION_ALLOWED_PAGES",
  ],
  [403, "Topic creation requires a trusted origin", "ALLOW_ORIGIN"],
  [401, "Only administrators can create topics", "administrator"],
  [403, "Only administrators can create topics", "administrator"],
] as const)(
  "explains a %s creation denial (%s)",
  async (status, body, guidance) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      vi.mocked(getOneDiscussion).mockResolvedValueOnce(missingTopic)
      vi.mocked(createNewTopic).mockResolvedValue({
        status,
        ok: false,
        statusText: "Denied",
        body,
      })
      showDiscussion()
      await waitFor(() =>
        expect(log).toHaveBeenCalledWith(expect.stringContaining(guidance))
      )
      expect(screen.getByRole("alert")).toHaveTextContent(guidance)
      expect(getOneDiscussion).toHaveBeenCalledExactlyOnceWith(discussionId)
      expect(createNewTopic).toHaveBeenCalledExactlyOnceWith(
        discussionId,
        "Moderation",
        false,
        undefined
      )
      if (guidance !== "ALLOW_ORIGIN")
        expect(log).not.toHaveBeenCalledWith(
          expect.stringContaining("ALLOW_ORIGIN")
        )
    } finally {
      log.mockRestore()
    }
  }
)

test.each([
  [404, "Topic not found"],
  [404, "Topic 'another-discussion' not found"],
  [403, "User not authorized"],
  [503, "Service unavailable"],
] as const)(
  "a failed read (%s, %s) never starts another topic",
  async (status, body) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(getOneDiscussion).mockRejectedValueOnce({ status, body })
    showDiscussion(author)
    await screen.findByRole("alert")
    expect(getOneDiscussion).toHaveBeenCalledExactlyOnceWith(discussionId)
    expect(createNewTopic).not.toHaveBeenCalled()
    await fireEvent.input(screen.getByPlaceholderText("Your comment"), {
      target: { value: "No parent" },
    })
    expect(screen.getByRole("button", { name: "Add comment" })).toBeDisabled()
  }
)

test("an unrelated structured 404 shows an error without starting a topic", async () => {
  vi.mocked(getOneDiscussion).mockRejectedValueOnce({
    status: 404,
    body: { message: "Topic route unavailable", stack: "private details" },
  })
  const { container } = showDiscussion()
  const alert = await screen.findByRole("alert")
  expect(alert).toHaveTextContent("(404)")
  expect(alert).not.toHaveTextContent(
    /private details|Topic route|object Object/
  )
  expect(container.querySelector(".instructions, .skeleton-comment")).toBeNull()
  expect(createNewTopic).not.toHaveBeenCalled()
})

test("keeps Moderate open across a same-viewer refresh and returns focus on Escape", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment, child))
  const { rerender } = showDiscussion(moderator)
  await screen.findByText(child.text!)
  const row = rowFor(child.text!)
  const disclosure = row.getByRole("button", { name: "Moderate" })
  expect(disclosure).toHaveAttribute("aria-expanded", "false")
  expect(row.getByRole("button", { name: "Reply" })).toBeVisible()
  await fireEvent.click(disclosure)
  await rerender({ currentUser: { ...moderator } })
  expect(disclosure).toHaveAttribute("aria-expanded", "true")
  expect(row.getByRole("button", { name: "Remove" })).toBeVisible()
  const unpublish = row.getByRole("button", { name: "Unpublish" })
  unpublish.focus()
  await fireEvent.keyDown(unpublish, { key: "Escape" })
  expect(disclosure).toHaveFocus()
  expect(disclosure).toHaveAttribute("aria-expanded", "false")
  expect(row.queryByRole("button", { name: "Remove" })).toBeNull()
  expect(holdComment).not.toHaveBeenCalled()
})

test("owners can approve their own held comment but cannot remove it as another author", async () => {
  const owner = { ...moderator, isOwner: true, isAdmin: true }
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion({ ...held, user: owner })
  )
  showDiscussion(owner)
  await screen.findByText(held.text!)
  const row = rowFor(held.text!)
  expect(row.getByRole("status")).toHaveClass("comment-publication-status")
  expect(row.queryByRole("button", { name: "Reply" })).toBeNull()
  await fireEvent.click(row.getByRole("button", { name: "Moderate" }))
  for (const name of ["Edit", "Delete", "Approve"])
    expect(row.getByRole("button", { name })).toBeEnabled()
  expect(row.queryByRole("button", { name: "Remove" })).toBeNull()
})

test("returns focus on unpublish cancellation and clears the reason when access is denied", async () => {
  const privateComment = { ...held, id: "private" }
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion(comment, privateComment)
  )
  vi.mocked(holdComment).mockRejectedValueOnce({ status: 403 })
  const check = Promise.withResolvers<void>()
  const authService = auth.createAuthService({ initialUser: moderator })
  const reverify = vi
    .spyOn(authService, "reverify")
    .mockReturnValueOnce(check.promise)
  render(DiscussionDisplay, {
    discussionId,
    authService,
    currentUser: moderator,
  })
  await screen.findByText(comment.text!)
  await openMenu(comment.text!)
  const row = rowFor(comment.text!)
  const open = () => row.getByRole("button", { name: "Unpublish" })
  await fireEvent.input(screen.getByPlaceholderText("Your comment"), {
    target: { value: "Private draft" },
  })
  await fireEvent.click(open())
  expect(row.getByRole("textbox")).toHaveFocus()
  expect(row.getByText(/Only the original author and moderators/)).toBeVisible()
  await fireEvent.click(row.getByRole("button", { name: "Cancel" }))
  expect(open()).toHaveFocus()
  expect(holdComment).not.toHaveBeenCalled()
  await fireEvent.click(open())
  await fireEvent.input(row.getByRole("textbox"), {
    target: { value: "Private feedback" },
  })
  await fireEvent.click(row.getByRole("button", { name: "Unpublish comment" }))
  expect(
    await screen.findByText(/Moderator access could not be verified/)
  ).toBeVisible()
  expect(row.queryByRole("textbox")).toBeNull()
  expect(screen.queryByText(held.text!)).toBeNull()
  expect(screen.queryByRole("button", { name: "Moderate" })).toBeNull()
  expect(screen.getByPlaceholderText("Your comment")).toHaveValue("")
  expect(reverify).toHaveBeenCalledOnce()
  check.resolve()
  expect(await screen.findByText(held.text!)).toBeVisible()
  expect(holdComment).toHaveBeenCalledOnce()
  expect(screen.queryByDisplayValue("Private feedback")).toBeNull()
  await openMenu(comment.text!)
  await fireEvent.click(open())
  expect(row.getByRole("textbox")).toBeEnabled()
  expect(row.getByRole("textbox")).toHaveValue("")
})

test("confirms an author's deletion, restores focus on dismissal, and keeps visible replies", async () => {
  const request = Promise.withResolvers<ServerResponse<string>>()
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(comment, child))
    .mockResolvedValue(
      discussion({ ...comment, text: null, dateDeleted: new Date() }, child)
    )
  vi.mocked(deleteComment).mockReturnValueOnce(request.promise)
  showDiscussion(author)
  await screen.findByText(comment.text!)
  await openMenu(comment.text!)
  const trigger = rowFor(comment.text!).getByRole("button", { name: "Delete" })
  await fireEvent.click(trigger)
  const modal = within(screen.getByRole("dialog", { name: "Delete comment" }))
  expect(modal.getByRole("button", { name: "Cancel" })).toHaveFocus()
  expect(modal.queryByRole("textbox")).toBeNull()
  expect(modal.getByText(/Visible replies/)).toBeVisible()
  await fireEvent.click(modal.getByRole("button", { name: "Cancel" }))
  expect(trigger).toHaveFocus()
  expect(deleteComment).not.toHaveBeenCalled()
  await fireEvent.click(trigger)
  const submit = screen.getByRole("button", { name: "Delete comment" })
  await fireEvent.click(submit)
  expect(submit).toBeDisabled()
  await fireEvent.click(submit)
  expect(deleteComment).toHaveBeenCalledExactlyOnceWith(comment.id, undefined)
  request.resolve(success("Comment deleted", 202))
  const removed = await screen.findByText(/Comment unavailable/)
  expect(within(removed.closest("article")!).queryByRole("button")).toBeNull()
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(document.getElementById(comment.id)).toHaveFocus()
  expect(screen.getByText(child.text!)).toBeVisible()
})

test("allows only focused, empty, non-composing replies to handle Escape", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment, child))
  showDiscussion(author)
  await screen.findByText(child.text!)
  const trigger = (text: string) =>
    rowFor(text).getByRole("button", { name: "Reply" })
  await fireEvent.click(trigger(child.text!))
  const field = screen.getByPlaceholderText("Your reply")
  expect(field).toHaveFocus()
  const escape = { key: "Escape" }
  await fireEvent.keyDown(field, { ...escape, isComposing: true })
  expect(field).toHaveFocus()
  await fireEvent.input(field, { target: { value: "Typing" } })
  await fireEvent.keyDown(field, escape)
  expect(field).toHaveValue("Typing")
  await fireEvent.input(field, { target: { value: "" } })
  const cancel = screen.getByRole("button", { name: "Cancel" })
  cancel.focus()
  await fireEvent.keyDown(cancel, escape)
  expect(field).toBeInTheDocument()
  await openMenu(comment.text!)
  await fireEvent.click(
    rowFor(comment.text!).getByRole("button", { name: "Delete" })
  )
  field.focus()
  await fireEvent.keyDown(field, escape)
  expect(field).toBeInTheDocument()
  const modal = screen.getByRole("dialog")
  await fireEvent.keyDown(modal, escape)
  expect(screen.queryByRole("dialog")).toBeNull()
  field.focus()
  await fireEvent.keyDown(field, escape)
  expect(field).not.toBeInTheDocument()
  expect(trigger(child.text!)).toHaveFocus()
  expect(deleteComment).not.toHaveBeenCalled()
})

test("restores focus on immediate cancellation and gives the latest reply exclusive focus", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment, child))
  showDiscussion(author)
  await screen.findByText(child.text!)
  const trigger = (text: string) =>
    rowFor(text).getByRole("button", { name: "Reply" })
  await fireEvent.click(trigger(comment.text!))
  const field = screen.getByPlaceholderText("Your reply")
  expect(field).toHaveFocus()
  await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
  expect(trigger(comment.text!)).toHaveFocus()
  await fireEvent.click(trigger(comment.text!))
  await fireEvent.input(screen.getByPlaceholderText("Your reply"), {
    target: { value: "A draft" },
  })
  await fireEvent.click(trigger(child.text!))
  const active = screen.getByPlaceholderText("Your reply")
  expect(active).toHaveFocus()
  expect(active).toHaveValue("")
  expect(active.closest("li")?.id).toBe(child.id)
  expect(postComment).not.toHaveBeenCalled()
})

test("drops a pending removal and its private reason when moderator access ends", async () => {
  const request = Promise.withResolvers<ServerResponse<string>>()
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment))
  vi.mocked(deleteComment).mockReturnValueOnce(request.promise)
  const { rerender } = showDiscussion(moderator)
  await screen.findByText(comment.text!)
  await openMenu(comment.text!)
  await fireEvent.click(screen.getByRole("button", { name: "Remove" }))
  await fireEvent.input(
    screen.getByLabelText("Reason for removal (required)"),
    {
      target: { value: "Private reason" },
    }
  )
  await fireEvent.click(screen.getByRole("button", { name: "Remove comment" }))
  expect(deleteComment).toHaveBeenCalledExactlyOnceWith(
    comment.id,
    "Private reason"
  )
  await rerender({ currentUser: author, viewerRevision: 1 })
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(screen.queryByDisplayValue("Private reason")).toBeNull()
  request.resolve(success("Comment deleted", 202))
  await request.promise
  await screen.findByText(comment.text!)
  await openMenu(comment.text!)
  expect(screen.getByRole("button", { name: "Delete" })).toBeVisible()
  expect(screen.queryByRole("button", { name: "Remove" })).toBeNull()
  expect(getOneDiscussion).toHaveBeenCalledTimes(2)
})

test("names actions with text and keeps icons decorative across disclosure states", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion({ ...comment, user: moderator }, child)
  )
  showDiscussion(moderator)
  await screen.findByText(comment.text!)
  const row = rowFor(comment.text!)
  const trigger = row.getByRole("button", { name: "Moderate" })
  expect(trigger).toHaveAttribute("aria-expanded", "false")
  expect(trigger.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2)
  await fireEvent.click(trigger)
  expect(trigger).toHaveAttribute("aria-expanded", "true")
  for (const name of ["Reply", "Edit", "Delete", "Unpublish"])
    expect(
      row.getByRole("button", { name }).querySelector('svg[aria-hidden="true"]')
    ).toBeTruthy()
  await fireEvent.keyDown(row.getByRole("button", { name: "Unpublish" }), {
    key: "Escape",
  })
  expect(trigger).toHaveFocus()
  expect(trigger).toHaveAttribute("aria-expanded", "false")
})

test("keeps a private reason out of a redacted held row", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion({ ...held, text: null, isManuallyHeld: true }, child)
  )
  showDiscussion()
  await screen.findByText("Unpublished")
  expect(rowFor("Unpublished").queryByRole("button")).toBeNull()
  expect(screen.queryByText("Reason")).toBeNull()
  expect(screen.queryByText(held.heldReason!)).toBeNull()
})

test("checks access after a refusal without losing text while the viewer remains authorized", async () => {
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(comment))
  vi.mocked(postComment).mockRejectedValueOnce({ status: 403 })
  const authService = auth.createAuthService({ initialUser: author })
  const reverify = vi
    .spyOn(authService, "reverify")
    .mockResolvedValue(undefined)
  render(DiscussionDisplay, { discussionId, authService, currentUser: author })
  await screen.findByText(comment.text!)
  const draft = screen.getByPlaceholderText("Your comment")
  await fireEvent.input(draft, { target: { value: "Keep this" } })
  await fireEvent.submit(draft.closest("form")!)
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your draft is still here."
  )
  expect(draft).toHaveValue("Keep this")
  expect(reverify).toHaveBeenCalledOnce()
  expect(postComment).toHaveBeenCalledOnce()
})
