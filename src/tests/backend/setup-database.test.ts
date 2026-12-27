import { execFile, spawnSync } from "node:child_process"
import { resolve } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { MongoClient } from "mongodb"
import type { CreateIndexesOptions, Db, IndexSpecification } from "mongodb"
import {
  failMongoCommand,
  proxyMongoCommands,
} from "./setup-database-connection-fixture"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }

const projectRoot = resolve(__dirname, "../../..")
// Allow all three five-second probes, their backoff, and the fixture index work.
const setupCommandTimeoutMs = 22_000
// Some manual regression cases make four sequential setup calls.
jest.setTimeout(4 * setupCommandTimeoutMs + 4_000)
const runSetup = (
  databaseName: string,
  args: string[] = [],
  env: NodeJS.ProcessEnv = {}
) =>
  spawnSync("yarn", ["--silent", "setup:database", ...args], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: setupCommandTimeoutMs,
    env: {
      ...process.env,
      DB_CONNECTION_STRING: global.__MONGO_URI__,
      DATABASE_NAME: databaseName,
      ...env,
    },
  })

const runSetupOverTcp = (databaseName: string, uri: string) =>
  new Promise<{ status: number; stdout: string; stderr: string }>(
    (resolve, reject) => {
      execFile(
        "yarn",
        ["--silent", "setup:database"],
        {
          cwd: projectRoot,
          timeout: setupCommandTimeoutMs,
          env: {
            ...process.env,
            DB_CONNECTION_STRING: uri,
            DATABASE_NAME: databaseName,
          },
        },
        (error, stdout, stderr) => {
          const status = error ? error.code : 0
          if (typeof status === "number") resolve({ status, stdout, stderr })
          else reject(error)
        }
      )
    }
  )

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
    const userIndexes = await db.collection("users").indexes()

    expect(first.status).toBe(0)
    expect(first.stdout).toMatch(/parentId_1.*Verified present/)
    expect(first.stdout).toMatch(/isApproved_1.*Verified present/)
    expect(first.stdout).toMatch(/id_unique.*Verified present/)
    expect(established).toMatchObject([
      { name: "_id_", key: { _id: 1 } },
      { name: "parentId_1", key: { parentId: 1 } },
      { name: "id_1", key: { id: 1 }, unique: true },
      {
        name: "discussionId_1",
        key: { discussionId: 1 },
        unique: true,
        partialFilterExpression: { discussionId: { $exists: true } },
      },
      { name: "isApproved_1", key: { isApproved: 1 } },
    ])
    expect(userIndexes).toMatchObject([
      { name: "_id_", key: { _id: 1 } },
      { name: "id_unique", key: { id: 1 }, unique: true },
    ])
    expect(
      (await db.listCollections().toArray())
        .map(collection => collection.name)
        .sort()
    ).toEqual(["comments", "users"])

    const repeated = runSetup(db.databaseName)
    const verified = runSetup(db.databaseName, ["--check"])

    for (const result of [repeated, verified]) {
      expect(result.status).toBe(0)
      expect(result.stdout).toMatch(/parentId_1.*Compatible index is present/)
      expect(result.stdout).toMatch(/id_1.*Compatible index is present/)
      expect(result.stdout).toMatch(
        /discussionId_1.*Compatible index is present/
      )
    }
    expect(await comments.indexes()).toEqual(established)
  })

  test("indexes existing hold states without changing values or requiring uniqueness", async () => {
    const comments = db.collection("comments")
    await comments.insertMany([
      { id: "topic" },
      { id: "one", isApproved: false },
      { id: "two", isApproved: false },
      { id: "live", isApproved: true },
    ])
    const before = await comments.find().sort({ id: 1 }).toArray()
    const option = "--only=comments.isApproved"
    expect(runSetup(db.databaseName, [option]).status).toBe(0)
    const result = runSetup(db.databaseName, ["--check", option])
    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(/isApproved_1.*Compatible index is present/)
    expect(await comments.find().sort({ id: 1 }).toArray()).toEqual(before)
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

    const result = runSetup(db.databaseName, ["--only=comments.parentId"])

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

      const result = runSetup(db.databaseName, ["--only=comments.parentId"])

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
    expect(result.stdout).toBe("")
    expect(result.stderr).toMatch(/Could not connect to MongoDB/)
    const output = result.stdout + result.stderr
    expect(output).not.toContain(connection.href)
    expect(output).not.toContain(connection.password)
  })
})

