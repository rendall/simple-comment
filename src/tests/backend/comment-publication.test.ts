import * as markdown from "../../lib/comment-markdown"
import * as moderation from "../../lib/comment-markdown-moderation"
import { getCommentPublication } from "../../lib/comment-publication"

jest.mock("../../lib/moderation-terms", () => ({
  ...jest.requireActual("../../lib/moderation-terms"),
  readModerationTerms: () => ["idiot"],
}))

const approved = { isApproved: true }
const heldForLink = {
  isApproved: false,
  heldReason: "This comment contains a link and requires review.",
}
const heldForTerm = {
  isApproved: false,
  heldReason: "This comment contains a word or phrase that requires review.",
}
const markdownFailure = "Markdown moderation analysis failed."

afterEach(() => {
  jest.restoreAllMocks()
})

test("holds for a link emitted by the parser even if the raw detector is negative", () => {
  const tokens = markdown.parseCommentMarkdown("https://example.test")
  jest.spyOn(markdown, "parseCommentMarkdown").mockReturnValueOnce(tokens)
  expect(getCommentPublication("Ordinary words.", false)).toEqual(heldForLink)
})

test.each([
  ["This has example.org", heldForLink],
  ["This has https://example.org", heldForLink],
  ["This has regular words", approved],
])("applies both independent link checks to %s", (source, expected) => {
  expect(getCommentPublication(source, false)).toEqual(expected)
})

test("preserves moderator bypass", () => {
  const parse = jest.spyOn(markdown, "parseCommentMarkdown")
  expect(getCommentPublication("idiot https://example.org", true)).toEqual(
    approved
  )
  expect(parse).not.toHaveBeenCalled()
})

test.each([
  ["example.org", heldForLink],
  ["IDIOT", heldForTerm],
  ["Private clean source.", approved],
])(
  "preserves raw decisions if the parser throws for %s",
  (source, expected) => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {})
    jest.spyOn(markdown, "parseCommentMarkdown").mockImplementationOnce(() => {
      throw new Error(source)
    })

    expect(getCommentPublication(source, false)).toEqual(expected)
    expect(log.mock.calls).toEqual([[markdownFailure]])
  }
)

test("preserves the raw link hold when token inspection throws", () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {})
  jest
    .spyOn(moderation, "containsCommentMarkdownLink")
    .mockImplementationOnce(() => {
      throw new Error("Private token data")
    })

  expect(getCommentPublication("example.org", false)).toEqual(heldForLink)
  expect(log.mock.calls).toEqual([[markdownFailure]])
})
