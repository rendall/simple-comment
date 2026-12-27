import { apiRequest, resolveBody } from "../apiClient"
import { isDiscussionId } from "../lib/discussion-id"
import {
  heldCursor,
  type HeldComment,
  type HeldPage,
  type HeldQuery,
} from "../lib/held-comments"

const isReviewable = (item: HeldComment) =>
  typeof item?.id === "string" &&
  item.id.length > 0 &&
  typeof item.parentId === "string" &&
  typeof item.text === "string" &&
  typeof item.dateCreated === "string" &&
  Number.isFinite(Date.parse(item.dateCreated)) &&
  typeof item.isManuallyHeld === "boolean" &&
  (item.heldReason === null || typeof item.heldReason === "string") &&
  (item.author === null ||
    (typeof item.author?.id === "string" &&
      typeof item.author.name === "string")) &&
  (item.topic === null ||
    (typeof item.topic?.id === "string" &&
      item.topic.id.length > 0 &&
      isDiscussionId(item.topic.discussionId) &&
      typeof item.topic.title === "string"))

export const getHeldComments = async ({
  held,
  order,
  after,
  limit,
}: HeldQuery): Promise<HeldPage> => {
  const params = new URLSearchParams({ held })
  if (order !== undefined) params.set("order", order)
  if (limit !== undefined) params.set("limit", String(limit))
  if (after !== undefined) params.set("after", after)
  const response = await apiRequest(`/comment?${params}`)
  const result = await resolveBody<HeldPage>(response)
  if (!result.ok) throw result
  const page = result.body
  if (
    result.status !== 200 ||
    !Array.isArray(page?.items) ||
    page.items.length > (limit ?? 25) ||
    !page.items.every(isReviewable) ||
    (page.nextCursor !== null &&
      (!page.items.length ||
        page.nextCursor !== heldCursor(page.items[page.items.length - 1])))
  )
    throw new Error("Invalid held comments page")
  return page
}