describe("Database setup connectivity probe", () => {
  const fixtureUri = (port: number) =>
    `mongodb://127.0.0.1:${port}/?directConnection=true`
  let client: MongoClient
  let db: Db

  beforeAll(() => {
    client = new MongoClient(global.__MONGO_URI__)
    db = client.db(`${global.__MONGO_DB_NAME__}-setup-connectivity`)
  })

  afterEach(async () => {
    await db.dropDatabase()
  })

  afterAll(async () => {
    await client.close()
  })

  test("bounds the whole attempt after a slow handshake and a stalled ping", async () => {
    const pings: { sentAt: number; closedAt?: number }[] = []
    const openedConnections: number[] = []
    const commands: string[] = []
    const proxy = await proxyMongoCommands(
      global.__MONGO_URI__,
      (name, socket) => {
        commands.push(name)
        if (name !== "ping") return
        const ping: (typeof pings)[number] = { sentAt: performance.now() }
        pings.push(ping)
        socket.once("close", () => {
          ping.closedAt = performance.now()
        })
        return false
      },
      {
        handshakeDelayMs: 800,
        onConnection: () => openedConnections.push(performance.now()),
      }
    )
    const privateLabel = "fixture-stalled-client"
    const uri = `${fixtureUri(proxy.port)}&appName=${privateLabel}`
    const startedAt = performance.now()
    try {
      const result = await runSetupOverTcp(db.databaseName, uri)
      expect(result.status).toBe(1)
      expect(result.stdout).toBe("")
      expect(result.stderr).toMatch(/Could not connect to MongoDB/)
      expect(result.stderr).toMatch(/Builds scope/)
      expect(result.stderr).toMatch(/Atlas credentials/)
      expect(result.stderr).toMatch(/network access/)
      expect(result.stderr).not.toContain(privateLabel)
      expect(result.stderr).not.toContain(uri)
      expect(result.stderr).not.toMatch(/MongoServerSelectionError|\n\s+at /)
      expect(pings).toHaveLength(3)
      for (const [index, { sentAt, closedAt }] of pings.entries()) {
        expect(closedAt).toBeDefined()
        // The slow handshakes have already used part of the five-second budget.
        const duration = Number(closedAt) - sentAt
        expect(duration).toBeGreaterThan(1_500)
        expect(duration).toBeLessThan(4_000)
        if (index < pings.length - 1) {
          const nextOpen = openedConnections.find(openedAt => openedAt > sentAt)
          expect(nextOpen).toBeGreaterThan(Number(closedAt))
        }
      }
      const elapsed = performance.now() - startedAt
      expect(elapsed).toBeGreaterThan(15_500)
      expect(elapsed).toBeLessThan(20_000)
      expect(commands).not.toContain("listCollections")
      expect(commands).not.toContain("createIndexes")
      expect(await db.listCollections().toArray()).toEqual([])
    } finally {
      await proxy.close()
    }
  }, 24_000)

  test("retries a transient server error before inspecting indexes", async () => {
    const commands: string[] = []
    const proxy = await proxyMongoCommands(
      global.__MONGO_URI__,
      (name, socket, request) => {
        commands.push(name)
        if (
          name === "ping" &&
          commands.filter(name => name === "ping").length === 1
        ) {
          failMongoCommand(socket, request, 189)
          return false
        }
      }
    )
    try {
      const result = await runSetupOverTcp(
        db.databaseName,
        fixtureUri(proxy.port)
      )
      const relevant = commands.filter(name =>
        ["ping", "listCollections"].includes(name)
      )
      expect(result.status).toBe(0)
      expect(relevant.slice(0, 3)).toEqual(["ping", "ping", "listCollections"])
      expect(result.stdout).toMatch(/id_unique.*Verified present/)
      expect(result.stdout + result.stderr).not.toContain(
        "fixture-driver-error"
      )
    } finally {
      await proxy.close()
    }
  }, 12_000)

  test("stops on a definitive ping failure without attempting index work", async () => {
    const commands: string[] = []
    const proxy = await proxyMongoCommands(
      global.__MONGO_URI__,
      (name, socket, request) => {
        commands.push(name)
        if (name === "ping") {
          failMongoCommand(socket, request, 18)
          return false
        }
      }
    )
    try {
      const result = await runSetupOverTcp(
        db.databaseName,
        fixtureUri(proxy.port)
      )
      expect(result.status).toBe(1)
      expect(result.stdout).toBe("")
      expect(result.stderr).toMatch(/Could not connect to MongoDB/)
      expect(result.stderr).not.toContain("fixture-driver-error")
      expect(
        commands.filter(
          name => !["endSessions", "hello", "ismaster"].includes(name)
        )
      ).toEqual(["ping"])
      expect(await db.listCollections().toArray()).toEqual([])
    } finally {
      await proxy.close()
    }
  }, 12_000)

  test("lets legitimate index builds finish beyond the probe deadline", async () => {
    let delayApplied = false
    const proxy = await proxyMongoCommands(global.__MONGO_URI__, async name => {
      if (name === "createIndexes" && !delayApplied) {
        delayApplied = true
        await sleep(5_250)
      }
    })
    try {
      const result = await runSetupOverTcp(
        db.databaseName,
        fixtureUri(proxy.port)
      )
      expect(delayApplied).toBe(true)
      expect(result.status).toBe(0)
      expect(result.stdout).toMatch(/parentId_1.*Verified present/)
      expect(await db.collection("comments").indexes()).toMatchObject([
        { key: { _id: 1 } },
        { key: { parentId: 1 } },
        { key: { id: 1 }, unique: true },
        { key: { discussionId: 1 }, unique: true },
        { key: { isApproved: 1 } },
      ])
    } finally {
      await proxy.close()
    }
  }, 12_000)
})

