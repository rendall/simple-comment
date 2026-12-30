import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { tick } from "svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  approveComment,
  getOneDiscussion,
  postComment,
} from "../../../apiClient"
import { getHeldComments } from "../../../entry/held-client"
import ReviewComments from "../../../entry/ReviewComments.svelte"
import { ApiNetworkError } from "../../../lib/public-error"
import { createAuthService } from "../../../lib/auth-service"
import {
  heldCursor,
  type HeldComment,
  type HeldPage,
} from "../../../lib/held-comments"

vi.mock("../../../entry/held-client", () => ({ getHeldComments: vi.fn() }))
vi.mock("../../../apiClient", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../apiClient")>()),
  approveComment: vi.fn(),
  postComment: vi.fn(),
  getOneDiscussion: vi.fn(),
}))
vi.mock("../../../frontend-utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: () => "data:image/png;base64,",
}))

const reviewer = {
  id: "moderator",
  name: "Moderator",
  email: "mod@example.test",
  privilege: 1,
  isModerator: true,
}
const first: HeldComment = {
  id: "first",
  text: "  Entire **raw** comment\n\n<link> & final line   ",
  dateCreated: "2026-01-03T09:00:00.000Z",
  author: { id: "author-one", name: "A. Writer" },
  heldReason: "Contains a link.",
  isManuallyHeld: false,
  parentId: "parent",
  topic: {
    id: "VWvscAzMyN19H_HO",
    discussionId: "topic-one",
    title: "A discussion",
  },
}
const second: HeldComment = {
  ...first,
  id: "second",
  parentId: "Km7pQ2nRx8Ld4sZa",
  text: "Another held comment",
  topic: {
    id: "Km7pQ2nRx8Ld4sZa",
    discussionId: "topic-two",
    title: "Another discussion",
  },
}
const page = (
  items: HeldComment[],
  nextCursor: string | null = null
): HeldPage => ({ items, nextCursor })
const load = vi.mocked(getHeldComments)
const approve = vi.mocked(approveComment)
const onAccessLost = vi.fn()
let revision = 0
const show = (hash = "#review") => {
  const authService = createAuthService({ initialUser: reviewer })
  return render(ReviewComments, {
    authService,
    currentUser: reviewer,
    viewerRevision: revision,
    getViewerRevision: () => revision,
    hash,
    onAccessLost,
  })
}
const button = (name: string) => screen.getByRole("button", { name })
const select = async (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
beforeEach(() => {
  vi.resetAllMocks()
  revision = 0
  history.replaceState(null, "", "/#review")
  vi.stubGlobal("scrollTo", vi.fn())
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    }
  )
  Element.prototype.animate ??= vi.fn(() => ({
    cancel() {},
    finished: Promise.resolve(),
  })) as never
})
afterEach(() => vi.unstubAllGlobals())

test("orders and pages both kinds of held comments, ignoring superseded reads", async () => {
  const delayed = Promise.withResolvers<HeldPage>()
  const hidden = { ...second, isManuallyHeld: true, heldReason: "Off topic." }
  load
    .mockReturnValueOnce(delayed.promise)
    .mockResolvedValueOnce(page([hidden], "more"))
    .mockResolvedValueOnce(page([hidden], "more"))
    .mockResolvedValueOnce(page([]))
    .mockResolvedValueOnce(page([hidden], "more"))
    .mockResolvedValueOnce(page([first, hidden]))
  show()
  expect(screen.queryByLabelText("Show")).toBeNull()
  expect(screen.getAllByRole("combobox")).toHaveLength(1)
  expect(screen.getByLabelText("Order")).toHaveDisplayValue("Oldest posted")
  expect(load).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ held: "all", order: "oldest" })
  )
  expect(screen.getByText(/Loading comments/)).toBeInTheDocument()
  await select("Order", "newest")
  expect(load).toHaveBeenLastCalledWith({
    held: "all",
    order: "newest",
    after: undefined,
  })
  await screen.findByText("Another held comment")
  delayed.resolve(page([first]))
  await tick()
  expect(screen.queryByText("A discussion")).toBeNull()
  expect(screen.getByText("Off topic.").tagName).toBe("BDI")
  expect(screen.getByText("Unpublished", { selector: "strong" })).toBeVisible()
  expect(
    button("Publish").querySelector('svg[aria-hidden="true"]')
  ).toBeTruthy()
  await fireEvent.click(button("Refresh"))
  await screen.findByText("Another held comment")
  await fireEvent.click(button("Next page"))
  expect(load).toHaveBeenLastCalledWith(
    expect.objectContaining({ held: "all", order: "newest", after: "more" })
  )
  expect(
    await screen.findByText(/no comments left on this page/i)
  ).toBeVisible()
  await fireEvent.click(button("Previous page"))
  expect(await screen.findByText("Another held comment")).toBeVisible()
  await select("Order", "oldest")
  expect(load).toHaveBeenLastCalledWith({
    held: "all",
    order: "oldest",
    after: undefined,
  })
  expect(await screen.findByText("A discussion")).toBeVisible()
  expect(screen.getAllByText("A. Writer")).toHaveLength(2)
})

