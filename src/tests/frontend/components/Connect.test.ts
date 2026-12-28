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
  await click("Browse discussions")
  await screen.findByText("Try again")
  expect(lost).toHaveBeenCalledOnce()
  expect(screen.queryByText("Spring Festival")).toBeNull()
  expect(screen.queryByText("Open discussion")).toBeNull()
  expect(screen.queryByText("Cancel")).toBeNull()
})

test("confirming the page match makes the choice visible and keeps standard code", async () => {
  view()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  await screen.findByText("Spring Festival")
  const standard = embed()
  expect(screen.queryByText("Discussion selected")).toBeNull()
  await click("Use this discussion")
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(screen.getByText(/Add the code in step 2/)).toBeVisible()
  expect(
    screen.getByRole("heading", { name: /Choose the conversation/ })
  ).toHaveFocus()
  expect(screen.queryByText("Use this discussion")).toBeNull()
  expect(screen.queryByText("Use standard embed")).toBeNull()
  expect(embed()).toBe(standard)
  await click("Create a new discussion")
  await click("Cancel")
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(1)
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
  await check("https://example.org/kevät/")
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
  await check()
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
  await check()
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
  await click("Browse discussions")
  await fireEvent.click(await screen.findByText("Spring Festival"))
  expect(screen.getByText("Discussion selected")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(4)
})

test("a conflicting custom name selects the saved discussion only on request", async () => {
  view()
  miss()
  await check()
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
    await check()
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

test("confirms trust by the address while the discussion is still loading", async () => {
  view()
  let respond!: (r: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
  await check("https://täst.de:8443/blog/spring-festival/?private=email#secret")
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
  await check()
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
    await check()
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
  await check()
  await screen.findByText("Checking website access…")
  await fireEvent.click(await screen.findByText("Prepare discussion now"))
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(path)
  await click("Change webpage")
  expect(website.mock.calls[0][1]?.signal?.aborted).toBe(true)
  miss()
  await check("https://new.example.org" + path)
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
    await check()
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
  await check()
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
