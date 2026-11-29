import type { Token } from "markdown-it"

const extractInlineText = (tokens: readonly Token[]) =>
  tokens
    .map(({ type, content }) => {
      switch (type) {
        case "text":
        case "code_inline":
          return content
        case "softbreak":
        case "hardbreak":
          return " "
        default:
          return ""
      }
    })
    .join("")

export const extractCommentMarkdownText = (tokens: readonly Token[]) =>
  tokens
    .filter(token => token.type === "inline")
    .map(token => extractInlineText(token.children ?? []))
    .join(" ")

export const containsCommentMarkdownLink = (
  tokens: readonly Token[]
): boolean =>
  tokens.some(
    token =>
      token.type === "link_open" ||
      (token.children !== null && containsCommentMarkdownLink(token.children))
  )