test("distinguishes a failed read from an empty queue, with retry", async () => {
  load
    .mockRejectedValueOnce({ status: 503, body: "Private details" })
    .mockResolvedValueOnce(page([]))
  show()
  expect(await screen.findByRole("alert")).not.toHaveTextContent(
    "Private details"
  )
  expect(screen.queryByText(/no comments are awaiting moderation/i)).toBeNull()
  await fireEvent.click(button("Try again"))
  expect(
    await screen.findByText(
      "No comments are awaiting moderation or unpublished."
    )
  ).toBeVisible()
})

test("gives safe route guidance on automatic network failures without retrying approval", async () => {
  load
    .mockRejectedValueOnce(new ApiNetworkError("private"))
    .mockResolvedValueOnce(page([first]))
  approve.mockRejectedValueOnce(new ApiNetworkError("private"))
  show()
  expect(await screen.findByRole("alert")).toHaveTextContent(/API route/)
  await fireEvent.click(button("Try again"))
  await fireEvent.click(await screen.findByRole("button", { name: "Approve" }))
  const error = await screen.findByRole("alert")
  expect(error).toHaveTextContent(/could not be confirmed.*trailing slash/)
  expect(error).not.toHaveTextContent(/private|redirect/)
  expect(approve).toHaveBeenCalledOnce()
  expect(onAccessLost).not.toHaveBeenCalled()
})

test("sends full unmodified text once, retaining the item until confirmed", async () => {
  load.mockResolvedValue(page([first]))
  const pending =
    Promise.withResolvers<Awaited<ReturnType<typeof approveComment>>>()
  approve.mockReturnValueOnce(pending.promise)
  const { container } = show()
  const submit = await screen.findByRole("button", { name: "Approve" })
  expect(container.textContent).toContain(first.text)
  await fireEvent.click(submit)
  expect(submit).toBeDisabled()
  await fireEvent.click(submit)
  expect(approve).toHaveBeenCalledTimes(1)
  expect(approve).toHaveBeenCalledWith(first.id, first.text)
  expect(screen.getByText("A discussion")).toBeVisible()
  pending.resolve({
    ok: true,
    status: 200,
    statusText: "OK",
    body: "Comment approved",
  })
  await waitFor(() => expect(screen.queryByText("A discussion")).toBeNull())
  expect(screen.getByText(/Comment approved/)).toBeVisible()
})

test("shows errors by the item and requires a fresh review after a conflict", async () => {
  const changed = { ...first, text: "Replacement text" }
  load
    .mockResolvedValueOnce(page([first, second]))
    .mockResolvedValueOnce(page([changed, second]))
  approve
    .mockRejectedValueOnce({ status: 503, body: "private" })
    .mockRejectedValueOnce({ status: 409 })
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: "OK",
      body: "Comment approved",
    })
  show()
  await screen.findByText("A discussion")
  const row = () => within(screen.getByText("A discussion").closest("article")!)
  const approveFirst = () =>
    fireEvent.click(row().getByRole("button", { name: "Approve" }))
  await approveFirst()
  expect(await row().findByRole("alert")).not.toHaveTextContent("private")
  await approveFirst()
  expect(await screen.findByText(changed.text)).toBeVisible()
  expect(row().getByRole("alert")).toHaveTextContent(/changed/i)
  expect(approve).toHaveBeenCalledTimes(2)
  await approveFirst()
  expect(approve).toHaveBeenLastCalledWith(first.id, changed.text)
})

test.each([401, 403])(
  "drops private content on rejected approval %i",
  async status => {
    load.mockResolvedValueOnce(page([first]))
    approve.mockRejectedValueOnce({ status })
    show()
    await fireEvent.click(
      await screen.findByRole("button", { name: "Approve" })
    )
    await waitFor(() => expect(onAccessLost).toHaveBeenCalledTimes(1))
    expect(screen.queryByText("A discussion")).toBeNull()
  }
)

