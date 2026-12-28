import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import Connect from "../../../entry/Connect.svelte"
import { parsePage, selectionModule } from "../../../entry/connection"

vi.hoisted(() => {
  process.env.SIMPLE_COMMENT_API_URL = "/.netlify/functions"
})

const request = vi.fn<typeof fetch>()
const lost = vi.fn()
const view = (api = "*/.netlify/functions") =>
  render(Connect, {
    api,
    viewerRevision: 1,
    getViewerRevision: () => 1,
    onAccessLost: lost,
  })
const input = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } })
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }))
const address =
  "https://blog.example.org/blog/spring-festival/?private=key#draft"
const path = "/blog/spring-festival/"
const check = async (url = address) => {
  await input("Webpage address", url)
  await click("Continue")
}
const miss = () =>
  request.mockResolvedValueOnce(
    new Response(`Topic '${path}' not found`, { status: 404 })
  )
const embed = () =>
  screen.getByLabelText<HTMLTextAreaElement>("Embed HTML").value
const topic = {
  id: "permanent",
  title: "Spring Festival",
  discussionId: path,
  isLocked: false,
  dateCreated: "2026-03-20T00:00:00Z",
  commentCount: 2,
}
beforeEach(() => {
  vi.stubGlobal("location", new URL("https://garden.netlify.app/#connect"))
  request.mockReset().mockRejectedValue(new Error("unexpected"))
  vi.stubGlobal("fetch", request)
})
afterEach(() => vi.unstubAllGlobals())

test.each([
  ["https://a.com", "/", "a.com"],
  [address, path, "Spring Festival"],
  ["https://a.com/R/kevät-juhla/", "/R/kevät-juhla/", "Kevät Juhla"],
  ["https://a.com/R/kev%C3%A4t-juhla/", "/R/kevät-juhla/", "Kevät Juhla"],
  ["https://a.com/%2f/%252F/A%20B.html", "/%2f/%252F/A%20B.html", "A B"],
  ["https://a.com/comments/%ZZ", "/comments/%ZZ", "%ZZ"],
])(
  "derives the standard embed identifier for %s",
  (url, defaultDiscussionId, title) => {
    expect(parsePage(url)).toMatchObject({ defaultDiscussionId, title })
  }
)

test.each([
  "https://*.example.com/path",
  "https://%2A.example.com",
  "https://blog.com,other.site/",
  "https://blog.com%2Cother.site/",
  "https://example.com:0/",
  "file:///etc",
  "javascript:alert(1)",
  "//blog.org",
  "https://alice:pw@blog.org",
  "https://@blog.org",
  "https:///blog.org",
  "https://blog.org\\@other.org",
  "https://blog.org/\ntab",
])("cannot offer a visit to %s", value => {
  expect(parsePage(value)).toBeUndefined()
})

test("only checks the exact path on Continue, then suggests a title and preserves the chosen path", async () => {
  view()
  await input("Webpage address", address)
  expect(request).not.toHaveBeenCalled()
  miss()
  await click("Continue")
  await screen.findByText("Prepare discussion now")
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith(
    "/.netlify/functions/topic/%2Fblog%2Fspring-festival%2F",
    expect.objectContaining({ redirect: "error" })
  )
  expect(screen.getByText("Visit webpage")).toHaveAttribute("href", address)
  expect(screen.getByText("Visit webpage")).toHaveAttribute(
    "rel",
    expect.stringContaining("noreferrer")
  )
  expect(screen.getByText("Netlify environment variables")).toHaveAttribute(
    "href",
    "https://app.netlify.com/projects/garden/configuration/env"
  )
  await click("Prepare discussion now")
  expect(screen.getByLabelText("Discussion title")).toHaveValue(
    "Spring Festival"
  )
  await input("Discussion title", "New festival")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(path)
  request.mockResolvedValueOnce(new Response("", { status: 201 }))
  await click("Create discussion")
  await screen.findByText("New festival")
  expect(request).toHaveBeenCalledTimes(2)
  expect(String(request.mock.calls[1][1]?.body)).toContain(
    encodeURIComponent(path)
  )
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(embed()).not.toContain("private")
  expect(screen.getByText("Open discussion")).toHaveAttribute(
    "href",
    "#discussions/%2Fblog%2Fspring-festival%2F"
  )
})

