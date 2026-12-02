import { spawnSync } from "node:child_process"
import { resolve } from "node:path"
import { MongoClient } from "mongodb"
import type { CreateIndexesOptions, Db, IndexSpecification } from "mongodb"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }

const projectRoot = resolve(__dirname, "../../..")
const runSetup = (
  databaseName: string,
  args: string[] = [],
  env: NodeJS.ProcessEnv = {}
) =>
  spawnSync("yarn", ["--silent", "setup:database", ...args], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 10_000,
    env: {
      ...process.env,
      DB_CONNECTION_STRING: global.__MONGO_URI__,
      DATABASE_NAME: databaseName,
      ...env,
    },
  })

describe("Database setup command", () => {
  let client: MongoClient
  let db: Db

  beforeAll(() => {
    client = new MongoClient(global.__MONGO_URI__)
    db = client.db(`${global.__MONGO_DB_NAME__}-setup-command`)
  })

  afterEach(async () => {
    await db.dropDatabase()
  })

  afterAll(async () => {
    await client.close()
  })

  test("checks an empty database without creating a collection", async () => {
    const result = runSetup(db.databaseName, [
      "--check",
      "--only=comments.parentId",
    ])

    expect(result.status).toBe(1)
    expect(result.stdout).toContain(db.databaseName)
    expect(result.stdout).toMatch(/comments\.parentId.*missing/)
    expect(await db.listCollections().toArray()).toEqual([])
  })

  test("applies once before first use and reuses the index on subsequent runs", async () => {
    const connection = new URL(global.__MONGO_URI__)
    connection.pathname = "/unused-uri-default"
    const first = runSetup(db.databaseName, [], {
      DB_CONNECTION_STRING: connection.href,
    })
    const comments = db.collection("comments")
    const established = await comments.indexes()

    expect(first.status).toBe(0)
    expect(first.stdout).toMatch(/parentId_1.*Verified present/)
    expect(established).toMatchObject([
      { name: "_id_", key: { _id: 1 } },
      { name: "parentId_1", key: { parentId: 1 } },
    ])
    expect(
      (await db.listCollections().toArray()).map(collection => collection.name)
    ).toEqual(["comments"])

    const repeated = runSetup(db.databaseName, ["--only=comments.parentId"])
    const verified = runSetup(db.databaseName, [
      "--check",
      "--only=comments.parentId",
    ])

    for (const result of [repeated, verified]) {
      expect(result.status).toBe(0)
      expect(result.stdout).toMatch(/parentId_1.*Compatible index is present/)
    }
    expect(await comments.indexes()).toEqual(established)
  })

  test("reuses a renamed index with the collection's default collation", async () => {
    const comments = await db.createCollection("comments", {
      collation: { locale: "en", strength: 2 },
    })
    await comments.insertMany([
      { parentId: "Topic" },
      { parentId: "Topic" },
      {},
    ])
    await comments.createIndex(
      { parentId: 1 },
      { name: "existing_parent_index" }
    )
    const before = await comments.find().sort({ _id: 1 }).toArray()
    const indexes = await comments.indexes()

    const result = runSetup(db.databaseName)

    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(/existing_parent_index.*compatible/)
    expect(await comments.indexes()).toEqual(indexes)
    expect(await comments.find().sort({ _id: 1 }).toArray()).toEqual(before)
  })

  const incompatible: [string, IndexSpecification, CreateIndexesOptions][] = [
    ["a name collision", { legacy: 1 }, { name: "parentId_1" }],
    [
      "a leading compound key",
      { parentId: 1, legacy: 1 },
      { name: "compound_parent" },
    ],
    ["a descending key", { parentId: -1 }, { name: "descending_parent" }],
    [
      "a sparse index",
      { parentId: 1 },
      { name: "sparse_parent", sparse: true },
    ],
    [
      "a partial index",
      { parentId: 1 },
      {
        name: "partial_parent",
        partialFilterExpression: { parentId: { $exists: true } },
      },
    ],
    [
      "an expiring index",
      { parentId: 1 },
      { name: "ttl_parent", expireAfterSeconds: 30 },
    ],
    [
      "a hidden index",
      { parentId: 1 },
      { name: "hidden_parent", hidden: true },
    ],
    [
      "a unique index",
      { parentId: 1 },
      { name: "unique_parent", unique: true },
    ],
    [
      "an alternate collation",
      { parentId: 1 },
      { name: "localized_parent", collation: { locale: "en" } },
    ],
  ]

  test.each(incompatible)(
    "reports %s without changing existing data or indexes",
    async (_, key, options) => {
      const comments = db.collection("comments")
      await comments.insertOne({ parentId: "topic", text: "A reply" })
      await comments.createIndex(key, options)
      const documents = await comments.find().toArray()
      const indexes = await comments.indexes()

      const result = runSetup(db.databaseName)

      expect(result.status).toBe(1)
      expect(result.stdout).toContain(JSON.stringify(options.name))
      expect(result.stdout).toMatch(/comments\.parentId.*conflict/)
      expect(await comments.indexes()).toEqual(indexes)
      expect(await comments.find().toArray()).toEqual(documents)
    }
  )

  test("validates the target configuration and index selection before connecting", () => {
    const privateValue = "test-secret-selection"
    const missingDatabase = runSetup(db.databaseName, [], { DATABASE_NAME: "" })
    const invalidSelection = runSetup(
      db.databaseName,
      [`--only=${privateValue}`],
      {
        DB_CONNECTION_STRING: "",
      }
    )
    const repeatedSelection = runSetup(db.databaseName, [
      "--only=comments.parentId",
      "--only=comments.parentId",
    ])

    expect(missingDatabase.status).toBe(1)
    expect(missingDatabase.stderr).toMatch(
      /Set DB_CONNECTION_STRING and DATABASE_NAME/
    )
    for (const result of [invalidSelection, repeatedSelection]) {
      expect(result.status).toBe(1)
      expect(result.stderr).toMatch(/Usage: yarn setup:database/)
      expect(result.stderr).not.toContain(privateValue)
      expect(result.stdout).toBe("")
    }
  })

  test("reports connection failures without exposing the connection string", () => {
    const connection = new URL(global.__MONGO_URI__)
    connection.username = "test-user"
    connection.password = "private-test-password"
    connection.searchParams.set("serverSelectionTimeoutMS", "500")

    const result = runSetup(db.databaseName, ["--check"], {
      DB_CONNECTION_STRING: connection.href,
    })

    expect(result.status).toBe(1)
    expect(result.stdout).toMatch(/comments\.parentId.*unknown/)
    const output = result.stdout + result.stderr
    expect(output).not.toContain(connection.href)
    expect(output).not.toContain(connection.password)
  })
})