const topic = (item: HeldComment, approved = false) => {
  const dateCreated = new Date(item.dateCreated)
  const topic = item.topic!
  const user = item.author!
  const parent = {
    id: "parent",
    parentId: topic.id,
    user,
    dateCreated,
    text: "Surrounding discussion",
  }
  const target = {
    id: item.id,
    parentId: item.parentId,
    text: item.text,
    user,
    dateCreated,
    isApproved: approved,
  }
  const child = {
    ...parent,
    id: "child",
    parentId: item.id,
    text: "Nested response",
  }
  return {
    ok: true as const,
    status: 200,
    statusText: "OK",
    body: {
      ...topic,
      isLocked: false,
      dateCreated,
      replies: [parent, target, child],
    },
  }
}

test("opens a nested item, keeps it after approval, advances by cursor and restores queue position", async () => {
  const selected = { ...first, text: "Review this nested comment" }
  load
    .mockResolvedValueOnce(page([first]))
    .mockResolvedValueOnce(page([second], "next-page"))
    .mockResolvedValueOnce(page([selected], heldCursor(selected)))
    .mockResolvedValueOnce(page([second]))
    .mockResolvedValueOnce(page([]))
    .mockResolvedValueOnce(page([second]))
  const read = vi.mocked(getOneDiscussion)
  read
    .mockResolvedValueOnce(topic(selected))
    .mockResolvedValueOnce(topic(selected, true))
    .mockResolvedValueOnce(topic(second))
  approve.mockResolvedValueOnce({
    ok: true,
    status: 200,
    statusText: "OK",
    body: "Comment approved",
  })
  const { rerender } = show()
  await screen.findByText("A discussion")
  await select("Order", "newest")
  await fireEvent.click(
    await screen.findByRole("button", { name: "Next page" })
  )
  await screen.findByText("Review this nested comment")
  vi.stubGlobal("scrollY", 300)
  await fireEvent.click(button("Open in context"))
  expect(location.hash).toEqual("#review/topic-one/first")
  await rerender({ hash: location.hash })
  await screen.findByText("Surrounding discussion")
  const bar = screen.getByRole("region", { name: "Review navigation" })
  expect(within(bar).getByRole("heading", { level: 1 })).toHaveTextContent(
    "A discussion"
  )
  expect(bar).toContainElement(button("Next review item"))
  expect(
    within(bar).getByRole("link", { name: "Back to Moderate comments" })
  ).toHaveAttribute("href", "#review")
  const selectedRow = document.getElementById("first")!
  expect(selectedRow).toHaveAttribute("aria-current", "true")
  expect(document.getElementById("parent")).toContainElement(selectedRow)
  expect(selectedRow).toContainElement(document.getElementById("child"))
  const row = within(selectedRow)
  await fireEvent.click(row.getAllByRole("button", { name: "Moderate" })[0])
  await fireEvent.click(row.getByRole("button", { name: "Approve" }))
  await screen.findByText(/now published/)
  expect(screen.getByText("Review this nested comment")).toBeVisible()
  expect(location.hash).toEqual("#review/topic-one/first")
  await fireEvent.click(button("Next review item"))
  expect(load).toHaveBeenLastCalledWith({
    held: "all",
    order: "newest",
    limit: 1,
    after: heldCursor(selected),
  })
  await waitFor(() => expect(location.hash).toEqual("#review/topic-two/second"))
  await rerender({ hash: location.hash })
  expect(await screen.findByText("Another held comment")).toBeVisible()
  expect(read).toHaveBeenLastCalledWith("topic-two")
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Another discussion"
  )
  expect(document.getElementById("second")).toHaveAttribute(
    "aria-current",
    "true"
  )
  await fireEvent.click(button("Next review item"))
  await screen.findByText(/no more comments/i)
  expect(location.hash).toEqual("#review/topic-two/second")
  await fireEvent.click(
    screen.getByRole("link", { name: /Back to Moderate comments/ })
  )
  await waitFor(() => expect(location.hash).toBe("#review"))
  await rerender({ hash: location.hash })
  expect(load).toHaveBeenLastCalledWith({
    held: "all",
    order: "newest",
    after: "next-page",
  })
  expect(await screen.findByText("Another discussion")).toBeVisible()
  expect(screen.getByLabelText("Order")).toHaveValue("newest")
  expect(screen.getByRole("article")).toHaveFocus()
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 300)
})

