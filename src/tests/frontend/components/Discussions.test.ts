import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { beforeEach, afterEach, expect, test, vi } from "vitest"
import { tick } from "svelte"
import {
  apiRequest,
  getOneDiscussion,
  createNewTopic,
} from "../../../apiClient"
import { getTopicPage, type TopicPage } from "../../../entry/topic-browser"
import Discussions from "../../../entry/Discussions.svelte"
import { createAuthService } from "../../../lib/auth-service"
import type { User } from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", async orig => ({
  ...(await orig<typeof import("../../../apiClient")>()),
  getOneDiscussion: vi.fn(),
  createNewTopic: vi.fn(),
  apiRequest: vi.fn(),
}))
vi.mock("../../../entry/topic-browser", () => ({ getTopicPage: vi.fn() }))

const moderator: User = {
  id: "moderator",
  name: "Moderator",
  email: "staff@example.test",
  isModerator: true,
  privilege: 1,
}
const dateCreated = "2026-03-17T17:56:59Z"
const summary = {
  id: "VWvscAzMyN19Hc_H",
  discussionId: "books",
  title: "Book reviews",
  dateCreated,
  isLocked: false,
  commentCount: 2,
}
const page: TopicPage = { items: [summary], hasMore: false }
const first: TopicPage = {
  items: [
    {
      ...summary,
      id: "Ae_1",
      discussionId: "similar",
      isLocked: true,
      commentCount: 1,
    },
    {
      ...summary,
      id: "Ae_2",
      discussionId: "untitled",
      title: "",
      commentCount: 0,
    },
  ],
  hasMore: true,
}
const list = vi.mocked(getTopicPage)
const get = vi.mocked(getOneDiscussion)
const onAccessLost = vi.fn()
const open = (
  hash = "#discussions",
  currentUser = moderator,
  getViewerRevision = () => 1
) => {
  history.replaceState(null, "", hash)
  return render(Discussions, {
    authService: createAuthService({ initialUser: currentUser }),
    currentUser,
    hash,
    viewerRevision: 1,
    getViewerRevision,
    onAccessLost,
  })
}
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  Element.prototype.animate ??= vi.fn(() => ({
    cancel() {},
    finished: Promise.resolve(),
  })) as never
  vi.resetAllMocks()
  vi.spyOn(window, "scrollTo").mockImplementation(() => {})
  list.mockResolvedValue(first)
  get.mockResolvedValue({
    status: 200,
    statusText: "OK",
    ok: true,
    body: { ...summary, dateCreated: new Date(dateCreated), replies: [] },
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  history.replaceState(null, "", "/")
})
test("shows summary metadata and keeps search, sort, page, scroll and focus after return", async () => {
  const { rerender } = open()
  await screen.findByText("Book reviews")
  expect(screen.getByText("similar")).toBeVisible()
  expect(screen.getByText("Locked")).toBeVisible()
  expect(screen.getByText("1 comment")).toBeVisible()
  expect(screen.getByText("0 comments")).toBeVisible()
  expect(screen.getByText("Untitled discussion")).toBeVisible()
  expect(screen.queryByText("Create discussion")).toBeNull()
  expect(screen.queryByRole("button", { name: /Manage / })).toBeNull()
  expect(get).not.toHaveBeenCalled()
  expect(list).toHaveBeenLastCalledWith({
    q: "",
    page: 1,
    sort: "newest",
    limit: 25,
  })
  await fireEvent.input(screen.getByRole("searchbox"), {
    target: { value: "book" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Search" }))
  for (const sort of ["oldest", "title"]) {
    await fireEvent.change(screen.getByRole("combobox"), {
      target: { value: sort },
    })
    expect(list).toHaveBeenLastCalledWith({
      q: "book",
      page: 1,
      sort,
      limit: 25,
    })
  }
  list.mockResolvedValueOnce(page)
  await fireEvent.click(screen.getByRole("button", { name: "Next" }))
  const row = await screen.findByRole("link", { name: /books/ })
  expect(row).toHaveAttribute("href", "#discussions/books")
  expect(row).toHaveTextContent("2 comments")
  expect(list).toHaveBeenLastCalledWith({
    q: "book",
    page: 2,
    sort: "title",
    limit: 25,
  })
  vi.spyOn(window, "scrollY", "get").mockReturnValue(430)
  await fireEvent.click(row)
  await rerender({ hash: "#discussions/books" })
  await screen.findByText("No comments yet.")
  expect(get).toHaveBeenCalledWith("books")
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Book reviews"
  )
  expect(
    screen.getByRole("navigation", { name: "Breadcrumb" })
  ).toHaveTextContent(/Service home.*Discussions/)
  expect(screen.queryByText(/Back to/)).toBeNull()
  expect(screen.getByRole("link", { name: "Discussions" })).toHaveAttribute(
    "href",
    "#discussions"
  )
  await rerender({ hash: "#discussions" })
  expect(screen.getByRole("searchbox")).toHaveValue("book")
  expect(screen.getByRole("combobox")).toHaveValue("title")
  expect(screen.getByText("Page 2")).toBeVisible()
  expect(screen.getByRole("link", { name: /books/ })).toHaveFocus()
  expect(window.scrollTo).toHaveBeenCalledWith(0, 430)
  await fireEvent.click(screen.getByRole("button", { name: "Previous" }))
  expect(list).toHaveBeenLastCalledWith({
    q: "book",
    page: 1,
    sort: "title",
    limit: 25,
  })
})
test("the empty list offers owners a direct route to Connect without opening a form", async () => {
  list.mockResolvedValue({ items: [], hasMore: false })
  open("#discussions", {
    ...moderator,
    privilege: 3,
    isAdmin: true,
    isOwner: true,
  })
  expect(
    await screen.findByRole("link", { name: "Connect your website" })
  ).toHaveAttribute("href", "#connect")
  expect(screen.queryByLabelText("Discussion title")).toBeNull()
})

test("distinguishes no matches from no discussions and clears a search", async () => {
  list.mockResolvedValue({ items: [], hasMore: false })
  open()
  await screen.findByText("No discussions yet")
  expect(screen.queryByText("Connect your website")).toBeNull()
  await fireEvent.input(screen.getByRole("searchbox"), {
    target: { value: "Finance" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Search" }))
  expect(await screen.findByText(/No discussions match/)).toHaveTextContent(
    "Finance"
  )
  await fireEvent.click(screen.getByRole("button", { name: "Clear search" }))
  expect(await screen.findByText("No discussions yet")).toBeVisible()
  expect(screen.getByRole("searchbox")).toHaveValue("")
})
test("updates counts on another fetch and never invents zero on failure", async () => {
  list
    .mockResolvedValueOnce(page)
    .mockRejectedValueOnce(new Error("Invalid topic summary page"))
    .mockResolvedValueOnce({
      ...page,
      items: [{ ...summary, commentCount: 3 }],
    })
  open()
  expect(await screen.findByText("2 comments")).toBeVisible()
  await fireEvent.click(screen.getByRole("button", { name: "Search" }))
  await screen.findByRole("alert")
  expect(screen.queryByText("0 comments")).toBeNull()
  await fireEvent.click(screen.getByRole("button", { name: "Try again" }))
  expect(await screen.findByText("3 comments")).toBeVisible()
})

test("a loaded detail uses its ID without fetching the list or creating missing topics", async () => {
  get.mockRejectedValueOnce({ status: 404, body: "Topic 'books' not found" })
  const { rerender } = open("#discussions/books")
  expect(await screen.findByRole("alert")).toHaveTextContent("unavailable")
  expect(list).not.toHaveBeenCalled()
  expect(screen.getByRole("link", { name: "Discussions" })).toBeVisible()
  for (const segment of ["", "%ZZ", "bad%2Fname", "%2Fabout/extra"]) {
    await rerender({ hash: "#discussions/" + segment })
    expect(screen.getByRole("alert")).toHaveTextContent("invalid")
  }
  expect(get).toHaveBeenCalledTimes(1)
  expect(createNewTopic).not.toHaveBeenCalled()
})
test("an older result cannot replace a newer sort or its error", async () => {
  const old = Promise.withResolvers<TopicPage>()
  list.mockReturnValueOnce(old.promise).mockRejectedValueOnce({ status: 503 })
  open()
  await screen.findByText(/Loading discussions/)
  await fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "title" },
  })
  await screen.findByRole("alert")
  old.resolve(first)
  await old.promise
  await tick()
  expect(screen.queryByText("similar")).toBeNull()
  await fireEvent.click(screen.getByRole("button", { name: "Try again" }))
  expect(await screen.findByText("similar")).toBeVisible()
})
const admin = { ...moderator, privilege: 2, isAdmin: true }
const button = (name: string | RegExp) => screen.getByRole("button", { name })

test("preserves an exact pathname through search, setup, Back and direct reload", async () => {
  const discussionId = '/春/🌷 a%2Fb/</script>/"'
  const selected = { ...summary, id: "Km7pQ2nRx8Ld4s_a", discussionId }
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  list.mockResolvedValue({ items: [summary, selected], hasMore: false })
  get.mockResolvedValue({
    status: 200,
    statusText: "OK",
    ok: true,
    body: { ...selected, dateCreated: new Date(dateCreated), replies: [] },
  })

  const { rerender, unmount } = open("#discussions", admin)
  await screen.findByText(discussionId)
  await fireEvent.input(screen.getByRole("searchbox"), {
    target: { value: "a%2Fb" },
  })
  await fireEvent.click(button("Search"))
  expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ q: "a%2Fb" }))
  const row = (await screen.findByText(discussionId)).closest("a")!
  const hash = "#discussions/" + encodeURIComponent(discussionId)
  expect(row.hash).toBe(hash)
  await fireEvent.click(button(/Manage .*a%2Fb/))
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(
    discussionId
  )
  await fireEvent.click(button("Copy identifier"))
  expect(writeText).toHaveBeenCalledExactlyOnceWith(discussionId)
  const snippet = screen.getByText(
    /window.setSimpleCommentDiscussion/
  ).textContent!
  expect(snippet.match(/<\/script>/g)).toHaveLength(1)
  const argument = /window\.setSimpleCommentDiscussion\((.+)\)/.exec(
    snippet
  )![1]
  expect(JSON.parse(argument)).toBe(discussionId)

  await fireEvent.click(row)
  await rerender({ hash })
  await screen.findByText("No comments yet.")
  await rerender({ hash: "#discussions" })
  expect(screen.getByText(discussionId).closest("a")).toHaveFocus()
  await unmount()
  open(hash, admin)
  await screen.findByText("No comments yet.")
  expect(get.mock.calls).toEqual([[discussionId], [discussionId]])
  expect(list).toHaveBeenCalledTimes(2)
})

