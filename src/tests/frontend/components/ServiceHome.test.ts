import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { releaseUrl } from "../../../entry/release-updates"
import * as apiBase from "../../../lib/api-base"
import ServiceHome from "../../../entry/ServiceHome.svelte"

vi.hoisted(() => {
  process.env.SIMPLE_COMMENT_API_URL = "/.netlify/functions"
})

const request = vi.fn<typeof fetch>()
const releaseRequest = vi.fn<typeof fetch>()
const respond = (data: unknown, status = 200) =>
  request.mockResolvedValueOnce(Response.json(data, { status }))
const claim = (user = "owner") => ({
  user,
  exp: Math.floor(Date.now() / 1000) + 3600,
})
const profile = (privilege = 3, id = "owner") => ({
  id,
  name: "Alex",
  email: "alex@example.test",
  privilege,
  isAdmin: privilege >= 2,
  isModerator: privilege >= 1,
  isOwner: privilege === 3,
})
const urls = () =>
  request.mock.calls.map(([url]) => String(url).split("/functions/")[1])
const signIn = async () => {
  await fireEvent.input(await screen.findByLabelText("Username"), {
    target: { value: "owner" },
  })
  await fireEvent.input(screen.getByLabelText("Password"), {
    target: { value: "example-password" },
  })
  await fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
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
  // Reset the route without queuing a hashchange that can move focus in the next test.
  history.replaceState(null, "", "/")
  localStorage.removeItem("simple-comment.latest-release")
  releaseRequest
    .mockReset()
    .mockImplementation(async () => Response.json({ version: null }))
  request.mockReset().mockRejectedValue(new Error("Unexpected request"))
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    input === releaseUrl ? releaseRequest(input, init) : request(input, init)
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
})

test("verifies before opening the home, with no discussion requests", async () => {
  respond(claim())
  respond(profile())
  render(ServiceHome)
  expect(screen.getByRole("status")).toHaveTextContent("Checking")
  expect(screen.queryByLabelText("Password")).toBeNull()
  await waitFor(() => expect(screen.getByText("@owner")).toBeVisible())
  expect(
    screen.getByRole("heading", { level: 1, name: "Service home" })
  ).toBeInTheDocument()
  expect(screen.queryByText("Your comment service")).toBeNull()
  expect(releaseRequest).toHaveBeenCalledTimes(1)
  expect(urls()).toEqual(["verify", "user/owner"])
})

test.each([
  [3, "Owner", 5],
  [2, "Administrator", 5],
  [1, "Moderator", 2],
] as const)(
  "groups the verified identity and Sign out for role %i",
  async (level, role, count) => {
    respond(claim("operator"))
    respond({ ...profile(level, "operator"), name: "Alex Morgan" })
    render(ServiceHome)
    const account = await screen.findByRole("region", { name: "Your account" })
    expect(account).toHaveTextContent("Username @operator")
    expect(account).toHaveTextContent("Public display name Alex Morgan")
    expect(account).toHaveTextContent("Role " + role)
    expect(account).not.toHaveTextContent("alex@example.test")
    expect(
      within(account).getByRole("button", { name: "Sign out" })
    ).toBeVisible()
    expect(
      within(account).queryAllByRole("button", { name: "Edit display name" })
    ).toHaveLength(level === 3 ? 1 : 0)
    const nav = screen.getByRole("navigation", { name: "Service home" })
    const names = [
      "Moderate comments",
      "View discussions",
      "Help and documentation",
      "Connect your website",
      "Test your installation",
    ].slice(0, count)
    const links = within(nav).getAllByRole("link")
    expect(links.map(link => link.textContent?.trim())).toEqual(names)
    links.forEach((link, index) =>
      expect(link).toHaveAccessibleName(names[index])
    )
    expect(
      within(account)
        .getAllByRole("strong")
        .map(value => value.textContent)
    ).toEqual(["@operator", role, "Alex Morgan"])
  }
)

test.each([
  ["guest-ab123-abc12", 0],
  ["ordinary", 0],
] as const)("allows %s to sign out of a denied session", async (id, level) => {
  respond(claim(id))
  respond(profile(level, id))
  respond("Signed out", 202)
  render(ServiceHome)
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "administrator or owner"
  )
  expect(screen.queryByText("Alex")).toBeNull()
  expect(screen.queryByText("Edit display name")).toBeNull()
  await fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
  expect(await screen.findByLabelText("Username")).toBeVisible()
  expect(urls()).toEqual(["verify", "user/" + id, "auth"])
})

const editName = async () => {
  await fireEvent.click(
    await screen.findByRole("button", { name: "Edit display name" })
  )
  return screen.getByRole("textbox", { name: "Public display name" })
}