test("reopens a nested reply on refresh with the exact pathname and comment ID", async () => {
  const discussionId = "/Åland/Spring Festival/a%2Fb/"
  const selected = {
    ...first,
    id: "Wt3bN8kYj1F_6vPe",
    topic: { ...first.topic!, discussionId, title: "" },
    text: "Selected for review",
  }
  load.mockResolvedValueOnce(page([selected]))
  const { unmount } = show()
  expect(await screen.findByText(discussionId)).toBeVisible()
  await fireEvent.click(button("Open in context"))
  expect(location.hash).toBe(
    "#review/%2F%C3%85land%2FSpring%20Festival%2Fa%252Fb%2F/" + selected.id
  )
  unmount()

  vi.mocked(getOneDiscussion).mockResolvedValueOnce(topic(selected))
  show(location.hash)
  await screen.findByText(selected.text)
  expect(getOneDiscussion).toHaveBeenCalledExactlyOnceWith(discussionId)
  const row = document.getElementById(selected.id)!
  expect(row).toHaveAttribute("aria-current", "true")
  expect(document.getElementById(selected.parentId)).toContainElement(row)
  const actions = within(screen.getByText(selected.text).closest("article")!)
  await fireEvent.click(actions.getByRole("button", { name: "Moderate" }))
  expect(actions.getByRole("button", { name: "Approve" })).toBeEnabled()
  expect(actions.getByRole("button", { name: "Remove" })).toBeEnabled()
})

test.each(["#review/%2Fbad%/held", "#review/%2Fone/two/held"])(
  "never opens a substitute discussion for %s",
  async hash => {
    show(hash)
    expect(await screen.findByRole("alert")).toHaveTextContent(/unavailable/i)
    expect(getOneDiscussion).not.toHaveBeenCalled()
  }
)

test("keeps unavailable contexts reviewable and does not invent a topic", async () => {
  load.mockResolvedValueOnce(page([{ ...first, topic: null, author: null }]))
  show()
  expect(await screen.findByText("Discussion unavailable")).toBeVisible()
  expect(screen.getByText("Unknown author")).toBeVisible()
  expect(button("Approve")).toBeEnabled()
  expect(screen.queryByRole("button", { name: "Open in context" })).toBeNull()
  expect(getOneDiscussion).not.toHaveBeenCalled()
})

test("ignores an obsolete read from the previous viewer", async () => {
  const delayed = Promise.withResolvers<HeldPage>()
  load.mockReturnValueOnce(delayed.promise)
  show()
  revision++
  delayed.resolve(page([first]))
  await delayed.promise
  await tick()
  expect(screen.queryByText("A discussion")).toBeNull()
})

test("does not treat an unrelated successful page as approval", async () => {
  load.mockResolvedValueOnce(page([first]))
  approve.mockResolvedValueOnce({
    ok: true,
    status: 200,
    statusText: "OK",
    body: "<html>private</html>",
  })
  show()
  await fireEvent.click(await screen.findByRole("button", { name: "Approve" }))
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /could not be confirmed/
  )
  expect(screen.getByText("A discussion")).toBeVisible()
  expect(document.body).not.toHaveTextContent("private")
})

test("denied in-context approval purges the held row through the host", async () => {
  const selected = { ...first, text: "Confidential content" }
  load.mockResolvedValueOnce(page([selected]))
  vi.mocked(getOneDiscussion).mockResolvedValueOnce(topic(selected))
  approve.mockRejectedValueOnce({ status: 403, body: "User not authorized" })
  const { rerender } = show()
  await fireEvent.click(
    await screen.findByRole("button", { name: "Open in context" })
  )
  await rerender({ hash: location.hash })
  await screen.findByText("Surrounding discussion")
  const row = within(document.getElementById("first")!)
  await fireEvent.click(row.getAllByRole("button", { name: "Moderate" })[0])
  await fireEvent.click(row.getByRole("button", { name: "Approve" }))
  await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce())
  expect(approve).toHaveBeenCalledOnce()
  expect(screen.queryByText(selected.text)).toBeNull()
  expect(screen.queryByRole("button", { name: "Next review item" })).toBeNull()
  await rerender({ hash: "#review" })
  expect(load).toHaveBeenCalledOnce()
  expect(screen.queryByText(selected.text)).toBeNull()
})

