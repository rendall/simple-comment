import { parseCommentMarkdown } from "../../lib/comment-markdown"
import { extractCommentMarkdownText } from "../../lib/comment-markdown-moderation"

test.each([
  ["id**io**t", "idiot"],
  ["**idi** *ot*", "idi ot"],
  ["idi\not", "idi ot"],
  ["idi  \not", "idi ot"],
  ["idi\n\not", "idi ot"],
  ["- idi\n- ot", "idi ot"],
  ["~~idiot~~", "idiot"],
  ["> You are an *idiot*", "You are an idiot"],
  ["id***io***t", "idiot"],
  ["id`io`t", "idiot"],
  ["id&#105;ot", "idiot"],
  ["id\\*iot", "id*iot"],
  ["id.**io**t", "id.iot"],
  ["id**io**t   and more", "idiot   and more"],
  [
    "> quoted words\n\n1. list item\n   - nested item\n\nFinal block.",
    "quoted words list item nested item Final block.",
  ],
  ["See https://example.test/a?x=1&y=2", "See https://example.test/a?x=1&y=2"],
])("extracts the visible text of %j", (source, visible) => {
  expect(extractCommentMarkdownText(parseCommentMarkdown(source))).toBe(visible)
})
