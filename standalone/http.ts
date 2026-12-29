import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import {
  createServer as createHttpServer,
  STATUS_CODES,
  type IncomingMessage,
  type ServerResponse,
} from "node:http"
import { join } from "node:path"
import { gzipSync } from "node:zlib"
import type { NetlifyRequest } from "../src/lib/backend-utilities"

type Handler = (event: NetlifyRequest) => Promise<{
  statusCode: number
  headers?: Record<string, string>
  body?: unknown
}>

type Options = {
  origin: string
  dist: string
  handlers: Record<
    "auth" | "gauth" | "verify" | "user" | "topic" | "comment",
    Handler
  >
  ready: () => Promise<boolean>
}

const bodyLimit = 64 * 1024
const prefix = "/.netlify/functions/"

// Snapshot the small production asset set once. No request path reaches the
// filesystem, including for private files, Vite maps and test fixtures.
const publicAssets = (dist: string) => {
  const files = new Map([
    ["index.html", "text/html; charset=utf-8"],
    ["js/index.js", "text/javascript"],
    ["js/simple-comment.js", "text/javascript"],
    ["css/simple-comment-style.css", "text/css"],
    ["img/simple-comment-logo.svg", "image/svg+xml"],
    ["favicon.ico", "image/x-icon"],
    ["robots.txt", "text/plain"],
  ])
  for (const name of readdirSync(join(dist, "font"))) {
    if (/^[\w-]+\.woff2$/.test(name)) files.set("font/" + name, "font/woff2")
  }
  const markdown = readdirSync(join(dist, "assets")).filter(name =>
    /^comment-markdown-[\w-]+\.js$/.test(name)
  )
  if (!markdown.length) throw new Error("Missing Markdown bundle")
  for (const name of markdown) files.set("assets/" + name, "text/javascript")
  return new Map(
    Array.from(files, ([name, type]) => {
      const body = readFileSync(join(dist, name))
      // Match the compression level used by the widget asset budgets.
      const gzip = type.startsWith("text/") ? gzipSync(body) : undefined
      const etag = `W/"${createHash("sha256").update(body).digest("base64url")}"`
      return ["/" + name, { type, body, gzip, etag }]
    })
  )
}

const acceptsGzip = (header = "") =>
  header.split(",").some(value => {
    const match = /^gzip(?:\s*;\s*q=([01](?:\.\d{0,3})?))?$/i.exec(value.trim())
    return match && Number(match[1] ?? 1) > 0
  })

const status = (res: ServerResponse, code: number) => {
  res.writeHead(code, { "Content-Type": "text/plain" })
  res.end(STATUS_CODES[code])
}

