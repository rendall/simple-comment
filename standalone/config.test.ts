import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { test } from "node:test"
import { parseEnv } from "node:util"

test("the installer persists distinct credentials privately and refuses to replace them", t => {
  const cwd = mkdtempSync(join(tmpdir(), "sc-init-"))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  copyFileSync(".env.example", join(cwd, ".env.example"))
  const init = () => spawnSync("sh", [resolve("standalone/init.sh")], { cwd })
  const created = init()
  assert.equal(created.status, 0)
  const file = join(cwd, ".env")
  const original = readFileSync(file, "utf8")
  const {
    JWT_SECRET,
    SIMPLE_COMMENT_MODERATOR_PASSWORD,
    DB_CONNECTION_STRING,
  } = parseEnv(original)
  const privateDir = join(cwd, ".simple-comment")
  const mongo = join(privateDir, "mongo.env")
  const { MONGO_APP_PASSWORD, MONGO_INITDB_ROOT_PASSWORD } = parseEnv(
    readFileSync(mongo, "utf8")
  )
  for (const path of [file, privateDir, mongo])
    assert.equal(statSync(path).mode & 0o077, 0)
  const secrets = [
    JWT_SECRET,
    SIMPLE_COMMENT_MODERATOR_PASSWORD,
    MONGO_APP_PASSWORD,
    MONGO_INITDB_ROOT_PASSWORD,
  ]
  assert.equal(new Set(secrets).size, secrets.length)
  assert(DB_CONNECTION_STRING && MONGO_INITDB_ROOT_PASSWORD)
  assert.equal(new URL(DB_CONNECTION_STRING).password, MONGO_APP_PASSWORD)
  assert(!original.includes(MONGO_INITDB_ROOT_PASSWORD))
  for (const secret of secrets) {
    assert(secret)
    assert.match(secret, /^[a-f0-9]{64}$/)
    assert(!created.stdout.includes(secret))
  }
  assert.notEqual(init().status, 0)
  assert.equal(readFileSync(file, "utf8"), original)
})

test("bad settings and unreadable private terms fail before database access without disclosing values", t => {
  const cwd = mkdtempSync(join(tmpdir(), "sc-start-"))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const privateValue = randomBytes(24).toString("hex")
  const terms = join(cwd, "bad.txt")
  writeFileSync(terms, privateValue + "\0")
  const defaults = {
    PUBLIC_URL: "https://comments.example.org",
    DB_CONNECTION_STRING: "mongodb://user:" + privateValue + "@127.0.0.1:1",
    JWT_SECRET: randomBytes(32).toString("hex"),
    SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
    SIMPLE_COMMENT_MODERATOR_PASSWORD: privateValue,
    SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner@example.org",
  }
  for (const [name, value, diagnostic = name] of [
    ["PUBLIC_URL", "http://comments.example.org"],
    ["PUBLIC_URL", "https://comments.example.org/"],
    ["PUBLIC_URL", "https://" + privateValue + "@example.org"],
    ["HOST", "invalid"],
    ["PORT", "65536"],
    ["DATABASE_NAME", "admin"],
    ["DB_CONNECTION_STRING", privateValue],
    ["JWT_SECRET", privateValue],
    ["SIMPLE_COMMENT_MODERATOR_ID", "guest-ab123-ab345"],
    ["SIMPLE_COMMENT_MODERATOR_PASSWORD", "YOUR_NEW_OWNER_PASSWORD"],
    ["SIMPLE_COMMENT_MODERATOR_PASSWORD", privateValue + "é"],
    ["SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL", privateValue],
    ["PARTITIONED_COOKIES", "yes"],
    ["ALLOW_ORIGIN", "https://*.com"],
    ["ALLOW_ORIGIN", "https://*.*.example.org"],
    ["ALLOW_ORIGIN", "https://*--review.*.example.org"],
    ["ALLOW_ORIGIN", "https://blog.example.org/article"],
    ["TOPIC_CREATION_ALLOWED_PAGES", "!blocked"],
    ["RESEND_API_KEY", privateValue, "RESEND_FROM"],
    ["MODERATION_TERMS_FILE", terms],
    ["MODERATION_TERMS_FILE", join(cwd, "missing")],
  ]) {
    const run = spawnSync(process.execPath, ["standalone/build/server.cjs"], {
      env: { ...defaults, [name]: value },
      timeout: 5000,
      encoding: "utf8",
    })
    assert.equal(run.status, 1, name)
    const log = run.stdout + run.stderr
    assert(!log.includes(privateValue))
    assert(!log.includes("Connecting to MongoDB"))
    assert(log.includes(diagnostic), name)
  }
})
