import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { tick } from "svelte"
import { beforeEach, expect, test, vi } from "vitest"
import {
  approveComment,
  getOneDiscussion,
  putComment,
} from "../../../apiClient"
import DiscussionDisplay from "../../../components/DiscussionDisplay.svelte"
import CommentDisplay from "../../../components/CommentDisplay.svelte"
import { createAuthService } from "../../../lib/auth-service"
import * as markdown from "../../../lib/comment-markdown"
import { loadCommentMarkdown } from "../../../lib/comment-markdown-loader"
import type { CommentMarkdownRenderer } from "../../../lib/comment-markdown-loader"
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

vi.mock("../../../lib/comment-markdown-loader", () => ({
  loadCommentMarkdown: vi.fn(),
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

const holdRenderer = () => {
  let resolve!: (renderer: CommentMarkdownRenderer) => void
  let reject!: (error: Error) => void
  const pending = new Promise<CommentMarkdownRenderer>((done, fail) => {
    resolve = done
    reject = fail
  })
  vi.mocked(loadCommentMarkdown).mockReturnValue(pending)
  return { resolve, reject, pending }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(loadCommentMarkdown).mockResolvedValue(
    markdown.renderCommentMarkdown
  )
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
  const loader = holdRenderer()
  const original = comment("editable", "**Original** 👩🏽‍💻")
  const updated = { ...original, text: "*Revised* 👩🏽‍💻" }
  vi.mocked(getOneDiscussion).mockResolvedValue(discussion(original))
  vi.mocked(putComment).mockResolvedValue(ok(updated))
  showDiscussion(author)

  const article = within(
    (await screen.findByText(original.text!)).closest("article")!
  )
  await fireEvent.click(article.getByRole("button", { name: /more options/ }))
  await fireEvent.click(article.getByRole("button", { name: "Edit" }))
  const field = article.getByPlaceholderText("Your edit")
  expect(field).toHaveValue(original.text)
  await fireEvent.input(field, { target: { value: updated.text } })
  await fireEvent.click(article.getByRole("button", { name: "Update comment" }))
  await screen.findByText(updated.text)
  loader.resolve(markdown.renderCommentMarkdown)
  expect(await screen.findByText("Revised")).toHaveProperty("tagName", "EM")
  expect(screen.queryByText("Original")).not.toBeInTheDocument()
  expect(putComment).toHaveBeenCalledWith(original.id, updated.text)
})

test("waits for a visible body and renders only text still visible after a viewer change", async () => {
  const loader = holdRenderer()
  const renderMarkdown = vi.fn(markdown.renderCommentMarkdown)
  const plain = comment("plain", "Ordinary first comment")
  const held = {
    ...comment("held", "**Private text**"),
    isApproved: false,
    isManuallyHeld: true,
  }
  const redacted = { ...held, text: null }
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(redacted))
    .mockResolvedValueOnce(discussion(plain, held))
    .mockResolvedValue(discussion(plain, redacted))
  const widget = showDiscussion(reviewer)

  await screen.findByText("Hidden pending moderation.")
  expect(loadCommentMarkdown).not.toHaveBeenCalled()

  await widget.rerender({ viewerRevision: 1 })
  await screen.findByText(plain.text!)
  await screen.findByText(held.text!)
  expect(loadCommentMarkdown).toHaveBeenCalled()

  await widget.rerender({ viewerRevision: 2, currentUser: undefined })
  await screen.findByText("Hidden pending moderation.")
  loader.resolve(renderMarkdown)
  await waitFor(() => expect(renderMarkdown).toHaveBeenCalledWith(plain.text))
  expect(renderMarkdown).not.toHaveBeenCalledWith(held.text)
  expect(screen.queryByText(/Private text/)).not.toBeInTheDocument()
})

test("keeps a deleting body and destroyed component out of a pending render", async () => {
  const loader = holdRenderer()
  const renderMarkdown = vi.fn(markdown.renderCommentMarkdown)
  const submitted = comment("deleting", "**Body to remove**")
  const widget = render(CommentDisplay, {
    comment: submitted,
    isDeleting: true,
    depth: 0,
    showReply: "",
    authService: createAuthService({}),
    onOpenCommentInput: () => vi.fn(),
  })

  expect(loadCommentMarkdown).not.toHaveBeenCalled()
  await widget.rerender({ isDeleting: false })
  await screen.findByText(submitted.text!)
  expect(loadCommentMarkdown).toHaveBeenCalled()
  await widget.rerender({ isDeleting: true })
  expect(screen.queryByText(/Body to remove/)).not.toBeInTheDocument()
  await widget.rerender({
    isDeleting: false,
    comment: { ...submitted, dateDeleted: new Date() },
  })
  await screen.findByText(/This comment was deleted/)
  await widget.rerender({ comment: comment("replacement", "**Replacement**") })
  await screen.findByText("**Replacement**")
  widget.unmount()
  loader.resolve(renderMarkdown)
  await loader.pending
  await tick()
  expect(renderMarkdown).not.toHaveBeenCalled()
  expect(
    screen.queryByText(/Body to remove|Replacement/)
  ).not.toBeInTheDocument()
})

const expectEscapedParagraphs = (body: Element, lines: string[]) => {
  const paragraphs = Array.from(body.children)
  expect(paragraphs.map(paragraph => paragraph.textContent)).toEqual(lines)
  for (const paragraph of paragraphs) {
    expect(paragraph.tagName).toBe("P")
    expect(paragraph).toHaveAttribute("dir", "auto")
    expect(paragraph.children).toHaveLength(0)
  }
}

test("keeps mixed-direction paragraphs escaped while loading and after a failed import", async () => {
  const loader = holdRenderer()
  const lines = ["שלום <em>Literal</em>", "A second line", "مرحبًا"]
  const source = `  ${lines[0]}\n\n${lines[1]}\n${lines[2]}  `
  vi.mocked(getOneDiscussion).mockResolvedValue(
    discussion(comment("offline", source))
  )
  const { container } = showDiscussion(author)

  await screen.findByText(/Literal/)
  const body = container.querySelector("#offline .comment-markdown")!
  expectEscapedParagraphs(body, lines)
  loader.reject(new Error("Markdown chunk unavailable"))
  await loader.pending.catch(() => {})
  await tick()

  expectEscapedParagraphs(body, lines)
  const article = within(body.closest("article")!)
  await fireEvent.click(article.getByRole("button", { name: /more options/ }))
  await fireEvent.click(article.getByRole("button", { name: "Edit" }))
  expect(article.getByPlaceholderText("Your edit")).toHaveValue(source)
})

test("falls back to escaped source when rendering fails for a visible comment", async () => {
  const lines = ["مرحبًا <em>Literal</em>", "**Plain fallback**"]
  const source = lines.join("\n")
  const display = vi.fn((text: string) => {
    if (text === source) {
      throw new Error("Unexpected renderer error")
    }
    return markdown.renderCommentMarkdown(text)
  })
  vi.mocked(loadCommentMarkdown).mockResolvedValue(display)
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
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(
      discussion(comment("fallback", source), redacted, removed)
    )
    .mockResolvedValue(
      discussion(comment("later", "**Later comment**"), redacted, removed)
    )
  const { container, rerender } = showDiscussion()

  await screen.findByText("Hidden pending moderation.")
  await waitFor(() => expect(display).toHaveBeenCalledExactlyOnceWith(source))
  const fallback = container.querySelector("#fallback .comment-markdown")!
  expectEscapedParagraphs(fallback, lines)
  expect(screen.queryByText("Never visible")).not.toBeInTheDocument()

  await rerender({ viewerRevision: 1 })
  expect(await screen.findByText("Later comment")).toHaveProperty(
    "tagName",
    "STRONG"
  )
})
