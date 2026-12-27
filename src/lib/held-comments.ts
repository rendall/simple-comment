import type { CommentId, Topic, User } from "./simple-comment-types"

export type HeldFilter = "automatic" | "manual" | "all"
export type HeldOrder = "oldest" | "newest"

export type HeldQuery = {
  held: HeldFilter
  order?: HeldOrder
  limit?: number
  after?: string
}

export type HeldComment = {
  id: CommentId
  parentId: string
  dateCreated: string
  text: string
  author: Pick<User, "id" | "name"> | null
  heldReason: string | null
  isManuallyHeld: boolean
  topic: Pick<Topic, "id" | "discussionId" | "title"> | null
}

export type HeldPage = {
  items: HeldComment[]
  nextCursor: string | null
}

// Retain the ordering keys even when the reviewed comment leaves the queue.
export const heldCursor = ({
  dateCreated,
  id,
}: Pick<HeldComment, "dateCreated" | "id">) => JSON.stringify([dateCreated, id])
