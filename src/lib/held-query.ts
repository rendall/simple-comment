import type { Db } from "mongodb"
import type { NetlifyRequest } from "./backend-utilities"
import { isDiscussionId } from "./discussion-id"
import {
  heldCursor,
  type HeldComment,
  type HeldFilter,
  type HeldOrder,
  type HeldPage,
} from "./held-comments"

type Position = { dateCreated: Date; id: string }
export type HeldSelection = {
  held: HeldFilter
  order: HeldOrder
  limit: number
  after?: Position
}

const readPosition = (cursor: string): Position | undefined => {
  if (cursor.length > 512) return
  try {
    const pair = JSON.parse(cursor)
    if (!Array.isArray(pair) || pair.length !== 2) return
    const [iso, id] = pair
    if (typeof iso !== "string" || typeof id !== "string" || !id) return
    const dateCreated = new Date(iso)
    if (dateCreated.toISOString() === iso) return { dateCreated, id }
  } catch {
    // Invalid JSON and invalid dates both mean a bad continuation.
    return
  }
}

export const parseHeldQuery = (
  event: Pick<
    NetlifyRequest,
    "queryStringParameters" | "multiValueQueryStringParameters"
  >
): HeldSelection | undefined => {
  const params = event.queryStringParameters ?? {}
  if (
    Object.keys(params).some(
      key => !["held", "order", "limit", "after"].includes(key)
    ) ||
    Object.entries(event.multiValueQueryStringParameters ?? {}).some(
      ([key, values]) => values?.length !== 1 || values[0] !== params[key]
    )
  )
    return

  const { held, order = "oldest", limit = "25", after } = params
  if (held !== "automatic" && held !== "manual" && held !== "all") return
  if (order !== "oldest" && order !== "newest") return
  if (!/^(?:[1-9]|[1-4][0-9]|50)$/.test(limit)) return
  const position = after === undefined ? undefined : readPosition(after)
  if (after !== undefined && !position) return
  return { held, order, limit: Number(limit), after: position }
}

const maxAncestors = 64
type Ancestor = {
  id: string
  discussionId?: string
  parentId?: string
  title?: string
  dateDeleted?: Date
}
type HeldRow = Omit<HeldComment, "dateCreated" | "topic"> & {
  dateCreated: Date
  ancestors: Ancestor[]
}

const resolveTopic = ({
  parentId,
  ancestors,
}: HeldRow): HeldComment["topic"] => {
  const byId = new Map(ancestors.map(item => [item.id, item]))
  if (byId.size !== ancestors.length) return null
  let next = parentId
  // A deleted reply is still a valid link in the chain. Cycles, missing
  // parents and chains beyond the lookup limit leave the comment reviewable.
  while (byId.size) {
    const parent = byId.get(next)
    if (!parent) return null
    if (parent.parentId == null)
      return parent.dateDeleted || !isDiscussionId(parent.discussionId)
        ? null
        : {
            id: parent.id,
            discussionId: parent.discussionId,
            title: typeof parent.title === "string" ? parent.title : "",
          }
    byId.delete(next)
    next = parent.parentId
  }
  return null
}

export const heldPipeline = ({ held, order, limit, after }: HeldSelection) => {
  const direction = order === "oldest" ? 1 : -1
  const beyond = direction === 1 ? "$gt" : "$lt"
  return [
    {
      $match: {
        parentId: { $type: "string" },
        dateDeleted: { $exists: false },
        isApproved: false,
        ...(held === "all"
          ? {}
          : { heldBy: held === "manual" ? { $ne: null } : null }),
        ...(after && {
          $or: [
            { dateCreated: { [beyond]: after.dateCreated } },
            { dateCreated: after.dateCreated, id: { [beyond]: after.id } },
          ],
        }),
      },
    },
    { $sort: { dateCreated: direction, id: direction } },
    // The limit comes before both lookups so only this page and one
    // look-ahead item incur the cost of resolving authors and ancestors.
    { $limit: limit + 1 },
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "id",
        pipeline: [
          {
            $match: {
              dateDeleted: { $exists: false },
              name: { $type: "string" },
            },
          },
          { $project: { _id: 0, id: 1, name: 1 } },
        ],
        as: "authors",
      },
    },
    {
      $graphLookup: {
        from: "comments",
        startWith: "$parentId",
        connectFromField: "parentId",
        connectToField: "id",
        as: "ancestors",
        maxDepth: maxAncestors - 1,
      },
    },
    {
      $project: {
        _id: 0,
        id: 1,
        parentId: 1,
        dateCreated: 1,
        text: 1,
        heldReason: { $ifNull: ["$heldReason", null] },
        isManuallyHeld: { $ne: [{ $ifNull: ["$heldBy", null] }, null] },
        author: { $ifNull: [{ $arrayElemAt: ["$authors", 0] }, null] },
        "ancestors.id": 1,
        "ancestors.discussionId": 1,
        "ancestors.parentId": 1,
        "ancestors.title": 1,
        "ancestors.dateDeleted": 1,
      },
    },
  ]
}

export const readHeldPage = async (
  db: Db,
  query: HeldSelection
): Promise<HeldPage> => {
  const rows = await db
    .collection("comments")
    .aggregate<HeldRow>(heldPipeline(query), {
      collation: { locale: "simple" },
    })
    .toArray()
  const items = rows.slice(0, query.limit).map(row => ({
    id: row.id,
    parentId: row.parentId,
    text: row.text,
    dateCreated: row.dateCreated.toISOString(),
    author: row.author,
    isManuallyHeld: row.isManuallyHeld,
    heldReason: row.heldReason,
    topic: resolveTopic(row),
  }))
  return {
    items,
    nextCursor:
      rows.length > query.limit ? heldCursor(items[items.length - 1]) : null,
  }
}