test.each([
  ["/kevät/", "%2Fkev%C3%A4t%2F"],
  ["/kev%C3%A4t/", "%2Fkev%25C3%25A4t%2F"],
])(
  "prepares %s on a Unicode page and selects it only if needed",
  async (id, segment) => {
    view()
    request.mockResolvedValueOnce(
      new Response("Topic '/kevät/' not found", { status: 404 })
    )
    await check("https://example.org/kevät/")
    await screen.findByText("Prepare discussion now")
    expect(request.mock.calls[0][0]).toBe(
      "/.netlify/functions/topic/%2Fkev%C3%A4t%2F"
    )
    expect(screen.getByText("Visit webpage")).toHaveAttribute(
      "href",
      "https://example.org/kev%C3%A4t/"
    )
    expect(screen.getByText("/kevät/")).toBeVisible()
    await click("Prepare discussion now")
    expect(screen.getByLabelText("Discussion identifier")).toHaveValue(
      "/kevät/"
    )
    if (id !== "/kevät/") {
      await input("Discussion identifier", id)
      expect(
        screen.getByLabelText("Discussion identifier")
      ).toHaveAccessibleDescription(/The standard embed uses \/kevät\//)
    }
    request.mockResolvedValueOnce(new Response("", { status: 201 }))
    await click("Create discussion")
    await screen.findByText("Open discussion")
    expect(String(request.mock.calls[1][1]?.body)).toContain(
      "discussionId=" + segment
    )
    expect(screen.getByText("Open discussion")).toHaveAttribute(
      "href",
      "#discussions/" + segment
    )
    if (id === "/kevät/")
      expect(embed()).not.toContain("setSimpleCommentDiscussion")
    else expect(embed()).toContain(selectionModule(id))
  }
)

test("shows published replies only and uses the standard embed for a path match", async () => {
  view()
  request.mockResolvedValueOnce(
    Response.json({
      ...topic,
      replies: [
        { isApproved: true },
        { isApproved: false },
        { dateDeleted: "then" },
        {},
      ],
    })
  )
  await check()
  await screen.findByText("Spring Festival")
  expect(screen.getByText("2 published comments")).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(request).toHaveBeenCalledTimes(1)
  await click("Change webpage")
  expect(screen.getByLabelText("Webpage address")).toHaveFocus()
  expect(screen.queryByText("Spring Festival")).toBeNull()
})

test("no-address template owners can search, cancel, then share a saved discussion without losing its exact identifier", async () => {
  view()
  await click("I don’t have an address yet")
  expect(request).not.toHaveBeenCalled()
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await click("Use an existing discussion")
  await screen.findByText("No discussions found.")
  await click("Cancel")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  const id = '/S/</script>"&%2F/花'
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await click("Use an existing discussion")
  await screen.findByText("No discussions found.")
  request.mockResolvedValueOnce(
    Response.json({ items: [{ ...topic, discussionId: id }], hasMore: false })
  )
  await input("Search discussions", "festival")
  await click("Search")
  await fireEvent.click(await screen.findByText("Spring Festival"))
  expect(String(request.mock.calls[2][0])).toContain("q=festival")
  expect(embed()).toContain(selectionModule(id))
  expect(embed()).toContain('\\u003c/script>\\"&%2F/花')
  expect(embed().match(/<\/script>/g)).toHaveLength(2)
  await click("Use standard embed")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
})

test.each([
  [404, "Not found"],
  [503, "secret"],
  [200, { ...topic, discussionId: "/other" }],
  [403, "denied"],
])(
  "keeps manual instructions on inconclusive status %s",
  async (status, body) => {
    view()
    request.mockResolvedValueOnce(Response.json(body, { status }))
    await check()
    await screen.findByText("Try again")
    expect(screen.queryByText("Prepare discussion now")).toBeNull()
    expect(screen.queryByText(/secret|denied/)).toBeNull()
    expect(embed()).toContain("simple-comment.js")
    expect(lost).toHaveBeenCalledTimes(status === 403 ? 1 : 0)
    miss()
    await click("Try again")
    await screen.findByText("Prepare discussion now")
  }
)

test("ignores an earlier check when the owner changes pages", async () => {
  view()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  await check()
  await click("Change webpage")
  request.mockResolvedValueOnce(
    Response.json({ ...topic, title: "New page", discussionId: "/" })
  )
  await check("https://blog.example.org")
  await screen.findByText("New page")
  respond(Response.json(topic))
  await waitFor(() => expect(screen.getByText("New page")).toBeVisible())
  expect(screen.queryByText("Spring Festival")).toBeNull()
})

test("requires explicit opt-in to a temporary automatic preview", async () => {
  vi.stubGlobal(
    "location",
    new URL("https://staging--garden.netlify.app/#connect")
  )
  view()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  await click("Get test code")
  expect(embed()).toContain("https://staging--garden.netlify.app/js/")
  expect(screen.queryByText("Netlify environment variables")).toBeNull()
})

test("copies a serialized origin while allowing commas in a path and query", () => {
  expect(parsePage("https://täst.de:8443/man,ual?tags=a,b")).toMatchObject({
    origin: "https://xn--tst-qla.de:8443",
    defaultDiscussionId: "/man,ual",
  })
})

test("revoked search access clears the former selection during re-verification", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  await screen.findByText("Spring Festival")
  request.mockResolvedValueOnce(new Response("", { status: 403 }))
  await click("Use an existing discussion")
  await screen.findByText("Try again")
  expect(lost).toHaveBeenCalledOnce()
  expect(screen.queryByText("Spring Festival")).toBeNull()
  expect(screen.queryByText("Open discussion")).toBeNull()
  expect(screen.queryByText("Cancel")).toBeNull()
})

test("warns before proposing an occupied path and keeps the original when cancelled", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  await screen.findByText("Spring Festival")
  await click("Create a new discussion")
  expect(screen.getByText(/page path is taken/)).toBeVisible()
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(path)
  await click("Cancel")
  expect(screen.getByText("Spring Festival")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(1)
})

test("recognizes an untitled discussion but never offers a deleted one", async () => {
  view()
  request.mockResolvedValueOnce(Response.json({ ...topic, title: null }))
  await check()
  await screen.findByText("Untitled discussion")
  await click("Change webpage")
  request.mockResolvedValueOnce(
    Response.json({ ...topic, dateDeleted: "2026-03-21" })
  )
  await check()
  await screen.findByText("Try again")
  expect(screen.queryByText("Open discussion")).toBeNull()
})

test("private page details stay out of HTML and the standard code can be copied in pieces", async () => {
  view()
  miss()
  await check()
  await fireEvent.click(await screen.findByText("Copy one piece at a time"))
  for (const [index, label] of [
    "Stylesheet",
    "Comment section",
    "Widget script",
  ].entries()) {
    const item = screen.getByLabelText<HTMLTextAreaElement>(label).value
    expect(item).toBe(embed().split("\n\n")[index])
    expect(item).not.toContain("private")
  }
  expect(screen.getByLabelText("Website address")).toHaveValue(
    "https://blog.example.org"
  )
})
