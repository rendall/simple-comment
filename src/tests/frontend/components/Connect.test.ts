import { fireEvent, render, screen } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { currentWebpage } from "../../../lib/webpage"
import Connect from "../../../entry/Connect.svelte"
import { displayAddress } from "../../../entry/connection"

const request = vi.fn<typeof fetch>()
vi.mock("../../../apiClient", () => ({
  apiRequest: (url: string, init?: RequestInit) => request(url, init),
}))

const origins = ["https://service.test", "https://*.example.com"]
const embed = '<div id="simple-comment"></div>'
const next = (count = 0) =>
  request.mockResolvedValueOnce(
    Response.json({
      origins,
      counts: count ? [{ id: "root", count }] : [],
    })
  )
const page = {
  url: "https://site.example.com/" + encodeURI("春/🌷/") + "%2F/",
  title: "春の庭 <img> 🌷",
}
const ready = () => vi.advanceTimersByTimeAsync(0)
const onAccessLost = vi.fn()
const open = (owner = true) =>
  render(Connect, { owner, embed, session: {}, onAccessLost })
const confirm = () =>
  fireEvent.click(screen.getByRole("button", { name: "I added the code" }))

beforeEach(() => {
  vi.useFakeTimers()
  request.mockReset().mockRejectedValue(new Error("Unexpected request"))
  vi.spyOn(document, "hidden", "get").mockReturnValue(false)
})
afterEach(() => vi.useRealTimers())

test.each([
  [origins.slice(0, 1), "this domain:"],
  [origins, "these domains:"],
] as const)(
  "introduces the allowed list %j with %s",
  async (allowed, phrase) => {
    request.mockResolvedValueOnce(
      Response.json({ origins: allowed, counts: [] })
    )
    open()
    await ready()
    expect(
      screen.getByText(`You can add Simple Comment to webpages on ${phrase}`)
    ).toBeVisible()
    expect(screen.getAllByRole("listitem")).toHaveLength(allowed.length)
  }
)

test("withholds the snippet until a good baseline and respects existing administrator copy access", async () => {
  request.mockRejectedValueOnce(new Error("network"))
  const view = open()
  await ready()
  expect(screen.queryByLabelText("Embed HTML")).toBeNull()
  next(1)
  await fireEvent.click(screen.getByText("Try again"))
  await ready()
  expect(screen.getByLabelText("Embed HTML")).toHaveValue(embed)
  expect(screen.getByText(origins[1])).toBeVisible()
  expect(screen.queryByText("Found it!")).toBeNull()
  view.unmount()
  open(false)
  expect(screen.getByLabelText("Embed HTML")).toHaveValue(embed)
  expect(screen.queryByText(origins[1])).toBeNull()
  expect(screen.queryByText("I added the code")).toBeNull()
  await vi.advanceTimersByTimeAsync(120000)
  expect(request).toHaveBeenCalledTimes(2)
})

test("celebrates the first connected discussion even if a root existed before its first visit", async () => {
  next()
  open()
  await ready()
  // Manual and installation-test discussions have no entries until a page connects.
  next()
  await vi.advanceTimersByTimeAsync(4000)
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  next(1)
  request.mockResolvedValueOnce(Response.json(page))
  await vi.advanceTimersByTimeAsync(4000)
  const result = screen
    .getByText("You're connected!")
    .closest('[role="status"]')
  expect(result).toHaveTextContent("🎉 Congratulations!")
  expect(result).toHaveTextContent(
    "You've connected your first webpage to Simple Comment."
  )
  expect(result).toHaveTextContent(page.title)
  expect(
    screen.getByRole("link", { name: /site.example.com/ })
  ).toHaveAttribute("href", page.url)
  expect(result).toHaveTextContent(
    "You now have a comment section of your own."
  )
  expect(result).toHaveTextContent("Tell everyone!")
  expect(screen.getByText("Done")).toHaveAttribute("href", "#home")
  expect(screen.queryByText("Found it!")).toBeNull()
  await vi.advanceTimersByTimeAsync(8000)
  expect(request).toHaveBeenCalledTimes(4)
})

test.each([0, 1])(
  "keeps ordinary success when connected discussions go from %i to two",
  async before => {
    next(before)
    open()
    await ready()
    request.mockResolvedValueOnce(
      Response.json({
        origins,
        counts: [
          { id: "root", count: 1 },
          { id: "another", count: 1 },
        ],
      })
    )
    request.mockResolvedValueOnce(Response.json(page))
    await confirm()
    await ready()
    expect(screen.getByText("Found it!")).toBeVisible()
    expect(screen.queryByText(/Congratulations/)).toBeNull()
    expect(screen.getByText(page.title)).toBeVisible()
  }
)