test("keeps setup in the correct listing row and ignores a late clipboard result", async () => {
  const pending = Promise.withResolvers<void>()
  const writeText = vi.fn().mockReturnValueOnce(pending.promise)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  const { rerender } = open("#discussions", admin)
  await screen.findByText("similar")
  expect(button("Create discussion")).toBeVisible()
  expect(button(/Manage .*similar/).closest("a")).toBeNull()
  await fireEvent.click(button(/Manage .*similar/))
  expect(screen.getByText("Use on website")).toBeVisible()
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue("similar")
  await fireEvent.click(button("Copy identifier"))
  expect(writeText).toHaveBeenCalledWith("similar")
  await fireEvent.click(button(/Manage .*untitled/))
  pending.resolve()
  await tick()
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue("untitled")
  expect(screen.queryByText("Identifier copied.")).toBeNull()
  expect(get).not.toHaveBeenCalled()
  await rerender({ hash: "#discussions/books" })
  await screen.findByText("No comments yet.")
  expect(screen.queryByText("books")).toBeNull()
  expect(screen.queryByText("Copy identifier")).toBeNull()
  expect(screen.queryByText("Use on website")).toBeNull()
})

test.each([
  { conflict: false, choice: undefined, expected: "books" },
  { conflict: true, choice: undefined, expected: "books-0000" },
  { conflict: false, choice: "  kevät-京都  ", expected: "kevät-京都" },
])(
  "offers immediate setup for the confirmed ID $expected",
  async ({ conflict, choice, expected }) => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    const { rerender } = open("#discussions", admin)
    await screen.findByText("similar")
    await fireEvent.input(screen.getByRole("searchbox"), {
      target: { value: "another" },
    })
    await fireEvent.click(button("Search"))
    vi.spyOn(Math, "random").mockReturnValue(0)
    if (conflict)
      vi.mocked(apiRequest).mockResolvedValueOnce(
        new Response("", { status: 409 })
      )
    vi.mocked(apiRequest).mockResolvedValueOnce(
      new Response("", { status: 201 })
    )
    const hash = "#discussions/" + encodeURIComponent(expected)
    get.mockResolvedValue({
      status: 200,
      statusText: "OK",
      ok: true,
      body: {
        ...summary,
        discussionId: expected,
        title: "Books",
        dateCreated: new Date(dateCreated),
        replies: [],
      },
    })
    await submitCreation("Books", choice)
    await waitFor(() => expect(location.hash).toBe(hash))
    await rerender({ hash: location.hash })
    await screen.findByText("No comments yet.")
    expect(get).toHaveBeenCalledExactlyOnceWith(expected)
    expect(screen.getByText("Use on website")).toBeVisible()
    expect(screen.getByLabelText("Discussion identifier")).toHaveValue(expected)
    await fireEvent.click(button("Copy identifier"))
    expect(writeText).toHaveBeenCalledExactlyOnceWith(expected)
    expect(
      screen.getByText(/window.setSimpleCommentDiscussion/)
    ).toHaveTextContent(`window.setSimpleCommentDiscussion("${expected}")`)
    await fireEvent.click(button("Dismiss"))
    expect(screen.queryByText("Use on website")).toBeNull()
    expect(screen.queryByText("Copy identifier")).toBeNull()
    await rerender({ hash: "#discussions" })
    expect(screen.getByRole("searchbox")).toHaveValue("another")
    await rerender({ hash })
    await screen.findByText("No comments yet.")
    expect(screen.queryByText("Use on website")).toBeNull()
    expect(apiRequest).toHaveBeenCalledTimes(conflict ? 2 : 1)
  }
)

