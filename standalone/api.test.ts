import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { request } from "node:http"
import { createServer } from "node:net"
import { text } from "node:stream/consumers"
import { test } from "node:test"
import { setTimeout as pause } from "node:timers/promises"
import { MongoClient } from "mongodb"
import { MongoMemoryServer } from "mongodb-memory-server"

const host = "comments.example.org:8443"
const origin = "https://" + host
const publisher = "https://publisher.example.org"
const trusted = ["Origin", publisher]
const other = ["Origin", "https://elsewhere.test"]

const settings = (mongo: MongoMemoryServer) => ({
  HOST: "127.0.0.1",
  PUBLIC_URL: origin,
  ALLOW_ORIGIN: [
    publisher,
    "https://*.preview.example.org",
    "https://*--review.pages.example.org",
  ].join(","),
  DB_CONNECTION_STRING: mongo.getUri(),
  JWT_SECRET: randomBytes(32).toString("hex"),
  SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
  SIMPLE_COMMENT_MODERATOR_PASSWORD: randomBytes(20).toString("hex"),
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner@example.com",
})

test("startup reports the index conflict that blocks earlier missing indexes", async t => {
  const mongo = await MongoMemoryServer.create({ binary: { version: "8.2.1" } })
  t.after(() => mongo.stop())
  const client = new MongoClient(mongo.getUri())
  t.after(() => client.close())
  const comments = client.db("simple-comment").collection("comments")
  const privateName = randomBytes(16).toString("hex")
  await comments.createIndex({ id: 1 }, { name: privateName })

  const result = spawnSync(process.execPath, ["standalone/build/server.cjs"], {
    env: settings(mongo),
    timeout: 20000,
    encoding: "utf8",
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /comments\.id — conflict\. An existing index/)
  assert(!result.stderr.includes(privateName))
  assert.equal(await comments.indexExists("parentId_1"), false)
})

// Use the compiled app and real database. Bypass the browser fixture's HTTPS
// proxy so the HTTP parser receives duplicate fields exactly as sent.
test("compiled server preserves the API and session contracts", async t => {
  const reservation = createServer().listen(0, "127.0.0.1")
  await once(reservation, "listening")
  const address = reservation.address()
  assert(address && typeof address !== "string")
  const { port } = address
  await new Promise<void>(resolve => reservation.close(() => resolve()))
  const mongo = await MongoMemoryServer.create({ binary: { version: "8.2.1" } })
  const app = spawn(process.execPath, ["standalone/build/server.cjs"], {
    env: { ...settings(mongo), PORT: String(port) },
    stdio: "inherit",
  })
  const exited = once(app, "exit")
  t.after(async () => {
    app.kill("SIGTERM")
    const kill = setTimeout(() => app.kill("SIGKILL"), 5000)
    try {
      await exited
    } finally {
      clearTimeout(kill)
      await mongo.stop()
    }
  })
  const deadline = Date.now() + 20000
  while (true) {
    assert(
      app.exitCode === null && !app.signalCode && Date.now() < deadline,
      "Build the standalone app and check its startup logs"
    )
    const ready = await fetch(`http://127.0.0.1:${port}/readyz`, {
      signal: AbortSignal.timeout(1000),
    }).catch(() => undefined)
    await ready?.body?.cancel()
    if (ready?.ok) break
    await pause(100)
  }

  const call = async (
    method: string,
    route: string,
    expected: number,
    headers: string[] = [],
    body?: string
  ) => {
    const req = request({
      host: "127.0.0.1",
      port,
      method,
      path: "/.netlify/functions/" + route,
      headers: ["Host", host, ...headers],
      signal: AbortSignal.timeout(5000),
    })
    const response = once(req, "response")
    req.end(body)
    const [res] = await response
    const content = await text(res)
    assert.equal(res.statusCode, expected, method + " " + route)
    assert.equal(res.headers.vary, "Origin")
    assert.match(res.headers["cache-control"], /no-store/)
    return { headers: res.headers, content }
  }

  for (const route of ["auth", "gauth", "verify", "topic", "comment", "user"]) {
    const allowed = await call("OPTIONS", route, 200, trusted)
    assert.equal(allowed.headers["access-control-allow-origin"], publisher)
    assert.equal(allowed.headers["access-control-allow-credentials"], "true")
    const denied = await call("OPTIONS", route, 200, other)
    assert.equal(denied.headers["access-control-allow-origin"], undefined)
    assert.equal(denied.headers["access-control-allow-credentials"], undefined)
  }
  for (const [site, allowed] of [
    ["https://pr-42.preview.example.org", true],
    ["https://pr-42--review.pages.example.org", true],
    ["https://nested.pr-42.preview.example.org", false],
    ["https://pr-42.pages.example.org", false],
  ] as const) {
    const { headers } = await call("OPTIONS", "topic", 200, ["Origin", site])
    assert.equal(
      headers["access-control-allow-origin"],
      allowed ? site : undefined
    )
    assert.equal(
      headers["access-control-allow-credentials"],
      allowed ? "true" : undefined
    )
  }
  const missing = await call("POST", "auth", 401, trusted)
  assert.match(missing.headers["www-authenticate"], /^Basic /)
  for (const fields of [
    [...trusted, ...other],
    ["Referer", origin + "/", "Referer", origin + "/"],
    ["Sec-Fetch-Site", "same-origin", "Sec-Fetch-Site", "cross-site"],
    [
      ...other,
      "X-Forwarded-Host",
      "elsewhere.test",
      "X-Forwarded-Proto",
      "https",
    ],
  ]) {
    const denied = await call("DELETE", "auth", 403, fields)
    assert.equal(denied.headers["set-cookie"], undefined)
  }
  for (const fields of [trusted, ["Origin", origin]]) {
    const logout = await call("DELETE", "auth", 202, [
      ...fields,
      "X-Forwarded-Proto",
      "http",
    ])
    assert.match(
      logout.headers["set-cookie"][0],
      /SameSite=Strict; Secure; HttpOnly; Expires=/
    )
  }

  const guest = await call(
    "POST",
    "gauth?token=true",
    200,
    [],
    "name=Guest&email=guest%40example.com"
  )
  assert.equal(guest.headers["set-cookie"], undefined)
  const bearer = ["Authorization", "Bearer " + guest.content]
  const session = await call("GET", "verify", 200, bearer)
  assert.match(JSON.parse(session.content).user, /^guest-/)
  const cookie = ["Cookie", "simple_comment_token=" + guest.content]
  await call("GET", "verify", 401, [...bearer, ...cookie, ...cookie])
  await call("POST", "comment/parent", 403, [...other, ...cookie], "blocked")

  const discussionId = "/blog/Spring%20Festival/"
  const encoded = encodeURIComponent(discussionId)
  const body = "discussionId=" + encoded
  await call("POST", "topic", 403, other, body)
  await call("POST", "topic", 201, trusted, body)
  const topic = await call("GET", "topic/" + encoded, 200, trusted)
  assert.equal(JSON.parse(topic.content).discussionId, discussionId)
  await call("GET", "topic/%ZZ", 400, trusted)
  await call("GET", "topic?view=summary&view=summary", 400, trusted)
  await call("GET", "comment?held=all&held=manual", 400, trusted)
})
