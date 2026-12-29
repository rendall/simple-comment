import assert from "node:assert/strict"
import { once } from "node:events"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { request, type IncomingHttpHeaders } from "node:http"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test, type TestContext } from "node:test"
import { gunzipSync } from "node:zlib"
import { createServer } from "./http.ts"
import type { NetlifyRequest } from "../src/lib/backend-utilities"

const host = "comments.example.org:8443"
const api = "/.netlify/functions/"
const cookie =
  "__Host-simple_comment_partitioned_token=sample; Path=/; SameSite=None; Secure; Partitioned; HttpOnly"

const fixture = async (t: TestContext) => {
  const dist = mkdtempSync(join(tmpdir(), "comment-http-"))
  t.after(() => rmSync(dist, { recursive: true }))
  const files = [
    "index.html",
    "js/index.js",
    "js/simple-comment.js",
    "css/simple-comment-style.css",
    "img/simple-comment-logo.svg",
    "favicon.ico",
    "robots.txt",
    "font/IBMPlexSans-Regular.woff2",
    "assets/comment-markdown-aA0_-.js",
    ".env",
    "moderation-terms.txt",
    "js/simple-comment.js.map",
    "assets/private.js",
    "cypress/manual-load-host.html",
    "_headers",
  ]
  for (const file of files) {
    mkdirSync(join(dist, dirname(file)), { recursive: true })
    writeFileSync(join(dist, file), file)
  }
  const events: NetlifyRequest[] = []
  const handler = async (event: NetlifyRequest) => {
    events.push(event)
    if (event.httpMethod === "OPTIONS") return { statusCode: 204 }
    return {
      statusCode: 201,
      body: "ok",
      headers: {
        "Set-Cookie": cookie,
        "Content-Type": "text/plain",
        "Access-Control-Allow-Origin": "https://client.test",
        "Access-Control-Allow-Credentials": "true",
        Vary: "Origin",
      },
    }
  }
  const server = createServer({
    origin: "https://" + host,
    dist,
    handlers: {
      auth: handler,
      gauth: handler,
      topic: handler,
      comment: handler,
      user: handler,
      verify: async () => {
        throw new Error("Never expose database details")
      },
    },
    ready: async () => {
      throw new Error("Private health information")
    },
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())))
  const address = server.address()
  assert(address && typeof address !== "string")
  const send = (
    path: string,
    headers: string[] = [],
    method = "GET",
    body?: Buffer | string,
    authority = host
  ) =>
    new Promise<{ code: number; headers: IncomingHttpHeaders; body: Buffer }>(
      (resolve, reject) => {
        const req = request(
          {
            hostname: "127.0.0.1",
            port: address.port,
            path,
            method,
            headers: ["Host", authority, ...headers],
            agent: false,
          },
          res => {
            const chunks: Buffer[] = []
            res.on("data", chunk => chunks.push(chunk))
            res.on("error", reject)
            res.on("end", () =>
              resolve({
                code: res.statusCode!,
                headers: res.headers,
                body: Buffer.concat(chunks),
              })
            )
          }
        )
        req.on("error", reject)
        if (body) req.write(body)
        req.end()
      }
    )
  return { send, events }
}

test("keeps literal paths, repeated provenance, cookies and queries across the HTTP boundary", async t => {
  const { send, events } = await fixture(t)
  const path = api + "topic/%2Fblog%2FSpring%2520Festival"
  const target = path + "?q=hello+there&q=again%2B&__proto__=ok"
  const response = await send(target, [
    "X-Forwarded-Host",
    "elsewhere.example",
    "X-Forwarded-Proto",
    "http",
    "Forwarded",
    "host=elsewhere.example;proto=http",
    "Origin",
    "https://client.test",
    "oRigin",
    "https://other.test",
    "Referer",
    "https://client.test/a",
    "Referer",
    "https://client.test/b",
    "Sec-Fetch-Site",
    "same-origin",
    "Sec-Fetch-Site",
    "cross-site",
    "Cookie",
    "simple_comment_token=one",
    "Cookie",
    "simple_comment_token=two",
  ])
  const [event] = events
  assert.equal(event.path, path)
  assert.equal(event.rawUrl, "https://" + host + target)
  assert.equal(event.body, null)
  assert.equal(event.httpMethod, "GET")
  const fields = event.multiValueHeaders
  assert.deepEqual(fields.origin, ["https://client.test", "https://other.test"])
  assert.deepEqual(fields.referer, [
    "https://client.test/a",
    "https://client.test/b",
  ])
  assert.deepEqual(fields["sec-fetch-site"], ["same-origin", "cross-site"])
  assert.deepEqual(fields.cookie, [
    "simple_comment_token=one",
    "simple_comment_token=two",
  ])
  assert.deepEqual(event.multiValueQueryStringParameters?.q, [
    "hello there",
    "again+",
  ])
  assert.deepEqual(event.multiValueQueryStringParameters?.["__proto__"], ["ok"])
  assert.equal(event.queryStringParameters?.q, "again+")
  assert.equal(response.code, 201)
  assert.equal(response.body.toString(), "ok")
  assert.deepEqual(response.headers["set-cookie"], [cookie])
  assert.equal(
    response.headers["access-control-allow-origin"],
    "https://client.test"
  )
  assert.equal(response.headers["access-control-allow-credentials"], "true")
  assert.equal(response.headers.vary, "Origin")
  assert.equal(response.headers["cache-control"], "private, no-store")
})