test.each(["Simple Comment Moderator", "Alex Morgan"])(
  "prefills and preserves the owner's public display name %s on cancel",
  async name => {
    respond(claim())
    respond({ ...profile(), name })
    render(ServiceHome)
    const input = await editName()
    expect(input).toHaveFocus()
    expect(input).toHaveValue(name)
    await fireEvent.input(input, { target: { value: "Discard this" } })
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.getByText(name)).toBeVisible()
    expect(screen.getByText("Edit display name")).toHaveFocus()
    expect(await editName()).toHaveValue(name)
    expect(urls()).toEqual(["verify", "user/owner"])
  }
)

test("validates and retries a moderated name, sends only name and refreshes the profile", async () => {
  respond(claim("operator"))
  respond(profile(3, "operator"))
  respond("Please choose another display name.", 400)
  request.mockResolvedValueOnce(new Response(null, { status: 204 }))
  respond(claim("operator"))
  respond({ ...profile(3, "operator"), name: "Alex & Jo" })
  render(ServiceHome)
  const input = await editName()
  const save = screen.getByRole("button", { name: "Save" })
  await fireEvent.input(input, { target: { value: " x " } })
  await fireEvent.click(save)
  expect(input).toHaveAccessibleDescription(/too short/i)
  expect(input).toHaveAttribute("aria-invalid", "true")
  expect(request).toHaveBeenCalledTimes(2)
  await fireEvent.input(input, { target: { value: "Rejected" } })
  await fireEvent.click(save)
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Please choose another display name."
  )
  expect(input).toHaveValue("Rejected")
  expect(input).toHaveFocus()
  await fireEvent.input(input, { target: { value: " Alex & Jo " } })
  expect(screen.queryByRole("alert")).toBeNull()
  await fireEvent.click(save)
  expect(await screen.findByText("Alex & Jo")).toBeVisible()
  expect(input).not.toBeInTheDocument()
  expect(screen.getByText("Edit display name")).toHaveFocus()
  expect(screen.getByText("@operator")).toBeVisible()
  expect(screen.getByText("Owner")).toBeVisible()
  expect(request.mock.calls[3][1]).toMatchObject({
    method: "PUT",
    body: "name=Alex%20%26%20Jo",
  })
  expect(urls()).toEqual([
    "verify",
    "user/operator",
    "user/operator",
    "user/operator",
    "verify",
    "user/operator",
  ])
})

test.each([204, 400])(
  "keeps focus in Help when a delayed display name save returns %i",
  async status => {
    const late = Promise.withResolvers<Response>()
    respond(claim())
    respond(profile())
    request.mockReturnValueOnce(late.promise)
    if (status === 204) {
      respond(claim())
      respond({ ...profile(), name: "Jordan" })
    }
    render(ServiceHome)
    const input = await editName()
    await fireEvent.input(input, { target: { value: "Jordan" } })
    // Submit from the focused field as Enter does in the browser.
    expect(input).toHaveFocus()
    await fireEvent.submit(input.closest("form")!)
    expect(input).toBeDisabled()
    location.hash = "#help"
    const link = await screen.findByRole("link", {
      name: "Review and moderate comments",
    })
    link.focus()
    if (status === 204) {
      late.resolve(new Response(null, { status }))
      await screen.findByText("Jordan")
    } else {
      const reason = "Please choose another display name."
      late.resolve(Response.json(reason, { status }))
      await screen.findByText(reason)
      expect(input).toBeEnabled()
    }
    expect(link).toHaveFocus()
  }
)

test("drops a pending name edit when the verified owner changes", async () => {
  const late = Promise.withResolvers<Response>()
  respond(claim())
  respond(profile())
  request.mockReturnValueOnce(late.promise)
  respond(claim("other"))
  respond({ ...profile(3, "other"), name: "Jordan" })
  render(ServiceHome)
  const input = await editName()
  await fireEvent.input(input, { target: { value: "Private draft" } })
  await fireEvent.click(screen.getByRole("button", { name: "Save" }))
  expect(input).toBeDisabled()
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await screen.findByText("@other")
  expect(input).not.toBeInTheDocument()
  const otherInput = await editName()
  late.resolve(new Response(null, { status: 204 }))
  await late.promise
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(otherInput).toHaveValue("Jordan")
  expect(otherInput).toHaveFocus()
  expect(urls()).toEqual([
    "verify",
    "user/owner",
    "user/owner",
    "verify",
    "user/other",
  ])
})

test("rechecks a refused update and closes the editor after loss of ownership", async () => {
  respond(claim())
  respond(profile())
  respond("Forbidden", 403)
  respond(claim())
  respond(profile(2))
  render(ServiceHome)
  const input = await editName()
  await fireEvent.input(input, { target: { value: "Private draft" } })
  await fireEvent.click(screen.getByRole("button", { name: "Save" }))
  await screen.findByText("Administrator")
  expect(input).not.toBeInTheDocument()
  expect(screen.queryByText("Edit display name")).toBeNull()
  expect(screen.queryByRole("alert")).toBeNull()
})

