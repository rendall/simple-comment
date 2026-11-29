import MarkdownIt from "markdown-it"

const parser = new MarkdownIt("zero", {
  html: false,
  breaks: true,
  linkify: true,
  maxNesting: 20,
})
  .disable("strip_references")
  .enable([
    "blockquote",
    "list",
    "newline",
    "escape",
    "backticks",
    "emphasis",
    "strikethrough",
    "entity",
    "linkify",
  ])

parser.linkify.set({ fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false })
const validateLink = parser.validateLink.bind(parser)
parser.validateLink = url => /^https?:\/\//i.test(url) && validateLink(url)
// Keep the displayed URL as written, including percent escapes and hostname.
parser.normalizeLinkText = url => url

export const parseCommentMarkdown = (source: string) => parser.parse(source, {})

export const renderCommentMarkdown = (source: string) => {
  const tokens = parseCommentMarkdown(source)
  for (const token of tokens) {
    if (token.type === "paragraph_open" || token.type === "list_item_open") {
      token.attrSet("dir", "auto")
    }
  }
  return parser.renderer.render(tokens, parser.options, {})
}