describe("Comment ID index setup", () => {
  const selection = "--only=comments.id"
  let client: MongoClient
  let db: Db

  beforeAll(() => {
    client = new MongoClient(global.__MONGO_URI__)
    db = client.db(`${global.__MONGO_DB_NAME__}-setup-comment-id`)
  })

  afterEach(async () => {
    await db.dropDatabase()
  })

  afterAll(async () => {
    await client.close()
  })

  test("establishes and reuses only the selected ID index on an empty database", async () => {
    const check = runSetup(db.databaseName, ["--check", selection])
    expect(check.status).toBe(1)
    expect(check.stdout).toMatch(/comments\.id.*missing/)
    expect(await db.listCollections().toArray()).toEqual([])

    const first = runSetup(db.databaseName, [selection])
    const repeated = runSetup(db.databaseName, [selection])
    const verified = runSetup(db.databaseName, ["--check", selection])
    expect(first.status).toBe(0)
    expect(first.stdout).toMatch(/id_1.*Verified present/)
    for (const result of [repeated, verified]) {
      expect(result.status).toBe(0)
      expect(result.stdout).toMatch(/id_1.*Compatible index is present/)
    }
    expect(await db.collection("comments").indexes()).toMatchObject([
      { name: "_id_", key: { _id: 1 } },
      { name: "id_1", key: { id: 1 }, unique: true },
    ])
  })

  test("enforces exact uniqueness independently of the collection default and the other field", async () => {
    const comments = await db.createCollection("comments", {
      collation: { locale: "en", strength: 2 },
    })
    const records = [
      { id: "topic", discussionId: "/Path" },
      { id: "Topic", discussionId: "/path" },
      { id: "other", discussionId: "topic" },
      { id: "comment", parentId: "topic" },
      { id: "reply", parentId: "comment" },
    ]
    await comments.insertMany(records)
    await comments.createIndex(
      { id: 1 },
      {
        name: "custom_comment_id",
        unique: true,
        collation: { locale: "simple" },
      }
    )

    const result = await runSetupOverTcp(db.databaseName, global.__MONGO_URI__)
    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(
      /custom_comment_id.*Compatible index is present/
    )
    expect(runSetup(db.databaseName, ["--check"]).status).toBe(0)
    await expect(
      comments.insertOne({ id: "reply", discussionId: "different" })
    ).rejects.toMatchObject({ code: 11000, keyPattern: { id: 1 } })
    await expect(
      comments.insertOne({ id: "different", discussionId: "/Path" })
    ).rejects.toMatchObject({ code: 11000, keyPattern: { discussionId: 1 } })
    expect(await comments.find().toArray()).toEqual(records)
  })

  test.each<[string, string, CreateIndexesOptions]>([
    ["the current non-unique ID index", "id", { name: "id_1" }],
    [
      "a case-insensitive ID index",
      "id",
      { unique: true, collation: { locale: "en", strength: 2 } },
    ],
    ["an unfiltered discussion index", "discussionId", { unique: true }],
    [
      "a different partial filter",
      "discussionId",
      {
        unique: true,
        partialFilterExpression: { discussionId: { $type: "string" } },
      },
    ],
  ])(
    "reports %s without modifying the collection",
    async (_, field, options) => {
      const comments = db.collection("comments")
      await comments.insertOne({ id: "topic", discussionId: "topic" })
      await comments.createIndex({ [field]: 1 }, options)
      const documents = await comments.find().toArray()
      const indexes = await comments.indexes()

      const result = await runSetupOverTcp(
        db.databaseName,
        global.__MONGO_URI__
      )
      expect(result.status).toBe(1)
      expect(result.stdout).toContain(
        `comments.${field} ("${field}_1") — conflict`
      )
      expect(await comments.indexes()).toEqual(indexes)
      expect(await comments.find().toArray()).toEqual(documents)
    }
  )

  test.each([
    ["missing public ID", {}],
    ["invalid public ID", { discussionId: "/private-id?x" }],
    ["array public ID", { discussionId: ["private-id"] }],
    ["child with public ID", { parentId: "topic", discussionId: "private-id" }],
    ["invalid parent ID", { parentId: null }],
  ])("blocks %s even with a ready index", async (_, malformed) => {
    const comments = db.collection("comments")
    await comments.createIndex(
      { discussionId: 1 },
      {
        unique: true,
        partialFilterExpression: { discussionId: { $exists: true } },
      }
    )
    await comments.insertMany([
      { id: "topic", discussionId: "topic" },
      { id: "other", ...malformed },
    ])
    const documents = await comments.find().toArray()
    const indexes = await comments.indexes()

    const result = await runSetupOverTcp(db.databaseName, global.__MONGO_URI__)
    expect(result.status).toBe(1)
    expect(result.stdout).toMatch(
      /comments\.discussionId.*conflict.*valid discussionId/
    )
    expect(result.stdout + result.stderr).not.toContain("private-id")
    expect(await comments.indexes()).toEqual(indexes)
    expect(await comments.find().toArray()).toEqual(documents)
  })

  test.each([
    ["missing", {}],
    ["empty", { id: "" }],
    ["numeric", { id: 42 }],
    ["null", { id: null }],
    ["array of strings", { id: ["private-array-id"] }],
    ["mixed array", { id: ["private-array-id", 42] }],
  ])("blocks check and apply when the ID is %s", async (_, malformed) => {
    const comments = db.collection("comments")
    await comments.insertMany([
      { id: "valid-topic" },
      { parentId: "valid-topic", ...malformed },
    ])
    await comments.createIndex({ text: 1 }, { name: "existing_text_index" })
    const documents = await comments.find().toArray()
    const indexes = await comments.indexes()

    const check = runSetup(db.databaseName, ["--check", selection])
    const apply = runSetup(db.databaseName, [selection])

    for (const result of [check, apply]) {
      expect(result.status).toBe(1)
      expect(result.stdout).toMatch(
        /comments\.id.*conflict.*missing, empty or non-string ID/
      )
      expect(result.stdout + result.stderr).not.toContain("private-array-id")
    }
    expect(await comments.indexes()).toEqual(indexes)
    expect(await comments.find().toArray()).toEqual(documents)
  })

  test.each(["id", "discussionId"])(
    "blocks the entire selection on duplicate %s values",
    async field => {
      const comments = db.collection("comments")
      const id = "private-duplicate-id"
      await comments.insertMany([
        { id, discussionId: id },
        field === "id"
          ? {
              id,
              parentId: "other-topic",
              text: null,
              dateDeleted: new Date("2026-01-01"),
            }
          : { id: "different", discussionId: id },
      ])
      await comments.createIndex({ text: 1 }, { name: "existing_text_index" })
      const documents = await comments.find().toArray()
      const indexes = await comments.indexes()

      const check = runSetup(db.databaseName, [
        "--check",
        `--only=comments.${field}`,
      ])
      const applyAll = runSetup(db.databaseName)
      for (const result of [check, applyAll]) {
        expect(result.status).toBe(1)
        expect(result.stdout).toContain(
          `comments.${field} — conflict. Duplicate ${field} values`
        )
        expect(result.stdout + result.stderr).not.toContain(id)
      }
      expect(applyAll.stdout).toMatch(/comments\.parentId.*missing/)
      expect(await comments.indexes()).toEqual(indexes)
      expect(await comments.find().toArray()).toEqual(documents)
    }
  )
})