test("a permission denial triggers a viewer check and clears results", async () => {
  list.mockResolvedValueOnce(first).mockRejectedValueOnce({ status: 403 })
  open()
  await screen.findByText("similar")
  await fireEvent.click(screen.getByRole("button", { name: "Next" }))
  await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce())
  expect(screen.queryByText("similar")).toBeNull()
})
test("returning after a denied detail reloads the list without the private search", async () => {
  get.mockRejectedValueOnce({ status: 403 })
  const { rerender } = open()
  await screen.findByText("similar")
  await fireEvent.input(screen.getByRole("searchbox"), {
    target: { value: "private" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Search" }))
  await fireEvent.click(await screen.findByRole("link", { name: /similar/ }))
  await rerender({ hash: "#discussions/similar" })
  await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce())
  list.mockResolvedValueOnce({ items: [], hasMore: false })
  await rerender({ hash: "#discussions" })
  await screen.findByText("No discussions yet")
  expect(screen.getByRole("searchbox")).toHaveValue("")
  expect(screen.queryByText("similar")).toBeNull()
  expect(list).toHaveBeenLastCalledWith({
    q: "",
    page: 1,
    sort: "newest",
    limit: 25,
  })
  expect(window.scrollTo).not.toHaveBeenCalled()
})

const submitCreation = async (value: string, choice?: string) => {
  await fireEvent.click(button("Create discussion"))
  const title = screen.getByLabelText("Discussion title")
  expect(title).toHaveFocus()
  await fireEvent.input(title, { target: { value } })
  if (choice) {
    await fireEvent.input(screen.getByLabelText("Discussion identifier"), {
      target: { value: choice },
    })
  }
  await fireEvent.submit(title.closest("form")!)
}

test("cancelling a chosen identifier discards the draft without a write", async () => {
  open("#discussions", admin)
  await screen.findByText("similar")
  await fireEvent.click(button("Create discussion"))
  await fireEvent.input(screen.getByLabelText("Discussion title"), {
    target: { value: "New discussion" },
  })
  await fireEvent.input(screen.getByLabelText("Discussion identifier"), {
    target: { value: "kevät-juhla" },
  })
  await fireEvent.click(button("Cancel"))
  await fireEvent.click(button("Create discussion"))
  expect(screen.getByLabelText("Discussion title")).toHaveValue("")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue("")
  expect(apiRequest).not.toHaveBeenCalled()
})

test.each([201, 409, 403])(
  "a changed viewer cannot continue a pending creation (%s)",
  async status => {
    let revision = 1
    open("#discussions", admin, () => revision)
    await screen.findByText("similar")
    const response = Promise.withResolvers<Response>()
    vi.mocked(apiRequest).mockReturnValueOnce(response.promise)
    await submitCreation("Books")
    revision++
    response.resolve(new Response("", { status }))
    await response.promise
    await tick()
    expect(apiRequest).toHaveBeenCalledOnce()
    expect(location.hash).toBe("#discussions")
    expect(onAccessLost).not.toHaveBeenCalled()
    expect(screen.queryByRole("alert")).toBeNull()
  }
)

test("leaving before hashchange is processed stops a collision retry", async () => {
  open("#discussions", admin)
  await screen.findByText("similar")
  const response = Promise.withResolvers<Response>()
  vi.mocked(apiRequest).mockReturnValueOnce(response.promise)
  await submitCreation("Books")
  location.hash = "#help"
  response.resolve(new Response("", { status: 409 }))
  await response.promise
  await tick()
  expect(apiRequest).toHaveBeenCalledOnce()
  expect(location.hash).toBe("#help")
})

test("a slow search leaves focus in a newly opened creation form", async () => {
  const delayed = Promise.withResolvers<TopicPage>()
  open("#discussions", admin)
  await screen.findByText("similar")
  list.mockReturnValueOnce(delayed.promise)
  await fireEvent.click(button("Search"))
  await fireEvent.click(button("Create discussion"))
  const title = screen.getByLabelText("Discussion title")
  await fireEvent.input(title, { target: { value: "New title" } })
  delayed.resolve(page)
  await screen.findByText("books")
  expect(title).toHaveFocus()
})

test.each([503, 403])(
  "shows setup immediately after creation and clears it on denial (read %s)",
  async status => {
    const { rerender } = open("#discussions", admin)
    await screen.findByText("similar")
    const read = Promise.withResolvers<Awaited<ReturnType<typeof get>>>()
    get.mockReturnValueOnce(read.promise)
    vi.mocked(apiRequest).mockResolvedValueOnce(
      new Response("Created", { status: 201 })
    )
    await submitCreation("books")
    await waitFor(() => expect(location.hash).toBe("#discussions/books"))
    await rerender({ hash: location.hash })
    expect(screen.getByText("Loading discussion…")).toBeVisible()
    expect(screen.getByText("Use on website")).toBeVisible()
    read.reject({ status })
    await screen.findByRole("alert")
    if (status === 403) {
      expect(screen.queryByText("Use on website")).toBeNull()
      expect(onAccessLost).toHaveBeenCalledOnce()
    } else {
      expect(screen.getByText("Use on website")).toBeVisible()
    }
  }
)

test("only the current creation can release its pending controls", async () => {
  const { rerender } = open("#discussions", admin)
  await screen.findByText("similar")
  const old = Promise.withResolvers<Response>()
  const current = Promise.withResolvers<Response>()
  vi.mocked(apiRequest)
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(current.promise)
  await submitCreation("first")
  await rerender({ hash: "#discussions/books" })
  await screen.findByText("No comments yet.")
  await rerender({ hash: "#discussions" })
  await submitCreation("second")
  old.reject({ status: 403 })
  await tick()
  await tick()
  expect(button("Cancel")).toBeDisabled()
  expect(screen.getByLabelText("Discussion title")).toBeDisabled()
  expect(onAccessLost).not.toHaveBeenCalled()
  current.reject({ status: 403 })
  await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce())
  expect(screen.getByRole("alert")).toBeVisible()
  expect(screen.queryByLabelText("Discussion title")).toBeNull()
  expect(button("Create discussion")).toBeEnabled()
})

const changeId = "Change discussion identifier"
const newLabel = "New discussion identifier"
const editIdentifier = async () => {
  await fireEvent.click(
    await screen.findByRole("button", { name: /Manage Book reviews/ })
  )
  await fireEvent.click(button(changeId))
  return screen.getByLabelText(newLabel)
}
const submitIdentifier = async (value: string) => {
  const input = await editIdentifier()
  await fireEvent.input(input, { target: { value } })
  await fireEvent.submit(input.closest("form")!)
  return input
}

test.each([2, 3])(
  "privilege %i can edit without saving invalid, unchanged or cancelled input",
  async privilege => {
    open("#discussions", { ...admin, privilege })
    const input = await editIdentifier()
    expect(input).toHaveFocus()
    expect(input).toHaveValue("similar")
    expect(screen.getByText(/automatic creation/i)).toBeVisible()
    expect(button("Save")).toBeDisabled()
    await fireEvent.submit(input.closest("form")!)
    await fireEvent.input(input, { target: { value: "invalid name" } })
    await fireEvent.submit(input.closest("form")!)
    expect(input).toHaveValue("invalid name")
    expect(screen.getByRole("alert")).toBeVisible()
    await fireEvent.input(input, { target: { value: "available" } })
    await fireEvent.click(button("Cancel"))
    expect(button(changeId)).toHaveFocus()
    expect(screen.getByLabelText("Discussion identifier")).toHaveValue(
      "similar"
    )
    expect(apiRequest).not.toHaveBeenCalled()
    expect(list).toHaveBeenCalledOnce()
  }
)

const changed = "Discussion identifier changed to"
test("surrounding spaces alone cannot trigger a rename", async () => {
  open("#discussions", admin)
  const input = await submitIdentifier("  similar  ")
  expect(button("Save")).toBeDisabled()
  expect(screen.queryByRole("alert")).toBeNull()
  await fireEvent.input(input, { target: { value: "   " } })
  await fireEvent.submit(input.closest("form")!)
  expect(screen.getByRole("alert")).toBeVisible()
  expect(apiRequest).not.toHaveBeenCalled()
})

test("trims a pasted name before validation and links to the saved value", async () => {
  open("#discussions", admin)
  vi.mocked(apiRequest).mockResolvedValueOnce(
    new Response(null, { status: 204 })
  )
  await submitIdentifier("  spring-festival\u00a0")
  expect(apiRequest).toHaveBeenCalledExactlyOnceWith("/topic/similar", {
    method: "PUT",
    body: "newDiscussionId=spring-festival&expectedId=" + first.items[0].id,
  })
  expect(
    await screen.findByRole("link", { name: "spring-festival" })
  ).toHaveAttribute("href", "#discussions/spring-festival")
})

test("can deliberately remove an existing trailing space without trimming the source", async () => {
  list.mockResolvedValueOnce({
    ...page,
    items: [{ ...summary, discussionId: "/spring " }],
  })
  open("#discussions", admin)
  const input = await editIdentifier()
  expect(input).toHaveValue("/spring ")
  expect(button("Save")).toBeDisabled()
  await fireEvent.submit(input.closest("form")!)
  expect(apiRequest).not.toHaveBeenCalled()
  vi.mocked(apiRequest).mockResolvedValueOnce(
    new Response(null, { status: 204 })
  )
  await fireEvent.input(input, { target: { value: "/spring" } })
  await fireEvent.click(button("Save"))
  expect(apiRequest).toHaveBeenCalledExactlyOnceWith("/topic/%2Fspring%20", {
    method: "PUT",
    body: "newDiscussionId=%2Fspring&expectedId=" + summary.id,
  })
})

test("renames a pathname exactly and refreshes the current page, link, copy and embed", async () => {
  const original = "/a%2Fb/"
  const next = "/Events/Spring 2026/+&=%252F/"
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  open("#discussions", admin)
  await screen.findByText("similar")
  await fireEvent.input(screen.getByRole("searchbox"), {
    target: { value: "book" },
  })
  await fireEvent.click(button("Search"))
  await fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "oldest" },
  })
  list.mockResolvedValueOnce({
    ...page,
    items: [{ ...summary, discussionId: original }],
  })
  await fireEvent.click(button("Next"))
  list.mockResolvedValueOnce({
    ...page,
    items: [{ ...summary, discussionId: next }],
  })
  vi.mocked(apiRequest).mockResolvedValueOnce(
    new Response(null, { status: 204 })
  )
  await submitIdentifier("  " + next + "  ")
  await screen.findByText(changed, { exact: false })
  expect(apiRequest).toHaveBeenCalledExactlyOnceWith("/topic/%2Fa%252Fb%2F", {
    method: "PUT",
    body:
      "newDiscussionId=%2FEvents%2FSpring%202026%2F%2B%26%3D%25252F%2F&expectedId=" +
      summary.id,
  })
  expect(list).toHaveBeenCalledTimes(5)
  expect(list).toHaveBeenLastCalledWith({
    q: "book",
    sort: "oldest",
    page: 2,
    limit: 25,
  })
  expect(screen.getByRole("link", { name: /Book reviews/ })).toHaveAttribute(
    "href",
    "#discussions/" + encodeURIComponent(next)
  )
  expect(screen.queryByText(original)).toBeNull()
  await fireEvent.click(button(/Manage Book reviews/))
  await fireEvent.click(button("Copy identifier"))
  expect(writeText).toHaveBeenCalledExactlyOnceWith(next)
  expect(
    screen.getByText(/window.setSimpleCommentDiscussion/)
  ).toHaveTextContent(JSON.stringify(next))
})

