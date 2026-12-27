import { fileURLToPath } from "node:url"
import { isDeepStrictEqual, parseArgs } from "node:util"
import { configDotenv } from "dotenv"
import {
  MongoClient,
  MongoNetworkError,
  MongoServerError,
  MongoServerSelectionError,
} from "mongodb"
import type {
  CollationOptions,
  Collection,
  Db,
  IndexDescription,
} from "mongodb"
import { isDiscussionId } from "../src/lib/discussion-id.ts"
import { requiredDatabaseIndexes } from "./database-indexes.ts"
import type { DatabaseIndexRequirement } from "./database-indexes.ts"
import { probeDatabase } from "./probe-database.ts"

type IndexInspection = {
  requirement: DatabaseIndexRequirement
  status: "compatible" | "missing" | "conflict" | "unknown"
  detail: string
  name?: string
}

type ListedIndex = IndexDescription & { name: string; prepareUnique?: boolean }

const requirementName = ({ collection, field }: DatabaseIndexRequirement) =>
  `${collection}.${field}`

const isUniqueUserIdRequirement = ({
  collection,
  field,
  unique,
}: DatabaseIndexRequirement) =>
  collection === "users" && field === "id" && unique

// Some server responses represent simple collation by omitting the field.
const effectiveCollation = (collation?: CollationOptions) =>
  collation?.locale === "simple" ? undefined : collation

const usesIndex = (plan: unknown, name: string): boolean =>
  typeof plan === "object" &&
  plan !== null &&
  (("indexName" in plan && plan.indexName === name) ||
    Object.values(plan).some(stage => usesIndex(stage, name)))

const describeMongoFailure = (error: unknown) => {
  if (
    error instanceof MongoNetworkError ||
    error instanceof MongoServerSelectionError
  ) {
    return "Could not reach MongoDB. Verify DB_CONNECTION_STRING and network access."
  }
  if (error instanceof MongoServerError) {
    if (error.code === 13 || error.code === 18) {
      return "MongoDB rejected the operation. Verify credentials and database privileges."
    }
    if (typeof error.code === "number") {
      return `MongoDB rejected the operation (code ${error.code}). Review the target database logs.`
    }
  }
  return "MongoDB operation failed. Verify the target database and permissions."
}

const inspectIndexReadiness = async (
  collection: Collection,
  requirement: DatabaseIndexRequirement,
  name: string
): Promise<IndexInspection | undefined> => {
  // listIndexes can include builds the query planner cannot yet use.
  const unverified = {
    requirement,
    name,
    status: "unknown",
    detail:
      "The index is listed, but its readiness is unverified. If a build is in progress, retry after it completes.",
  } as const
  try {
    const explanation = await collection
      .find(
        { [requirement.field]: { $exists: true } },
        { collation: requirement.collation }
      )
      .hint(name)
      .limit(1)
      .explain("queryPlanner")
    if (!usesIndex(explanation.queryPlanner?.winningPlan, name))
      return unverified
  } catch (error) {
    return {
      ...unverified,
      detail: `${unverified.detail} ${describeMongoFailure(error)}`,
    }
  }
}

// Check the whole BSON value so arrays of strings do not pass.
const invalidId = (field: string) => ({
  $expr: { $or: [{ $ne: [{ $type: field }, "string"] }, { $eq: [field, ""] }] },
})

const checkCommentIdShape = async (
  comments: Collection,
  { field, collation }: DatabaseIndexRequirement
) => {
  if (field === "id") {
    if (
      await comments.countDocuments(invalidId("$id"), { limit: 1, collation })
    ) {
      return "A comment or topic has a missing, empty or non-string ID. Review the stored IDs before applying."
    }
    return
  }

  // Only roots should reach the validator. A child must have a valid parentId and no discussionId.
  const roots = comments.find(
    { $or: [{ discussionId: { $exists: true } }, invalidId("$parentId")] },
    { projection: { _id: 0, parentId: 1, discussionId: 1 }, collation }
  )
  for await (const root of roots) {
    if ("parentId" in root || !isDiscussionId(root.discussionId)) {
      return "Each topic needs a valid discussionId. Children need a nonempty string parentId and no discussionId."
    }
  }
}