const dispatch = async (
  req: IncomingMessage,
  res: ServerResponse,
  path: string,
  search: string,
  { origin, handlers }: Options
) => {
  res.setHeader("Vary", "Origin")
  const name = path.slice(prefix.length).split("/", 1)[0]
  if (!Object.hasOwn(handlers, name)) return status(res, 404)
  const handler = handlers[name as keyof typeof handlers]
  if (typeof handler !== "function") return status(res, 404)
  // The shared discussion handlers validate their own encoded IDs and actions.
  if (name === "user" && path.split("/").length > 5) return status(res, 404)
  if (!["user", "topic", "comment"].includes(name) && path !== prefix + name)
    return status(res, 404)

  // Node's ordinary headers object discards some duplicates. Retain the
  // separate Origin, Referer, Sec-Fetch-Site and Cookie fields for the API.
  const multiValueHeaders = req.headersDistinct
  // Some proxies join duplicate fields with commas. Neither Basic nor
  // Bearer credentials permit commas.
  const credentials = multiValueHeaders.authorization
  if (credentials && (credentials.length !== 1 || credentials[0].includes(",")))
    return status(res, 400)
  const headers = Object.fromEntries(
    Object.entries(multiValueHeaders).map(([name, values]) => [
      name,
      values?.[0],
    ])
  )
  if (headers["content-encoding"] && headers["content-encoding"] !== "identity")
    return status(res, 415)
  if (Number(headers["content-length"]) > bodyLimit) {
    res.setHeader("Connection", "close")
    return status(res, 413)
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > bodyLimit) {
      res.setHeader("Connection", "close")
      return status(res, 413)
    }
    chunks.push(chunk)
  }
  let body = null
  try {
    if (size)
      body = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        Buffer.concat(chunks, size)
      )
  } catch {
    return status(res, 400)
  }
  const query = new URLSearchParams(search)
  const multiValueQueryStringParameters: Record<string, string[]> =
    Object.create(null)
  for (const [key, value] of query)
    (multiValueQueryStringParameters[key] ??= []).push(value)

  // There is no AWS request context. No handler uses it. Construct the
  // public URL from the configured origin only, regardless of proxy headers.
  const event = {
    path,
    rawUrl: origin + path + search,
    httpMethod: req.method!,
    headers,
    multiValueHeaders,
    queryStringParameters: Object.fromEntries(query),
    multiValueQueryStringParameters,
    body,
    isBase64Encoded: false,
    pathParameters: null,
    stageVariables: null,
    resource: name,
  } satisfies Omit<NetlifyRequest, "requestContext">
  const result = await handler(event as NetlifyRequest)
  if (result.body != null && typeof result.body !== "string")
    throw new Error("Invalid API response")
  res.writeHead(result.statusCode, result.headers)
  res.end(result.body)
}

export const createServer = (options: Options) => {
  const host = new URL(options.origin).host
  const assets = publicAssets(options.dist)
  const respond = async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Cache-Control", "private, no-store")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("X-Frame-Options", "DENY")
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin")
    if (req.rawHeaders.length > 128 * 2) return status(res, 431)
    const target = req.url ?? ""
    if (!target.startsWith("/") || /[#\\]/.test(target)) return status(res, 400)
    const read = req.method === "GET" || req.method === "HEAD"
    if (read && target === "/healthz") return status(res, 200)
    if (read && target === "/readyz")
      return status(res, (await options.ready().catch(() => false)) ? 200 : 503)
    const hosts = req.headersDistinct.host
    if (hosts?.length !== 1 || hosts[0].toLowerCase() !== host)
      return status(res, 421)

    // URL parsers can collapse dot segments or change encoded slashes.
    const path = target.split("?", 1)[0]
    if (path.startsWith(prefix))
      return dispatch(req, res, path, target.slice(path.length), options)

    const asset = assets.get(path === "/" ? "/index.html" : path)
    if (!asset) return status(res, 404)
    if (!read) {
      res.setHeader("Allow", "GET, HEAD")
      return status(res, 405)
    }
    if (asset.type.startsWith("text/html")) {
      res.setHeader("X-DNS-Prefetch-Control", "off")
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
      )
    } else res.setHeader("Access-Control-Allow-Origin", "*")
    res.setHeader("Cache-Control", "no-cache")
    res.setHeader("ETag", asset.etag)
    if (asset.gzip) res.setHeader("Vary", "Accept-Encoding")
    if (req.headers["if-none-match"] === asset.etag) {
      res.writeHead(304)
      return res.end()
    }
    const gzip = acceptsGzip(req.headers["accept-encoding"])
      ? asset.gzip
      : undefined
    const bytes = gzip ?? asset.body
    if (gzip) res.setHeader("Content-Encoding", "gzip")
    res.writeHead(200, {
      "Content-Type": asset.type,
      "Content-Length": bytes.length,
    })
    res.end(bytes)
  }
  const server = createHttpServer(
    { maxHeaderSize: 16384, requestTimeout: 30000, headersTimeout: 10000 },
    (req, res) => {
      respond(req, res).catch(() => {
        if (res.destroyed) return
        console.error("HTTP request failed.")
        if (res.headersSent) res.destroy()
        else status(res, 500)
      })
    }
  )
  // Enforce our own field cap above. Silent truncation could lose a repeated
  // security header and make an ambiguous request look trustworthy.
  server.maxHeadersCount = 0
  return server
}