test.each([true, false])(
  "a confirmed rename survives a failed or filtered refresh (failed %s)",
  async failed => {
    open("#discussions", admin)
    await screen.findByText("similar")
    await fireEvent.input(screen.getByRole("searchbox"), {
      target: { value: "similar" },
    })
    await fireEvent.click(button("Search"))
    if (failed) list.mockRejectedValueOnce({ status: 503 })
    else list.mockResolvedValueOnce({ items: [], hasMore: false })
    vi.mocked(apiRequest).mockResolvedValueOnce(
      new Response(null, { status: 204 })
    )
    await submitIdentifier("moved")
    const notice = await screen.findByText(changed, { exact: false })
    expect(notice).toHaveTextContent("moved")
    expect(screen.getByRole("link", { name: "moved" })).toHaveAttribute(
      "href",
      "#discussions/moved"
    )
    if (failed) expect(screen.getByRole("alert")).toBeVisible()
    else expect(screen.getByText(/No discussions match/)).toBeVisible()
    expect(list).toHaveBeenCalledTimes(3)
    expect(apiRequest).toHaveBeenCalledOnce()
  }
)

test("keeps an occupied destination and offers to view it without retrying", async () => {
  open("#discussions", admin)
  vi.mocked(apiRequest).mockResolvedValueOnce(
    new Response(null, { status: 409 })
  )
  const input = await submitIdentifier("/a%252Fb/ ")
  expect(input).toHaveValue("/a%252Fb/")
  expect(input).toHaveFocus()
  expect(screen.getByRole("alert")).toHaveTextContent("similar")
  expect(screen.getByRole("alert")).toHaveTextContent("/a%252Fb/")
  expect(screen.getByRole("link", { name: "View discussion" })).toHaveAttribute(
    "href",
    "#discussions/%2Fa%25252Fb%2F"
  )
  await fireEvent.click(button("Cancel"))
  expect(screen.queryByRole("alert")).toBeNull()
  expect(list).toHaveBeenCalledOnce()
  expect(apiRequest).toHaveBeenCalledOnce()
})

