import { fireEvent, render, screen } from "@testing-library/svelte"
import { afterEach, expect, test, vi } from "vitest"
import ConnectionReport from "../../../entry/ConnectionReport.svelte"
import type { Symptom } from "../../../entry/connection-report"

const view = (symptom: Symptom) =>
  render(ConnectionReport, {
    symptom,
    assistant: false,
    drafts: {},
    send: vi.fn(),
  })
const field = (name: string) => screen.getByRole("textbox", { name })
const edit = (name: string, value: string) =>
  fireEvent.input(field(name), { target: { value } })
const copy = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }))
const issue = () => screen.getByRole("link", { name: "Open GitHub issue form" })

afterEach(() => {
  vi.unstubAllGlobals()
})

test.each([
  [
    "error",
    "An error appears when I add Simple Comment to my webpage",
    "When I open the published page, I see an error message. I expected to see a working comment box.",
    "I see an error message.",
  ],
  [
    "missing",
    "The Simple Comment box doesn’t appear",
    "I can’t see a comment box on the published page. I’d like help checking the existing installation.",
    "I can’t see a comment box.",
  ],
  [
    "access",
    "I need help with website access",
    "I need help checking whether my website can use my Simple Comment service.",
    "I need help checking website access.",
  ],
  [
    "other",
    "I need help with Simple Comment on my webpage",
    "Something on my published page isn’t working as I expected. I’d like help checking it.",
    "Something on my published page isn’t working as I expected.",
  ],
] as const)(
  "drafts reflect only the %s observation",
  async (symptom, title, first, note) => {
    const { rerender } = view(symptom)
    expect(field("Issue title")).toHaveValue(title)
    const prompt =
      symptom === "error"
        ? "\n\nError message, with private details removed (optional)"
        : ""
    expect(field("Description")).toHaveValue(
      first +
        prompt +
        "\n\nWhat I’ve tried (optional)\n\nPublic webpage address (optional)"
    )
    await rerender({ assistant: true })
    expect(field("Message")).toHaveValue(
      `Please help me troubleshoot Simple Comment on my published page. ${note} Please check the existing widget and template before suggesting changes. Keep one copy. If you can’t inspect the site, walk me through the next check.\n\nPublic webpage address (optional)`
    )
  }
)

test("keeps edits separate by answer and destination and never puts them in links", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  const { rerender } = view("error")
  await edit("Issue title", "My title")
  await edit("Description", "My edited report")
  await rerender({ assistant: true })
  await edit("Message", "My edited message")
  await rerender({ symptom: "access" })
  expect(field("Message")).not.toHaveValue("My edited message")
  await rerender({ assistant: false })
  expect(field("Description")).not.toHaveValue("My edited report")
  await rerender({ symptom: "error" })
  expect(field("Issue title")).toHaveValue("My title")
  expect(field("Description")).toHaveValue("My edited report")
  expect(issue()).toHaveAttribute(
    "href",
    "https://github.com/rendall/simple-comment/issues/new"
  )
  expect(writeText).not.toHaveBeenCalled()
  await copy("Copy report")
  expect(writeText).toHaveBeenLastCalledWith("My title\n\nMy edited report")
  await rerender({ assistant: true })
  expect(field("Message")).toHaveValue("My edited message")
  await copy("Copy message")
  expect(writeText).toHaveBeenLastCalledWith("My edited message")
  expect(localStorage.length).toBe(0)
  expect(sessionStorage.length).toBe(0)
})

test("clipboard refusal selects the complete report without losing the direct issue link", async () => {
  vi.stubGlobal("navigator", {
    clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
  })
  view("error")
  await edit("Issue title", "Title")
  await edit("Description", "Body")
  await copy("Copy report")
  const fallback = await screen.findByRole<HTMLTextAreaElement>("textbox", {
    name: "Report to copy",
  })
  expect(fallback).toHaveFocus()
  expect(
    fallback.value.slice(fallback.selectionStart, fallback.selectionEnd)
  ).toBe("Title\n\nBody")
  expect(issue()).toBeVisible()
  expect(screen.getByRole("button", { name: "Copy report" })).toBeVisible()
})
