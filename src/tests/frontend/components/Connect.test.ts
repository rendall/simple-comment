import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import Connect from "../../../entry/Connect.svelte"
import { parsePage, selectionModule } from "../../../entry/connection"
import * as apiBase from "../../../lib/api-base"

vi.hoisted(() => {
  process.env.SIMPLE_COMMENT_API_URL = "/.netlify/functions"
})

const request = vi.fn<typeof fetch>()
const website = vi.fn<typeof fetch>()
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
const unlisted = "This website isn’t on your allowed list"
const setup = "I manage this site. Show steps"
const showSetup = async () => {
  await fireEvent.click(await screen.findByText(setup))
  await screen.findByRole("button", { name: "Check again" })
}
const address =
  "https://blog.example.org/blog/spring-festival/?private=key#draft"
const path = "/blog/spring-festival/"
const check = async (url = address) => {
  await input("Webpage address", url)
  await click("Continue")
}
const question = "Do you see Simple Comment on your webpage?"
const visible = "Yes, I see it"
const absent = "No, I don’t"
const planned = "I haven’t published the page yet"

const openOptions = async () =>
  fireEvent.click(
    await screen.findByText(
      /^(Choose or prepare a discussion|I want a different discussion)$/
    )
  )
const plan = async (url = address) => {
  await check(url)
  await click(planned)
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
  website
    .mockReset()
    .mockImplementation(async () => Response.json({ allowed: false }))
  vi.stubGlobal("fetch", (url: string, options: RequestInit) =>
    (url.endsWith("/website-access") ? website : request)(url, options)
  )
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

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

test("checks just the origin and path on Continue, then suggests a title and preserves the chosen path", async () => {
  view()
  await input("Webpage address", address)
  expect(request).not.toHaveBeenCalled()
  expect(website).not.toHaveBeenCalled()
  miss()
  await click("Continue")
  await click(planned)
  await openOptions()
  await screen.findByText("Prepare discussion now")
  expect(request).toHaveBeenCalledTimes(1)
  expect(website).toHaveBeenCalledTimes(1)
  expect(website).toHaveBeenCalledWith(
    "/.netlify/functions/website-access",
    expect.objectContaining({
      method: "POST",
      body: "https://blog.example.org",
      credentials: "include",
      redirect: "error",
    })
  )
  expect(screen.getByText(unlisted)).toBeVisible()
  expect(screen.getByText(/Visitors can’t comment here/)).toBeVisible()
  expect(screen.getByText(/Just trying an example/)).toBeVisible()
  expect(screen.getByText(setup).closest("details")).not.toHaveAttribute("open")
  expect(screen.getByText("ALLOW_ORIGIN")).not.toBeVisible()
  await showSetup()
  expect(screen.getByText("ALLOW_ORIGIN")).toBeVisible()
  expect(screen.getByText(/add a comma/)).toBeVisible()
  expect(website).toHaveBeenCalledTimes(1)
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
    await plan("https://example.org/kevät/")
    await openOptions()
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
  await plan()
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
  expect(website).not.toHaveBeenCalled()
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
    if (status !== 403) await click(planned)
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
  await plan("https://blog.example.org")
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
  await plan()
  await openOptions()
  await screen.findByText("Spring Festival")
  request.mockResolvedValueOnce(new Response("", { status: 403 }))
  await click("Browse discussions")
  await screen.findByText("Try again")
  expect(lost).toHaveBeenCalledOnce()
  expect(screen.queryByText("Spring Festival")).toBeNull()
  expect(screen.queryByText("Open discussion")).toBeNull()
  expect(screen.queryByText("Cancel")).toBeNull()
})

test("a path match needs no confirmation and can be reselected from the list without changing the code", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await plan()
  await openOptions()
  await screen.findByText("Spring Festival")
  const standard = embed()
  expect(screen.queryByText("Discussion selected")).toBeNull()
  expect(screen.queryByText("Use this discussion")).toBeNull()
  expect(screen.getByText(/standard code will open/)).toBeVisible()
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await click("Browse discussions")
  await fireEvent.click(await screen.findByText("Spring Festival"))
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(screen.getByText(/Your webpage only changes/)).toBeVisible()
  expect(
    screen.getByRole("heading", { name: /Add Simple Comment/ })
  ).toHaveFocus()
  expect(screen.queryByText("Use this discussion")).toBeNull()
  expect(screen.queryByText("Use standard embed")).toBeNull()
  expect(embed()).toBe(standard)
  await click("Create a new discussion")
  await click("Cancel")
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(2)
  await click("Change webpage")
  expect(screen.queryByText("Discussion selected")).toBeNull()
})