test("a stale source must be selected afresh before saving", async () => {
  open("#discussions", admin)
  vi.mocked(apiRequest).mockResolvedValueOnce(
    new Response(null, { status: 404 })
  )
  await submitIdentifier("available")
  expect(screen.getByRole("alert")).toHaveTextContent(/no longer/)
  expect(screen.queryByRole("button", { name: /Manage/ })).toBeNull()
  expect(
    screen.getByRole("region", { name: "Discussion results" })
  ).toHaveFocus()
  list.mockResolvedValueOnce(page)
  await fireEvent.click(button("Refresh discussions"))
  expect(await screen.findByText("books")).toBeVisible()
  expect(apiRequest).toHaveBeenCalledOnce()
})

test.each(["network", "redirect", "unexpected", "server"])(
  "warns before retry on uncertain rename (%s)",
  async cause => {
    open("#discussions", admin)
    if (cause === "network")
      vi.mocked(apiRequest).mockRejectedValueOnce(new TypeError("private"))
    else {
      const status = cause === "redirect" ? 204 : cause === "server" ? 500 : 200
      const response = new Response(null, { status })
      if (cause === "redirect")
        Object.defineProperty(response, "redirected", { value: true })
      vi.mocked(apiRequest).mockResolvedValueOnce(response)
    }
    await submitIdentifier("available")
    expect(screen.getByRole("alert")).toHaveTextContent(/Check Discussions/)
    expect(screen.queryByText(/private/)).toBeNull()
    expect(list).toHaveBeenCalledOnce()
    expect(apiRequest).toHaveBeenCalledOnce()
  }
)