describe("User ID index setup", () => {
  const selection = "--only=users.id"
  let client: MongoClient
  let db: Db

  beforeAll(() => {
    client = new MongoClient(global.__MONGO_URI__)
    db = client.db(`${global.__MONGO_DB_NAME__}-setup-user-id`)
  })

  afterEach(async () => {
    await db.dropDatabase()
  })

  afterAll(async () => {
    await client.close()
  })

  test("establishes and reuses only the selected index on an empty database", async () => {
    const check = runSetup(db.databaseName, ["--check", selection])
    expect(check.status).toBe(1)
    expect(check.stdout).toMatch(/users\.id.*missing/)
    expect(await db.listCollections().toArray()).toEqual([])

    const created = runSetup(db.databaseName, [selection])
    expect(created.status).toBe(0)
    expect(created.stdout).toMatch(/id_unique.*Verified present/)

    const users = db.collection("users")
    const indexes = await users.indexes()
    expect(indexes).toMatchObject([
      { name: "_id_", key: { _id: 1 } },
      { name: "id_unique", key: { id: 1 }, unique: true },
    ])
    expect((await db.listCollections().toArray()).map(x => x.name)).toEqual([
      "users",
    ])

    for (const args of [[selection], ["--check", selection]]) {
      const reused = runSetup(db.databaseName, args)
      expect(reused.status).toBe(0)
      expect(reused.stdout).toMatch(/id_unique.*Compatible index is present/)
    }
    expect(await users.indexes()).toEqual(indexes)
  })

  test("reuses a custom unique name with the collection's default collation", async () => {
    const users = await db.createCollection("users", {
      collation: {
        locale: "en",
        strength: 1,
        alternate: "shifted",
        maxVariable: "punct",
      },
    })
    // This nonempty legacy ID compares equal to an empty string in this collation.
    await users.insertOne({ id: "!" })
    expect(await users.countDocuments({ id: "" })).toBe(1)
    await users.createIndex({ id: 1 }, { name: "custom_user_id", unique: true })
    const indexes = await users.indexes()

    const reused = runSetup(db.databaseName, [selection])

    expect(reused.status).toBe(0)
    expect(reused.stdout).toMatch(/custom_user_id.*Compatible index is present/)
    expect(await users.indexes()).toEqual(indexes)
  })

  test("adds the unique index beside a legacy index with the same collation", async () => {
    const users = await db.createCollection("users", {
      collation: { locale: "en", strength: 2 },
    })
    await users.insertOne({ id: "existing-account" })
    await users.createIndex({ id: 1 }, { name: "legacy_user_id" })
    const original = await users.indexes()

    const result = runSetup(db.databaseName, [selection])

    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(/id_unique.*Verified present/)
    expect(await users.indexes()).toEqual([
      ...original,
      expect.objectContaining({
        name: "id_unique",
        key: { id: 1 },
        unique: true,
        collation: original[1].collation,
      }),
    ])
  })

  test.each<[string, string, IndexSpecification]>([
    ["the required name", "id_unique", { email: 1 }],
    ["a leading compound key", "compound_id", { id: 1, email: 1 }],
  ])("blocks a build when another definition uses %s", async (_, name, key) => {
    const users = db.collection("users")
    await users.insertOne({ id: "existing-account" })
    await users.createIndex({ id: 1 }, { name: "legacy_user_id" })
    await users.createIndex(key, { name })
    const documents = await users.find().toArray()
    const indexes = await users.indexes()

    const result = runSetup(db.databaseName, [selection])

    expect(result.status).toBe(1)
    expect(result.stdout).toContain(`users.id ("${name}") — conflict`)
    expect(await users.indexes()).toEqual(indexes)
    expect(await users.find().toArray()).toEqual(documents)
  })

  test("reports all malformed IDs and blocks other selected builds", async () => {
    const users = db.collection("users")
    const privateId = "private-reservation-array"
    await users.insertMany([
      { id: "valid-account" },
      { email: "fixture@example.com" },
      { id: "" },
      { id: 42 },
      { id: null },
      { id: [privateId], dateDeleted: new Date("2026-01-01") },
    ])
    await users.createIndex({ email: 1 }, { name: "existing_email" })
    const documents = await users.find().toArray()
    const indexes = await users.indexes()

    const check = runSetup(db.databaseName, ["--check", selection])
    const applyAll = runSetup(db.databaseName)

    for (const result of [check, applyAll]) {
      expect(result.status).toBe(1)
      expect(result.stdout).toMatch(/users\.id.*conflict.*affect 5 of/)
      expect(result.stdout + result.stderr).not.toContain(privateId)
      expect(result.stdout + result.stderr).not.toContain("fixture@example.com")
    }
    expect(await db.listCollections({ name: "comments" }).toArray()).toEqual([])
    expect(await users.indexes()).toEqual(indexes)
    expect(await users.find().toArray()).toEqual(documents)
  })

  test("reports an array-valued reservation with a ready unique index", async () => {
    const users = db.collection("users")
    const privateId = "private-indexed-reservation"
    await users.createIndex({ id: 1 }, { name: "custom_user_id", unique: true })
    await users.insertOne({
      id: [privateId],
      dateDeleted: new Date("2026-01-01"),
    })
    const documents = await users.find().toArray()
    const indexes = await users.indexes()

    for (const args of [["--check", selection], [selection]]) {
      const result = runSetup(db.databaseName, args)
      expect(result.status).toBe(1)
      expect(result.stdout).toMatch(/custom_user_id.*conflict.*affect 1 of/)
      expect(result.stdout + result.stderr).not.toContain(privateId)
    }
    expect(await users.indexes()).toEqual(indexes)
    expect(await users.find().toArray()).toEqual(documents)
  })

  test("counts duplicate groups using the inherited collation", async () => {
    const users = await db.createCollection("users", {
      collation: { locale: "en", strength: 2 },
    })
    const firstId = "private-case-sensitive-id"
    const otherId = "private-second-group"
    await users.insertMany([
      { id: firstId },
      { id: firstId.toUpperCase(), dateDeleted: new Date("2026-01-01") },
      { id: otherId },
      { id: otherId },
      { id: "valid-account" },
    ])
    await users.createIndex({ id: 1 }, { name: "legacy_user_id" })
    const documents = await users.find().toArray()
    const indexes = await users.indexes()

    const check = runSetup(db.databaseName, ["--check", selection])
    const applyAll = runSetup(db.databaseName)

    for (const result of [check, applyAll]) {
      expect(result.status).toBe(1)
      expect(result.stdout).toMatch(
        /users\.id.*conflict.*group count under the collection's default collation is 2/
      )
      for (const id of [firstId, firstId.toUpperCase(), otherId]) {
        expect(result.stdout + result.stderr).not.toContain(id)
      }
    }
    expect(await db.listCollections({ name: "comments" }).toArray()).toEqual([])
    expect(await users.indexes()).toEqual(indexes)
    expect(await users.find().toArray()).toEqual(documents)
  })
})

