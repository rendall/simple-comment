import type { Db } from "mongodb"
import type { NetlifyRequest } from "./backend-utilities"
import { error400BadRequest } from "./messages"
import { maxWebpages, type PageSelection, type Webpage } from "./webpage"

export const pageSelection = (
  event: NetlifyRequest
): PageSelection | undefined => {
  const values = event.queryStringParameters ?? {}
  const repeated = event.multiValueQueryStringParameters ?? {}
  if (!Object.keys(values).length && !Object.keys(repeated).length) return
  const { id, index } = values
  if (
    Object.keys(values).length !== 2 ||
    !id ||
    !index ||
    !/^(0|[1-9]\d*)$/.test(index) ||
    Number(index) >= maxWebpages ||
    Object.entries(repeated).some(
      ([key, entries]) => entries?.length !== 1 || entries[0] !== values[key]
    )
  )
    throw error400BadRequest
  return { id, index: Number(index) }
}

// Reuse the root lookup. Do not copy titles or even the list of URLs into
// every application read just to find out whether an append is necessary.
export const acceptsWebpage = (url: string) => ({
  $and: [
    { $lt: [{ $size: { $ifNull: ["$webpages", []] } }, maxWebpages] },
    { $not: [{ $in: [url, { $ifNull: ["$webpages.url", []] }] }] },
  ],
})

export const appendWebpage = async (
  db: Db,
  id: string,
  discussionId: string,
  page: Webpage
) => {
  // Check again atomically. Two first visits may have read the same root.
  await db
    .collection<{
      id: string
      discussionId: string
      webpages?: Webpage[]
    }>("comments")
    .updateOne(
      {
        id,
        discussionId,
        parentId: { $exists: false },
        dateDeleted: { $exists: false },
        "webpages.url": { $ne: page.url },
        [`webpages.${maxWebpages - 1}`]: { $exists: false },
      },
      { $push: { webpages: page } },
      { collation: { locale: "simple" } }
    )
}

const connected = {
  parentId: null,
  dateDeleted: { $exists: false },
  "webpages.0": { $exists: true },
}
export const connectionCounts = (db: Db) =>
  db
    .collection("comments")
    .find<{ id: string; count: number }>(connected, {
      projection: { _id: 0, id: 1, count: { $size: "$webpages" } },
      readPreference: "primary",
    })
    .toArray()

export const connectionPage = async (db: Db, { id, index }: PageSelection) => {
  const projection = { _id: 0, page: { $arrayElemAt: ["$webpages", index] } }
  const root = await db
    .collection("comments")
    .findOne<{
      page?: Webpage
    }>({ ...connected, id }, { projection, collation: { locale: "simple" }, readPreference: "primary" })
  return root?.page
}