const checkDuplicateCommentIds = async (
  comments: Collection,
  { field, partialFilterExpression, collation }: DatabaseIndexRequirement
) => {
  const duplicate = await comments
    .aggregate(
      [
        ...(partialFilterExpression
          ? [{ $match: partialFilterExpression }]
          : []),
        { $group: { _id: `$${field}`, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $limit: 1 },
        { $project: { _id: 0, count: 1 } },
      ],
      { collation }
    )
    .hasNext()
  if (duplicate) {
    return `Duplicate ${field} values. Review the stored IDs before applying.`
  }
}

const checkUserIdShape = async (users: Collection) => {
  // Match the BSON value itself and use length so collation cannot affect emptiness.
  const malformed = await users.countDocuments({
    $expr: {
      $cond: [
        { $eq: [{ $type: "$id" }, "string"] },
        { $eq: [{ $strLenBytes: "$id" }, 0] },
        true,
      ],
    },
  })
  if (malformed) {
    return `Malformed user IDs affect ${malformed} of the inspected records. IDs must be nonempty strings. Review the stored IDs before applying.`
  }
}

const checkDuplicateUserIds = async (users: Collection) => {
  const pipeline = [
    { $group: { _id: "$id", records: { $sum: 1 } } },
    { $match: { records: { $gt: 1 } } },
    { $count: "groups" },
  ]
  const duplicates = await users.aggregate<{ groups: number }>(pipeline).next()
  if (duplicates) {
    return `Duplicate user ID group count under the collection's default collation is ${duplicates.groups}. Review the stored IDs before applying.`
  }
}

const inspectRequiredIndex = async (
  db: Db,
  requirement: DatabaseIndexRequirement
): Promise<IndexInspection> => {
  const missing = {
    requirement,
    status: "missing",
    detail: "Required index is missing.",
  } as const

  try {
    const info = await db
      .listCollections({ name: requirement.collection }, { nameOnly: false })
      .next()
    if (!info) return missing
    if (info.type !== "collection") {
      return {
        requirement,
        status: "conflict",
        detail: "Expected a regular collection.",
      }
    }

    const collection = db.collection(requirement.collection)
    const uniqueUserId = isUniqueUserIdRequirement(requirement)
    const uniqueCommentId =
      requirement.collection === "comments" && requirement.unique
    const indexes = (await collection.listIndexes().toArray()) as ListedIndex[]
    const expectedCollation = effectiveCollation(
      requirement.collation ?? info.options?.collation
    )
    const candidates = indexes.map(index => ({
      index,
      key:
        index.key instanceof Map ? [...index.key] : Object.entries(index.key),
    }))
    const findMatchingIndex = (unique: boolean) =>
      candidates.find(
        ({ index, key }) =>
          key.length === 1 &&
          key[0][0] === requirement.field &&
          key[0][1] === 1 &&
          Boolean(index.unique) === unique &&
          !index.prepareUnique &&
          !index.hidden &&
          !index.sparse &&
          isDeepStrictEqual(
            index.partialFilterExpression,
            requirement.partialFilterExpression
          ) &&
          index.expireAfterSeconds === undefined &&
          isDeepStrictEqual(
            effectiveCollation(index.collation),
            expectedCollation
          )
      )
    const compatible = findMatchingIndex(requirement.unique)
    if (compatible) {
      const { name } = compatible.index
      const unverified = await inspectIndexReadiness(
        collection,
        requirement,
        name
      )
      if (unverified) return unverified
      if (uniqueUserId || uniqueCommentId) {
        const detail = uniqueUserId
          ? await checkUserIdShape(collection)
          : await checkCommentIdShape(collection, requirement)
        if (detail) return { requirement, name, status: "conflict", detail }
      }
      return {
        requirement,
        status: "compatible",
        name,
        detail: "Compatible index is present.",
      }
    }

    const sameName = indexes.find(index => index.name === requirement.name)
    if (sameName) {
      return {
        requirement,
        status: "conflict",
        name: sameName.name,
        detail:
          "The required index name is in use with a different definition. Review that definition before applying.",
      }
    }
    const legacy = uniqueUserId ? findMatchingIndex(false) : undefined
    const covering = candidates.find(
      candidate =>
        candidate !== legacy && candidate.key[0]?.[0] === requirement.field
    )
    if (covering) {
      return {
        requirement,
        status: "conflict",
        name: covering.index.name,
        detail:
          "An existing index leads with this field. Review its coverage and options before applying.",
      }
    }
    if (legacy) {
      const unverified = await inspectIndexReadiness(
        collection,
        requirement,
        legacy.index.name
      )
      if (unverified) return unverified
    }
    if (uniqueCommentId) {
      const detail =
        (await checkCommentIdShape(collection, requirement)) ??
        (await checkDuplicateCommentIds(collection, requirement))
      if (detail) return { requirement, status: "conflict", detail }
    }
    if (uniqueUserId) {
      const detail =
        (await checkUserIdShape(collection)) ??
        (await checkDuplicateUserIds(collection))
      if (detail) return { requirement, status: "conflict", detail }
    }
    return missing
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 26) return missing
    return {
      requirement,
      status: "unknown",
      detail: describeMongoFailure(error),
    }
  }
}

