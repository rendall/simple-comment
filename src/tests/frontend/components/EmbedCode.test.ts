import { fireEvent, render, screen } from "@testing-library/svelte"
import { tick } from "svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import EmbedCode from "../../../entry/EmbedCode.svelte"
import { installationFor, parsePage } from "../../../entry/connection"

vi.hoisted(() => {
  process.env.SIMPLE_COMMENT_API_URL = "/.netlify/functions"
})

const assets = "https://comments.example.org"
const address = "https://garden.example.org/blog/kevät/"
const standard = [
  `<link rel="stylesheet" href="${assets}/css/simple-comment-style.css">`,
  '<div id="simple-comment"></div>',
  `<script type="module" src="${assets}/js/simple-comment.js"></script>`,
]
const writeText = vi.fn<(value: string) => Promise<void>>()
const send = vi.fn()
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }))
const view = (
  screen: "assistant" | "builder" | "manual" | "code",
  selection?: string,
  url?: string
) =>
  render(EmbedCode, {
    screen,
    selection,
    title: selection ? "Festival weekend" : undefined,
    page: url ? parsePage(url) : undefined,
    installation: installationFor("*/.netlify/functions"),
    showTest: false,
    send,
  })

beforeEach(() => {
  vi.stubGlobal("location", new URL(assets))
  writeText.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

test("the assistant message includes just the task, reviewed address, code and guide", async () => {
  view("assistant", undefined, address)
  await click("Copy message")
  expect(writeText).toHaveBeenCalledWith(
    `Please help me add a Simple Comment box to this page.

${address}

First, check whether Simple Comment is already on this page or in its template. If it’s there, help me check that it works. Keep just one copy.

If it’s missing, add the code below the article, before the site footer. Make the change on this page only. If you can’t edit the site, please walk me through it.

${standard.join("\n")}

Show me how to publish the change and check the page afterward.

Installation guide
https://github.com/rendall/simple-comment/blob/master/docs/INSTALLATION.md#add-comments-to-your-website`
  )
  expect(send).not.toHaveBeenCalled()
  await click("Change webpage")
  expect(send).toHaveBeenCalledWith("EDIT_ASSISTANT")
})

test("the assistant preserves a deliberate choice without inventing a webpage", async () => {
  view("assistant", "festival-weekend")
  await click("Copy message")
  const message = writeText.mock.calls[0][0]
  expect(message).toContain("[Describe the page you want to update]")
  expect(message).toContain("Keep the Festival weekend selection shown below.")
  expect(message).toContain(
    standard.join("\n") +
      '\n<script type="module">\n  window.setSimpleCommentDiscussion("festival-weekend")\n</script>'
  )
})

test("the manual illustration copies just the highlighted block, preserving focus", async () => {
  const { container } = view("manual")
  const button = screen.getByRole("button", { name: "Copy widget code" })
  expect(container.querySelector(".inserted")?.textContent).toBe(
    standard.join("\n")
  )
  button.focus()
  await fireEvent.click(button)
  await screen.findByText("Copied.")
  expect(writeText).toHaveBeenCalledWith(standard.join("\n"))
  expect(button).toHaveFocus()
  await click("I’m not sure how to edit the HTML")
  expect(send).toHaveBeenCalledWith("BUILDER")
})

test("a website builder user can change routes without copying anything", async () => {
  view("builder")
  for (const [label, event] of [
    ["Just give me the code", "CODE"],
    ["Give me instructions for my AI assistant", "ASSISTANT"],
    ["Help me check my page", "CHECK_PAGE"],
    ["Back to the HTML instructions", "MANUAL"],
  ]) {
    await click(label)
    expect(send).toHaveBeenLastCalledWith(event)
  }
  expect(writeText).not.toHaveBeenCalled()
})

test("the selected fourth piece matches the combined code and stays escaped", async () => {
  view("code", '/</script>"&%2F/花')
  await click("Copy widget code")
  await fireEvent.click(screen.getByText("Copy one piece at a time"))
  for (const name of ["stylesheet", "comment box", "script", "selection"])
    await click("Copy " + name)

  const [whole, ...pieces] = writeText.mock.calls.map(([text]) => text)
  expect(pieces.slice(0, 3)).toEqual(standard)
  expect(pieces[3]).toContain('\\u003c/script>\\"&%2F/花')
  expect(whole).toBe(pieces.join("\n"))
})

test("a clipboard refusal selects only the copyable code and allows retry", async () => {
  writeText.mockRejectedValueOnce(new Error("blocked"))
  view("manual")
  await click("Copy widget code")
  const input = await screen.findByRole<HTMLTextAreaElement>("textbox")
  expect(input).toHaveFocus()
  expect(input.value.slice(input.selectionStart, input.selectionEnd)).toBe(
    standard.join("\n")
  )
  expect(
    screen.getByText(
      "Select the text and copy it using your device’s Copy command."
    )
  ).toBeVisible()
  await click("Copy widget code")
  await screen.findByText("Copied.")
  expect(screen.queryByRole("textbox")).toBeNull()
})

test("a late clipboard result cannot label a different message as copied", async () => {
  const pending = Promise.withResolvers<void>()
  writeText.mockReturnValueOnce(pending.promise)
  const { rerender } = view("assistant", undefined, address)
  await click("Copy message")
  await rerender({ page: parsePage("https://garden.example.org/other/") })
  pending.resolve()
  await tick()
  expect(screen.getByRole("status")).toBeEmptyDOMElement()
  await click("Copy message")
  await screen.findByText("Copied.")
  await rerender({ page: parsePage(address) })
  expect(screen.getByRole("status")).toBeEmptyDOMElement()
})

test.each(["manual", "code", "assistant"] as const)(
  "temporary code needs an explicit opt-in on the %s route",
  async route => {
    const preview = "https://deploy-preview-123--garden.netlify.app"
    vi.stubGlobal("location", new URL(preview))
    const { container } = view(route, "festival-weekend")
    expect(container.textContent).not.toContain("simple-comment.js")
    expect(screen.queryByRole("button", { name: /^Copy / })).toBeNull()
    await click("Get test code")
    await click(route === "assistant" ? "Copy message" : "Copy widget code")
    const text = writeText.mock.calls[0][0]
    expect(text).toContain(preview + "/js/simple-comment.js")
    if (route === "assistant") {
      expect(text).toContain("Use this code for testing only.")
      expect(text).not.toContain("Show me how to publish")
    }
  }
)
