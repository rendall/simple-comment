import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import * as apiBase from "../../../lib/api-base"
import { destinations } from "../api-destinations"
import CreateDiscussion from "../../../entry/CreateDiscussion.svelte"
import DiscussionIdentifier from "../../../entry/DiscussionIdentifier.svelte"

vi.hoisted(() => {
  process.env.SIMPLE_COMMENT_API_URL = "/.netlify/functions"
})

const request = vi.fn<typeof fetch>()
const id = "spring-festival"
const title = "Fish & chips = 100% + café"
const create = async (value = title, initialDiscussionId?: string) => {
  const onOpen = vi.fn()
  const onAccessLost = vi.fn()
  const view = render(CreateDiscussion, {
    initialDiscussionId,
    onOpen,
    onAccessLost,
    isCurrent: () => true,
  })
  const heading = screen.getByLabelText("Discussion title")
  const identifier = screen.getByLabelText("Discussion identifier")
  await fireEvent.input(heading, { target: { value } })
  return {
    ...view,
    heading,
    identifier,
    onOpen,
    onAccessLost,
    submit: () => fireEvent.submit(heading.closest("form")!),
  }
}

const reply = (status: number) => new Response("Private details", { status })
const bodies = () => request.mock.calls.map(([, options]) => options?.body)

beforeEach(() => {
  request.mockReset()
  vi.stubGlobal("fetch", request)
})
afterEach(() => vi.unstubAllGlobals())

test.each(destinations)(
  "$setting sends one intentional manual POST with the generated ID and encoded title",
  async ({ url, automatic }) => {
    vi.spyOn(apiBase, "getApiBase").mockReturnValue({ url, automatic })
    const pending = Promise.withResolvers<Response>()
    request.mockReturnValueOnce(pending.promise)
    const { submit, onOpen, heading, identifier } = await create(
      "  " + title + "  "
    )
    expect(screen.getAllByRole("textbox")).toEqual([heading, identifier])
    expect(heading).toHaveFocus()
    await submit()
    expect(heading).toBeDisabled()
    expect(identifier).toBeDisabled()
    await submit()
    expect(request).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledWith(url + "/topic?manual=true", {
      method: "POST",
      ...(automatic && { redirect: "error" }),
      credentials: "include",
      body: "discussionId=fish-chips-100-caf%C3%A9&title=Fish%20%26%20chips%20%3D%20100%25%20%2B%20caf%C3%A9&isLocked=false",
    })
    expect(onOpen).not.toHaveBeenCalled()
    pending.resolve(reply(201))
    await waitFor(() =>
      expect(onOpen).toHaveBeenCalledWith("fish-chips-100-café", title)
    )
    expect(onOpen).toHaveBeenCalledOnce()
  }
)

test("blank titles are rejected locally", async () => {
  const { submit } = await create("   ")
  await submit()
  expect(screen.getByRole("alert")).toHaveTextContent(/title/)
  expect(request).not.toHaveBeenCalled()
})

test.each([
  ["Spring Festival 2027", "spring-festival-2027"],
  ["a".repeat(95), "a".repeat(95)],
  ["a".repeat(96), "discussion-0000"],
  ["?!", "discussion-0000"],
  ["Kevät juhla", "kevät-juhla"],
  ["Keva\u0308t juhla", "kevät-juhla"],
  ["京都", "京都"],
  ["أهلاً ٢٠٢٦", "أهلاً-٢٠٢٦"],
  ["नमस्ते दुनिया", "नमस्ते-दुनिया"],
  ["🐧", "discussion-0000"],
])(
  "derives an ID for %s without changing its title",
  async (value, expected) => {
    vi.spyOn(Math, "random").mockReturnValue(0)
    request.mockResolvedValueOnce(reply(201))
    const { submit, onOpen, identifier } = await create(value)
    expect(identifier).toHaveValue(expected)
    await submit()
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(expected, value))
    expect(bodies()).toEqual([
      `discussionId=${encodeURIComponent(expected)}&title=${encodeURIComponent(value)}&isLocked=false`,
    ])
  }
)

