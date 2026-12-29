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
const checkPage = "Help me check my page"
const assistant = "Give me instructions for my AI assistant"
const manual = "Show me how to do it myself"
const code = "Just give me the code"
const choose = "Choose or prepare a discussion"
const back = "Back to all options"
const planned = "I haven’t published the page yet"
const visible = "I see the comment box!"
const message = "I see an error message."
const missing = "I don’t see the comment box."
const other = "Something else is wrong."
const compare = "Check which discussion this page uses"
const github = "Get help on GitHub"
const helpAI = "Prepare a message for my AI assistant"
const clear = "Your comment box is already there."
const problem = "The comment box is there. There’s still a problem to check."
const change = "Change my answer"
const check = async (url = address) => {
  if (!screen.queryByLabelText("Webpage address")) await click(checkPage)
  await input("Webpage address", url)
  await click("Continue")
}
const miss = (id = path) =>
  request.mockResolvedValueOnce(
    new Response(`Topic '${id}' not found`, { status: 404 })
  )
const allow = () =>
  website.mockResolvedValueOnce(Response.json({ allowed: true }))
const embed = () => document.querySelector("pre code")?.textContent
const expand = (name: string) =>
  fireEvent.click(screen.getByText(name, { selector: "summary" }))
const prepare = async () => {
  await click(choose)
  await click("Prepare discussion now")
}
const deferred = (mock = request) => {
  let finish!: (response: Response) => void
  mock.mockReturnValueOnce(new Promise(resolve => (finish = resolve)))
  return finish
}
const topic = {
  id: "permanent",
  title: "Spring Festival",
  discussionId: path,
  isLocked: false,
  dateCreated: "2026-03-20T00:00:00Z",
  commentCount: 2,
}
beforeEach(() => {
  lost.mockClear()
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

test("starts with the check, then three ways to install, with no address or network prerequisite", async () => {
  view()
  expect(screen.getAllByRole("button").map(x => x.textContent?.trim())).toEqual(
    [checkPage, assistant, manual, code, choose]
  )
  expect(screen.queryByLabelText("Webpage address")).toBeNull()
  expect(
    screen.getByRole("link", { name: "Return to Service Home" })
  ).toHaveAttribute("href", "#home")
  await click(code)
  const html = embed()
  expect(html).toContain("https://garden.netlify.app/js/simple-comment.js")
  await click(manual)
  expect(document.querySelector(".inserted")?.textContent).toBe(html)
  await click("I’m not sure how to edit the HTML")
  await click("Back to the HTML instructions")
  await click(back)
  await click(assistant)
  expect(
    screen.getByText("Which page should your assistant help with?")
  ).toHaveFocus()
  await click("I don’t have an address yet")
  expect(document.querySelector(".message")?.textContent).toContain(
    "[Describe the page you want to update]"
  )
  await click(checkPage)
  await click("I don’t have an address yet")
  expect(screen.getByText("Already added it, or not sure?")).toHaveFocus()
  expect(website).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})
test("checks just the origin and path on Continue, then suggests a title and preserves the chosen path", async () => {
  view()
  await check("not a page")
  expect(screen.getByLabelText("Webpage address")).toHaveFocus()
  expect(screen.getByRole("alert")).toBeVisible()
  await input("Webpage address", "  " + address + "  ")
  expect(request).not.toHaveBeenCalled()
  expect(website).not.toHaveBeenCalled()
  miss()
  await click("Continue")
  await screen.findByText(unlisted)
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

  await click(planned)
  await prepare()
  expect(screen.getByLabelText("Title")).toHaveValue("Spring Festival")
  await input("Title", "Another name")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(path)
  await click("Cancel")
  await click(code)
  expect(embed()).not.toContain("private")
  expect(request).toHaveBeenCalledOnce()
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
    expect(request.mock.calls[0][0]).toBe(
      "/.netlify/functions/topic/%2Fkev%C3%A4t%2F"
    )
    expect(screen.getByText("Visit webpage")).toHaveAttribute(
      "href",
      "https://example.org/kev%C3%A4t/"
    )
    await click(planned)
    await click(choose)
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

test("no-address template owners can search, cancel, then share a saved discussion without losing its exact identifier", async () => {
  view()
  await click(code)
  expect(request).not.toHaveBeenCalled()
  expect(website).not.toHaveBeenCalled()
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await click(choose)
  await click("Browse discussions")
  await screen.findByText("No discussions found.")
  await click("Cancel")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  const id = '/S/</script>"&%2F/花'
  request.mockResolvedValueOnce(Response.json({ items: [], hasMore: false }))
  await click(choose)
  await click("Browse discussions")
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
  expect(embed()?.match(/<\/script>/g)).toHaveLength(2)
  await click(choose)
  await click("Use standard embed")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
})

test("copies a serialized origin while allowing commas in a path and query", () => {
  expect(parsePage("https://täst.de:8443/man,ual?tags=a,b")).toMatchObject({
    origin: "https://xn--tst-qla.de:8443",
    defaultDiscussionId: "/man,ual",
  })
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
    await screen.findByText(/We couldn’t check website access/)
    expect(screen.queryByText(unlisted)).toBeNull()
    expect(screen.queryByText(/internal details/)).toBeNull()
    expect(screen.getByText("How to check website access")).toBeVisible()
    await click("Check again")
    await screen.findByText(unlisted)
    await click(planned)
    await click(code)
    expect(embed()).toContain("simple-comment.js")
    expect(request).toHaveBeenCalledTimes(1)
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
    await screen.findByText(
      /Visitors can’t comment here|Check where your website sends comments/
    )
    expect(screen.queryByText("Netlify environment variables")).toBeNull()
    if (!api.startsWith("/"))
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
  await click(planned)
  await click(code)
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
  await screen.findByText(/using your device’s Copy command/)
  const field = screen.getByLabelText<HTMLTextAreaElement>(
    "Website address to copy"
  )
  expect(field).toBeVisible()
  expect(field).toHaveFocus()
  expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(
    "https://blog.example.org"
  )
})

const retry = "Check my page again"
const seeProblem = "Check website access"
const review = "Check your published page"
const creation = "Create discussion"
const occupied = /A discussion already exists at that location/
const found = "We found a discussion"
const pick = "Browse discussions"
const custom = {
  ...topic,
  discussionId: "festival-weekend",
  title: "Festival weekend",
}
const list = (...items: (typeof topic)[]) =>
  request.mockResolvedValueOnce(Response.json({ items, hasMore: false }))
const browse = async (...items: (typeof topic)[]) => {
  list(...items)
  await click(pick)
  await waitFor(() => expect(screen.getByText("Search")).toBeEnabled())
}
const chooseSaved = async () => {
  await click(choose)
  await browse(custom)
  await fireEvent.click(await screen.findByText(custom.title))
  expect(screen.getByText("Discussion selected")).toBeVisible()
}

test("a planned page keeps its address through all routes and a new visitor discussion is optional to compare", async () => {
  view()
  allow()
  miss()
  await check()
  await click(planned)
  await click(assistant)
  expect(document.querySelector(".message")?.textContent).toContain(address)
  await click("Change webpage")
  expect(screen.getByLabelText("Webpage address")).toHaveValue(address)
  await click(back)
  await click(manual)
  await click(checkPage)
  expect(screen.getByText(review)).toBeVisible()
  expect(screen.getByText("Visit webpage")).toHaveAttribute("href", address)
  expect(website).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledOnce()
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
  await click(visible)
  expect(await screen.findByText("Congratulations!")).toHaveFocus()
  expect(
    screen.getByText("You’ve added Simple Comment to your website.")
  ).toBeVisible()
  expect(screen.queryByText(topic.title)).toBeNull()
  await click(compare)
  await screen.findByText(found)
  expect(screen.getByText("2 published comments")).toBeVisible()
  expect(screen.getByText("Open discussion")).toHaveAttribute(
    "href",
    "#discussions/" + encodeURIComponent(path)
  )
  await expand("Try it as a visitor")
  expect(screen.getByText("Review comments")).toHaveAttribute("href", "#review")
  expect(request).toHaveBeenCalledTimes(2)
})

test("an existing box earns a finish even on a confirmed miss, with comparison, cancel and retry on request", async () => {
  view()
  allow()
  miss()
  await check()
  miss()
  await click(visible)
  expect(await screen.findByText(clear)).toBeVisible()
  expect(screen.queryByText("Let’s find your discussion")).toBeNull()
  await click(compare)
  await screen.findByText(/We couldn’t find a discussion for this page/)
  await browse()
  expect(screen.getByLabelText("Search discussions")).toHaveFocus()
  await click("Cancel")
  expect(screen.getByText("Let’s find your discussion")).toBeVisible()
  request.mockResolvedValueOnce(Response.json({ ...topic, title: null }))
  await click("Try again")
  expect(await screen.findByText("Untitled discussion")).toBeVisible()
  expect(screen.getByText(found)).toHaveFocus()
  await click("Back to the page check")
  await click(other)
  await expand("I see comments from another page")
  miss()
  await click(compare)
  expect(await screen.findByText("Let’s find your discussion")).toBeVisible()
  await click("Check the code")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(request).toHaveBeenCalledTimes(5)
})

test("the assistant address is optional and editable, and changing pages cancels both old checks", async () => {
  view()
  const finish = deferred()
  const trust = deferred(website)
  await click(assistant)
  await input("Webpage address", address)
  await click("Show me the message")
  expect(document.querySelector(".message")?.textContent).toContain(address)
  await click("Change webpage")
  miss("/new")
  await input("Webpage address", "https://new.example.org/new")
  await click("Show me the message")
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
  expect(website.mock.calls[0][1]?.signal?.aborted).toBe(true)
  finish(new Response("", { status: 403 }))
  trust(Response.json({ allowed: true }))
  expect(await screen.findByText(unlisted)).toBeVisible()
  expect(document.querySelector(".message")?.textContent).not.toContain(address)
  await click(checkPage)
  expect(screen.getByText("Visit webpage")).toHaveAttribute(
    "href",
    "https://new.example.org/new"
  )
  expect(lost).not.toHaveBeenCalled()
  await click(planned)
  await prepare()
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue("/new")
})

test("the owner’s fresh read supersedes a pending one and never steals focus", async () => {
  view()
  allow()
  const old = deferred()
  await check()
  await screen.findByText("Domain recognized")
  const fresh = deferred()
  await click(visible)
  await click(compare)
  expect(screen.getByText("Checking for your discussion…")).toHaveFocus()
  const home = screen.getByText("Return to Service Home")
  home.focus()
  old(new Response("", { status: 401 }))
  fresh(Response.json(topic))
  await screen.findByText(found)
  expect(home).toHaveFocus()
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
  expect(lost).not.toHaveBeenCalled()
})

test.each([
  [404, "Not found"],
  [503, "secret"],
  [200, { ...topic, discussionId: "/other" }],
  [200, { ...topic, dateDeleted: "then" }],
])(
  "comparison treats a failed or unexpected response %s as unknown",
  async (status, body) => {
    view()
    allow()
    miss()
    await check()
    request.mockResolvedValueOnce(Response.json(body, { status }))
    await click(visible)
    await screen.findByText(clear)
    await click(compare)
    await screen.findByText(
      "We couldn’t check the discussion. It may still be there."
    )
    expect(screen.queryByText(/We couldn’t find|secret/)).toBeNull()
    expect(screen.getByText(pick)).toBeVisible()
    miss()
    await click("Try again")
    await screen.findByText(/We couldn’t find a discussion for this page/)
  }
)

test("an unlisted website keeps help available and a recheck only retries access", async () => {
  view()
  miss()
  await check()
  expect(await screen.findByText(unlisted)).toBeVisible()
  expect(screen.queryByText(/Opening the page can/)).toBeNull()
  miss()
  await click(visible)
  expect(await screen.findByText(problem)).toBeVisible()
  await click(seeProblem)
  await click(github)
  expect(screen.getByLabelText("Issue title")).toHaveValue(
    "I need help with website access"
  )
  await click("Back")
  await showSetup()
  allow()
  await click("Check again")
  await screen.findByText(review)
  expect(screen.getByText("Domain recognized")).toBeVisible()
  expect(request).toHaveBeenCalledTimes(2)
  expect(website).toHaveBeenCalledTimes(2)
  miss()
  await click(visible)
  expect(await screen.findByText(clear)).toBeVisible()
})

test("error help is immediate even with a match, and edits stay separate when changing observation or destination", async () => {
  view()
  allow()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  await click(message)
  expect(screen.getByText("open a blank issue")).toHaveAttribute(
    "href",
    "https://github.com/rendall/simple-comment/issues/new"
  )
  await click(github)
  await input("Description", "My edited error")
  await click(helpAI)
  await input("Message", "Help with error")
  await click(github)
  expect(screen.getByLabelText("Description")).toHaveValue("My edited error")
  await click("Back")
  await click(change)
  await click(missing)
  await click(github)
  await input("Issue title", "My missing widget")
  await click("Back")
  await expand("I’m not sure")
  await click("I found the code")
  await click(github)
  expect(screen.getByLabelText("Issue title")).toHaveValue("My missing widget")
  await click(helpAI)
  expect(screen.getByLabelText<HTMLTextAreaElement>("Message").value).toContain(
    "I can’t see a comment box."
  )
  await click(retry)
  await click(message)
  await expand("I see a different message")
  await click(helpAI)
  expect(screen.getByLabelText("Message")).toHaveValue("Help with error")
  expect(request).toHaveBeenCalledOnce()
  expect(website).toHaveBeenCalledOnce()
})
test("a missing box branches on the existing code without prescribing a second widget", async () => {
  view()
  miss()
  allow()
  await check()
  await click(missing)
  await expand("Yes, I’ve added it")
  expect(screen.getByText(/Reload the published page and scroll/)).toBeVisible()
  await click(retry)
  await click(missing)
  expect(screen.queryByText(/Reload the published page and scroll/)).toBeNull()
  await expand("Yes, I’ve added it")
  await click("It’s still missing")
  expect(screen.getByText(/We couldn’t tell why/)).toBeVisible()
  expect(embed()).toBeUndefined()
  await click(change)
  await click(missing)
  await click("No, I need the code")
  await click(code)
  expect(embed()).toContain("simple-comment.js")
  await click(checkPage)
  expect(screen.getByText(review)).toBeVisible()
})
test("an existing path stays blocked until revised, with no stale offer for an unrelated name", async () => {
  view()
  allow()
  request.mockResolvedValueOnce(Response.json(topic))
  await check()
  await click(planned)
  await prepare()
  expect(await screen.findByText(occupied)).toBeVisible()
  expect(screen.getByText(creation)).toBeDisabled()
  await input("Title", "My draft")
  expect(screen.getByText(creation)).toBeDisabled()
  await input("Discussion identifier", "another")
  expect(screen.queryByText(occupied)).toBeNull()
  expect(screen.getByText(creation)).toBeEnabled()
  await input("Discussion identifier", "  " + path + " ")
  await click("Use this discussion")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(request).toHaveBeenCalledOnce()
  await click(choose)
  await browse(topic)
  expect(
    screen.getAllByRole("button", { name: /Use this discussion/ })
  ).toHaveLength(1)
  await click("Cancel")
  expect(screen.getByText("Discussion selected")).toBeVisible()
})

test("a conflicting suggestion without a page stops after one write and offers the saved discussion", async () => {
  view()
  await prepare()
  expect(screen.getByLabelText("Title")).toHaveValue("")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue("")
  await input("Title", "Festival weekend")
  request
    .mockResolvedValueOnce(new Response("", { status: 409 }))
    .mockResolvedValueOnce(Response.json(custom))
  await click(creation)
  expect(await screen.findByText(occupied)).toBeVisible()
  expect(screen.getByLabelText("Title")).toHaveValue("Festival weekend")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(
    "festival-weekend"
  )
  expect(request.mock.calls.map(call => call[0])).toEqual([
    "/.netlify/functions/topic?manual=true",
    "/.netlify/functions/topic/festival-weekend",
  ])
  await click("Use this discussion")
  expect(embed()).toContain(selectionModule("festival-weekend"))
})

test("resolving a new name’s late conflict doesn’t interrupt the separate page lookup", async () => {
  view()
  allow()
  const finish = deferred()
  await check()
  await click(planned)
  await prepare()
  await input("Title", "Owner’s draft")
  await input("Discussion identifier", "  festival-weekend ")
  request
    .mockResolvedValueOnce(new Response("", { status: 409 }))
    .mockResolvedValueOnce(Response.json(custom))
  await click(creation)
  expect(await screen.findByText(occupied)).toBeVisible()
  expect(screen.getByLabelText("Title")).toHaveValue("Owner’s draft")
  expect(screen.getByLabelText("Discussion identifier")).toHaveValue(
    "festival-weekend"
  )
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(false)
  finish(Response.json(topic))
  await waitFor(() =>
    expect(screen.queryByText(/Looking for a discussion/)).toBeNull()
  )
  expect(screen.getByText("Open discussion")).toHaveAttribute(
    "href",
    "#discussions/" + encodeURIComponent(path)
  )
  await click("Use this discussion")
  expect(embed()).toContain(selectionModule(custom.discussionId))
  await click(choose)
  await browse(custom, topic)
  expect(screen.getByText("Matches this page’s path")).toBeVisible()
  expect(screen.getByText("Currently selected")).toBeVisible()
  expect(
    screen.getAllByRole("button", { name: /Use this discussion/ })
  ).toHaveLength(2)
})

test.each([403, 503])(
  "an inconclusive conflict read (%s) never chooses a draft",
  async status => {
    view()
    await prepare()
    await input("Title", "My title")
    await input("Discussion identifier", "custom")
    request
      .mockResolvedValueOnce(new Response("", { status: 409 }))
      .mockResolvedValueOnce(new Response("secret", { status }))
    await click(creation)
    if (status === 403) {
      await waitFor(() => expect(lost).toHaveBeenCalledOnce())
      expect(screen.queryByLabelText("Title")).toBeNull()
    } else {
      await screen.findByText(occupied)
      expect(screen.getByText(creation)).toBeDisabled()
      expect(screen.getByLabelText("Title")).toHaveValue("My title")
      await input("Discussion identifier", "free")
      expect(screen.getByText(creation)).toBeEnabled()
    }
    expect(screen.queryByText(/secret|Use this discussion/)).toBeNull()
    expect(embed()).toBeUndefined()
  }
)

test("keep the exact choice when changing page, retrying access and switching routes until the owner resets it", async () => {
  view()
  await chooseSaved()
  const html = embed()
  expect(html).toContain(selectionModule(custom.discussionId))
  request.mockResolvedValueOnce(Response.json(custom))
  await click(checkPage)
  await check()
  await screen.findByText(unlisted)
  allow()
  await click("Check again")
  await screen.findByText("Domain recognized")
  expect(request).toHaveBeenCalledTimes(2)
  await click("Change webpage")
  allow()
  request.mockResolvedValueOnce(Response.json(custom))
  await check("https://garden.example.org/new")
  await click(planned)
  await click(assistant)
  expect(document.querySelector(".message")?.textContent).toContain(html)
  await click(checkPage)
  request.mockResolvedValueOnce(Response.json(custom))
  await click(visible)
  await screen.findByText("Congratulations!")
  await click(compare)
  expect(await screen.findByText(custom.title)).toBeVisible()
  expect(request.mock.calls.slice(1).map(call => call[0])).toEqual(
    Array(3).fill("/.netlify/functions/topic/festival-weekend")
  )
  await expand("This isn’t the right discussion")
  await click(choose)
  miss("/new")
  await click("Use the page address instead")
  expect(embed()).not.toContain("setSimpleCommentDiscussion")
  expect(request.mock.calls.at(-1)?.[0]).toContain("topic/%2Fnew")
})

test("a missing explicit choice explains the problem, with no green confirmation or silent fallback", async () => {
  view()
  await chooseSaved()
  await click(checkPage)
  allow()
  request.mockResolvedValueOnce(Response.json(custom))
  await check()
  miss(custom.discussionId)
  await click(visible)
  await screen.findByText(problem)
  expect(
    screen.getByText(/We couldn’t find the selected discussion/)
  ).toBeVisible()
  await click(choose)
  await click("Cancel")
  await click(compare)
  await click("Check the code")
  expect(screen.queryByText("Discussion selected")).toBeNull()
  expect(screen.queryByText("Open discussion")).toBeNull()
  expect(embed()).toContain(selectionModule(custom.discussionId))
  expect(screen.getAllByText(choose)).toHaveLength(1)
})

test.each([401, 403])(
  "authorization loss (%s) on access clears choices and discards late results",
  async status => {
    view()
    await chooseSaved()
    await click(checkPage)
    const finish = deferred()
    website.mockResolvedValueOnce(new Response("", { status }))
    await check()
    await waitFor(() => expect(lost).toHaveBeenCalledOnce())
    expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
    finish(Response.json(custom))
    expect(screen.queryByText(custom.title)).toBeNull()
    await click(code)
    expect(embed()).not.toContain("setSimpleCommentDiscussion")
    await click(checkPage)
    expect(screen.getByLabelText("Webpage address")).toHaveValue("")
  }
)

test.each(["comparison", "browser"])(
  "a denied %s ends the temporary flow",
  async where => {
    view()
    allow()
    miss()
    await check()
    request.mockResolvedValueOnce(new Response("", { status: 403 }))
    if (where === "comparison") await click(visible)
    else {
      await click(planned)
      await click(choose)
      await click(pick)
    }
    await waitFor(() => expect(lost).toHaveBeenCalledOnce())
    expect(screen.getByText(checkPage)).toBeVisible()
    expect(screen.queryByText(clear)).toBeNull()
  }
)