test.each(["navigation", "viewer", "sign-out"])(
  "ignores an obsolete rename after %s and submits once",
  async reason => {
    let revision = 1
    const { unmount } = open("#discussions", admin, () => revision)
    const pending = Promise.withResolvers<Response>()
    vi.mocked(apiRequest).mockReturnValueOnce(pending.promise)
    const input = await submitIdentifier("available")
    expect(input).toBeDisabled()
    await fireEvent.submit(input.closest("form")!)
    expect(apiRequest).toHaveBeenCalledOnce()
    if (reason === "navigation") location.hash = "#help"
    if (reason === "viewer") revision++
    if (reason === "sign-out") await unmount()
    pending.resolve(new Response(null, { status: 204 }))
    await pending.promise
    await tick()
    expect(list).toHaveBeenCalledOnce()
    expect(screen.queryByText(changed, { exact: false })).toBeNull()
  }
)

test.each([401, 403])(
  "permission loss while renaming clears private results (%i)",
  async status => {
    open("#discussions", admin)
    vi.mocked(apiRequest).mockResolvedValueOnce(new Response(null, { status }))
    await submitIdentifier("available")
    expect(screen.getByRole("alert")).toBeVisible()
    expect(onAccessLost).toHaveBeenCalledOnce()
    expect(screen.queryByText("similar")).toBeNull()
  }
)

test("keeps the active row until the rename response arrives", async () => {
  open("#discussions", admin)
  const pending = Promise.withResolvers<Response>()
  vi.mocked(apiRequest).mockReturnValueOnce(pending.promise)
  const input = await submitIdentifier("moved")
  const manage = screen.getAllByRole("button", { name: /^Manage / })
  for (const toggle of manage) expect(toggle).toBeDisabled()
  expect(button("Next")).toBeDisabled()
  expect(screen.getByRole("combobox")).toBeDisabled()
  expect(button("Search")).toBeDisabled()
  expect(input).toHaveValue("moved")
  list.mockResolvedValueOnce({
    ...page,
    items: [{ ...summary, discussionId: "moved" }],
  })
  pending.resolve(new Response(null, { status: 204 }))
  expect(await screen.findByText(changed, { exact: false })).toHaveTextContent(
    "moved"
  )
  expect(
    await screen.findByRole("button", { name: /Manage .*moved/ })
  ).toBeEnabled()
  expect(list).toHaveBeenCalledTimes(2)
  expect(apiRequest).toHaveBeenCalledOnce()
})