test("the suggestion follows the title only until the first deliberate edit", async () => {
  const { identifier, heading, submit, onOpen } = await create("Festival")
  await fireEvent.input(heading, { target: { value: "Kevät juhla" } })
  expect(identifier).toHaveValue("kevät-juhla")
  const exact = "keva\u0308t-京都"
  await fireEvent.input(identifier, {
    target: { value: "  " + exact + "\u00a0" },
  })
  await fireEvent.input(heading, { target: { value: "Another title" } })
  expect(identifier).toHaveValue("  " + exact + "\u00a0")
  expect(request).not.toHaveBeenCalled()
  request.mockResolvedValueOnce(reply(201))
  await submit()
  await waitFor(() =>
    expect(onOpen).toHaveBeenCalledWith(exact, "Another title")
  )
  expect(bodies()).toEqual([
    `discussionId=${encodeURIComponent(exact)}&title=Another%20title&isLocked=false`,
  ])
})

test.each(["", "  ", "bad name", "MixedCase", "/bad?query"])(
  "editing the title cannot replace an invalid choice (%s) or trigger a write",
  async value => {
    const { heading, identifier, submit } = await create()
    await fireEvent.input(identifier, { target: { value } })
    await fireEvent.input(heading, { target: { value: "Festival" } })
    await submit()
    expect(screen.getByRole("alert")).toBeVisible()
    expect(identifier).toHaveFocus()
    expect(request).not.toHaveBeenCalled()
  }
)

test.each([
  [undefined, "kevät-juhla"],
  ["/blog/kev%C3%A4t/", "/blog/kev%C3%A4t/"],
] as const)(
  "never suffixes a chosen name or initial path",
  async (initial, exact) => {
    const { submit, onOpen, identifier, heading } = await create(
      "Festival",
      initial
    )
    if (initial) expect(identifier).toHaveValue(initial)
    else
      await fireEvent.input(identifier, {
        target: { value: "  " + exact + "  " },
      })
    request.mockResolvedValueOnce(reply(409))
    await submit()
    expect(await screen.findByRole("alert")).toHaveTextContent(exact)
    expect(
      screen.getByRole("link", { name: /view discussion/i })
    ).toHaveAttribute("href", "#discussions/" + encodeURIComponent(exact))
    expect(heading).toHaveValue("Festival")
    expect(identifier).toHaveValue(exact)
    expect(onOpen).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledOnce()
    await fireEvent.input(identifier, {
      target: { value: " /Spring festival%20/ " },
    })
    request.mockResolvedValueOnce(reply(201))
    await submit()
    await waitFor(() =>
      expect(onOpen).toHaveBeenCalledWith("/Spring festival%20/", "Festival")
    )
    expect(bodies()[1]).toBe(
      "discussionId=%2FSpring%20festival%2520%2F&title=Festival&isLocked=false"
    )
  }
)

test.each([
  ["Spring Festival", [id, id + "-zzzz"]],
  ["Spring Festival", [id, id + "-zzzz", id + "-0000"]],
  ["a".repeat(95), ["a".repeat(95), "a".repeat(95) + "-zzzz"]],
  ["🌿", ["discussion-zzzz", "discussion-0000", "discussion-0001"]],
] as const)(
  "retries only conflicts for %s, opening only the confirmed ID",
  async (value, ids) => {
    vi.spyOn(Math, "random").mockReturnValue(1 - Number.EPSILON)
    const last = Promise.withResolvers<Response>()
    for (let i = 1; i < ids.length; i++)
      request.mockResolvedValueOnce(reply(409))
    request.mockReturnValueOnce(last.promise)
    const { submit, onOpen, heading } = await create(value)
    await submit()
    await waitFor(() => expect(request).toHaveBeenCalledTimes(ids.length))
    expect(heading).toBeDisabled()
    await submit()
    expect(onOpen).not.toHaveBeenCalled()
    last.resolve(reply(201))
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(ids.at(-1), value))
    expect(onOpen).toHaveBeenCalledOnce()
    expect(bodies()).toEqual(
      ids.map(
        key =>
          `discussionId=${key}&title=${encodeURIComponent(value)}&isLocked=false`
      )
    )
    for (const [url, options] of request.mock.calls) {
      expect(url).toBe("/.netlify/functions/topic?manual=true")
      expect(options?.method).toBe("POST")
    }
  }
)

test("three conflicts stop and a deliberate retry can try new suffixes", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0)
  request.mockImplementation(async () => reply(409))
  const { submit, heading, onOpen } = await create("Spring Festival")
  await submit()
  expect(await screen.findByRole("alert")).toHaveTextContent(/three attempts/i)
  expect(request).toHaveBeenCalledTimes(3)
  expect(heading).toBeEnabled()
  expect(heading).toHaveValue("Spring Festival")
  expect(onOpen).not.toHaveBeenCalled()
  expect(screen.queryByText("Open existing discussion")).toBeNull()
  request.mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(201))
  await submit()
  await waitFor(() =>
    expect(onOpen).toHaveBeenCalledWith(
      "spring-festival-0002",
      "Spring Festival"
    )
  )
})

