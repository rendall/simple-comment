import isURL from "validator/lib/isURL"
import { parseCommentMarkdown } from "./comment-markdown"
import {
  containsCommentMarkdownLink,
  extractCommentMarkdownText,
} from "./comment-markdown-moderation"
import { containsModerationTerm } from "./moderation-term-match"

const containsLink = (text: string) =>
  text.split(/[\s<>(){}[\]"'`*,;]+/).some(token => {
    const candidate = token
      .replace(/^[!?]+|[.!?:]+$/g, "")
      .replace(/^[a-z]+(?=:\/\/)/i, scheme => scheme.toLowerCase())
    const explicitLink = /^(?:(?:https?|ftp):)?\/\//.test(candidate)

    return isURL(candidate, {
      allow_protocol_relative_urls: true,
      disallow_auth: !explicitLink,
      require_tld: !explicitLink,
      validate_length: false,
    })
  })

export type PublicationDecision =
  | { isApproved: true }
  | { isApproved: false; heldReason: string }

const checkMarkdown = <T>(check: () => T): T | undefined => {
  try {
    return check()
  } catch {
    console.error("Markdown moderation analysis failed.")
  }
}

export const getCommentPublication = (
  text: string,
  isModerator: boolean
): PublicationDecision => {
  if (isModerator) return { isApproved: true }

  const hasRawLink = containsLink(text)
  const hasRawTerm = containsModerationTerm(text)
  const tokens = checkMarkdown(() => parseCommentMarkdown(text))
  const hasMarkdownLink =
    tokens && checkMarkdown(() => containsCommentMarkdownLink(tokens))

  const hasMarkdownTerm =
    tokens &&
    checkMarkdown(() =>
      containsModerationTerm(extractCommentMarkdownText(tokens))
    )

  const reasons: string[] = []
  if (hasRawLink || hasMarkdownLink)
    reasons.push("This comment contains a link and requires review.")
  if (hasRawTerm || hasMarkdownTerm)
    reasons.push("This comment contains a word or phrase that requires review.")

  return reasons.length
    ? { isApproved: false, heldReason: reasons.join(" ") }
    : { isApproved: true }
}
