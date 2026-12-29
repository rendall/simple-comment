import { promisify } from "node:util"
import { execFile, execFileSync, spawn } from "node:child_process"
import { randomBytes, X509Certificate, createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { createServer, type Server } from "node:https"
import { createServer as createTcpServer, type AddressInfo } from "node:net"
import { extname, join, resolve, sep } from "node:path"
import { setTimeout as pause } from "node:timers/promises"
import type { IncomingMessage, ServerResponse } from "node:http"

export const hosts = {
  publisher: "publisher.widget-csp.localhost",
  external: "publisher.external-csp.localhost",
  service: "service.widget-csp.localhost",
  denied: "control.external-csp.localhost",
}

export const apiPath = "/.netlify/functions"
export const root = resolve(import.meta.dirname, "../..")

const run = promisify(execFile)
export const buildFixture = async (directory: string, apiBase: string) => {
  const options = {
    cwd: root,
    env: { ...process.env, CI: "true", NODE_ENV: "production" },
  }
  await Promise.all([
    run(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "build",
        "--config",
        "vite.config.ts",
        "--outDir",
        join(directory, "dist"),
      ],
      {
        ...options,
        env: { ...options.env, SIMPLE_COMMENT_API_URL: apiBase },
      }
    ),
    run(
      process.execPath,
      [
        "node_modules/webpack/bin/webpack.js",
        "--config",
        "webpack.netlify.functions.cjs",
        "--output-path",
        join(directory, "functions"),
      ],
      options
    ),
  ])
}

const mime = new Map([
  [".js", "text/javascript"],
  [".css", "text/css"],
  [".woff2", "font/woff2"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
])

export const listen = (server: Server | ReturnType<typeof createTcpServer>) =>
  new Promise<number>((resolvePort, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject)
      resolvePort((server.address() as AddressInfo).port)
    })
  })

export const close = (server: Server | ReturnType<typeof createTcpServer>) =>
  new Promise<void>(resolveClosed => server.close(() => resolveClosed()))

export const startBackend = async (
  tmp: string,
  uri: string,
  publisherOrigins: string[],
  partitioned: boolean,
  allowedPages?: string[]
) => {
  const reservation = createTcpServer()
  const port = await listen(reservation)
  await close(reservation)
  const origin = `http://127.0.0.1:${port}`
  const env = {
    PATH: process.env.PATH,
    HOME: tmp,
    DB_CONNECTION_STRING: uri,
    DATABASE_NAME: "widget-csp",
    JWT_SECRET: randomBytes(32).toString("hex"),
    ALLOW_ORIGIN: publisherOrigins.join(","),
    TOPIC_CREATION_ALLOWED_PAGES: allowedPages?.join(","),
    PARTITIONED_COOKIES: String(partitioned),
    SIMPLE_COMMENT_MODERATOR_ID: "csp-fixture-owner",
    SIMPLE_COMMENT_MODERATOR_PASSWORD: randomBytes(24).toString("hex"),
    SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner@example.test",
    NETLIFY_TELEMETRY_DISABLED: "1",
  }
  const child = spawn(
    process.execPath,
    [
      join(root, "node_modules/netlify-cli/bin/run.js"),
      "functions:serve",
      "--offline",
      "--functions",
      join(tmp, "functions"),
      "--port",
      String(port),
    ],
    { cwd: tmp, env, stdio: ["ignore", "pipe", "pipe"] }
  )
  let details = ""
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", chunk => (details = (details + chunk).slice(-6000)))
  let stopped = false
  let startedError: Error | undefined
  child.once("error", error => (startedError = error))
  const exited = new Promise<void>(resolveExited => {
    child.once("close", () => {
      stopped = true
      resolveExited()
    })
  })
  const stop = async () => {
    if (!stopped) child.kill("SIGTERM")
    const kill = setTimeout(() => child.kill("SIGKILL"), 2000)
    await exited
    clearTimeout(kill)
  }

  try {
    for (let attempt = 0; attempt < 160; attempt++) {
      if (startedError || stopped) break
      const response = await fetch(`${origin}${apiPath}/verify`, {
        signal: AbortSignal.timeout(1000),
      }).catch(() => undefined)
      if (response?.status === 401) {
        await response.body?.cancel()
        return {
          origin,
          stop,
          owner: {
            id: env.SIMPLE_COMMENT_MODERATOR_ID,
            password: env.SIMPLE_COMMENT_MODERATOR_PASSWORD,
          },
        }
      }
      await response?.body?.cancel()
      await pause(125)
    }
    throw new Error(
      `Fixture Functions failed to start. ${startedError ?? details}`
    )
  } catch (error) {
    await stop()
    throw error
  }
}

const send = (
  res: ServerResponse,
  status: number,
  type: string,
  body: string | Buffer
) => {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" })
  res.end(body)
}

