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

test("polls until a connection or explicit empty check, regardless of elapsed time", async () => {
  request.mockImplementation(async () => Response.json({ origins, counts: [] }))
  open()
  await vi.advanceTimersByTimeAsync(60000)
  expect(request.mock.calls.length).toBeGreaterThan(10)
  expect(screen.getByText(/Waiting to hear/)).toBeVisible()
  const before = request.mock.calls.length
  await confirm()
  await ready()
  expect(
    screen.getByText("We haven’t heard from your website yet.")
  ).toBeVisible()
  expect(screen.getByText("Let’s figure out what’s going on.")).toBeVisible()
  expect(screen.queryByText("I added the code")).toBeNull()
  await vi.advanceTimersByTimeAsync(120000)
  expect(request).toHaveBeenCalledTimes(before + 1)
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
  expect(screen.getByText(/haven’t heard/)).toBeVisible()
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
