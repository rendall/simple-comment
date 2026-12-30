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
test("distinguishes no matches from no discussions and clears a search", async () => {
  list.mockResolvedValue({ items: [], hasMore: false })
  open()
  await screen.findByText("There are no discussions yet.")
  await fireEvent.input(screen.getByRole("searchbox"), {
    target: { value: "Finance" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Search" }))
  expect(await screen.findByText(/No discussions match/)).toHaveTextContent(
    "Finance"
  )
  await fireEvent.click(screen.getByRole("button", { name: "Clear search" }))
  expect(await screen.findByText("There are no discussions yet.")).toBeVisible()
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
const owner = { ...admin, privilege: 3, isOwner: true }
const webpages = [
  { title: "Lukupiiri · 春", url: "https://example.org/%E6%98%A5/%2F/" },
  { title: "<i>Book list</i>", url: "http://example.org:8080/books" },
]

test("shows each saved page between the owner’s discussion title and its identifier", async () => {
  list.mockResolvedValue({
    items: [
      { ...summary, webpages },
      { ...first.items[1], webpages: [] },
    ],
    hasMore: false,
  })
  const { rerender } = open("#discussions", owner)
  const title = await screen.findByText("Book reviews")
  const row = title.closest("li")!
  expect(list).toHaveBeenCalledTimes(1)
  expect(list).toHaveBeenCalledWith(
    expect.objectContaining({ includeWebpages: true })
  )
  expect(row).toHaveTextContent(
    /Book reviews.*Lukupiiri · 春.*example.org\/春\/%2F\/.*<i>Book list<\/i>.*http:\/\/example.org:8080\/books.*books.*2 comments/
  )
  expect(row.querySelector("i")).toBeNull()
  const links = row.querySelectorAll("a")
  expect(links).toHaveLength(3)
  expect(links[0]).toHaveAttribute("href", "#discussions/books")
  webpages.forEach(({ url }, i) => {
    const link = links[i + 1]
    expect(link).toHaveAttribute("href", url)
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noopener noreferrer")
    expect(link.parentElement!.closest("a")).toBeNull()
  })
  expect(
    screen.getByText("untitled").closest("li")!.querySelectorAll("a")
  ).toHaveLength(1)
  await fireEvent.click(links[0])
  await rerender({ hash: "#discussions/books" })
  await screen.findByText("No comments yet.")
  await rerender({ hash: "#discussions" })
  expect(screen.getByText("Book reviews").closest("a")).toHaveFocus()
  expect(list).toHaveBeenCalledTimes(1)
})

test("keeps a long fallback address once and names an untitled discussion by its identifier", async () => {
  const url = "https://example.org/" + "a".repeat(300)
  list.mockResolvedValue({
    items: [
      { ...summary, title: "", webpages: [{ url, title: url.slice(0, 256) }] },
    ],
    hasMore: false,
  })
  open("#discussions", owner)
  const discussion = await screen.findByRole("link", {
    name: "Untitled discussion (books)",
  })
  expect(discussion).toHaveAttribute("href", "#discussions/books")
  expect(screen.queryByText(url.slice(0, 256))).toBeNull()
  expect(screen.getByText(url.slice(8)).closest("a")).toHaveAttribute(
    "href",
    url
  )
})

test.each([admin, moderator])(
  "does not display page details to non-owners ($privilege)",
  async viewer => {
    list.mockResolvedValue({
      items: [{ ...summary, webpages }],
      hasMore: false,
    })
    open("#discussions", viewer)
    await screen.findByText("Book reviews")
    expect(list.mock.calls[0][0]).not.toHaveProperty("includeWebpages", true)
    expect(screen.queryByText(webpages[0].title)).toBeNull()
    expect(
      screen.getAllByRole("link").some(a => a.hasAttribute("target"))
    ).toBe(false)
  }
)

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

test.each([false, true])(
  "offers immediate setup for the confirmed ID (collision %s)",
  async conflict => {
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
    const expected = conflict ? "books-0000" : "books"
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
    await submitCreation("Books")
    await waitFor(() => expect(location.hash).toBe("#discussions/" + expected))
    await rerender({ hash: location.hash })
    await screen.findByText("No comments yet.")
    expect(get).toHaveBeenCalledExactlyOnceWith(expected)
    expect(screen.getByText("Use on website")).toBeVisible()
    expect(screen.getByLabelText("Discussion identifier")).toHaveValue(expected)
    expect(
      screen.getByText(/window.setSimpleCommentDiscussion/)
    ).toHaveTextContent(`window.setSimpleCommentDiscussion("${expected}")`)
    await fireEvent.click(button("Dismiss"))
    expect(screen.queryByText("Use on website")).toBeNull()
    expect(screen.queryByText("Copy identifier")).toBeNull()
    await rerender({ hash: "#discussions" })
    expect(screen.getByRole("searchbox")).toHaveValue("another")
    await rerender({ hash: "#discussions/" + expected })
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
  await screen.findByText("There are no discussions yet.")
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

const submitCreation = async (value: string) => {
  await fireEvent.click(button("Create discussion"))
  const title = screen.getByLabelText("Discussion title")
  expect(title).toHaveFocus()
  expect(screen.queryByLabelText("Discussion identifier")).toBeNull()
  await fireEvent.input(title, { target: { value } })
  await fireEvent.submit(title.closest("form")!)
}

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
