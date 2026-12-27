import type { CreateIndexesOptions } from "mongodb"

export type DatabaseIndexRequirement = {
  collection: string
  field: string
  name: string
  unique: boolean
} & Pick<CreateIndexesOptions, "collation" | "partialFilterExpression">

export const requiredDatabaseIndexes: readonly DatabaseIndexRequirement[] = [
  {
    collection: "comments",
    field: "parentId",
    name: "parentId_1",
    unique: false,
  },
  {
    collection: "comments",
    field: "id",
    name: "id_1",
    unique: true,
    collation: { locale: "simple" },
  },
  {
    collection: "comments",
    field: "discussionId",
    name: "discussionId_1",
    unique: true,
    collation: { locale: "simple" },
    partialFilterExpression: { discussionId: { $exists: true } },
  },
  {
    collection: "comments",
    field: "isApproved",
    name: "isApproved_1",
    unique: false,
  },
  {
    collection: "users",
    field: "id",
    name: "id_unique",
    unique: true,
  },
]