test("keeps a page match and a different selection in reach without duplicating search results", async () => {
  view()
  const match = { ...topic, title: "Kevät", discussionId: "/kevät/" }
  const newer = Array.from({ length: 5 }, (_, i) => ({
    ...topic,
    id: "new" + i,
    title: "New " + i,
    discussionId: "new-" + i,
  }))
  const firstPage = () =>
    request.mockResolvedValueOnce(
      Response.json({ items: newer, hasMore: true })
    )
  request.mockResolvedValueOnce(Response.json(match))
  await plan("https://example.org/kevät/")
  await openOptions()
  await screen.findByText("Kevät")
  firstPage()
  await click("Browse discussions")
  await screen.findByText("New 0")
  const pinned = screen.getByRole("button", { name: /Kevät/ })
  expect(pinned).toHaveTextContent("/kevät/")
  await fireEvent.click(screen.getByText("New 0"))
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(embed()).toContain(selectionModule("new-0"))
  firstPage()
  await click("Change discussion")
  await screen.findByText("New 1")
  expect(screen.getAllByText("New 0")).toHaveLength(1)
  expect(screen.getByRole("button", { name: /New 0/ })).toHaveTextContent(
    "Currently selected"
  )
  expect(screen.getByText("Kevät")).toBeVisible()
  request.mockResolvedValueOnce(
    Response.json({ items: [match], hasMore: false })
  )
  await click("Next")
  await screen.findByText("Page 2")
  expect(screen.getAllByText("Kevät")).toHaveLength(1)
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await input("Search discussions", "unrelated")
  await click("Search")
  await screen.findByText("No discussions found.")
  expect(screen.queryByText("Kevät")).toBeNull()
  await click("Cancel")
  expect(embed()).toContain(selectionModule("new-0"))
  request.mockResolvedValueOnce(new Response("", { status: 503 }))
  await click("Change discussion")
  await screen.findByText(/Couldn’t load the list/)
  await fireEvent.click(await screen.findByText("Kevät"))
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(request).toHaveBeenCalledTimes(6)
})

test("offers the existing conversation and prevents a known duplicate even with a new title", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await plan()
  await openOptions()
  await screen.findByText("Spring Festival")
  await click("Create a new discussion")
  expect(screen.getByText("Spring Festival")).toBeVisible()
  await input("Discussion title", "Autumn")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue("autumn")
  await input("Discussion identifier", "  " + path + "  ")
  const submit = screen.getByRole("button", { name: "Create discussion" })
  expect(submit).toBeDisabled()
  await fireEvent.submit(submit.closest("form")!)
  expect(request).toHaveBeenCalledTimes(1)
  await click("Use this discussion")
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(screen.getByText("Spring Festival")).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
})