test("a second page is detected on return without interpreting title markup or escaped slashes", async () => {
  next(1)
  open()
  await ready()
  window.dispatchEvent(new Event("pagehide"))
  await vi.advanceTimersByTimeAsync(120000)
  expect(request).toHaveBeenCalledTimes(1)
  next(2)
  request.mockResolvedValueOnce(Response.json(page))
  window.dispatchEvent(new Event("pageshow"))
  await ready()
  expect(request.mock.calls[2][0]).toBe("/connection?id=root&index=1")
  expect(screen.getByText("Found it!")).toBeVisible()
  expect(screen.getByText(page.title)).toBeVisible()
  expect(
    screen.getByText("https://site.example.com/春/🌷/%2F/")
  ).toHaveAttribute("href", page.url)
  expect(screen.getByText("Done")).toHaveAttribute("href", "#home")
  window.dispatchEvent(new Event("focus"))
  await vi.advanceTimersByTimeAsync(120000)
  expect(request).toHaveBeenCalledTimes(3)
})

test("keeps one four-second poll through an explicit empty check", async () => {
  request.mockImplementation(async () => Response.json({ origins, counts: [] }))
  open()
  await vi.advanceTimersByTimeAsync(60000)
  expect(request.mock.calls.length).toBeGreaterThan(10)
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  const before = request.mock.calls.length
  await confirm()
  await ready()
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  expect(screen.queryByText(/haven’t heard/)).toBeNull()
  expect(screen.getByText("Let’s figure out what’s going on.")).toBeVisible()
  expect(screen.queryByText("I added the code")).toBeNull()
  await vi.advanceTimersByTimeAsync(120000)
  expect(request).toHaveBeenCalledTimes(before + 1 + 30)
})

test("a manual request supersedes a pending poll, survives tab changes and ignores stale responses", async () => {
  next()
  open()
  const pending = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(pending.promise)
  await vi.advanceTimersByTimeAsync(8000)
  expect(request).toHaveBeenCalledTimes(2)
  const manual = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(manual.promise)
  await confirm()
  expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
  window.dispatchEvent(new Event("pagehide"))
  expect(request.mock.calls[2][1]?.signal?.aborted).toBe(true)
  next()
  window.dispatchEvent(new Event("pageshow"))
  pending.resolve(Response.json({ origins, counts: [{ id: "old", count: 1 }] }))
  manual.reject(new Error("Cancelled"))
  await ready()
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  expect(screen.getByRole("heading", { name: /figure out/ })).toHaveFocus()
  expect(request).toHaveBeenCalledTimes(4)
})

test("manual failure, malformed snapshot or unsafe link cannot report success or absence", async () => {
  next()
  open()
  await ready()
  for (const result of [
    new Response("", { status: 500 }),
    Response.json({ origins, counts: [{ id: "a", count: -1 }] }),
  ]) {
    request.mockResolvedValueOnce(result)
    await confirm()
    await ready()
    expect(screen.getByText(/couldn’t check/)).toBeVisible()
  }
  next(1)
  request.mockResolvedValueOnce(
    Response.json({ url: "javascript:alert(1)", title: "Wrong" })
  )
  await confirm()
  await ready()
  expect(screen.queryByRole("link")).toBeNull()
  next(1)
  request.mockResolvedValueOnce(Response.json(page))
  await confirm()
  await ready()
  expect(screen.getByText("You're connected!")).toBeVisible()
})

test("exiting or losing authorization stops requests and clears private information", async () => {
  next()
  const { unmount } = open()
  await ready()
  const pending = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(pending.promise)
  window.dispatchEvent(new Event("focus"))
  unmount()
  expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
  pending.resolve(Response.json({ origins, counts: [{ id: "old", count: 1 }] }))
  next()
  open()
  await ready()
  request.mockResolvedValueOnce(new Response("", { status: 403 }))
  await vi.advanceTimersByTimeAsync(60000)
  expect(onAccessLost).toHaveBeenCalledOnce()
  expect(screen.queryByText(origins[0])).toBeNull()
  expect(request).toHaveBeenCalledTimes(4)
})

test("display preserves literal escapes and directional controls", () => {
  for (const s of ["%25", "%2f", "%E2%80%AE", "%ff", "a%3Fb%23c"])
    expect(displayAddress(s)).toBe(s)
})

