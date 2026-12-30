import type { Db } from "mongodb"
import type { NetlifyRequest } from "./backend-utilities"
import type { Topic } from "./simple-comment-types"
import type { Webpage } from "./webpage"
import { error400BadRequest } from "./messages"

export type TopicSort = "newest" | "oldest" | "title"
export type TopicQuery = {
  q: string
  sort: TopicSort
  page: number
  limit: number
}
export type TopicSummary = Omit<Topic, "dateCreated"> & {
  dateCreated: string
  commentCount: number
  // Only the owner’s private /connection response includes these.
  webpages?: Webpage[]
}
export type TopicPage = { items: TopicSummary[]; hasMore: boolean }

// Keep the existing unqualified GET /topic response. A malformed page
// request must never silently become an unbounded list.
export const parseTopicQuery = ({
  queryStringParameters,
  multiValueQueryStringParameters,
}: Pick<
  NetlifyRequest,
  "queryStringParameters" | "multiValueQueryStringParameters"
>): TopicQuery | undefined => {
  const params = queryStringParameters ?? {}
  const repeated = multiValueQueryStringParameters ?? {}
  if (!Object.keys(params).length && !Object.keys(repeated).length) return

  const { view, q = "", sort = "newest", page = "1", limit = "25" } = params
  if (
    view !== "summary" ||
    Object.keys(params).some(
      key => !["view", "q", "sort", "page", "limit"].includes(key)
    ) ||
    Object.entries(repeated).some(
      ([key, values]) => values?.length !== 1 || values[0] !== params[key]
    ) ||
    q.length > 100 ||
    q.includes("\0") ||
    (sort !== "newest" && sort !== "oldest" && sort !== "title") ||
    !/^[1-9]\d*$/.test(page) ||
    Number(page) > 10000 ||
    !/^[1-9]\d*$/.test(limit) ||
    Number(limit) > 50
  )
    throw error400BadRequest
  return { q: q.trim(), sort, page: Number(page), limit: Number(limit) }
}

type StoredTopic = Omit<Topic, "isLocked"> & {
  isLocked?: boolean | string
  webpages?: Webpage[]
}

export const topicPageCursor = (
  db: Db,
  { q, sort, page, limit }: TopicQuery,
  includeWebpages = false
) => {
  const literal = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  return db.collection("comments").find<StoredTopic>(
    {
      parentId: null,
      dateDeleted: { $exists: false },
      ...(q && { $or: [{ title: literal }, { discussionId: literal }] }),
    },
    {
      projection: {
        _id: 0,
        id: 1,
        discussionId: 1,
        title: 1,
        dateCreated: 1,
        isLocked: 1,
        ...(includeWebpages && { "webpages.url": 1, "webpages.title": 1 }),
      },
      sort:
        sort === "title"
          ? { title: 1, discussionId: 1, _id: 1 }
          : {
              dateCreated: sort === "newest" ? -1 : 1,
              discussionId: 1,
              _id: 1,
            },
      ...(sort === "title" && { collation: { locale: "en", strength: 2 } }),
      skip: (page - 1) * limit,
      limit: limit + 1,
    }
  )
}

// Hidden or deleted ancestors can still have published replies. Apply the
// public visibility rule after walking the entire tree, for every viewer.
const publishedReplies = {
  $filter: {
    input: "$descendants",
    as: "reply",
    cond: {
      $and: [
        { $eq: [{ $ifNull: ["$$reply.dateDeleted", null] }, null] },
        { $ne: ["$$reply.isApproved", false] },
      ],
    },
  },
}

const countComments = async (db: Db, ids: string[]) => {
  const counts = new Map<string, number>()
  if (!ids.length) return counts

  const rows = await db
    .collection("comments")
    .aggregate<{ id: string; count: number }>(
      [
        { $match: { id: { $in: ids } } },
        {
          $graphLookup: {
            from: "comments",
            startWith: "$id",
            connectFromField: "id",
            connectToField: "parentId",
            as: "descendants",
          },
        },
        { $project: { _id: 0, id: 1, count: { $size: publishedReplies } } },
      ],
      { collation: { locale: "simple" } }
    )
    .toArray()
  for (const { id, count } of rows) counts.set(id, count)
  return counts
}

export const readTopicPage = async (
  db: Db,
  query: TopicQuery,
  { includeWebpages = false } = {}
): Promise<TopicPage> => {
  const rows = await topicPageCursor(db, query, includeWebpages).toArray()
  const page = rows.slice(0, query.limit)
  const counts = await countComments(
    db,
    page.map(row => row.id)
  )
  const items = page.map(
    ({ id, discussionId, title, isLocked, dateCreated, webpages }) => {
      const commentCount = counts.get(id)
      if (commentCount === undefined)
        throw new Error("Missing discussion count")
      return {
        id,
        discussionId,
        title: typeof title === "string" ? title : "",
        // Earlier creation requests stored form values as strings.
        isLocked: isLocked === true || isLocked === "true",
        dateCreated: dateCreated.toISOString(),
        commentCount,
        ...(includeWebpages && { webpages: webpages ?? [] }),
      }
    }
  )
  return { items, hasMore: rows.length > query.limit }
}