test("a late conflict offers the saved title, keeps the draft and remembers the match after cancel", async () => {
  view()
  miss()
  await plan()
  await openOptions()
  await fireEvent.click(await screen.findByText("Prepare discussion now"))
  await input("Discussion title", "Unsaved title")
  request.mockResolvedValueOnce(new Response("", { status: 409 }))
  request.mockResolvedValueOnce(Response.json({ ...topic, replies: [{}] }))
  await click("Create discussion")
  await screen.findByText("Spring Festival")
  expect(screen.getByLabelText("Discussion title")).toHaveValue("Unsaved title")
  expect(
    screen.getByRole("button", { name: "Create discussion" })
  ).toBeDisabled()
  await input("Discussion identifier", "another")
  expect(
    screen.getByRole("button", { name: "Create discussion" })
  ).toBeEnabled()
  await click("Cancel")
  expect(screen.queryByText("Discussion selected")).toBeNull()
  expect(screen.getByText("1 published comment")).toBeVisible()
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await openOptions()
  await click("Browse discussions")
  await fireEvent.click(await screen.findByText("Spring Festival"))
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(4)
})

test("a conflicting custom name selects the saved discussion only on request", async () => {
  view()
  miss()
  await plan()
  await openOptions()
  await fireEvent.click(await screen.findByText("Prepare discussion now"))
  await input("Discussion identifier", "kevät")
  request.mockResolvedValueOnce(new Response("", { status: 409 }))
  request.mockResolvedValueOnce(
    Response.json({ ...topic, title: "Kevät", discussionId: "kevät" })
  )
  await click("Create discussion")
  await screen.findByText("Kevät")
  expect(request.mock.calls[2][0]).toBe("/.netlify/functions/topic/kev%C3%A4t")
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  await click("Use this discussion")
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(embed()).toContain(selectionModule("kevät"))
  await click("Use standard embed")
  expect(screen.queryByText("Kevät")).toBeNull()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(request).toHaveBeenCalledTimes(3)
})

test.each([403, 503])(
  "a conflict lookup returning %s never selects the draft",
  async status => {
    view()
    miss()
    await plan()
    await openOptions()
    await fireEvent.click(await screen.findByText("Prepare discussion now"))
    request.mockResolvedValueOnce(new Response("", { status: 409 }))
    request.mockResolvedValueOnce(
      new Response("hidden error detail", { status })
    )
    await click("Create discussion")
    if (status === 403) {
      await screen.findByText("Try again")
      expect(lost).toHaveBeenCalledOnce()
    } else {
      await screen.findByText("View discussion in a new tab")
      expect(screen.getByLabelText("Discussion identifier")).toHaveValue(path)
      expect(screen.getByLabelText("Discussion title")).toHaveValue(
        "Spring Festival"
      )
      await input("Discussion title", "A different title")
      const submit = screen.getByRole("button", { name: "Create discussion" })
      expect(submit).toBeDisabled()
      await fireEvent.submit(submit.closest("form")!)
      expect(screen.getByText("View discussion in a new tab")).toBeVisible()
      await input("Discussion identifier", "new-name")
      expect(submit).toBeEnabled()
      await input("Discussion identifier", " " + path)
      expect(submit).toBeDisabled()
    }
    expect(screen.queryByText(/hidden error detail/)).toBeNull()
    expect(screen.queryByText("Discussion selected")).toBeNull()
    expect(screen.queryByText("Use this discussion")).toBeNull()
    expect(request).toHaveBeenCalledTimes(3)
  }
)

test("recognizes an untitled discussion but never offers a deleted one", async () => {
  view()
  request.mockResolvedValueOnce(Response.json({ ...topic, title: null }))
  await plan()
  await screen.findByText("Untitled discussion")
  await click("Change webpage")
  request.mockResolvedValueOnce(
    Response.json({ ...topic, dateDeleted: "2026-03-21" })
  )
  await plan()
  await screen.findByText("Try again")
  expect(screen.queryByText("Open discussion")).toBeNull()
})