test("names the password action and keeps the value when toggled", async () => {
  respond("No session", 401)
  render(ServiceHome)
  const password = await screen.findByLabelText("Password")
  await fireEvent.input(password, { target: { value: "example-password" } })
  expect(password).toHaveAttribute("type", "password")

  const toggle = screen.getByRole("button", { name: "Show password" })
  expect(toggle).toHaveAttribute("type", "button")
  await fireEvent.click(toggle)
  expect(toggle).toHaveAccessibleName("Hide password")
  expect(password).toHaveAttribute("type", "text")
  expect(password).toHaveValue("example-password")

  await fireEvent.click(toggle)
  expect(toggle).toHaveAccessibleName("Show password")
  expect(password).toHaveAttribute("type", "password")
  expect(password).toHaveValue("example-password")
  expect(urls()).toEqual(["verify"])
})

test("retries credentials and verifies the owner after first login", async () => {
  respond("No session", 401)
  respond("Bad credentials", 401)
  respond("OK")
  respond(claim())
  respond(profile())
  render(ServiceHome)
  await signIn()
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Check your username"
  )
  await signIn()
  await waitFor(() => expect(screen.getByText("@owner")).toBeVisible())
  expect(urls()).toEqual(["verify", "auth", "auth", "verify", "user/owner"])
})

test("a failed logout conceals the service and offers retry", async () => {
  respond(claim("admin"))
  respond(profile(2, "admin"))
  respond("Failure", 500)
  respond("Signed out", 202)
  render(ServiceHome)
  expect(await screen.findByText("@admin")).toBeVisible()
  await fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
  await screen.findByText("Retry sign out")
  expect(screen.queryByText("@admin")).toBeNull()
  await fireEvent.click(screen.getByText("Retry sign out"))
  expect(await screen.findByLabelText("Username")).toBeVisible()
})

test.each([
  ["HTTP error", profile(), 500],
  ["HTML", "<html>", 200],
  ["null", null, 200],
  ["incomplete", { id: "owner", isAdmin: true, privilege: 3 }, 200],
  ["wrong identity", profile(3, "other"), 200],
] as const)(
  "rejects %s profile, then actually retries verification",
  async (_, data, status) => {
    respond(claim())
    respond(data, status)
    respond(claim())
    respond(profile())
    render(ServiceHome)
    await screen.findByRole("alert")
    expect(screen.queryByText("@owner")).toBeNull()
    await fireEvent.click(screen.getByText("Try again"))
    await waitFor(() => expect(screen.getByText("@owner")).toBeVisible())
    expect(urls()).toEqual(["verify", "user/owner", "verify", "user/owner"])
  }
)

test.each(["visibilitychange", "pageshow"])(
  "rechecks the viewer on %s",
  async event => {
    respond(claim())
    respond(profile())
    respond(claim("member"))
    respond(profile(0, "member"))
    render(ServiceHome)
    await screen.findByText("@owner")
    if (event === "pageshow") {
      window.dispatchEvent(new Event("pagehide"))
      window.dispatchEvent(new Event("pageshow"))
    } else {
      const hidden = vi.spyOn(document, "hidden", "get")
      hidden.mockReturnValue(true)
      document.dispatchEvent(new Event(event))
      hidden.mockReturnValue(false)
      document.dispatchEvent(new Event(event))
    }
    await screen.findByRole("alert")
    expect(screen.queryByText("@owner")).toBeNull()
    expect(urls()).toEqual(["verify", "user/owner", "verify", "user/member"])
  }
)

test("an expired session removes the current viewer", async () => {
  const now = Date.now()
  const clock = vi.spyOn(Date, "now").mockReturnValue(now)
  respond({ user: "owner", exp: (now + 250) / 1000 })
  respond(profile())
  respond("Expired", 401)
  render(ServiceHome)
  await screen.findByText("@owner")
  clock.mockReturnValue(now + 300)
  await waitFor(() => expect(screen.getByLabelText("Username")).toBeVisible())
  expect(screen.queryByText("@owner")).toBeNull()
})

const topic = "simple-comment-installation-test"
const testThread = { id: "VWvscAzMyN19HcHO", discussionId: topic, replies: [] }
const notice =
  "This is a regular Simple Comment discussion. By default, anyone can read it, and posts may trigger email notifications. Try posting “Hello, world!” Please don't include sensitive information."

const openTest = () => {
  history.replaceState(null, "", "/?topicId=another#test")
  return render(ServiceHome)
}