test.each([200, 400, 503])(
  "a %s preserves the form and allows a deliberate retry",
  async status => {
    request.mockResolvedValueOnce(reply(status))
    const { heading, submit, onOpen } = await create()
    await submit()
    const alert = await screen.findByRole("alert")
    expect(alert).not.toHaveTextContent("Private")
    if (status !== 400) expect(alert).toHaveTextContent(/Check Discussions/)
    expect(heading).toHaveValue(title)
    expect(request).toHaveBeenCalledOnce()
    expect(onOpen).not.toHaveBeenCalled()
    request.mockResolvedValueOnce(reply(201))
    await submit()
    await waitFor(() =>
      expect(onOpen).toHaveBeenCalledWith("fish-chips-100-café", title)
    )
    expect(request).toHaveBeenCalledTimes(2)
  }
)

test.each([new TypeError("Private details"), { status: 409 }])(
  "a rejected request after a conflict is uncertain, even with a status-like error",
  async failure => {
    request.mockResolvedValueOnce(reply(409)).mockRejectedValueOnce(failure)
    const { submit, heading, onOpen } = await create()
    await submit()
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(/Check Discussions/)
    expect(alert).not.toHaveTextContent("Private")
    expect(heading).toHaveValue(title)
    expect(heading).toBeEnabled()
    expect(onOpen).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledTimes(2)
  }
)

test("automatic routing keeps its diagnostic alongside the uncertain-write warning", async () => {
  vi.spyOn(apiBase, "getApiBase").mockReturnValue(destinations[0])
  request.mockRejectedValueOnce(new TypeError("Private details"))
  const { submit, onOpen } = await create()
  await submit()
  const alert = await screen.findByRole("alert")
  expect(alert).toHaveTextContent(/Check Discussions/)
  expect(alert).toHaveTextContent(
    /exact API route, including the trailing slash/
  )
  expect(alert).not.toHaveTextContent("Private")
  expect(onOpen).not.toHaveBeenCalled()
  expect(request).toHaveBeenCalledOnce()
})

test.each([201, 409, 401, 403])(
  "a redirected %s cannot confirm a write or collision",
  async status => {
    const redirected = reply(status)
    Object.defineProperty(redirected, "redirected", { value: true })
    request.mockResolvedValueOnce(redirected)
    const { submit, onOpen, onAccessLost } = await create()
    await submit()
    expect(onAccessLost).toHaveBeenCalledTimes(
      status === 401 || status === 403 ? 1 : 0
    )
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Check Discussions/
    )
    expect(onOpen).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledOnce()
  }
)

test.each([401, 403])(
  "a %s requests a fresh permission check",
  async status => {
    request.mockResolvedValueOnce(reply(status))
    const { submit, onOpen, onAccessLost } = await create()
    await submit()
    await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce())
    expect(onOpen).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledOnce()
  }
)

test.each([201, 409])(
  "a late %s after departure cannot retry or navigate",
  async status => {
    const pending = Promise.withResolvers<Response>()
    request.mockReturnValueOnce(pending.promise)
    const { submit, unmount, onOpen } = await create()
    await submit()
    await unmount()
    pending.resolve(reply(status))
    await pending.promise
    expect(request).toHaveBeenCalledOnce()
    expect(onOpen).not.toHaveBeenCalled()
  }
)

test("the prepared ID is copyable and configured by a following module", async () => {
  const writeText = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error())
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  const { container } = render(DiscussionIdentifier, { discussionId: id })
  const copy = screen.getByRole("button", { name: "Copy identifier" })
  await fireEvent.click(copy)
  expect(writeText).toHaveBeenCalledWith(id)
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Identifier copied."
  )
  await fireEvent.click(copy)
  const input = screen.getByLabelText(
    "Discussion identifier"
  ) as HTMLInputElement
  expect(input).toHaveFocus()
  expect(input.selectionEnd).toBe(id.length)
  expect(container.querySelector("code")?.textContent?.trim()).toEqual(
    '<script type="module">\n  window.setSimpleCommentDiscussion("spring-festival")\n</script>'
  )
  expect(container.querySelector('a[href="#connect"]')).not.toBeNull()
})
