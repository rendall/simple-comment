export type CommentMarkdownRenderer =
  typeof import("./comment-markdown").renderCommentMarkdown

let renderer: Promise<CommentMarkdownRenderer> | undefined

export const loadCommentMarkdown = () =>
  (renderer ??= import("./comment-markdown").then(
    module => module.renderCommentMarkdown
  ))