test("private page details stay out of HTML and the standard code can be copied in pieces", async () => {
  view()
  miss()
  await plan()
  await fireEvent.click(await screen.findByText("Where do I put this code?"))
  await fireEvent.click(screen.getByText("Copy one piece at a time"))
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

test("confirms trust by the address while the discussion is still loading", async () => {
  view()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  await plan("https://täst.de:8443/blog/spring-festival/?private=email#secret")
  await screen.findByText("Domain recognized")
  expect(website.mock.calls[0][1]?.body).toBe("https://xn--tst-qla.de:8443")
  expect(screen.getByText(/Looking for a discussion/)).toBeVisible()
  expect(screen.queryByText("ALLOW_ORIGIN")).toBeNull()
  respond(Response.json(topic))
  await screen.findByText("Spring Festival")
  expect(screen.queryByText("Check website access")).toBeNull()
  expect(screen.getByText("Copy embed HTML")).toBeVisible()
})

test("rechecks just website access and keeps the selected discussion and embed", async () => {
  view()
  miss()
  await plan()
  await openOptions()
  await screen.findByText(unlisted)
  request.mockResolvedValueOnce(
    Response.json({
      items: [{ ...topic, discussionId: "spring" }],
      hasMore: false,
    })
  )
  await fireEvent.click(await screen.findByText("Use an existing discussion"))
  await fireEvent.click(await screen.findByText("Spring Festival"))
  const html = embed()
  expect(html).toContain(selectionModule("spring"))
  await showSetup()
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  await click("Check again")
  await screen.findByText("Domain recognized")
  expect(website).toHaveBeenCalledTimes(2)
  expect(request).toHaveBeenCalledTimes(2)
  expect(embed()).toBe(html)
  expect(screen.queryByText("ALLOW_ORIGIN")).toBeNull()
})

test.each([
  [404, { allowed: false }],
  [503, "internal details"],
  [200, { allowed: "false" }],
  [200, null],
])(
  "unknown access (%s) keeps the conversation usable",
  async (status, body) => {
    view()
    website.mockResolvedValueOnce(Response.json(body, { status }))
    request.mockResolvedValueOnce(Response.json(topic))
    await plan()
    await screen.findByText("We couldn’t check website access.")
    expect(screen.queryByText(unlisted)).toBeNull()
    expect(screen.queryByText(/internal details/)).toBeNull()
    expect(screen.getByText("How to check website access")).toBeVisible()
    expect(await screen.findByText("Open discussion")).toBeVisible()
    expect(embed()).toContain("simple-comment.js")
    await click("Check again")
    await screen.findByText(unlisted)
    expect(request).toHaveBeenCalledTimes(1)
  }
)

test("a slow access check cannot block preparation or mark the next page as allowed", async () => {
  view()
  let respond!: (r: Response) => void
  website.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  miss()
  await plan()
  await openOptions()
  await screen.findByText("Checking website access…")
  await fireEvent.click(await screen.findByText("Prepare discussion now"))
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(path)
  await click("Change webpage")
  expect(website.mock.calls[0][1]?.signal?.aborted).toBe(true)
  miss()
  await plan("https://new.example.org" + path)
  await openOptions()
  await screen.findByText(unlisted)
  respond(Response.json({ allowed: true }))
  await fireEvent.click(await screen.findByText("Prepare discussion now"))
  expect(screen.queryByText("Domain recognized")).toBeNull()
  expect(screen.getByLabelText("Website address")).toHaveValue(
    "https://new.example.org"
  )
})

test.each([401, 403])(
  "an access check returning %s triggers re-verification and discards a late topic",
  async status => {
    view()
    let respond!: (r: Response) => void
    request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
    website.mockResolvedValueOnce(new Response("", { status }))
    await check()
    await screen.findByText("Try again")
    expect(lost).toHaveBeenCalledOnce()
    expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
    respond(Response.json(topic))
    await fireEvent.click(screen.getByText("How to check website access"))
    expect(screen.queryByText("Open discussion")).toBeNull()
    expect(screen.queryByText(unlisted)).toBeNull()
  }
)

test("checks access for a configured absolute API with a custom prefix", async () => {
  const url = "https://comments.example.org/api/v1"
  vi.spyOn(apiBase, "getApiBase").mockReturnValue({ url, automatic: false })
  view(url)
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  miss()
  await check()
  await screen.findByText("Domain recognized")
  expect(website).toHaveBeenCalledTimes(1)
  expect(website.mock.calls[0][0]).toBe(url + "/website-access")
  expect(screen.queryByText("Netlify environment variables")).toBeNull()
})

test("does not claim to know which service a publisher proxy will use", async () => {
  view("/.netlify/functions")
  miss()
  await check()
  await screen.findByText(/Check where your website sends comments/)
  expect(website).not.toHaveBeenCalled()
  expect(screen.queryByText("Check again")).toBeNull()
  expect(screen.queryByText("Domain recognized")).toBeNull()
})

test("the preview links to the verified comment project and copies just the website origin", async () => {
  vi.stubGlobal(
    "location",
    new URL("https://deploy-preview-4--garden.netlify.app/#connect")
  )
  vi.stubEnv("SITE_NAME", "garden")
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  view()
  miss()
  await check(
    "https://publisher.netlify.app:8443" + path + "?private=key#draft"
  )
  await screen.findByText(unlisted)
  expect(screen.getByText("Netlify environment variables")).not.toBeVisible()
  await showSetup()
  const link = screen.getByRole("link", {
    name: "Netlify environment variables",
  })
  expect(link).toHaveAttribute(
    "href",
    "https://app.netlify.com/projects/garden/configuration/env"
  )
  expect(link).toHaveAttribute("rel", expect.stringContaining("noreferrer"))
  expect(screen.queryByText(/Project configuration/)).toBeNull()
  expect(screen.getByText(/redeploy only the preview/)).toBeVisible()
  expect(
    screen.getByText(/Leave production and shared values unchanged/)
  ).toBeVisible()
  await click("Copy website address")
  expect(writeText).toHaveBeenCalledWith("https://publisher.netlify.app:8443")
  expect(website).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledOnce()
  await click("Change webpage")
  miss()
  await check()
  expect(
    (await screen.findByText(setup)).closest("details")
  ).not.toHaveAttribute("open")
})

test.each([
  ["another", "*/.netlify/functions"],
  ["garden", "https://other.example.org/.netlify/functions"],
  ["garden", "/.netlify/functions"],
])(
  "does not use preview build name %s to guess a project for %s",
  async (name, api) => {
    vi.stubGlobal(
      "location",
      new URL("https://deploy-preview-4--garden.netlify.app/#connect")
    )
    vi.stubEnv("SITE_NAME", name)
    view(api)
    miss()
    await plan()
    await screen.findByText("Prepare discussion now")
    expect(screen.queryByText("Netlify environment variables")).toBeNull()
    expect(screen.getByText(/Project configuration/)).toBeInTheDocument()
  }
)

test("describes the preview’s own website settings without guessing the production project", async () => {
  vi.stubGlobal(
    "location",
    new URL("https://deploy-preview-4--garden.netlify.app/#connect")
  )
  view()
  miss()
  await plan()
  await screen.findByText(unlisted)
  await showSetup()
  expect(
    screen.getByText(/Leave production and shared values unchanged/)
  ).toBeVisible()
  expect(screen.queryByText("Netlify environment variables")).toBeNull()
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  await click("Check again")
  await screen.findByText("Domain recognized")
  await screen.findByText("Get test code")
  expect(screen.queryByText("Check your API address")).toBeNull()
  await click("Get test code")
  expect(embed()).toContain("https://deploy-preview-4--garden.netlify.app/js/")
})

test("selects just the website origin for manual copying when clipboard access fails", async () => {
  view()
  miss()
  await check()
  await showSetup()
  const copy = await screen.findByText("Copy website address")
  await fireEvent.click(copy)
  await screen.findByText(/copy the selected address/)
  const field = screen.getByLabelText<HTMLTextAreaElement>("Website address")
  expect(field).toBeVisible()
  expect(field).toHaveFocus()
  expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(
    "https://blog.example.org"
  )
})

test("the owner sees one question, then a fresh read finds the discussion started by a visit", async () => {
  view()
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  miss()
  await check()
  expect(await screen.findByText(question)).toBeVisible()
  expect(screen.getByText("Domain recognized")).toBeVisible()
  expect(screen.getByText("Visit webpage")).toHaveAttribute("href", address)
  expect(screen.queryByText("Prepare discussion now")).toBeNull()
  expect(screen.queryByText("Browse discussions")).toBeNull()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  expect(screen.queryByText("Open discussion")).toBeNull()
  request.mockResolvedValueOnce(Response.json(topic))
  await click(visible)
  expect(await screen.findByText("Spring Festival")).toBeVisible()
  expect(screen.getByText("0 published comments")).toBeVisible()
  expect(screen.getByText("Open discussion")).toHaveAttribute(
    "href",
    "#discussions/" + encodeURIComponent(path)
  )
  expect(screen.getByRole("link", { name: "Done" })).toHaveAttribute(
    "href",
    "#home"
  )
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  expect(request.mock.calls.map(([url]) => url)).toEqual(
    Array(2).fill("/.netlify/functions/topic/" + encodeURIComponent(path))
  )
  expect(website).toHaveBeenCalledOnce()
  expect(request.mock.calls.every(([, options]) => !options?.body)).toBe(true)
})

test("a planned page can use automatic creation and finish verification without starting over", async () => {
  view()
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  miss()
  await plan()
  expect(await screen.findByText(/first visit can start/)).toBeVisible()
  expect(
    screen.getByRole("heading", { name: /Add Simple Comment/ })
  ).toHaveFocus()
  expect(screen.getByText("Prepare discussion now")).not.toBeVisible()
  expect(screen.getByText("Copy embed HTML")).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  await fireEvent.click(screen.getByText("I’m using a website template"))
  expect(screen.getByText(/Add the code once/)).toBeVisible()
  expect(screen.queryByText("TOPIC_CREATION_ALLOWED_PAGES")).toBeNull()
  await fireEvent.click(screen.getByText("First visits and sign-in settings"))
  expect(await screen.findByText("TOPIC_CREATION_ALLOWED_PAGES")).toBeVisible()
  expect(request).toHaveBeenCalledOnce()
  request.mockResolvedValueOnce(Response.json({ ...topic, replies: [{}] }))
  await click("I see Simple Comment now")
  expect(await screen.findByText("1 published comment")).toBeVisible()
  expect(screen.getByText(/private window/)).toBeVisible()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  expect(request).toHaveBeenCalledTimes(2)
  expect(website).toHaveBeenCalledOnce()
})

test("a missing section and no prior installation lead to code, a failed installation to help", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  expect(screen.queryByText("Spring Festival")).toBeNull()
  await click(absent)
  expect(screen.getByText(/Have you already added/)).toHaveFocus()
  expect(screen.queryByText("Copy embed HTML")).toBeNull()
  await click("Back")
  expect(screen.getByText(question)).toHaveFocus()
  await click(absent)
  await click("No, I need the code")
  expect(screen.getByText("Spring Festival")).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  await click("It’s missing")
  expect(screen.getByText("Nothing at all")).toBeVisible()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  await click("Back")
  await click("Yes, I’ve added it")
  await fireEvent.click(screen.getByText("An error message"))
  expect(screen.getByText(/If the message mentions/)).toBeVisible()
  expect(request).toHaveBeenCalledOnce()
  await click("Check the code")
  expect(screen.getByText(/Replace only/)).toBeVisible()
  await fireEvent.click(screen.getByText("How do I update the existing code?"))
  expect(screen.getByText(/Remove the old selection/)).toBeVisible()
})

test("unsure owners can identify the widget and check a template before adding code", async () => {
  view()
  miss()
  await check()
  await fireEvent.click(screen.getByText("What should I look for?"))
  expect(screen.getByText("Your comment")).toBeVisible()
  await click(absent)
  await click("I’m not sure")
  expect(screen.getByText("simple-comment.js")).toBeVisible()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  await click("I found the code")
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  for (const symptom of [
    "Nothing at all",
    "A loading message",
    "An error message",
    "Something else",
  ])
    expect(screen.getByText(symptom)).toBeVisible()
  request.mockResolvedValueOnce(Response.json(topic))
  await click("I see Simple Comment now")
  expect(await screen.findByText("Spring Festival")).toBeVisible()
  expect(screen.getByText(/Give your website access/)).toBeVisible()
  expect(screen.queryByText(/leave a test comment/)).toBeNull()
})

test("a visible widget with no match can be investigated without overwriting an installation", async () => {
  view()
  miss()
  await check()
  miss()
  await click(visible)
  expect(
    await screen.findByText(/We couldn’t find a discussion for/)
  ).toBeVisible()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  expect(screen.getByText("Check the webpage address")).toBeVisible()
  expect(
    screen.getByText("Check which comment service the page uses")
  ).toBeVisible()
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await click("Browse discussions")
  await screen.findByText("No discussions found.")
  await click("Cancel")
  expect(screen.getByText("Let’s find your discussion")).toHaveFocus()
  request.mockResolvedValueOnce(Response.json(topic))
  await click("Try again")
  expect(await screen.findByText("Spring Festival")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(4)
  expect(request.mock.calls.every(([, options]) => !options?.body)).toBe(true)
})

test("the owner can correct a mismatch and verify an explicit selection independently of the page path", async () => {
  view()
  const other = { ...topic, discussionId: "kevät", title: "Other discussion" }
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  request.mockResolvedValueOnce(Response.json(topic))
  await click(visible)
  await screen.findByText("Spring Festival")
  await click("This isn’t the right discussion")
  request.mockResolvedValueOnce(
    Response.json({ items: [other], hasMore: false })
  )
  await click("Browse discussions")
  await fireEvent.click(await screen.findByText(other.title))
  expect(embed()).toContain(selectionModule(other.discussionId))
  expect(screen.getByText(/Replace only/)).toBeVisible()
  request.mockResolvedValueOnce(
    new Response("internal details", { status: 503 })
  )
  await click("I see Simple Comment now")
  expect(await screen.findByText(/didn’t give us a clear answer/)).toBeVisible()
  expect(
    screen.queryByText(
      /internal details|couldn’t find a discussion|Spring Festival/
    )
  ).toBeNull()
  request.mockResolvedValueOnce(
    new Response("Topic 'kevät' not found", { status: 404 })
  )
  await click("Try again")
  expect(
    await screen.findByText(/We couldn’t find a discussion for/)
  ).toHaveTextContent(other.discussionId)
  request.mockResolvedValueOnce(Response.json({ ...other, replies: [{}] }))
  await click("Try again")
  expect(await screen.findByText(other.title)).toBeVisible()
  expect(screen.getByText("1 published comment")).toBeVisible()
  expect(screen.queryByText("Spring Festival")).toBeNull()
  expect(request.mock.calls.slice(-3).map(([url]) => url)).toEqual(
    Array(3).fill("/.netlify/functions/topic/kev%C3%A4t")
  )
})

test("a fresh visit supersedes the initial lookup, even when its response arrives last", async () => {
  view()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  await check()
  request.mockResolvedValueOnce(Response.json(topic))
  await click(visible)
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
  respond(new Response("late denial", { status: 403 }))
  await screen.findByText("Spring Festival")
  await click("This isn’t the right discussion")
  expect(lost).not.toHaveBeenCalled()
  expect(
    screen.getByRole("button", { name: "Browse discussions" })
  ).toBeVisible()
})

test("changing the address during verification cancels it and clears any prior match", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  await click(visible)
  await screen.findByText("Checking for your discussion…")
  await click("Change webpage")
  expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
  expect(screen.getByLabelText("Webpage address")).toHaveFocus()
  miss()
  await check("https://new.example.org" + path)
  respond(Response.json(topic))
  await click(planned)
  expect(await screen.findByText(/first visit can start/)).toBeVisible()
  expect(screen.queryByText("Spring Festival")).toBeNull()
})

test.each([401, 403])(
  "a denied verification (%s) clears prior results before rechecking privileges",
  async status => {
    view()
    request.mockResolvedValueOnce(Response.json(topic))
    await plan()
    await screen.findByText("Spring Festival")
    request.mockResolvedValueOnce(new Response("denied", { status }))
    await click("I see Simple Comment now")
    await waitFor(() => expect(lost).toHaveBeenCalledOnce())
    expect(
      screen.queryByText(/denied|Spring Festival|Open discussion/)
    ).toBeNull()
    expect(screen.queryByText("Done")).toBeNull()
  }
)

test("the first address keeps a manually chosen discussion, a change of address starts fresh", async () => {
  view()
  const other = { ...topic, title: "Shared comments", discussionId: "shared" }
  await click("I don’t have an address yet")
  request.mockResolvedValueOnce(
    Response.json({ items: [other], hasMore: false })
  )
  await click("Use an existing discussion")
  await fireEvent.click(await screen.findByText(other.title))
  expect(embed()).toContain(selectionModule("shared"))
  await click("Enter an address")
  expect(screen.getByText(other.title)).toBeVisible()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  await check()
  request.mockResolvedValueOnce(Response.json(other))
  await click(visible)
  await screen.findByText("Open discussion")
  expect(request.mock.calls[2][0]).toBe("/.netlify/functions/topic/shared")
  expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
  respond(Response.json(topic))
  await click("Change my answer")
  await click(planned)
  expect(screen.getByText(other.title)).toBeVisible()
  expect(embed()).toContain(selectionModule("shared"))
  await click("Change webpage")
  expect(screen.queryByText(other.title)).toBeNull()
  miss()
  await plan("https://new.example.org" + path)
  expect(await screen.findByText(/first visit can start/)).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
})

test("a missing explicit choice never silently falls back to another path match", async () => {
  view()
  const other = { ...topic, title: "Shared comments", discussionId: "shared" }
  request.mockResolvedValueOnce(Response.json(topic))
  await plan()
  await openOptions()
  request.mockResolvedValueOnce(
    Response.json({ items: [other], hasMore: false })
  )
  await click("Browse discussions")
  await fireEvent.click(await screen.findByText(other.title))
  request.mockResolvedValueOnce(
    new Response("Topic 'shared' not found", { status: 404 })
  )
  await click("I see Simple Comment now")
  await screen.findByText(/We couldn’t find a discussion for/)
  expect(screen.queryByText("Check the code")).toBeNull()
  await click("Change my answer")
  request.mockResolvedValueOnce(new Response("down", { status: 503 }))
  await click(visible)
  await screen.findByText(/clear answer/)
  expect(request.mock.calls[3][0]).toBe("/.netlify/functions/topic/shared")
  await click("Change my answer")
  await click(planned)
  expect(screen.queryByText(other.title)).toBeNull()
  expect(screen.queryByText(topic.title)).toBeNull()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  await click("Use the page address instead")
  expect(screen.getByText(topic.title)).toBeVisible()
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
})

test("troubleshooting points to the host of the widget when the API is separate", async () => {
  view("https://api.example.org/.netlify/functions")
  miss()
  await check()
  await click(absent)
  await click("Yes, I’ve added it")
  await fireEvent.click(
    screen.getByText("Check which comment service the page uses")
  )
  const host = screen.getByText("https://garden.netlify.app/")
  expect(host).toBeVisible()
  await click("Check the code")
  expect(embed()).toContain("https://garden.netlify.app/js/simple-comment.js")
})

test("a delayed verification respects focus moved to another control", async () => {
  view()
  miss()
  await check()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  await click(visible)
  await screen.findByText("Checking for your discussion…")
  const change = screen.getByRole("button", { name: "Change webpage" })
  change.focus()
  respond(Response.json(topic))
  await screen.findByText("Spring Festival")
  expect(change).toHaveFocus()
})
