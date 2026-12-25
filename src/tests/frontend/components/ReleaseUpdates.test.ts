import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { tick } from "svelte"
import ReleaseUpdates from "../../../entry/ReleaseUpdates.svelte"
import {
  installedRelease,
  isNewer,
  releaseUrl,
  stableVersion,
} from "../../../entry/release-updates"

const build = vi.hoisted(() => ({
  declared: "1.0.0",
  marker: "1.0.0" as string | null,
}))
vi.mock("../../../../package.json", () => ({
  get version() {
    return build.declared
  },
}))
vi.mock("../../../../releases/latest.json", () => ({
  get version() {
    return build.marker
  },
}))

const request = vi.fn<typeof fetch>()
const reply = (version: unknown) =>
  request.mockResolvedValueOnce(Response.json({ version }))
const open = () => render(ReleaseUpdates, { canCheck: true })
const manual = () => screen.getByRole("button", { name: "Check for updates" })
const ready = () => waitFor(() => expect(manual()).toBeEnabled())
const notice = () => screen.queryByText(/Version .* is available\./)

beforeEach(() => {
  build.declared = "1.0.0"
  build.marker = "1.0.0"
  request.mockReset().mockRejectedValue(new Error("offline"))
  vi.stubGlobal("fetch", request)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test.each([
  ["1.10.0", "1.9.9", true],
  ["1.2.10", "1.2.9", true],
  ["1.3.2+build-5", "1.3.2+build-1", false],
  ["1.3.2", "1.3.2", false],
  ["1.2.99", "1.3.0", false],
  ["2.0.0", "1.99.99", true],
] as const)("compares %s against %s", (latest, installed, expected) => {
  expect(isNewer(stableVersion(latest)!, stableVersion(installed)!)).toBe(
    expected
  )
})

test("a development build displays its declaration without claiming stable release status", async () => {
  expect(installedRelease("1.0.0", "0.9.0")).toBeUndefined()
  expect(installedRelease("1.0.0-rc.3", "1.0.0")).toBeUndefined()
  build.marker = null
  reply("1.0.0")
  open()
  await ready()
  expect(
    screen.getByText("Installed version 1.0.0 (development build)")
  ).toBeVisible()
  expect(notice()).toBeNull()
  reply("1.0.0")
  await fireEvent.click(manual())
  expect(
    await screen.findByText(/The latest stable release is 1.0.0/)
  ).toHaveTextContent("This check can’t compare development builds.")
  reply(null)
  await fireEvent.click(manual())
  expect(
    await screen.findByText(/No stable release has been published/)
  ).toHaveTextContent("This check can’t compare development builds.")
  expect(screen.queryByText(/matches the latest/)).toBeNull()
  await fireEvent.click(manual())
  expect(await screen.findByText(/Couldn’t check/)).toBeVisible()
  expect(screen.queryByText(/No stable release/)).toBeNull()
})

test("only automatic notices persist when changing sections", async () => {
  reply("1.3.2")
  const home = open()
  await ready()
  await home.rerender({ section: "#help" })
  expect(notice()).toBeVisible()
  await fireEvent.click(screen.getByRole("button", { name: "Dismiss" }))
  expect(screen.getByText(/notify you again/)).toBeVisible()
  await home.rerender({ section: "" })
  expect(screen.queryByText(/notify you again/)).toBeNull()
  expect(notice()).toBeNull()
  reply("1.3.3")
  await fireEvent.click(manual())
  await ready()
  expect(notice()).toHaveTextContent("Version 1.3.3 is available.")
  await home.rerender({ section: "#test" })
  expect(notice()).toBeNull()
  expect(request).toHaveBeenCalledTimes(2)
})

test("leaving a section cancels its manual check and ignores a late result", async () => {
  reply(null)
  const home = open()
  await ready()
  const pending = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(pending.promise)
  await fireEvent.click(manual())
  expect(screen.getByText("Checking for updates…")).toBeVisible()
  await home.rerender({ section: "#help" })
  expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
  expect(screen.queryByText("Checking for updates…")).toBeNull()
  expect(manual()).toBeEnabled()
  reply("1.0.0")
  await fireEvent.click(manual())
  await ready()
  pending.resolve(Response.json({ version: "2.0.0" }))
  await pending.promise
  await tick()
  expect(screen.getByText(/matches the latest/)).toBeVisible()
  expect(notice()).toBeNull()
})

test("checks only when authorized and ignores a late result after sign-out", async () => {
  const delayed = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(delayed.promise)
  const { rerender } = render(ReleaseUpdates, { canCheck: false })
  expect(screen.getByText("Installed version 1.0.0")).toBeVisible()
  expect(screen.queryByRole("button")).toBeNull()
  expect(request).not.toHaveBeenCalled()
  await rerender({ canCheck: true })
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith(releaseUrl, {
    signal: expect.any(AbortSignal),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
  })
  await rerender({ canCheck: false })
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
  reply("1.0.0")
  await rerender({ canCheck: true })
  await ready()
  delayed.resolve(Response.json({ version: "5.1.1" }))
  await delayed.promise
  await tick()
  expect(notice()).toBeNull()
  expect(request).toHaveBeenCalledTimes(2)
})

test.each(["1.4.0", "2.0.0"])(
  "dismissed releases stay quiet until %s",
  async next => {
    const now = Date.now()
    const clock = vi.spyOn(Date, "now").mockReturnValue(now)
    reply("1.3.2")
    let home = open()
    await ready()
    expect(notice()).toHaveTextContent("Version 1.3.2 is available.")
    expect(screen.getByRole("link", { name: "How to update" })).toHaveAttribute(
      "href",
      "https://github.com/rendall/simple-comment/blob/master/docs/MAINTENANCE.md#update-your-installation"
    )
    await fireEvent.click(screen.getByRole("button", { name: "Dismiss" }))
    expect(manual()).toHaveFocus()
    expect(notice()).toBeNull()
    await home.unmount()

    build.declared = "1.0.0+build.9"
    home = open()
    await ready()
    expect(request).toHaveBeenCalledTimes(1)
    expect(notice()).toBeNull()
    await home.unmount()

    clock.mockReturnValue(now + 86400000)
    reply("1.3.3")
    home = open()
    await ready()
    expect(request).toHaveBeenCalledTimes(2)
    expect(notice()).toBeNull()
    reply("1.3.3")
    await fireEvent.click(manual())
    await ready()
    expect(request).toHaveBeenCalledTimes(3)
    expect(notice()).toHaveTextContent("Version 1.3.3 is available.")
    await home.unmount()

    home = open()
    await ready()
    expect(request).toHaveBeenCalledTimes(3)
    expect(notice()).toBeNull()
    await home.unmount()

    clock.mockReturnValue(now + 172800000)
    reply(next)
    open()
    await ready()
    expect(notice()).toHaveTextContent("Version " + next + " is available.")
  }
)

test.each([
  undefined,
  "01.2.3",
  "1.2",
  "1.0.0-alpha",
  "9999999999999999999.1.2",
  "1.0.0+build..3",
  1,
  "<script>",
])("rejects malformed or unstable data %j", async value => {
  reply(value)
  reply(value)
  open()
  await ready()
  expect(notice()).toBeNull()
  expect(screen.queryByText(/Couldn’t check/)).toBeNull()
  await fireEvent.click(manual())
  expect(await screen.findByText(/Couldn’t check/)).toBeVisible()
  expect(screen.queryByText(/matches the latest/)).toBeNull()
})

test("a failed request is quiet, leaves no successful cache entry, and can be retried", async () => {
  request.mockResolvedValueOnce(new Response("", { status: 429 }))
  const home = open()
  await ready()
  expect(screen.queryByText(/Couldn’t check/)).toBeNull()
  await home.unmount()
  request.mockResolvedValueOnce(new Response("<html>error</html>"))
  open()
  await ready()
  expect(request).toHaveBeenCalledTimes(2)
  await fireEvent.click(manual())
  expect(await screen.findByText(/Couldn’t check/)).toBeVisible()
  reply("1.0.0+new.build")
  await fireEvent.click(manual())
  expect(await screen.findByText(/matches the latest/)).toBeVisible()
})

test("storage restrictions leave checks usable and dismissal is honest", async () => {
  vi.stubGlobal("localStorage", undefined)
  reply("2.0.0")
  open()
  await ready()
  await fireEvent.click(screen.getByRole("button", { name: "Dismiss" }))
  expect(screen.getByText(/couldn’t save/)).toBeVisible()
  expect(notice()).toBeNull()
  reply("2.0.0")
  await fireEvent.click(manual())
  expect(await screen.findByText(/Version 2.0.0 is available/)).toBeVisible()
})

test("a slow manual check times out and releases its control", async () => {
  open()
  await ready()
  vi.useFakeTimers()
  request.mockImplementationOnce(
    (_, options) =>
      new Promise((_, reject) => {
        options?.signal?.addEventListener("abort", () =>
          reject(new Error("aborted"))
        )
      })
  )
  await fireEvent.click(manual())
  expect(manual()).toBeDisabled()
  await vi.advanceTimersByTimeAsync(5000)
  expect(screen.getByText(/Couldn’t check/)).toBeVisible()
  expect(manual()).toBeEnabled()
})

test("keeps an unsaved dismissal through session rechecks until leaving Home", async () => {
  vi.stubGlobal("localStorage", undefined)
  reply("1.3.2")
  const home = open()
  await ready()
  await fireEvent.click(screen.getByRole("button", { name: "Dismiss" }))
  expect(notice()).toBeNull()

  await home.rerender({ canCheck: false })
  reply("1.3.3")
  await home.rerender({ canCheck: true })
  await ready()
  expect(notice()).toBeNull()

  reply("1.3.3")
  await fireEvent.click(manual())
  expect(await screen.findByText(/Version 1.3.3 is available/)).toBeVisible()

  await home.rerender({ canCheck: false })
  reply("1.4.0")
  await home.rerender({ canCheck: true })
  expect(await screen.findByText(/Version 1.4.0 is available/)).toBeVisible()
})
