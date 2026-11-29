const importLoader = async () => {
  jest.resetModules()
  return (await import("../../lib/comment-markdown-loader")).loadCommentMarkdown
}

test("shares one import across pending and later calls", async () => {
  const renderCommentMarkdown = jest.fn()
  const importMarkdown = jest.fn(() => ({ renderCommentMarkdown }))
  jest.doMock("../../lib/comment-markdown", importMarkdown)
  const loadCommentMarkdown = await importLoader()
  expect(importMarkdown).not.toHaveBeenCalled()

  const pending = loadCommentMarkdown()
  expect(loadCommentMarkdown()).toBe(pending)
  await expect(pending).resolves.toBe(renderCommentMarkdown)

  expect(loadCommentMarkdown()).toBe(pending)
  expect(importMarkdown).toHaveBeenCalledTimes(1)
})

test("keeps a failed import settled for the page visit", async () => {
  const error = new Error("Markdown chunk request failed")
  const importMarkdown = jest.fn(() => {
    throw error
  })
  jest.doMock("../../lib/comment-markdown", importMarkdown)
  const loadCommentMarkdown = await importLoader()

  const pending = loadCommentMarkdown()
  await expect(pending).rejects.toBe(error)

  expect(loadCommentMarkdown()).toBe(pending)
  await expect(loadCommentMarkdown()).rejects.toBe(error)
  expect(importMarkdown).toHaveBeenCalledTimes(1)
})