test("opens one ordinary topic with the approved notice and reuses the session", async () => {
  respond(claim())
  respond(profile())
  respond("Topic '" + topic + "' not found", 404)
  respond("Created", 201)
  respond(testThread)
  const { container } = openTest()
  await waitFor(() =>
    expect(urls()).toEqual([
      "verify",
      "user/owner",
      "topic/" + topic,
      "topic",
      "topic/" + topic,
    ])
  )
  const guidance = screen.getByText(notice)
  const composer = container.querySelector("textarea")!
  expect(
    guidance.compareDocumentPosition(composer) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
  expect(request.mock.calls[3][1]).toMatchObject({
    method: "POST",
    body:
      "discussionId=" +
      topic +
      "&title=Test%20your%20installation&isLocked=false",
  })
  await fireEvent.input(composer, { target: { value: "sample draft" } })
  location.hash = "#home"
  await screen.findByRole("navigation", { name: "Service home" })
  expect(container.querySelector("textarea")).toBeNull()
  respond(testThread)
  location.hash = "#test"
  await screen.findByText(notice)
  await waitFor(() => expect(urls().slice(5)).toEqual(["topic/" + topic]))
  expect(urls().filter(url => url === "verify")).toHaveLength(1)
})

test("drops Test on account change even with a late topic read", async () => {
  const late = Promise.withResolvers<Response>()
  respond(claim())
  respond(profile())
  request.mockReturnValueOnce(late.promise)
  respond("Expired", 401)
  const { container } = openTest()
  await screen.findByText(notice)
  await waitFor(() => expect(urls()).toHaveLength(3))
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await screen.findByLabelText("Username")
  late.resolve(Response.json({ id: topic, replies: [] }))
  await late.promise
  expect(screen.queryByText(notice)).toBeNull()
  expect(container.querySelector("textarea")).toBeNull()
  expect(urls()).toEqual(["verify", "user/owner", "topic/" + topic, "verify"])
})

const openConnect = (api: string) => {
  vi.stubEnv("SIMPLE_COMMENT_API_URL", api)
  history.replaceState(null, "", "/#connect")
  respond(claim())
  respond(profile())
  respond({ allowedOrigins: ["https://example.org"] })
  respond({ items: [], hasMore: false })
  render(ServiceHome)
}
afterEach(() => vi.unstubAllEnvs())

test("suggests checking the automatic route without exposing network details", async () => {
  vi.spyOn(apiBase, "getApiBase").mockReturnValue({
    automatic: true,
    url: "https://service.example/api",
  })
  request.mockRejectedValueOnce(new TypeError("private"))
  render(ServiceHome)
  const alert = await screen.findByRole("alert")
  expect(alert).toHaveTextContent(/trailing slash/i)
  expect(alert).not.toHaveTextContent(/private|password/i)
})

test.each(["*/.netlify/functions", "*/api/v1"])(
  "uses the public asset origin without the API prefix for %s",
  async api => {
    const origin = "https://comments.example.org:4443"
    vi.stubGlobal("location", new URL(origin + "/#connect"))
    openConnect(api)
    const field =
      await screen.findByLabelText<HTMLTextAreaElement>("Embed HTML")
    expect(field.value).toContain(
      `href="${origin}/css/simple-comment-style.css"`
    )
    expect(field.value).toContain(`src="${origin}/js/simple-comment.js"`)
    expect(field.value).not.toContain(api.slice(1))
  }
)

test.each([
  "https://deploy-preview-4--comments.netlify.app.",
  "https://localhost:5000",
  "http://example.org",
])("does not suggest an automatic production embed from %s", async origin => {
  vi.stubGlobal("location", new URL(origin + "/#connect"))
  openConnect("*/api/v1")
  await screen.findByText("Check your API address")
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
})

test("uses the current preview for testing without a provider gate", async () => {
  const origin = "https://deploy-preview-4--comments.netlify.app"
  vi.stubGlobal("location", new URL(origin + "/#connect"))
  openConnect("*/.netlify/functions")
  expect(
    (await screen.findByLabelText<HTMLTextAreaElement>("Embed HTML")).value
  ).toContain(origin + "/js/simple-comment.js")
  expect(screen.getByText("Copy HTML")).toBeVisible()
})

test("keeps static copy available when the API is on a different origin", async () => {
  openConnect("https://separate.example.org/.netlify/functions")
  await screen.findByText("Copy HTML")
  expect(screen.queryByText("I added the code")).toBeNull()
  expect(urls()).toEqual(["verify", "user/owner"])
})

test("offers the same three elements as the assistant, with manual copy fallback", async () => {
  const origin = "https://comments.example.org"
  vi.stubGlobal("location", new URL(origin + "/#connect"))
  openConnect(origin + "/.netlify/functions")
  const expected = `<link rel="stylesheet" href="${origin}/css/simple-comment-style.css">

<div id="simple-comment"></div>

<script type="module" src="${origin}/js/simple-comment.js"></script>`
  const field = await screen.findByLabelText<HTMLTextAreaElement>("Embed HTML")
  expect(field.value).toBe(expected)
  const writeText = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("denied"))
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  })
  try {
    const copy = screen.getByText("Copy HTML")
    const shortcut = screen.getByRole("button", { name: "Copy embed code" })
    await fireEvent.click(shortcut)
    expect(writeText).toHaveBeenNthCalledWith(1, expected)
    await fireEvent.click(copy)
    expect(writeText).toHaveBeenNthCalledWith(2, expected)
    await screen.findByText("HTML copied.")
    await fireEvent.click(copy)
    await screen.findByText(/browser’s Copy command/)
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(
      expected
    )
    expect(urls()).toEqual([
      "verify",
      "user/owner",
      "configuration?fields=allowedOrigins",
      "topic?view=summary&hasWebpages=true&sort=newest&limit=25&fields=id,discussionId,dateCreated",
    ])
  } finally {
    Reflect.deleteProperty(navigator, "clipboard")
  }
})

