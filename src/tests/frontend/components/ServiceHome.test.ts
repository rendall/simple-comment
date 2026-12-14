import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import ServiceHome from "../../../entry/ServiceHome.svelte"

vi.hoisted(() => {
  process.env.SIMPLE_COMMENT_API_URL = "/.netlify/functions"
})

const request = vi.fn<typeof fetch>()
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
  location.hash = ""
  request.mockReset().mockRejectedValue(new Error("Unexpected request"))
  vi.stubGlobal("fetch", request)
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
  expect(urls()).toEqual(["verify", "user/owner"])
})

test.each([
  ["guest-ab123-abc12", 0],
  ["ordinary", 0],
  ["moderator", 1],
] as const)("allows %s to sign out of a denied session", async (id, level) => {
  respond(claim(id))
  respond(profile(level, id))
  respond("Signed out", 202)
  render(ServiceHome)
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "administrator or owner"
  )
  await fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
  expect(await screen.findByLabelText("Username")).toBeVisible()
  expect(urls()).toEqual(["verify", "user/" + id, "auth"])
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
