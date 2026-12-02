const epoch = Date.UTC(2026, 0, 1)
const marker = "sample comment"
const authorCount = 8
const shortBodies = [
  "I tried the steps in the article and can reproduce the result.",
  "The example works when I start with a fresh discussion.",
  "The second example helped me understand the difference.",
  "I can see the same behavior on a page with several replies.",
]

type DiscussionFixtureOptions = {
  name: string
  count: number
  parentIndex?: (index: number) => number | null
  bodyText?: (index: number) => string
}

export const makeDiscussionFixture = ({
  name,
  count,
  parentIndex = () => null,
  bodyText = index => shortBodies[index % shortBodies.length],
}: DiscussionFixtureOptions) => {
  const topicId = `performance-${name}`
  const commentId = (index: number) => `${topicId}-${index}`
  const replies = Array.from({ length: count }, (_, index) => {
    const parent = parentIndex(index)
    const author = index % authorCount
    const text = bodyText(index)
    return {
      id: commentId(index),
      parentId: parent === null ? topicId : commentId(parent),
      text: index === 0 ? `Read this **${marker}**. ${text}` : text,
      dateCreated: new Date(epoch + (count - index) * 1000).toISOString(),
      user: {
        id: `fixture-author-${author}`,
        name: `Fixture author ${author}`,
      },
    }
  })

  // Give the sibling sort the same unsorted input order for each matched shape.
  let seed = 872105
  for (let index = replies.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const other = seed % (index + 1)
    const current = replies[index]
    replies[index] = replies[other]
    replies[other] = current
  }

  return {
    name,
    commentId: commentId(0),
    marker,
    topic: {
      id: topicId,
      title: "Performance discussion",
      dateCreated: new Date(epoch).toISOString(),
      replies,
    },
  }
}
