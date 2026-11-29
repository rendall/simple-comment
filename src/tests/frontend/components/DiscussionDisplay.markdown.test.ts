import { fireEvent, render, screen, within } from "@testing-library/svelte"
import { beforeEach, expect, test, vi } from "vitest"
import {
  approveComment,
  getOneDiscussion,
  putComment,
} from "../../../apiClient"
import DiscussionDisplay from "../../../components/DiscussionDisplay.svelte"
import { createAuthService } from "../../../lib/auth-service"
import * as markdown from "../../../lib/comment-markdown"
import type {
  Comment,
  Discussion,
  ServerResponse,
  User,
} from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../apiClient")>()),
  approveComment: vi.fn(),
  getOneDiscussion: vi.fn(),
  putComment: vi.fn(),
}))

vi.mock("../../../frontend-utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: () => "data:image/png;base64,",
}))

const discussionId = "markdown-topic"
const author = { id: "author", name: "**Author**" }
const reviewer = { id: "reviewer", name: "Reviewer", isModerator: true }
const dateCreated = new Date()

const comment = (id: string, text: string | null): Comment => ({
  id,
  text,
  dateCreated,
  parentId: discussionId,
  user: author,
  isApproved: true,
})

const ok = <T>(body: T): ServerResponse<T> => ({
  body,
  ok: true,
  status: 200,
  statusText: "OK",
})

const discussion = (...replies: Comment[]) =>
  ok<Discussion>({
    id: discussionId,
    title: "Markdown",
    dateCreated,
    isLocked: false,
    replies,
  })

const showDiscussion = (currentUser?: User) =>
  render(DiscussionDisplay, {
    discussionId,
    currentUser,
    authService: createAuthService({ initialUser: currentUser }),
  })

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

test("formats a historical published comment and its reply without re-moderating", async () => {
  const url = "https://example.test/earlier"
  const historical = {
    ...comment("historical", `Earlier visit: ${url}`),
    dateCreated: new Date("2023-01-01"),
    isApproved: undefined,
  }
  const reply = {
    ...comment("reply", "שלום **שוב**"),
    parentId: historical.id,
  }
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(historical, reply))
  showDiscussion()

  const link = await screen.findByRole("link", { name: url })
  const article = within(link.closest("article")!)
  expect(link).toHaveAttribute("href", url)
  expect(article.queryByRole("status")).not.toBeInTheDocument()
  expect(article.getByRole("button", { name: "Reply" })).toBeInTheDocument()
  expect(screen.getAllByText("**Author**")[0].tagName).toBe("P")
  const emphasis = screen.getByText("שוב")
  expect(emphasis.tagName).toBe("STRONG")
  expect(emphasis.closest("p")).toHaveAttribute("dir", "auto")
  expect(emphasis.closest("li")).toHaveClass("is-rtl")
})

test("renders authorized held text on refresh while leaving moderation metadata and placeholders literal", async () => {
  const held = {
    ...comment("held", "**Needs review**"),
    isApproved: false,
    heldReason: "**Reason**",
  }
  const redacted = {
    ...comment("redacted", null),
    isApproved: false,
    isManuallyHeld: true,
  }
  const deleted = {
    ...comment("deleted", "**Deleted body**"),
    dateDeleted: new Date(),
    deletedReason: "**Deletion reason**",
  }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(held, redacted, deleted))
    .mockResolvedValue(discussion(comment(held.id, "*Refreshed*"), redacted))
  vi.mocked(approveComment).mockResolvedValue(ok(held))
  showDiscussion(reviewer)

  const rendered = await screen.findByText("Needs review")
  expect(rendered.tagName).toBe("STRONG")
  const article = within(rendered.closest("article")!)
  expect(article.getByRole("status")).toHaveTextContent("**Reason**")
  expect(screen.getByText("Hidden pending moderation.")).toBeInTheDocument()
  expect(screen.getByText("**Deletion reason**").tagName).toBe("P")
  expect(screen.queryByText(/Deleted body/)).not.toBeInTheDocument()

  await fireEvent.click(article.getByRole("button", { name: /more options/ }))
  await fireEvent.click(article.getByRole("button", { name: "Approve" }))
  expect(await screen.findByText("Refreshed")).toHaveProperty("tagName", "EM")
  expect(approveComment).toHaveBeenCalledWith(held.id, held.text)
})

test("edits the original source and renders the updated comment", async () => {
  const original = comment("editable", "**Original** 👩🏽‍💻")
  const updated = { ...original, text: "*Revised* 👩🏽‍💻" }
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(original))
  vi.mocked(putComment).mockResolvedValue(ok(updated))
  showDiscussion(author)

  const article = within(
    (await screen.findByText("Original")).closest("article")!
  )
  await fireEvent.click(article.getByRole("button", { name: /more options/ }))
  await fireEvent.click(article.getByRole("button", { name: "Edit" }))
  const field = article.getByPlaceholderText("Your edit")
  expect(field).toHaveValue(original.text)
  await fireEvent.input(field, { target: { value: updated.text } })
  await fireEvent.click(article.getByRole("button", { name: "Update comment" }))
  expect(await screen.findByText("Revised")).toHaveProperty("tagName", "EM")
  expect(putComment).toHaveBeenCalledWith(original.id, updated.text)
})

test("falls back to escaped source when rendering fails for a visible comment", async () => {
  const source = "<em>Literal</em>\n**Plain fallback**"
  const display = vi
    .spyOn(markdown, "renderCommentMarkdown")
    .mockImplementationOnce(() => {
      throw new Error("Unexpected renderer error")
    })
  const redacted = {
    ...comment("redacted", null),
    isApproved: false,
    isManuallyHeld: true,
  }
  const removed = {
    ...comment("removed", "Never visible"),
    dateDeleted: new Date(),
    deletedReason: "Removed",
  }
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion(comment("fallback", source), redacted, removed)
  )
  const { container } = showDiscussion()

  await screen.findByText("Hidden pending moderation.")
  const fallback = container.querySelector("#fallback .comment-markdown p")
  expect(fallback?.textContent).toBe(source)
  expect(fallback?.children).toHaveLength(0)
  expect(screen.queryByText("Never visible")).not.toBeInTheDocument()
  expect(display).toHaveBeenCalledExactlyOnceWith(source)
})