describe("Database setup recovery with synthetic requirements", () => {
  // Load the native ESM CLI and its MongoDB driver outside Jest's TypeScript transform.
  const nativeRequire = process
    .getBuiltinModule("module")!
    .createRequire(resolve(projectRoot, "package.json"))
  const {
    MongoClient: SetupMongoClient,
    MongoNetworkError,
    MongoServerError,
  } = nativeRequire("mongodb") as typeof import("mongodb")
  const { applyRequiredIndexes, inspectRequiredIndexes } = nativeRequire(
    resolve(projectRoot, "scripts/setup-database.ts")
  ) as typeof import("../../../scripts/setup-database")

  const requirements = ["lookup", "rank", "label"].map(field => ({
    collection: "synthetic",
    field,
    name: `${field}_1`,
    unique: false,
  }))
  let client: MongoClient
  let db: Db

  beforeAll(() => {
    client = new SetupMongoClient(global.__MONGO_URI__)
    db = client.db(`${global.__MONGO_DB_NAME__}-setup-recovery`)
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    await db.dropDatabase()
  })

  afterAll(async () => {
    await client.close()
  })

  const seed = async () => {
    const collection = db.collection("synthetic")
    await collection.insertOne({ lookup: "value", rank: 1, label: "record" })
    await collection.createIndex({ legacy: 1 }, { name: "legacy" })
    return collection
  }

  test("preflights the entire selection before building any index", async () => {
    const collection = await seed()
    await collection.createIndex({ legacy: -1 }, { name: "label_1" })
    const indexes = await collection.indexes()
    const documents = await collection.find().toArray()

    const results = await applyRequiredIndexes(db, requirements)

    expect(results.map(index => index.status)).toEqual([
      "missing",
      "missing",
      "conflict",
    ])
    expect(results[2].name).toBe("label_1")
    expect(await collection.indexes()).toEqual(indexes)
    expect(await collection.find().toArray()).toEqual(documents)
  })

  test("reports partial results and resumes with only the missing indexes", async () => {
    const collection = await seed()
    const documents = await collection.find().toArray()
    const createIndex = collection.createIndex.bind(collection)
    jest.spyOn(db, "collection").mockReturnValue(collection)
    const builds = jest
      .spyOn(collection, "createIndex")
      .mockImplementationOnce(createIndex)
      .mockRejectedValueOnce(new MongoNetworkError("private-build-detail"))

    const partial = await applyRequiredIndexes(db, requirements)

    expect(partial.map(index => index.status)).toEqual([
      "compatible",
      "missing",
      "missing",
    ])
    expect(partial[1].detail).toContain("Run --check before retrying setup")
    expect(JSON.stringify(partial)).not.toContain("private-build-detail")
    expect((await collection.indexes()).map(index => index.name)).toEqual([
      "_id_",
      "legacy",
      "lookup_1",
    ])

    const resumed = await applyRequiredIndexes(db, requirements)

    expect(resumed.map(index => index.status)).toEqual([
      "compatible",
      "compatible",
      "compatible",
    ])
    expect(resumed[0].detail).toContain("Compatible index is present")
    expect(builds.mock.calls.map(([key]) => key)).toEqual([
      { lookup: 1 },
      { rank: 1 },
      { rank: 1 },
      { label: 1 },
    ])
    expect((await collection.indexes()).map(index => index.name)).toEqual([
      "_id_",
      "legacy",
      "lookup_1",
      "rank_1",
      "label_1",
    ])
    expect(await collection.find().toArray()).toEqual(documents)
  })

  test.each(["a concurrent build", "a lost acknowledgement"])(
    "verifies an index after %s without claiming creation",
    async scenario => {
      const collection = await seed()
      const documents = await collection.find().toArray()
      const anotherInvocation = client
        .db(db.databaseName)
        .collection("synthetic")
      const createIndex = collection.createIndex.bind(collection)
      jest.spyOn(db, "collection").mockReturnValue(collection)
      jest
        .spyOn(collection, "createIndex")
        .mockImplementationOnce(async (key, options) => {
          if (scenario === "a concurrent build") {
            await anotherInvocation.createIndex(key, {
              ...options,
              name: "other_lookup",
            })
            throw new MongoServerError({ code: 85, errmsg: "concurrent index" })
          }
          await createIndex(key, options)
          throw new MongoNetworkError("acknowledgement lost")
        })

      const [result] = await applyRequiredIndexes(db, requirements.slice(0, 1))

      expect(result.status).toBe("compatible")
      expect(result.name).toBe(
        scenario === "a concurrent build" ? "other_lookup" : "lookup_1"
      )
      expect(result.detail).toContain("Verified present")
      expect(result.detail).toContain("Creation is unattributed")
      expect(await collection.find().toArray()).toEqual(documents)
    }
  )

  test("reports unknown state when a listed index cannot be verified", async () => {
    const collection = await seed()
    const documents = await collection.find().toArray()
    const createIndex = collection.createIndex.bind(collection)
    jest.spyOn(db, "collection").mockReturnValue(collection)
    const builds = jest
      .spyOn(collection, "createIndex")
      .mockImplementationOnce(async (key, options) => {
        const name = await createIndex(key, options)
        jest.spyOn(collection, "find").mockImplementationOnce(() => {
          throw new MongoNetworkError("private-verification-detail")
        })
        return name
      })

    const [unknown, pending] = await applyRequiredIndexes(
      db,
      requirements.slice(0, 2)
    )

    expect(unknown).toMatchObject({ status: "unknown", name: "lookup_1" })
    expect(unknown.detail).toContain("readiness is unverified")
    expect(unknown.detail).not.toContain("private-verification-detail")
    expect(unknown.detail).not.toContain("Verified present")
    expect(pending.status).toBe("missing")
    expect(builds).toHaveBeenCalledTimes(1)
    expect((await collection.indexes()).map(index => index.name)).toEqual([
      "_id_",
      "legacy",
      "lookup_1",
    ])
    expect(await collection.find().toArray()).toEqual(documents)
  })

  test.each([
    ["unsupported coexistence", 85, /MongoDB rejected.*code 85/],
    [
      "a late duplicate key",
      11000,
      /Duplicate keys prevented the unique user ID build/,
    ],
  ] as const)(
    "preserves user records and the legacy index after %s",
    async (_, code, diagnostic) => {
      const users = db.collection("users")
      await users.insertOne({ id: "existing-account" })
      await users.createIndex({ id: 1 }, { name: "legacy_user_id" })
      const indexes = await users.indexes()
      const documents = await users.find().toArray()
      const selection = [
        { collection: "users", field: "id", name: "id_unique", unique: true },
      ]
      jest.spyOn(db, "collection").mockReturnValue(users)
      const builds = jest.spyOn(users, "createIndex").mockRejectedValueOnce(
        new MongoServerError({
          code,
          errmsg: "private-server-build-detail",
        })
      )

      const [rejected] = await applyRequiredIndexes(db, selection)

      expect(builds).toHaveBeenCalledTimes(1)
      expect(rejected.status).toBe("missing")
      expect(rejected.detail).toMatch(diagnostic)
      expect(rejected.detail).toContain("Run --check before retrying setup")
      expect(rejected.detail).not.toContain("private-server-build-detail")
      expect(await users.indexes()).toEqual(indexes)
      expect(await users.find().toArray()).toEqual(documents)

      const [checked] = await inspectRequiredIndexes(db, selection)
      expect(checked.status).toBe("missing")
      expect(builds).toHaveBeenCalledTimes(1)

      const [retried] = await applyRequiredIndexes(db, selection)
      expect(retried).toMatchObject({ status: "compatible", name: "id_unique" })
      expect(await users.indexes()).toEqual([
        ...indexes,
        expect.objectContaining({ name: "id_unique", unique: true }),
      ])
      expect(await users.find().toArray()).toEqual(documents)
    }
  )
})