test("the widget reports only a serialized origin and pathname, with a bounded Unicode title", () => {
  const title = document.title
  const path = location.pathname
  try {
    history.replaceState(null, "", "/春/🌷/%2F/?token=private#section")
    document.title = "🌷".repeat(300)
    expect(currentWebpage()).toEqual({
      url: location.origin + "/%E6%98%A5/%F0%9F%8C%B7/%2F/",
      title: "🌷".repeat(256),
    })
    history.replaceState(null, "", "/" + "a".repeat(2100))
    expect(currentWebpage()).toBeUndefined()
  } finally {
    history.replaceState(null, "", path)
    document.title = title
  }
})
const troubleshoot = async (before = 0, entries = origins) => {
  next(before)
  const view = open()
  await ready()
  request.mockResolvedValueOnce(
    Response.json({
      origins: entries,
      counts: before ? [{ id: "root", count: before }] : [],
    })
  )
  await confirm()
  await ready()
  const field = screen.getByRole("textbox", { name: "Webpage address" })
  expect(screen.getByRole("heading", { name: /figure out/ })).toHaveFocus()
  expect(field).not.toHaveFocus()
  const type = (value: string) => fireEvent.input(field, { target: { value } })
  const check = async (value: string) => {
    await type(value)
    await fireEvent.submit(field.closest("form")!)
    await vi.dynamicImportSettled()
    await ready()
  }
  return { field, type, check, ...view }
}

test("checks just the origin locally, clears feedback on edit and never treats permission as a connection", async () => {
  const { field, type, check } = await troubleshoot(0, [
    ...origins,
    "https://example.org",
  ])
  for (const value of [
    "",
    "example.org",
    "//example.org",
    "https:/example.org",
    "https:///example.org",
    "https://example.org:0",
    "https://a_b.example.org",
    "https://user:pass@example.org",
    "ftp://example.org",
  ]) {
    await check(value)
    expect(field).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(/Enter a full webpage address/)).toBeVisible()
    expect(screen.queryByText(/Almost there/)).toBeNull()
  }
  const value = "https://www.example.org/春/🌷/?private#secret"
  await check(value)
  expect(field).toHaveValue(value)
  const amber = screen.getByText(/Almost there/).closest('[role="status"]')
  expect(amber).toHaveTextContent(
    "https://www.example.org doesn’t have permission to connect to this Simple Comment installation yet."
  )
  expect(amber).not.toHaveTextContent(/keep listening/)
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  expect(amber).not.toHaveTextContent("private")
  await type("https://example.org")
  expect(amber).toBeEmptyDOMElement()
  await check("https://EXAMPLE.org:443/春/?private#secret")
  expect(amber).toHaveTextContent("This domain has permission to connect.")
  expect(amber).not.toHaveTextContent(/keep listening/)
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  expect(screen.queryByText("Done")).toBeNull()
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    "/connection",
    "/connection",
  ])
})

test("uses the same exact, wildcard and suffix rules as reporting, including ports and international names", async () => {
  const entries = [
    ...origins,
    "*",
    "https://*.netlify.app",
    "https://*--review.preview.example.org:8443",
    "https://blog.example.org:8080",
    new URL("https://kevät.example.org").origin,
    "https://*--" + "a".repeat(60) + ".example.org",
  ]
  const { check } = await troubleshoot(0, entries)
  for (const [value, allowed] of [
    ["https://service.test/", true],
    ["http://service.test/", false],
    ["https://blog.example.org:8080/article", true],
    ["https://blog.example.org:8081/", false],
    ["https://kevät.example.org/🌷/", true],
    ["https://one.example.com/", true],
    ["https://two.one.example.com/", false],
    ["https://one--review.preview.example.org:8443/", true],
    ["https://one--review.preview.example.org/", false],
    ["https://x--" + "a".repeat(60) + ".example.org/", true],
    ["https://unrelated.netlify.app/", false],
    ["https://other.invalid/", false],
  ] as const) {
    await check(value)
    expect(
      screen.getByText(allowed ? /This domain has permission/ : /Almost there/)
    ).toBeVisible()
    expect(screen.queryByText("Done")).toBeNull()
  }
})

test("the waiting status stays quiet through edits, validation and ordinary polls", async () => {
  const { field, check } = await troubleshoot()
  const waiting = screen.getByText("Waiting to hear from your webpage…")
  const status = waiting.closest('[role="status"]')!
  const changed = vi.fn()
  const observer = new MutationObserver(changed)
  observer.observe(status, {
    subtree: true,
    childList: true,
    characterData: true,
  })
  try {
    next()
    await vi.advanceTimersByTimeAsync(4000)
    expect(screen.getByRole("heading", { name: /figure out/ })).toHaveFocus()
    field.focus()
    for (const address of ["invalid", "https://other.invalid", origins[0]]) {
      await check(address)
      next()
      await vi.advanceTimersByTimeAsync(4000)
      expect(waiting).toBeVisible()
      expect(field).toHaveFocus()
      expect(field).toHaveValue(address)
    }
    expect(changed).not.toHaveBeenCalled()
  } finally {
    observer.disconnect()
  }
})