export const inspectRequiredIndexes = (
  db: Db,
  requirements: readonly DatabaseIndexRequirement[]
) =>
  Promise.all(
    requirements.map(requirement => inspectRequiredIndex(db, requirement))
  )

export const applyRequiredIndexes = async (
  db: Db,
  requirements: readonly DatabaseIndexRequirement[]
) => {
  const results = await inspectRequiredIndexes(db, requirements)
  if (
    results.some(({ status }) => status === "conflict" || status === "unknown")
  ) {
    return results
  }

  for (const [position, { requirement, status }] of results.entries()) {
    if (status !== "missing") continue

    const { collection, field, ...options } = requirement
    let buildFailure: string | undefined
    try {
      await db.collection(collection).createIndex({ [field]: 1 }, options)
    } catch (error) {
      buildFailure =
        isUniqueUserIdRequirement(requirement) &&
        error instanceof MongoServerError &&
        error.code === 11000
          ? "Duplicate keys prevented the unique user ID build. Review the stored IDs."
          : describeMongoFailure(error)
    }

    const verified = await inspectRequiredIndex(db, requirement)
    if (verified.status === "compatible") {
      results[position] = {
        ...verified,
        detail:
          "Verified present after the build attempt. Creation is unattributed.",
      }
      continue
    }

    results[position] = {
      ...verified,
      detail: [
        verified.detail,
        buildFailure,
        "Run --check before retrying setup.",
      ]
        .filter(Boolean)
        .join(" "),
    }
    break
  }
  return results
}

const reportInspection = ({
  requirement,
  status,
  name,
  detail,
}: IndexInspection) => {
  const indexName = name === undefined ? "" : ` (${JSON.stringify(name)})`
  console.info(
    `${requirementName(requirement)}${indexName} — ${status}. ${detail}`
  )
}

const readSelection = (args: string[]) => {
  const { values } = parseArgs({
    args,
    options: {
      check: { type: "boolean" },
      only: { type: "string", multiple: true },
    },
  })
  const selections = values.only ?? []
  const requirements = selections.length
    ? requiredDatabaseIndexes.filter(
        index => requirementName(index) === selections[0]
      )
    : requiredDatabaseIndexes
  if (selections.length > 1 || requirements.length === 0) {
    throw new Error("Invalid index selection")
  }
  return { check: values.check ?? false, requirements }
}

const main = async (args: string[]) => {
  let selection
  try {
    selection = readSelection(args)
  } catch {
    console.error(
      "Usage: yarn setup:database [--check] [--only=collection.field]"
    )
    console.error(
      `Available indexes: ${requiredDatabaseIndexes.map(requirementName).join(", ")}`
    )
    return 1
  }

  const localEnv: Record<string, string> = {}
  const { error } = configDotenv({
    path: fileURLToPath(new URL("../.env", import.meta.url)),
    processEnv: localEnv,
  })
  if (error && (!("code" in error) || error.code !== "ENOENT")) {
    console.error(
      "Could not read the repository's .env file. Check its permissions."
    )
    return 1
  }
  const uri = process.env.DB_CONNECTION_STRING ?? localEnv.DB_CONNECTION_STRING
  const database = process.env.DATABASE_NAME ?? localEnv.DATABASE_NAME
  if (!uri?.trim() || !database?.trim()) {
    console.error(
      "Set DB_CONNECTION_STRING and DATABASE_NAME to nonempty values before running setup."
    )
    return 1
  }

  if (!(await probeDatabase({ uri, database }))) {
    console.error(
      "Could not connect to MongoDB. For Netlify production, verify DB_CONNECTION_STRING and DATABASE_NAME in Builds scope. Check Atlas credentials and MongoDB network access."
    )
    return 1
  }

  let client: MongoClient | undefined
  try {
    client = new MongoClient(uri, { readPreference: "primary" })
    const db = client.db(database)
    console.info(`Database ${JSON.stringify(db.databaseName)}`)
    const run = selection.check ? inspectRequiredIndexes : applyRequiredIndexes
    const results = await run(db, selection.requirements)
    results.forEach(reportInspection)
    return results.every(index => index.status === "compatible") ? 0 : 1
  } catch {
    console.error(
      "Database setup failed. Verify DB_CONNECTION_STRING and DATABASE_NAME."
    )
    return 1
  } finally {
    await client?.close()
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    code => {
      process.exitCode = code
    },
    () => {
      console.error(
        "Database setup failed. Verify the target database and network access."
      )
      process.exitCode = 1
    }
  )
}