test("preserves UTF-8 verbatim, handles preflight and refuses excessive or invalid bodies", async t => {
  const { send, events } = await fixture(t)
  const path = api + "comment/parent/approve"
  const text = "\uFEFF" + "雪".repeat(4999)
  assert.equal((await send(path, [], "POST", text)).code, 201)
  assert.equal(events[0].body, text)
  assert.equal(events[0].path, path)
  assert.equal(events[0].httpMethod, "POST")
  const preflight = await send(api + "auth", [], "OPTIONS")
  assert.equal(preflight.code, 204)
  assert.equal(preflight.body.length, 0)
  assert.equal(
    (await send(path, ["Content-Length", "65537"], "POST")).code,
    413
  )
  assert.equal((await send(path, [], "POST", "雪".repeat(22000))).code, 413)
  assert.equal((await send(path, [], "POST", Buffer.from([255]))).code, 400)
  assert.equal(
    (await send(path, ["Content-Encoding", "gzip"], "POST", "a")).code,
    415
  )
  assert.equal(events.length, 2)
})

test("fails closed on ambiguous headers, unexpected hosts and unsupported routes", async t => {
  const { send, events } = await fixture(t)
  const path = api + "auth"
  assert.equal((await send(path, ["Host", host])).code, 421)
  assert.equal(
    (
      await send(
        path,
        ["X-Forwarded-Host", host],
        "GET",
        undefined,
        "wrong.test"
      )
    ).code,
    421
  )
  assert.equal(
    (await send(path, ["Authorization", "a", "authorization", "b"])).code,
    400
  )
  assert.equal(
    (await send(path, ["Authorization", "Basic dXNlcjpwYXNz, Bearer b"])).code,
    400
  )
  assert.equal(
    (await send(path, Array(128).fill(["X-Filler", "ok"]).flat())).code,
    431
  )
  for (const target of [
    "__proto__",
    "constructor",
    "auth/extra",
    "user/a/b",
    "invalid",
  ]) {
    assert.equal((await send(api + target)).code, 404)
  }
  assert.equal(events.length, 0)
})

test("returns only public assets with CORS, MIME, compression, revalidation and Home security headers", async t => {
  const { send } = await fixture(t)
  const home = await send("/")
  assert.equal(home.body.toString(), "index.html")
  assert.match(
    String(home.headers["content-security-policy"]),
    /default-src 'self'/
  )
  assert.equal(home.headers["x-frame-options"], "DENY")
  assert.equal(home.headers["x-dns-prefetch-control"], "off")
  const script = "/js/simple-comment.js"
  const widget = await send(script + "?v=1", ["Accept-Encoding", "br, gzip"])
  assert.equal(widget.headers["content-type"], "text/javascript")
  assert.equal(widget.headers["content-encoding"], "gzip")
  assert.equal(widget.headers.vary, "Accept-Encoding")
  assert.equal(widget.headers["x-content-type-options"], "nosniff")
  assert.equal(gunzipSync(widget.body).toString(), script.slice(1))
  assert.equal(
    (await send(script, ["If-None-Match", widget.headers.etag!])).code,
    304
  )
  assert.equal(
    (await send(script, ["Accept-Encoding", "gzip;q=0"])).body.toString(),
    script.slice(1)
  )
  assert.equal((await send(script, [], "POST")).code, 405)
  for (const [file, type] of [
    ["/css/simple-comment-style.css", "text/css"],
    ["/font/IBMPlexSans-Regular.woff2", "font/woff2"],
    ["/assets/comment-markdown-aA0_-.js", "text/javascript"],
  ]) {
    const asset = await send(file, [], "HEAD")
    assert.equal(asset.headers["access-control-allow-origin"], "*")
    assert.equal(asset.headers["content-type"], type)
    assert.equal(asset.body.length, 0)
  }
  for (const path of [
    "/.env",
    "/moderation-terms.txt",
    "/js/../.env",
    "/js/simple-comment.js.map",
    "/assets/private.js",
    "/cypress/manual-load-host.html",
    "/_headers",
    "/%2E%2E/index.html",
  ]) {
    assert.equal((await send(path)).code, 404)
  }
})

test("distinguishes liveness from database readiness and returns opaque server errors", async t => {
  const { send } = await fixture(t)
  const probe = (path: string) => send(path, [], "GET", undefined, "localhost")
  assert.equal((await probe("/healthz")).code, 200)
  const failed = await probe("/readyz")
  assert.equal(failed.code, 503)
  assert.equal(failed.body.toString(), "Service Unavailable")
  const error = await send(api + "verify")
  assert.equal(error.code, 500)
  assert.equal(error.body.toString(), "Internal Server Error")
  assert.equal(error.headers["access-control-allow-origin"], undefined)
})