test.each(["/.netlify/functions", "https://localhost:5000/.netlify/functions"])(
  "guides configuration without guessing an embed from %s",
  async api => {
    openConnect(api)
    expect(await screen.findByText("Check your API address")).toHaveAttribute(
      "href",
      expect.stringContaining("CONFIGURATION.md")
    )
    expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  }
)

test.each([401, 500])(
  "keeps help available on verification status %s",
  async status => {
    respond("Unavailable", status)
    render(ServiceHome)
    await waitFor(() =>
      expect(screen.queryByText("Checking your session…")).toBeNull()
    )
    expect(releaseRequest).not.toHaveBeenCalled()
    expect(screen.getByText("Installation guide")).toHaveAttribute(
      "href",
      expect.stringContaining("INSTALLATION.md")
    )
    expect(screen.getByText("Troubleshooting")).toHaveAttribute(
      "href",
      expect.stringContaining("TROUBLESHOOTING.md")
    )
    expect(screen.getByText("Simple Comment website")).toHaveAttribute(
      "href",
      "https://simplecomment.org/"
    )
  }
)

test("returning home focuses the visible destinations", async () => {
  history.replaceState(null, "", "/#help")
  respond(claim())
  respond(profile())
  render(ServiceHome)
  await fireEvent.click(
    await screen.findByRole("link", { name: "Service home" })
  )
  const nav = await screen.findByRole("navigation", { name: "Service home" })
  await waitFor(() => expect(nav).toHaveFocus())
})

test.each(["#test", "#connect", "#help"])(
  "moderator can only enter review and browsing from %s",
  async hash => {
    history.replaceState(null, "", "/" + hash)
    respond(claim("mod"))
    respond(profile(1, "mod"))
    render(ServiceHome)
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "administrator or owner"
    )
    expect(
      screen.getByRole("link", { name: "Moderate comments" })
    ).toHaveAttribute("href", "#review")
    expect(
      screen.getByRole("link", { name: "View discussions" })
    ).toHaveAttribute("href", "#discussions")
    expect(
      screen.queryByRole("link", { name: "Test your installation" })
    ).toBeNull()
    expect(
      screen.queryByRole("link", { name: "Connect your website" })
    ).toBeNull()
    expect(
      screen.queryByRole("link", { name: "Help and documentation" })
    ).toBeNull()
    expect(
      screen.queryByRole("button", { name: "Check for updates" })
    ).toBeNull()
    expect(releaseRequest).not.toHaveBeenCalled()
    expect(urls()).toEqual(["verify", "user/mod"])
  }
)

test("moderators enter the combined review queue and lose held text when demoted", async () => {
  history.replaceState(null, "", "/#review")
  respond(claim("mod"))
  respond(profile(1, "mod"))
  respond({
    items: [
      {
        id: "review1",
        parentId: "Root_One",
        dateCreated: "2026-02-01T10:00:00.000Z",
        author: null,
        text: "Private material for review",
        heldReason: "Link",
        isManuallyHeld: false,
        topic: { id: "Root_One", discussionId: "demo", title: "A topic" },
      },
    ],
    nextCursor: null,
  })
  const verification = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(verification.promise)
  respond(profile(0, "mod"))
  render(ServiceHome)
  const text = await screen.findByText("Private material for review")
  expect(text).toBeVisible()
  expect(urls()[2]).toBe("comment?held=all&order=oldest")
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await waitFor(() => expect(urls()[3]).toBe("verify"))
  expect(text).toBeVisible()
  verification.resolve(Response.json(claim("mod")))
  await screen.findByRole("alert")
  expect(screen.queryByText("Private material for review")).toBeNull()
  expect(screen.queryByRole("link", { name: "Moderate comments" })).toBeNull()
})

