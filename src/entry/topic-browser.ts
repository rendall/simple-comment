import { apiRequest, resolveBody } from "../apiClient"
import { getApiBase } from "../lib/api-base"
import { maxWebpages, webpageOrigin } from "../lib/webpage"
import { isDiscussionId } from "../lib/discussion-id"
import type { TopicPage, TopicQuery, TopicSummary } from "../lib/topic-query"

export type { TopicPage, TopicSort, TopicSummary } from "../lib/topic-query"

const validSummary = (item: TopicSummary, privateView: boolean) =>
  typeof item?.id === "string" &&
  item.id.length > 0 &&
  isDiscussionId(item.discussionId) &&
  typeof item.title === "string" &&
  typeof item.isLocked === "boolean" &&
  Number.isSafeInteger(item.commentCount) &&
  item.commentCount >= 0 &&
  typeof item.dateCreated === "string" &&
  Number.isFinite(Date.parse(item.dateCreated)) &&
  (privateView
    ? Array.isArray(item.webpages) &&
      item.webpages.length <= maxWebpages &&
      item.webpages.every(
        page => webpageOrigin(page?.url) && typeof page.title === "string"
      )
    : item.webpages === undefined)

export const getTopicPage = async ({
  q,
  sort,
  page,
  limit,
  includeWebpages = false,
}: Partial<TopicQuery> & {
  includeWebpages?: boolean
} = {}): Promise<TopicPage> => {
  const privateView =
    includeWebpages &&
    new URL(getApiBase().url, document.baseURI).origin === location.origin
  const params = new URLSearchParams({ view: "summary" })
  if (q) params.set("q", q)
  if (sort) params.set("sort", sort)
  if (page !== undefined) params.set("page", String(page))
  if (limit !== undefined) params.set("limit", String(limit))
  if (privateView)
    params.set(
      "fields",
      "id,discussionId,title,isLocked,dateCreated,commentCount,webpages"
    )
  const response = await apiRequest(
    `/topic?${params}`,
    privateView ? { redirect: "error" } : undefined
  )
  const result = await resolveBody<TopicPage>(response)
  if (!result.ok) throw result
  const body = result.body
  if (
    result.status !== 200 ||
    !Array.isArray(body?.items) ||
    body.items.length > (limit ?? 25) ||
    !body.items.every(item => validSummary(item, privateView)) ||
    new Set(body.items.map(item => item.id)).size !== body.items.length ||
    new Set(body.items.map(item => item.discussionId)).size !==
      body.items.length ||
    typeof body.hasMore !== "boolean" ||
    (body.hasMore && body.items.length !== (limit ?? 25))
  )
    throw new Error("Invalid topic summary page")
  return body
}
