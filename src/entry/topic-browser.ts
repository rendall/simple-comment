import { apiRequest, resolveBody } from "../apiClient"
import { isDiscussionId } from "../lib/discussion-id"
import type { TopicPage, TopicQuery, TopicSummary } from "../lib/topic-query"

export type { TopicPage, TopicSort, TopicSummary } from "../lib/topic-query"

const validSummary = (item: TopicSummary) =>
  typeof item?.id === "string" &&
  item.id.length > 0 &&
  isDiscussionId(item.discussionId) &&
  typeof item.title === "string" &&
  typeof item.isLocked === "boolean" &&
  Number.isSafeInteger(item.commentCount) &&
  item.commentCount >= 0 &&
  typeof item.dateCreated === "string" &&
  Number.isFinite(Date.parse(item.dateCreated))

export const getTopicPage = async ({
  q,
  sort,
  page,
  limit,
}: Partial<TopicQuery> = {}): Promise<TopicPage> => {
  const params = new URLSearchParams({ view: "summary" })
  if (q) params.set("q", q)
  if (sort) params.set("sort", sort)
  if (page !== undefined) params.set("page", String(page))
  if (limit !== undefined) params.set("limit", String(limit))
  const response = await apiRequest(`/topic?${params}`)
  const result = await resolveBody<TopicPage>(response)
  if (!result.ok) throw result
  const body = result.body
  if (
    result.status !== 200 ||
    !Array.isArray(body?.items) ||
    body.items.length > (limit ?? 25) ||
    !body.items.every(validSummary) ||
    new Set(body.items.map(item => item.id)).size !== body.items.length ||
    new Set(body.items.map(item => item.discussionId)).size !==
      body.items.length ||
    typeof body.hasMore !== "boolean" ||
    (body.hasMore && body.items.length !== (limit ?? 25))
  )
    throw new Error("Invalid topic summary page")
  return body
}