test("empty polls and service failures keep typing, focus and amber intact, then honor a changed list", async () => {
  const { field, type, check } = await troubleshoot()
  field.focus()
  await type("https://mid")
  next()
  next()
  await vi.advanceTimersByTimeAsync(8000)
  expect(field).toHaveValue("https://mid")
  expect(field).toHaveFocus()
  await check("https://other.example.org/path")
  const amber = screen.getByText(/Almost there/).closest('[role="status"]')!
  const changed = vi.fn()
  const observer = new MutationObserver(changed)
  observer.observe(amber, {
    subtree: true,
    childList: true,
    characterData: true,
  })
  request.mockRejectedValueOnce(new Error("network"))
  await vi.advanceTimersByTimeAsync(4000)
  expect(screen.getByText(/couldn’t check just now/)).toBeVisible()
  expect(screen.queryByText(/Waiting to hear/)).toBeNull()
  next()
  next()
  await vi.advanceTimersByTimeAsync(8000)
  expect(screen.queryByText(/couldn’t check just now/)).toBeNull()
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  expect(changed).not.toHaveBeenCalled()
  observer.disconnect()
  expect(field).toHaveFocus()
  expect(field).toHaveValue("https://other.example.org/path")
  expect(request).toHaveBeenCalledTimes(7)
  request.mockResolvedValueOnce(
    Response.json({
      origins: [...origins, "https://other.example.org"],
      counts: [],
    })
  )
  await vi.advanceTimersByTimeAsync(4000)
  expect(screen.getByText(/This domain has permission/)).toBeVisible()
  expect(screen.queryByText("Done")).toBeNull()
})

test.each(["typing", "invalid", "amber", "allowed", "checking"])(
  "a different new page wins on return during %s and keeps the original baseline",
  async step => {
    const count = step === "amber" ? 1 : 0
    const { field, type, check } = await troubleshoot(count)
    if (step === "typing") await type("https://address-in-progress")
    if (step === "invalid") await check("wrong")
    if (step === "amber") await check("https://wrong.test/live")
    if (step === "allowed") await check("https://service.test/")
    const pending = Promise.withResolvers<Response>()
    request.mockReturnValueOnce(pending.promise)
    await vi.advanceTimersByTimeAsync(4000)
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true)
    document.dispatchEvent(new Event("visibilitychange"))
    await vi.advanceTimersByTimeAsync(12000)
    expect(request).toHaveBeenCalledTimes(3)
    next(count + 1)
    request.mockResolvedValueOnce(Response.json(page))
    if (step === "checking") {
      await type("https://wrong.test/")
      void fireEvent.submit(field.closest("form")!)
    }
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event("visibilitychange"))
    window.dispatchEvent(new Event("focus"))
    await ready()
    pending.resolve(Response.json({ origins, counts: [] }))
    await vi.dynamicImportSettled()
    await vi.advanceTimersByTimeAsync(16000)
    expect(request.mock.calls[4][0]).toBe("/connection?id=root&index=" + count)
    expect(request).toHaveBeenCalledTimes(5)
    expect(
      screen.getByText(count ? "Found it!" : "You're connected!")
    ).toBeVisible()
    expect(screen.getByText(page.title)).toBeVisible()
    expect(
      screen.getByRole("link", { name: /site.example.com/ })
    ).toHaveAttribute("href", page.url)
    expect(screen.queryByText(/Almost there/)).toBeNull()
    expect(screen.queryByText(/Waiting to hear/)).toBeNull()
    expect(field).not.toBeInTheDocument()
  }
)

test.each([401, 403, "exit"])(
  "stops and removes the private form on %s",
  async reason => {
    onAccessLost.mockClear()
    const { field, check, unmount } = await troubleshoot()
    await check("https://wrong.test/")
    if (reason === "exit") unmount()
    else
      request.mockResolvedValueOnce(
        new Response("", { status: Number(reason) })
      )
    await vi.advanceTimersByTimeAsync(16000)
    window.dispatchEvent(new Event("focus"))
    expect(request).toHaveBeenCalledTimes(reason === "exit" ? 2 : 3)
    expect(onAccessLost).toHaveBeenCalledTimes(reason === "exit" ? 0 : 1)
    expect(screen.queryByText(/Waiting to hear/)).toBeNull()
    expect(field).not.toBeInTheDocument()
    expect(screen.queryByText(/Almost there/)).toBeNull()
  }
)