test("owner browsing requests one private page and clears saved links on sign-out", async () => {
  history.replaceState(null, "", "/#discussions")
  respond(claim())
  respond(profile())
  respond({
    items: [
      {
        id: "root",
        discussionId: "spring",
        title: "Spring Festival",
        isLocked: false,
        dateCreated: new Date().toISOString(),
        commentCount: 12,
        webpages: [
          { title: "Programme", url: "https://example.org/blog/spring/" },
        ],
      },
    ],
    hasMore: false,
  })
  respond("Signed out", 202)
  render(ServiceHome)
  expect(await screen.findByText("Programme")).toBeVisible()
  expect(urls()).toEqual([
    "verify",
    "user/owner",
    "topic?view=summary&sort=newest&page=1&limit=25&fields=id%2CdiscussionId%2Ctitle%2CisLocked%2CdateCreated%2CcommentCount%2Cwebpages",
  ])
  await fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
  await screen.findByLabelText("Username")
  expect(screen.queryByText("Programme")).toBeNull()
  expect(screen.queryByText("example.org/blog/spring/")).toBeNull()
})

test("a malformed saved address never becomes a link", async () => {
  history.replaceState(null, "", "/#discussions")
  respond(claim())
  respond(profile())
  respond({
    items: [
      {
        id: "root",
        discussionId: "spring",
        title: "Spring Festival",
        isLocked: false,
        dateCreated: new Date().toISOString(),
        commentCount: 12,
        webpages: [{ title: "Untrusted", url: "javascript:alert(1)" }],
      },
    ],
    hasMore: false,
  })
  render(ServiceHome)
  expect(await screen.findByRole("alert")).toBeVisible()
  expect(screen.queryByText("Untrusted")).toBeNull()
  expect(document.querySelector('a[href^="javascript:"]')).toBeNull()
})

test("a separate API origin keeps owner browsing on the ordinary summary view", async () => {
  history.replaceState(null, "", "/#discussions")
  vi.spyOn(apiBase, "getApiBase").mockReturnValue({
    url: "https://other.example.org/.netlify/functions",
    automatic: false,
  })
  respond(claim())
  respond(profile())
  respond({ items: [], hasMore: false })
  render(ServiceHome)
  expect(await screen.findByText("There are no discussions yet.")).toBeVisible()
  expect(urls()[2]).toContain("topic?view=summary")
})

test("moderator browsing has no create entry and cleanup discards a late response", async () => {
  history.replaceState(null, "", "/#discussions")
  respond(claim("mod"))
  respond(profile(1, "mod"))
  const read = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(read.promise)
  respond("Signed out", 202)
  render(ServiceHome)
  await screen.findByText("Loading discussions…")
  expect(screen.queryByText("Create discussion")).toBeNull()
  expect(urls()[2]).toContain("topic?view=summary")
  await fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
  await screen.findByLabelText("Username")
  read.resolve(
    Response.json({
      items: [
        {
          id: "previous",
          discussionId: "old",
          title: "Previous title",
          commentCount: 7,
          isLocked: false,
          dateCreated: new Date().toISOString(),
        },
      ],
      hasMore: false,
    })
  )
  await read.promise
  expect(screen.queryByText("Previous title")).toBeNull()
})

test("a manual update result stays in the section where it was requested", async () => {
  respond(claim())
  respond(profile())
  render(ServiceHome)
  const check = await screen.findByRole("button", { name: "Check for updates" })
  await waitFor(() => expect(check).toBeEnabled())
  await fireEvent.click(check)
  expect(await screen.findByText(/No stable release/)).toBeVisible()
  location.hash = "#help"
  await screen.findByRole("heading", { name: "Help and documentation" })
  expect(screen.queryByText(/No stable release/)).toBeNull()
  expect(check).toBeEnabled()
  expect(releaseRequest).toHaveBeenCalledTimes(2)
})

test("owner Help links point to task guidance and keep one session", async () => {
  respond(claim())
  respond(profile())
  render(ServiceHome)
  await screen.findByText("@owner")
  expect(
    screen.getByRole("button", { name: "Check for updates" })
  ).toBeVisible()
  location.hash = "#help"
  const title = await screen.findByRole("heading", {
    name: "Help and documentation",
  })
  await waitFor(() => expect(title).toHaveFocus())
  expect(screen.getByRole("heading", { level: 1 })).toBe(title)
  expect(
    screen.getByRole("navigation", { name: "Breadcrumb" })
  ).toHaveTextContent("Service home")
  for (const name of [
    "MODERATION",
    "POLICY",
    "NOTIFICATIONS",
    "FORMATTING",
    "STYLING",
    "MAINTENANCE",
    "TROUBLESHOOTING",
  ])
    expect(
      document.querySelector('main a[href$="/' + name + '.md"]')
    ).not.toBeNull()
  expect(urls()).toEqual(["verify", "user/owner"])
})

