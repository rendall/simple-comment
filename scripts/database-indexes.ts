export type DatabaseIndexRequirement = {
  collection: string
  field: string
  name: string
  unique: boolean
}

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
    unique: false,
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
