import { spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { request } from "node:http"
import { createServer } from "node:https"
import { createServer as reserve } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setTimeout as pause } from "node:timers/promises"
import { MongoMemoryServer } from "mongodb-memory-server"
import { prepareCompose } from "./compose.ts"
import { launchChromium, type Page } from "../measure-embed-browser.ts"
import {
  apiPath,
  close,
  createCertificate,
  hosts,
  listen,
  root,
} from "../widget-csp/fixture.ts"

type Response = {
  path: string
  method?: string
  site?: string
  hasCookie: boolean
  cookieAttributes?: string
  status?: number
}

export type Fixture = {
  service: string
  website: string
  denied: string
  owner: string
  password: string
  pages: Map<string, string>
  traffic: Response[]
  partitioned: boolean
}

export const withFixture = async (
  partitioned: boolean,
  exercise: (page: Page, fixture: Fixture) => Promise<void>,
  image?: string
) => {
  const tmp = await mkdtemp(join(tmpdir(), "simple-comment-self-hosted-"))
  const cleanup: (() => Promise<unknown>)[] = []
  const traffic: Response[] = []
  try {
    const { key, cert, certificateSpki } = await createCertificate(tmp)
    const pages = new Map<string, string>()
    const publisher = createServer({ key, cert }, (req, res) => {
      const path = new URL(req.url!, "https://fixture.invalid").pathname
      const html = pages.get(path)
      res.writeHead(html ? 200 : 404, { "Content-Type": "text/html" })
      res.end(html)
    })
    const port = await listen(publisher)
    cleanup.push(() => close(publisher))
    const website = `https://${partitioned ? hosts.external : hosts.publisher}:${port}`
    const denied = `https://${hosts.denied}:${port}`
    pages.set("/", "<!doctype html><title>Untrusted</title>")

    const reservation = reserve()
    const upstream = await listen(reservation)
    await close(reservation)
    // Forward Host, the original request target and response headers unchanged.
    // The standalone server handles both static files and all API requests.
    const proxy = createServer({ key, cert }, (req, res) => {
      const { method, url: path, headers } = req
      const out = request(
        { host: "127.0.0.1", port: upstream, method, path, headers },
        reply => {
          if (path?.startsWith(apiPath + "/")) {
            traffic.push({
              method,
              path: path.slice(apiPath.length),
              site: headers["sec-fetch-site"] as string,
              status: reply.statusCode,
              hasCookie: Boolean(headers.cookie),
              cookieAttributes: reply.headers["set-cookie"]?.[0]
                .split(";")
                .slice(1)
                .join(";"),
            })
          }
          res.writeHead(reply.statusCode!, reply.headers)
          reply.pipe(res)
        }
      )
      out.on("error", () => res.writeHead(502).end())
      req.pipe(out)
    })
    const service = `https://${hosts.service}:${await listen(proxy)}`
    cleanup.push(() => close(proxy))

    const owner = "fixture-owner"
    const password = randomBytes(20).toString("hex")
    const settings = {
      PUBLIC_URL: service,
      ALLOW_ORIGIN: website,
      PARTITIONED_COOKIES: String(partitioned),
      SIMPLE_COMMENT_MODERATOR_ID: owner,
      SIMPLE_COMMENT_MODERATOR_PASSWORD: password,
      SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner@example.com",
    }
    if (image) {
      const stack = await prepareCompose(tmp, image, upstream, settings)
      cleanup.push(stack.stop)
      stack.start()
    } else {
      const mongo = await MongoMemoryServer.create({
        binary: { version: "8.2.1" },
      })
      cleanup.push(() => mongo.stop())
      const terms = join(tmp, "terms.txt")
      await writeFile(terms, "cranberry\n")
      const app = spawn(
        process.execPath,
        [join(root, "standalone/build/server.cjs")],
        {
          cwd: tmp,
          env: {
            HOST: "127.0.0.1",
            PORT: String(upstream),
            ...settings,
            DB_CONNECTION_STRING: mongo.getUri(),
            DATABASE_NAME: "standalone-test",
            JWT_SECRET: randomBytes(32).toString("hex"),
            MODERATION_TERMS_FILE: terms,
          },
          stdio: "inherit",
        }
      )
      const exited = once(app, "exit")
      cleanup.push(async () => {
        app.kill("SIGTERM")
        const timeout = setTimeout(() => app.kill("SIGKILL"), 5000)
        await exited
        clearTimeout(timeout)
      })
      const deadline = Date.now() + 20000
      while (true) {
        if (app.exitCode !== null || app.signalCode || Date.now() > deadline)
          throw new Error("Standalone server did not become ready")
        const ready = await fetch(`http://127.0.0.1:${upstream}/readyz`, {
          signal: AbortSignal.timeout(1000),
        }).catch(() => undefined)
        await ready?.body?.cancel()
        if (ready?.ok) break
        await pause(100)
      }
    }

    // launchChromium directs all other origins to the loopback proxy, which
    // implements no CONNECT tunnel. The test also fails on attempted page egress.
    const browser = await launchChromium({
      origins: [service, website, denied],
      certificateSpki,
    })
    cleanup.push(() => browser.close())
    console.log(
      browser.version.product,
      partitioned ? "cross-site" : "same-site"
    )
    await browser.withPage(page =>
      exercise(page, {
        service,
        website,
        denied,
        owner,
        password,
        pages,
        traffic,
        partitioned,
      })
    )
  } catch (error) {
    console.error("Recent API traffic", traffic.slice(-8))
    throw error
  } finally {
    for (const stop of cleanup.reverse()) await stop()
    await rm(tmp, { recursive: true, force: true, maxRetries: 3 })
  }
}