test("keeps Moderate expanded after the same moderator returns to a discussion", async () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  history.replaceState(null, "", "/#review/demo/held")
  respond(claim("mod"))
  respond(profile(1, "mod"))
  respond({
    id: "Root_One",
    discussionId: "demo",
    title: "A discussion",
    replies: [
      {
        id: "held",
        parentId: "Root_One",
        text: "Held text",
        isApproved: false,
        dateCreated: "2026-02-01T10:00:00.000Z",
      },
    ],
  })
  const verification = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(verification.promise)
  respond(profile(1, "mod"))
  render(ServiceHome)
  const trigger = await screen.findByRole("button", { name: "Moderate" })
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "A discussion"
  )
  expect(
    screen.getByRole("link", { name: "Back to Moderate comments" })
  ).toHaveAttribute("href", "#review")
  expect(screen.queryByRole("button", { name: "Next review item" })).toBeNull()
  trigger.focus()
  await fireEvent.click(trigger)
  expect(screen.getByRole("button", { name: "Approve" })).toBeVisible()
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await waitFor(() => expect(urls()[3]).toBe("verify"))
  expect(trigger).toBeVisible()
  expect(trigger).toHaveFocus()
  expect(screen.queryByText("Checking your session…")).toBeNull()
  verification.resolve(Response.json(claim("mod")))
  await waitFor(() => expect(urls()[4]).toBe("user/mod"))
  await waitFor(() => expect(screen.getByText("Sign out")).toBeEnabled())
  expect(trigger).toBeVisible()
  expect(trigger).toHaveFocus()
  expect(trigger).toHaveAttribute("aria-expanded", "true")
  expect(screen.getByRole("button", { name: "Approve" })).toBeVisible()
  expect(urls()).toEqual([
    "verify",
    "user/mod",
    "topic/demo",
    "verify",
    "user/mod",
  ])
})

test("keeps a focused Test draft through verification and clears it on failure", async () => {
  respond(claim())
  respond(profile())
  respond(testThread)
  const verification = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(verification.promise)
  respond(profile())
  const { container } = openTest()
  await screen.findByText(notice)
  const draft = container.querySelector("textarea")!
  await fireEvent.input(draft, { target: { value: "private draft" } })
  draft.focus()
  const updates = screen.getByText("Check for updates")
  const hidden = vi.spyOn(document, "hidden", "get")
  hidden.mockReturnValue(true)
  await fireEvent(document, new Event("visibilitychange"))
  expect(draft).toBeVisible()
  hidden.mockReturnValue(false)
  await fireEvent(document, new Event("visibilitychange"))
  await waitFor(() => expect(urls()[3]).toBe("verify"))
  expect(draft).toBeVisible()
  expect(draft).toHaveFocus()
  expect(updates).toBeVisible()
  verification.resolve(Response.json(claim()))
  await waitFor(() => expect(urls()[4]).toBe("user/owner"))
  await waitFor(() => expect(screen.getByText("Sign out")).toBeEnabled())
  expect(draft).toHaveFocus()
  expect(draft).toHaveValue("private draft")
  respond("Unavailable", 503)
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await screen.findByText("Try again")
  expect(draft).not.toBeInTheDocument()
  expect(screen.queryByText(notice)).toBeNull()
})

test("retires the Test draft before a different owner's profile arrives", async () => {
  respond(claim())
  respond(profile())
  respond(testThread)
  respond(claim("other"))
  const next = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(next.promise)
  respond(testThread)
  const { container } = openTest()
  await screen.findByText(notice)
  const draft = container.querySelector("textarea")!
  await fireEvent.input(draft, { target: { value: "private draft" } })
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await waitFor(() => expect(urls()[4]).toBe("user/other"))
  expect(draft).not.toBeInTheDocument()
  expect(screen.getByText("Checking your session…")).toBeVisible()
  next.resolve(Response.json(profile(3, "other")))
  await screen.findByText(notice)
  expect(container.querySelector("textarea")).toHaveValue("")
})

test("returning after local expiry clears the viewer before verification completes", async () => {
  const now = Date.now()
  const clock = vi.spyOn(Date, "now").mockReturnValue(now)
  respond({ user: "owner", exp: (now + 60000) / 1000 })
  respond(profile())
  const verification = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(verification.promise)
  render(ServiceHome)
  await screen.findByText("@owner")
  window.dispatchEvent(new Event("pagehide"))
  clock.mockReturnValue(now + 61000)
  window.dispatchEvent(new Event("pageshow"))
  await screen.findByText("Checking your session…")
  expect(screen.queryByText("@owner")).toBeNull()
  verification.resolve(new Response(null, { status: 401 }))
  await screen.findByLabelText("Username")
})

