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
const create = async () => {
  const onOpen = vi.fn()
  const onAccessLost = vi.fn()
  const view = render(CreateDiscussion, { onOpen, onAccessLost })
  await fireEvent.click(
    screen.getByText("Create discussion", { selector: "summary" })
  )
  const heading = screen.getByLabelText("Discussion title")
  const identifier = screen.getByLabelText("Discussion identifier")
  await fireEvent.input(heading, { target: { value: title } })
  await fireEvent.input(identifier, { target: { value: id } })
  return {
    ...view,
    heading,
    identifier,
    onOpen,
    onAccessLost,
    submit: () => fireEvent.submit(heading.closest("form")!),
  }
}

beforeEach(() => {
  request.mockReset()
  vi.stubGlobal("fetch", request)
})
afterEach(() => vi.unstubAllGlobals())

test.each(destinations)(
  "$setting sends one intentional manual POST with the chosen ID and encoded title",
  async ({ url, automatic }) => {
    vi.spyOn(apiBase, "getApiBase").mockReturnValue({ url, automatic })
    const pending = Promise.withResolvers<Response>()
    request.mockReturnValueOnce(pending.promise)
    const { submit, onOpen, identifier } = await create()
    await submit()
    expect(identifier).toBeDisabled()
    await submit()
    expect(request).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledWith(url + "/topic?manual=true", {
      method: "POST",
      ...(automatic && { redirect: "error" }),
      credentials: "include",
      body: "id=spring-festival&title=Fish%20%26%20chips%20%3D%20100%25%20%2B%20caf%C3%A9&isLocked=false",
    })
    expect(onOpen).not.toHaveBeenCalled()
    pending.resolve(new Response("Created", { status: 201 }))
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(id))
    expect(onOpen).toHaveBeenCalledOnce()
  }
)

test("empty titles and invalid IDs never fall back to the Service Home address", async () => {
  const { heading, identifier, submit } = await create()
  await fireEvent.input(heading, { target: { value: "  " } })
  await submit()
  expect(screen.getByRole("alert")).toHaveTextContent(/title/)
  await fireEvent.input(heading, { target: { value: title } })
  for (const value of ["", "Bad ID", "a/b", "a_b"]) {
    await fireEvent.input(identifier, { target: { value } })
    await submit()
    expect(screen.getByRole("alert")).toHaveTextContent(/identifier/)
  }
  expect(request).not.toHaveBeenCalled()
})

test("a conflict preserves both inputs and offers the saved discussion without writing again", async () => {
  request.mockResolvedValueOnce(
    new Response("Discussion already exists", { status: 409 })
  )
  const { heading, identifier, submit, onOpen } = await create()
  await submit()
  const open = await screen.findByRole("button", {
    name: "Open existing discussion",
  })
  expect(onOpen).not.toHaveBeenCalled()
  expect(heading).toHaveValue(title)
  expect(identifier).toHaveValue(id)
  await fireEvent.click(open)
  expect(onOpen).toHaveBeenCalledWith(id)
  expect(request).toHaveBeenCalledOnce()
  await fireEvent.input(identifier, { target: { value: "different" } })
  expect(
    screen.queryByRole("button", { name: "Open existing discussion" })
  ).toBeNull()
})

test.each([200, 503])(
  "a %s preserves the form and allows a deliberate retry",
  async status => {
    request.mockResolvedValueOnce(
      new Response("Private server details", { status })
    )
    const { heading, identifier, submit, onOpen } = await create()
    await submit()
    expect(await screen.findByRole("alert")).not.toHaveTextContent("Private")
    expect(heading).toHaveValue(title)
    expect(identifier).toHaveValue(id)
    expect(request).toHaveBeenCalledOnce()
    expect(onOpen).not.toHaveBeenCalled()
    request.mockResolvedValueOnce(new Response("Created", { status: 201 }))
    await submit()
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(id))
    expect(request).toHaveBeenCalledTimes(2)
  }
)

test.each([401, 403])(
  "a %s requests a fresh permission check",
  async status => {
    request.mockResolvedValueOnce(new Response("Private", { status }))
    const { submit, onOpen, onAccessLost } = await create()
    await submit()
    await waitFor(() => expect(onAccessLost).toHaveBeenCalledOnce())
    expect(onOpen).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledOnce()
  }
)

test("a late success after leaving the form cannot navigate", async () => {
  const pending = Promise.withResolvers<Response>()
  request.mockReturnValueOnce(pending.promise)
  const { submit, unmount, onOpen } = await create()
  await submit()
  await unmount()
  const response = new Response("Created", { status: 201 })
  pending.resolve(response)
  await waitFor(() => expect(response.bodyUsed).toBe(true))
  expect(onOpen).not.toHaveBeenCalled()
})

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