test("shows both states on entry and restores queue focus after publishing", async () => {
  const manual = { ...second, isManuallyHeld: true, text: "  سطر\n ثانٍ  " }
  load.mockResolvedValueOnce(page([manual, first]))
  const pending =
    Promise.withResolvers<Awaited<ReturnType<typeof approveComment>>>()
  approve.mockReturnValueOnce(pending.promise)
  show()
  const submit = await screen.findByRole("button", { name: "Publish" })
  expect(screen.queryByLabelText("Show")).toBeNull()
  expect(button("Approve")).toBeEnabled()
  await fireEvent.click(submit)
  expect(button("Publishing…")).toBeDisabled()
  expect(approve).toHaveBeenCalledWith(manual.id, manual.text)
  pending.resolve({
    ok: true,
    status: 200,
    statusText: "OK",
    body: "Comment approved",
  })
  expect(await screen.findByText("Comment published.")).toBeVisible()
  expect(screen.queryByText("Another discussion")).toBeNull()
  await waitFor(() =>
    expect(screen.getByText("A discussion").closest("article")).toHaveFocus()
  )
})

test("separates the automatic status from a missing reason", async () => {
  load.mockResolvedValueOnce(page([{ ...first, heldReason: null }]))
  show()
  expect(
    await screen.findByText("Awaiting moderation", { selector: "strong" })
  ).toBeVisible()
  expect(screen.getByText("No reason recorded")).toBeVisible()
  expect(
    button("Approve").querySelector('svg[aria-hidden="true"]')
  ).toBeTruthy()
})

test("keeps a draft only through selections in the same discussion", async () => {
  const sibling = { ...first, id: "next", text: "Next here" }
  const read = vi.mocked(getOneDiscussion)
  read
    .mockResolvedValueOnce(topic(first))
    .mockResolvedValueOnce(topic(sibling))
    .mockResolvedValueOnce(topic(second))
    .mockResolvedValueOnce(topic(first))
  const { rerender } = show("#review/topic-one/first")
  const editor = () => screen.findByPlaceholderText("Your comment")
  await fireEvent.input(await editor(), { target: { value: "Unsent" } })
  await rerender({ hash: "#review/topic-one/next" })
  expect(await editor()).toHaveValue("Unsent")
  await rerender({ hash: "#review/topic-two/second" })
  expect(await editor()).toHaveValue("")
  await rerender({ hash: "#review/topic-one/first" })
  expect(await editor()).toHaveValue("")
})

test("keeps the active save mounted before advancing a review", async () => {
  load.mockResolvedValueOnce(page([first]))
  vi.mocked(getOneDiscussion).mockResolvedValueOnce(topic(first))
  const pending =
    Promise.withResolvers<Awaited<ReturnType<typeof postComment>>>()
  vi.mocked(postComment).mockReturnValueOnce(pending.promise)
  const { rerender } = show()
  await fireEvent.click(
    await screen.findByRole("button", { name: "Open in context" })
  )
  await rerender({ hash: location.hash })
  const draft = await screen.findByPlaceholderText("Your comment")
  await fireEvent.input(draft, { target: { value: "Answer" } })
  await fireEvent.submit(draft.closest("form")!)
  expect(button("Next review item")).toBeDisabled()
  pending.reject({ status: 503 })
  await screen.findByRole("alert")
  expect(button("Next review item")).toBeEnabled()
  expect(draft).toHaveValue("Answer")
})

test("keeps context through failed advancement and retries from the same cursor", async () => {
  const pending = Promise.withResolvers<HeldPage>()
  load
    .mockResolvedValueOnce(page([first]))
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(page([]))
  vi.mocked(getOneDiscussion).mockResolvedValueOnce(topic(first))
  const { rerender } = show()
  await fireEvent.click(
    await screen.findByRole("button", { name: "Open in context" })
  )
  await rerender({ hash: location.hash })
  await screen.findByText("Nested response")
  const bar = screen.getByRole("region", { name: "Review navigation" })
  const advance = button("Next review item")
  advance.focus()
  await fireEvent.click(advance)
  expect(advance).toHaveAttribute("aria-disabled", "true")
  expect(advance).toHaveAttribute("aria-busy", "true")
  await fireEvent.click(advance)
  expect(load).toHaveBeenCalledTimes(2)
  expect(advance).toHaveFocus()
  pending.reject({ status: 503 })
  expect(await within(bar).findByRole("alert")).toHaveTextContent(
    /could not be loaded/
  )
  expect(document.getElementById("first")).toHaveAttribute(
    "aria-current",
    "true"
  )
  await fireEvent.click(button("Next review item"))
  expect(advance).toHaveFocus()
  expect(load.mock.calls[2]).toEqual(load.mock.calls[1])
  expect(await within(bar).findByRole("status")).toHaveTextContent(/No more/)
})