test.each([
  ["#discussions", "Discussions"],
  ["#review", "Moderate comments"],
  ["#connect", "Connect a webpage"],
  ["#test", "Test your installation"],
])(
  "uses a single section heading and home breadcrumb on %s",
  async (hash, title) => {
    history.replaceState(null, "", "/" + hash)
    respond(claim())
    respond(profile())
    if (hash === "#discussions") respond({ items: [], hasMore: false })
    if (hash === "#review") respond({ items: [], nextCursor: null })
    if (hash === "#test")
      respond({ id: "simple-comment-installation-test", title, replies: [] })
    render(ServiceHome)
    await screen.findByRole("navigation", { name: "Breadcrumb" })
    expect(
      screen.getByRole("region", { name: "Your account" })
    ).toHaveTextContent("@owner")
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title)
    expect(screen.getByRole("link", { name: "Service home" })).toHaveAttribute(
      "href",
      "#home"
    )
  }
)

test.each(["owner", "second"])(
  "Connect resumes only its original owner's comparison after verification recovers as %s",
  async viewer => {
    vi.stubGlobal("location", new URL("https://service.example.org/#connect"))
    openConnect("*/.netlify/functions")
    await screen.findByText("I added the code")
    window.dispatchEvent(new Event("pagehide"))
    request.mockRejectedValue(new TypeError("network"))
    window.dispatchEvent(new Event("pageshow"))
    await screen.findByText("Try again")
    expect(screen.queryByText("https://example.org")).toBeNull()
    respond(claim(viewer))
    respond(profile(3, viewer))
    respond({ allowedOrigins: ["https://example.org"] })
    respond({
      items: [
        {
          id: "first",
          discussionId: "/article/",
          dateCreated: new Date().toISOString(),
        },
      ],
      hasMore: false,
    })
    respond({
      id: "first",
      webpages: [
        { url: "https://example.org/article/", title: "During the outage" },
      ],
    })
    await fireEvent.click(screen.getByText("Try again"))
    if (viewer !== "owner") {
      await screen.findByText(/Waiting to hear/)
      expect(screen.queryByText("During the outage")).toBeNull()
      return
    }
    await screen.findByText("You're connected!")
    expect(screen.getByText("During the outage")).toBeVisible()
  }
)

test.each(["checked", "edited", "another owner", "forbidden", "expired"])(
  "Connect restores a private address only in the same session after verification fails (%s)",
  async scenario => {
    vi.stubGlobal("location", new URL("https://service.example.org/#connect"))
    openConnect("*/.netlify/functions")
    const manual = await screen.findByText("I added the code")
    respond({ items: [], hasMore: false })
    await fireEvent.click(manual)
    const field = await screen.findByLabelText("Webpage address")
    const address = "https://new.example.org/春/🌷/?private#secret"
    await fireEvent.input(field, { target: { value: address } })
    await fireEvent.submit(field.closest("form")!)
    await screen.findByText("Almost there!")
    const edited = address + "-edited"
    if (scenario === "edited")
      await fireEvent.input(field, { target: { value: edited } })
    window.dispatchEvent(new Event("pagehide"))
    request.mockImplementation(async url => {
      if (scenario === "forbidden" && String(url).endsWith("/verify"))
        return Response.json("Forbidden", { status: 403 })
      throw new TypeError("network")
    })
    window.dispatchEvent(new Event("pageshow"))
    await screen.findByText(/couldn’t verify your session/)
    const retry = screen.getByText("Try again")
    expect(screen.queryByLabelText("Webpage address")).toBeNull()
    if (scenario === "expired")
      vi.spyOn(Date, "now").mockReturnValue(Date.now() + 3601000)
    const viewer = scenario === "another owner" ? "second" : "owner"
    respond(claim(viewer))
    respond(profile(3, viewer))
    respond({ allowedOrigins: ["https://new.example.org"] })
    respond({ items: [], hasMore: false })
    await fireEvent.click(retry)
    if (scenario === "checked" || scenario === "edited") {
      const restored = await screen.findByLabelText("Webpage address")
      await vi.dynamicImportSettled()
      expect(restored).toHaveValue(scenario === "checked" ? address : edited)
      expect(screen.getByRole("heading", { name: /figure out/ })).toHaveFocus()
      expect(restored).not.toHaveFocus()
      if (scenario === "checked")
        await screen.findByText(/This domain has permission/)
      else expect(screen.queryByText(/Almost there|has permission/)).toBeNull()
    } else {
      const add = await screen.findByText("I added the code")
      respond({ items: [], hasMore: false })
      await fireEvent.click(add)
      expect(await screen.findByLabelText("Webpage address")).toHaveValue("")
    }
    expect(screen.getByText(/Waiting to hear/)).toBeVisible()
    expect(JSON.stringify(request.mock.calls)).not.toContain("private")
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain(
      "private"
    )
  }
)