const proxyFunction = async (
  req: IncomingMessage,
  res: ServerResponse,
  url: string
) => {
  const buffers: Buffer[] = []
  for await (const chunk of req) buffers.push(Buffer.from(chunk))
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (
      !value ||
      ["host", "connection", "accept-encoding", "content-length"].includes(name)
    )
      continue
    for (const item of Array.isArray(value) ? value : [value])
      headers.append(name, item)
  }
  const upstream = await fetch(url, {
    method: req.method,
    headers,
    body: buffers.length ? new Uint8Array(Buffer.concat(buffers)) : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  })
  for (const [name, value] of upstream.headers) {
    if (
      ![
        "connection",
        "content-length",
        "content-encoding",
        "transfer-encoding",
        "set-cookie",
      ].includes(name)
    )
      res.setHeader(name, value)
  }
  const cookies = upstream.headers.getSetCookie()
  if (cookies.length) res.setHeader("Set-Cookie", cookies)
  res.writeHead(upstream.status)
  res.end(Buffer.from(await upstream.arrayBuffer()))
  return {
    status: upstream.status,
    partitioned: cookies.some(cookie => /;\s*Partitioned\b/i.test(cookie)),
  }
}

export const createCertificate = async (tmp: string) => {
  const keyPath = join(tmp, "key.pem")
  const certPath = join(tmp, "cert.pem")
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      `/CN=${hosts.service}`,
      "-addext",
      `subjectAltName=${Object.values(hosts)
        .map(host => `DNS:${host}`)
        .join(",")}`,
      "-keyout",
      keyPath,
      "-out",
      certPath,
    ],
    { stdio: "pipe" }
  )
  const [key, cert] = await Promise.all([readFile(keyPath), readFile(certPath)])
  const certificateSpki = createHash("sha256")
    .update(
      new X509Certificate(cert).publicKey.export({
        type: "spki",
        format: "der",
      })
    )
    .digest("base64")

  return { key, cert, certificateSpki }
}

export const startFixture = async (tmp: string, publicPath = apiPath) => {
  const { key, cert, certificateSpki } = await createCertificate(tmp)
  const pages = new Map<string, { html: string; policy?: string }>()
  const resources = new Map<string, { body: string; type: string }>()
  const traffic: Array<{
    host: string
    path: string
    method: string
    status?: number
    site?: string
    hasCookie?: boolean
    partitioned?: boolean
  }> = []
  const dist = resolve(tmp, "dist")
  let backend: string | undefined
  let hold:
    | ((method: string, pathname: string) => Promise<void> | undefined)
    | undefined
  const server = createServer({ key, cert }, async (req, res) => {
    const host = req.headers.host?.split(":")[0] ?? ""
    const { pathname } = new URL(req.url ?? "/", "https://fixture.invalid")
    const request = {
      host,
      path: pathname,
      method: req.method ?? "GET",
      hasCookie: Boolean(req.headers.cookie),
      site: req.headers["sec-fetch-site"] as string | undefined,
    }
    traffic.push(request)
    try {
      const page = pages.get(`${host}${pathname}`)
      if (page) {
        if (page.policy) res.setHeader("Content-Security-Policy", page.policy)
        send(res, 200, "text/html", page.html)
        return
      }
      const resource = resources.get(`${host}${pathname}`)
      if (resource) {
        res.setHeader("Access-Control-Allow-Origin", "*")
        send(res, 200, resource.type, resource.body)
        return
      }
      if (
        host === hosts.service &&
        pathname.startsWith(publicPath + "/") &&
        backend
      ) {
        await hold?.(request.method, pathname)
        Object.assign(
          request,
          await proxyFunction(
            req,
            res,
            backend + apiPath + req.url!.slice(publicPath.length)
          )
        )
        return
      }

      // All negative-control assets are valid and available with permissive CORS.
      res.setHeader("Access-Control-Allow-Origin", "*")
      if (host === hosts.service || host === hosts.denied) {
        const file = resolve(dist, "." + decodeURIComponent(pathname))
        const type = mime.get(extname(file))
        if (type && file.startsWith(dist + sep)) {
          const content = await readFile(file).catch(() => undefined)
          if (content) {
            Object.assign(request, { status: 200 })
            send(res, 200, type, content)
            return
          }
        }
        send(res, 404, "text/plain", "Unknown fixture path")
      } else {
        send(res, 404, "text/plain", "Unknown fixture host or page")
      }
    } catch {
      Object.assign(request, { status: 502 })
      if (!res.headersSent)
        send(res, 502, "text/plain", "Fixture upstream failed")
      else res.end()
    }
  })
  const port = await listen(server)
  const origins = Object.fromEntries(
    Object.entries(hosts).map(([name, host]) => [
      name,
      `https://${host}:${port}`,
    ])
  ) as Record<keyof typeof hosts, string>

  return {
    certificateSpki,
    close: () => close(server),
    origins,
    pages,
    resources,
    traffic,
    setBackend: (value: string) => (backend = value),
    holdRequests: (callback?: typeof hold) => (hold = callback),
  }
}

export type Fixture = Awaited<ReturnType<typeof startFixture>>
