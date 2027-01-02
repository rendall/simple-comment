import type { Db } from "mongodb"
import { parseFields, type QueryParameters } from "./fields"
import type { Webpage } from "./webpage"
import type { Topic, Discussion } from "./simple-comment-types"
import { error400BadRequest } from "./messages"

const rootNames = [
  "id",
  "discussionId",
  "title",
  "isLocked",
  "dateCreated",
] as const
const summaryNames = [...rootNames, "commentCount", "webpages"] as const
const detailNames = [...rootNames, "replies", "webpages"] as const
export type DetailField = (typeof detailNames)[number]
export type SelectedDiscussion = Partial<Discussion> & { webpages?: Webpage[] }

export const privateTopicQuery = ({
  queryStringParameters: one,
  multiValueQueryStringParameters: many,
}: QueryParameters) =>
  one?.hasWebpages !== undefined ||
  many?.hasWebpages !== undefined ||
  [one?.fields, ...(many?.fields ?? [])].some(value =>
    value?.split(",").some(key => key.trim() === "webpages")
  )

export const parseDetailFields = (event: QueryParameters) => {
  const params = event.queryStringParameters
  if (
    params?.hasWebpages !== undefined ||
    event.multiValueQueryStringParameters?.hasWebpages !== undefined
  )
    throw error400BadRequest
  // Leave ordinary detail requests with unrelated parameters alone.
  if (
    params?.fields === undefined &&
    !event.multiValueQueryStringParameters?.fields
  )
    return
  return parseFields(event, detailNames)
}

export type TopicSort = "newest" | "oldest" | "title"
export type TopicQuery = {
  q: string
  sort: TopicSort
  page: number
  limit: number
  fields?: (typeof summaryNames)[number][]
  hasWebpages?: boolean
}
export type TopicSummary = Omit<Topic, "dateCreated"> & {
  dateCreated: string
  commentCount: number
  webpages?: Webpage[]
}
export type TopicPage<T = TopicSummary> = { items: T[]; hasMore: boolean }

// Keep the existing unqualified GET /topic response. A malformed page
// request must never silently become an unbounded list.
export const parseTopicQuery = (
  event: QueryParameters
): TopicQuery | undefined => {
  const params = event.queryStringParameters ?? {}
  if (
    !Object.keys(params).length &&
    !Object.keys(event.multiValueQueryStringParameters ?? {}).length
  )
    return

  const fields = parseFields(event, summaryNames, [
    "view",
    "q",
    "sort",
    "page",
    "limit",
    "hasWebpages",
  ])
  const {
    view,
    q = "",
    sort = "newest",
    page = "1",
    limit = "25",
    hasWebpages,
  } = params
  if (
    view !== "summary" ||
    (hasWebpages !== undefined && hasWebpages !== "true") ||
    q.length > 100 ||
    q.includes("\0") ||
    (sort !== "newest" && sort !== "oldest" && sort !== "title") ||
    !/^[1-9]\d*$/.test(page) ||
    Number(page) > 10000 ||
    !/^[1-9]\d*$/.test(limit) ||
    Number(limit) > 50
  )
    throw error400BadRequest
  return {
    q: q.trim(),
    sort,
    page: Number(page),
    limit: Number(limit),
    fields,
    hasWebpages: hasWebpages === "true",
  }
}

type StoredTopic = Omit<Topic, "isLocked"> & {
  isLocked?: boolean | string
  webpages?: Webpage[]
}

// Build projections from documented root fields only. Even owner reads
// must not expose other metadata stored alongside a webpage.
export const topicProjection = (fields?: readonly string[]) => ({
  ...Object.fromEntries(
    rootNames
      .filter(name => !fields || fields.includes(name))
      .map(name => [name, 1])
  ),
  ...(fields?.includes("webpages") && {
    "webpages.url": 1,
    "webpages.title": 1,
  }),
})

export const topicPageCursor = (
  db: Db,
  { q, sort, page, limit, fields, hasWebpages }: TopicQuery
) => {
  const literal = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  return db.collection("comments").find<StoredTopic>(
    {
      parentId: null,
      dateDeleted: { $exists: false },
      ...(hasWebpages && { "webpages.0": { $exists: true } }),
      ...(q && { $or: [{ title: literal }, { discussionId: literal }] }),
    },
    {
      projection: {
        _id: 0,
        ...topicProjection(fields),
        ...(fields?.includes("commentCount") && { id: 1 }),
      },
      sort:
        sort === "title"
          ? { title: 1, discussionId: 1, _id: 1 }
          : hasWebpages && sort === "newest"
            ? { dateCreated: -1, id: 1 }
            : {
                dateCreated: sort === "newest" ? -1 : 1,
                discussionId: 1,
                _id: 1,
              },
      ...(hasWebpages && { readPreference: "primary" }),
      ...(sort === "title" && { collation: { locale: "en", strength: 2 } }),
      ...(hasWebpages &&
        sort === "newest" && { collation: { locale: "simple" } }),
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
  query: TopicQuery
): Promise<TopicPage<Partial<TopicSummary>>> => {
  const rows = await topicPageCursor(db, query).toArray()
  const page = rows.slice(0, query.limit)
  const { fields } = query
  const counts =
    !fields || fields.includes("commentCount")
      ? await countComments(
          db,
          page.map(row => row.id)
        )
      : undefined
  const items = page.map(
    ({ id, discussionId, title, isLocked, dateCreated, webpages }) => {
      const commentCount = counts?.get(id)
      if (counts && commentCount === undefined)
        throw new Error("Missing discussion count")
      return {
        ...((!fields || fields.includes("id")) && { id }),
        ...((!fields || fields.includes("discussionId")) && { discussionId }),
        ...((!fields || fields.includes("title")) && {
          title: typeof title === "string" ? title : "",
        }),
        // Earlier creation requests stored form values as strings.
        ...((!fields || fields.includes("isLocked")) && {
          isLocked: isLocked === true || isLocked === "true",
        }),
        ...((!fields || fields.includes("dateCreated")) && {
          dateCreated: dateCreated.toISOString(),
        }),
        ...(counts && { commentCount }),
        ...(fields?.includes("webpages") && { webpages: webpages ?? [] }),
      }
    }
  )
  return { items, hasMore: rows.length > query.limit }
}
