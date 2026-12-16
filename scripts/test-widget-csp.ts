import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs, promisify } from "node:util"
import { MongoClient, type Db } from "mongodb"
import { MongoMemoryServer } from "mongodb-memory-server"
import { launchChromium, type Page } from "./measure-embed-browser.ts"
import {
  activate,
  click,
  exists,
  navigate,
  observeRead,
  readViolations,
  setUpControls,
  typeText,
  verifyControls,
  waitFor,
} from "./widget-csp/browser.ts"
import {
  apiPath,
  hosts,
  root,
  startBackend,
  startFixture,
  type Fixture,
} from "./widget-csp/fixture.ts"
import { policies, type Policy } from "./widget-csp/policies.ts"

const run = promisify(execFile)
const build = async (directory: string, origin: string) => {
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
        env: { ...options.env, SIMPLE_COMMENT_API_URL: origin + apiPath },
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

const markerId = "csp-marker"
const loadingSpacer = ".simple-comment-discussion .skeleton-comment + div"
const deletionBody = ".skeleton-comment-delete article.comment-body"
// The widget uses the body height captured at mount. In the no-CSP fixture
// the skeleton measures 32 px and the fully rendered comment measures 66 px.
const baselineDeletionHeight = 32
const topForm = ".simple-comment-discussion > form.comment-form"
const postedText = "Posting a synthetic browser test comment."
const replyText = "Replying with a synthetic browser test comment."

const assertRendered = (page: Page, id: string, text: string) =>
  waitFor(
    page,
    `document.querySelector(${JSON.stringify(`[id="${id}"] > article .comment-markdown`)})
      ?.textContent.trim() === ${JSON.stringify(text)}`,
    "the saved comment to render"
  )

const writeFlow = async (
  page: Page,
  fixture: Fixture,
  db: Db,
  topic: string,
  partitioned: boolean
) => {
  const from = fixture.traffic.length
  await exists(page, topForm + " .simple-comment-login:not(.is-loading)")
  if (!(await page.evaluate('Boolean(document.querySelector("#guest-name"))')))
    await activate(page, topForm + " .selection-tab-guest")
  await typeText(page, topForm + " #guest-name", "Browser Fixture Guest")
  await typeText(page, topForm + " #guest-email", "browser-guest@example.com")
  await typeText(page, topForm + " .comment-field", postedText)
  await activate(page, topForm + " .comment-submit-button")

  const comments = db.collection("comments")
  await waitFor(
    page,
    `[...document.querySelectorAll(".comment-markdown")]
    .some(element => element.textContent.trim() === ${JSON.stringify(postedText)})`,
    "posted guest comment"
  )
  const posted = await comments.findOne({ parentId: topic, text: postedText })
  assert.ok(
    posted?.id && posted.userId,
    "A guest comment must be stored under the topic"
  )
  const guest = await db.collection("users").findOne({ id: posted.userId })
  assert.equal(guest?.name, "Browser Fixture Guest")

  await waitFor(
    page,
    `!document.querySelector("${loadingSpacer}")`,
    "completed post-auth discussion read"
  )
  const marker = `#${markerId}`
  await activate(page, marker + " .comment-reply-button")
  await typeText(page, marker + " .comment-field", replyText)
  await activate(page, marker + " .comment-submit-button")
  await waitFor(
    page,
    `[...document.querySelectorAll("${marker} .comment-markdown")]
    .some(element => element.textContent.trim() === ${JSON.stringify(replyText)})`,
    "reply to render under the parent comment"
  )
  const reply = await comments.findOne({ parentId: markerId, text: replyText })
  assert.equal(
    reply?.userId,
    posted.userId,
    "The same guest must send the reply"
  )

  const beforeReload = await page.evaluate<number>("performance.timeOrigin")
  const beforeReloadViolations = await readViolations(page)
  const reloadFrom = fixture.traffic.length
  await page.send("Page.reload")
  await waitFor(
    page,
    `performance.timeOrigin !== ${beforeReload}`,
    "new document"
  )
  await assertRendered(page, posted.id, postedText)
  assert.ok(reply?.id)
  await assertRendered(page, reply.id, replyText)
  await waitFor(
    page,
    `document.querySelector("${topForm} .simple-comment-login:not(.is-loading)")
    && !document.querySelector("${topForm} .selection-tab-guest")
    && !document.querySelector("${loadingSpacer}")`,
    "restored guest session"
  )

  const postedSelector = `[id="${posted.id}"]`
  const beforeHeight = await page.evaluate<number>(`document.querySelector(
    ${JSON.stringify(postedSelector + " > article.comment-body")}
  ).offsetHeight`)
  const pending = Promise.withResolvers<void>()
  fixture.holdRequests((method, path) => {
    if (method === "DELETE" && path === apiPath + "/comment/" + posted.id)
      return pending.promise
  })
  let deletionGeometry: {
    height: number
    maxHeight: string
    requestedStyle: string | null
  }
  try {
    await click(page, postedSelector + " .overflow-menu-button")
    await activate(page, postedSelector + " .comment-delete-button")
    await exists(page, deletionBody)
    deletionGeometry = await page.evaluate(`(() => {
      const body = document.querySelector("${deletionBody}")
      return {
        height: body.offsetHeight,
        maxHeight: getComputedStyle(body).maxHeight,
        requestedStyle: body.getAttribute("style")
      }
    })()`)
  } finally {
    pending.resolve()
    fixture.holdRequests()
  }
  await waitFor(
    page,
    `!document.body.textContent.includes(${JSON.stringify(postedText)}) &&
    !document.querySelector("${deletionBody}")`,
    "completed deletion"
  )
  assert.ok(
    await comments.findOne({ id: posted.id, dateDeleted: { $exists: true } }),
    "Guest deletion must be persisted"
  )

  const response = (
    method: string,
    path: string,
    status: number,
    since = from
  ) => {
    const found = fixture.traffic
      .slice(since)
      .find(
        item =>
          item.method === method &&
          item.path === apiPath + path &&
          item.status === status
      )
    assert.ok(found, `Expected ${method} ${path} to return ${status}`)
    return {
      status: found.status,
      site: found.site,
      partitioned: found.partitioned,
    }
  }
  const guestSession = response("POST", "/gauth", 200)
  assert.equal(guestSession.site, partitioned ? "cross-site" : "same-site")
  assert.equal(guestSession.partitioned, partitioned)
  return {
    guestSession,
    post: response("POST", "/comment/" + topic, 201),
    reply: response("POST", "/comment/" + markerId, 201),
    verifiedAfterReload: response("GET", "/verify", 200, reloadFrom),
    deletion: response("DELETE", "/comment/" + posted.id, 202),
    deletionGeometry: { beforeHeight, ...deletionGeometry },
    beforeReloadViolations,
  }
}

const widget = (service: string) => `<!doctype html>
  <title>CSP publisher fixture</title>
  <link rel="icon" href="${service}/favicon.ico">
  <link rel="stylesheet" href="${service}/css/simple-comment-style.css">
  <div id="simple-comment"></div>
  <script type="module" src="${service}/js/simple-comment.js"></script>`

const verifyWidget = async (
  page: Page,
  fixture: Fixture,
  db: Db,
  policy: Policy,
  partitioned: boolean
) => {
  const publisher = partitioned ? "external" : "publisher"
  const pathname = "/" + policy.name
  const url = fixture.origins[publisher] + pathname
  fixture.pages.set(hosts[publisher] + pathname, {
    html: widget(fixture.origins.service),
    policy: policy.header,
  })
  // Keep the embed unconfigured. Seed the real topic ID requested by the widget.
  const requested = Promise.withResolvers<string | undefined>()
  const pending = Promise.withResolvers<void>()
  fixture.holdRequests((method, path) => {
    if (method !== "GET" || !path.startsWith(apiPath + "/topic/")) return
    requested.resolve(
      decodeURIComponent(path.slice((apiPath + "/topic/").length))
    )
    return pending.promise
  })
  const from = fixture.traffic.length
  const requestDeadline = setTimeout(() => requested.resolve(undefined), 10000)
  let header: string | undefined
  let topic: string
  let loading: { spacer: string; animation: string }
  try {
    header = await navigate(page, url, policy.header)
    const requestedTopic = await requested.promise
    assert.ok(
      requestedTopic,
      "Timed out waiting for the intercepted topic request"
    )
    topic = requestedTopic
    await exists(page, loadingSpacer)
    loading = await page.evaluate(`(() => {
      const spacer = document.querySelector("${loadingSpacer}")
      const skeleton = spacer.previousElementSibling
      const animation = Array.from(skeleton.querySelectorAll("*")).map(node =>
        getComputedStyle(node, "::before").animationName
      ).find(name => name !== "none")
      return { spacer: getComputedStyle(spacer).marginBottom, animation: animation ?? "none" }
    })()`)
    await db.collection("comments").insertMany([
      {
        id: topic,
        title: "Publisher fixture",
        dateCreated: new Date(),
        isLocked: false,
      },
      {
        id: markerId,
        parentId: topic,
        userId: "csp-reader",
        dateCreated: new Date(),
        text: "A **formatted CSP marker**.",
      },
    ])
  } finally {
    clearTimeout(requestDeadline)
    pending.resolve()
    fixture.holdRequests()
  }
  const read = await observeRead(page)
  const writes = policy.writeFlow
    ? await writeFlow(page, fixture, db, topic, partitioned)
    : undefined

  const violations = [
    ...(writes?.beforeReloadViolations ?? []),
    ...(await readViolations(page)),
  ]
  const gaps = new Set<string>(
    violations.map(({ directive, blocked }) => `${directive}:${blocked}`)
  )
  if (!read.avatarDecoded) gaps.add("avatar")
  if (
    read.avatarRendered < 1 ||
    (read.avatarDecoded && read.avatarWidth !== 48)
  )
    gaps.add("avatar-dimensions")
  if (loading.spacer !== "160px") gaps.add("loading-spacer")
  if (loading.animation === "none") gaps.add("loading-animation")
  if (writes) {
    const { height, maxHeight } = writes.deletionGeometry
    if (
      height !== baselineDeletionHeight ||
      maxHeight !== `${baselineDeletionHeight}px`
    )
      gaps.add("deletion-skeleton-height")
  }

  const requests = fixture.traffic
    .slice(from)
    .filter(entry => entry.host === hosts.service && entry.status !== undefined)
  const assetLoaded = (test: RegExp) =>
    requests.some(entry => entry.status === 200 && test.test(entry.path))
  assert.ok(
    assetLoaded(/^\/js\/simple-comment\.js$/),
    "Production module must load"
  )
  assert.ok(
    assetLoaded(/^\/css\/simple-comment-style\.css$/),
    "Production stylesheet must load"
  )
  assert.ok(
    assetLoaded(/markdown.*\.js$/i),
    "Lazy Markdown module must load from the service"
  )
  assert.ok(assetLoaded(/\.woff2$/), "Widget fonts must load from the service")
  assert.ok(assetLoaded(/\/topic\//), "The widget must read the seeded topic")
  return {
    header,
    loading,
    read,
    writes,
    gaps: [...gaps].sort(),
    violations,
    requests,
  }
}

const main = async () => {
  const { values } = parseArgs({
    options: {
      browser: { type: "string" },
      report: { type: "string" },
      "require-all": { type: "boolean" },
    },
  })
  const directory = await mkdtemp(join(tmpdir(), "simple-comment-widget-csp-"))
  let fixture: Fixture | undefined
  let server: Awaited<ReturnType<typeof startBackend>> | undefined
  let browser: Awaited<ReturnType<typeof launchChromium>> | undefined
  let mongo: MongoMemoryServer | undefined
  let client: MongoClient | undefined
  try {
    fixture = await startFixture(directory)
    const testFixture = fixture
    console.log("Building the widget and Functions for the HTTPS test fixture.")
    await build(directory, fixture.origins.service)
    mongo = await MongoMemoryServer.create({
      binary: { version: "8.2.1" },
    })
    client = await new MongoClient(mongo.getUri()).connect()
    const db = client.db("widget-csp")
    const publishers = [fixture.origins.publisher, fixture.origins.external]
    server = await startBackend(directory, mongo.getUri(), publishers, false)
    fixture.setBackend(server.origin)
    browser = await launchChromium({
      executable: values.browser,
      origins: [fixture.origins.service, ...Object.values(fixture.origins)],
      certificateSpki: fixture.certificateSpki,
    })
    console.log(browser.version.product)

    const controlHtml = setUpControls(fixture)
    const matrix = policies(fixture.origins.service)
    const combined = matrix.find(
      ({ name }) => name === "combined-origin-restricted"
    )!
    matrix.push({ ...combined, name: "cross-site-partitioned" })

    let failed = false
    const results = []
    for (const policy of matrix) {
      const partitioned = policy.name === "cross-site-partitioned"
      if (partitioned) {
        await server.stop()
        server = await startBackend(directory, mongo.getUri(), publishers, true)
        fixture.setBackend(server.origin)
      }
      const publisher = partitioned ? "external" : "publisher"
      fixture.pages.set(hosts[publisher] + "/controls", {
        html: controlHtml,
        policy: policy.header,
      })
      await db.collection("comments").deleteMany({})
      await db.collection("users").deleteMany({})
      await db
        .collection("users")
        .insertOne({ id: "csp-reader", name: "Fixture reader", privilege: 0 })
      const result: {
        profile: string
        csp: string | null
        controls?: Awaited<ReturnType<typeof verifyControls>>
        widget?: Awaited<ReturnType<typeof verifyWidget>>
        status?: string
        error?: string
      } = { profile: policy.name, csp: policy.header ?? null }
      try {
        result.controls = await browser.withPage(page =>
          verifyControls(
            page,
            testFixture,
            testFixture.origins[publisher] + "/controls",
            policy
          )
        )
        result.widget = await browser.withPage(async page => {
          try {
            return await verifyWidget(
              page,
              testFixture,
              db,
              policy,
              partitioned
            )
          } catch (error) {
            const diagnostic = await page
              .evaluate<string>(
                'document.querySelector("#simple-comment")?.innerText.slice(0, 1000)'
              )
              .catch(() => undefined)
            if (diagnostic) console.error(diagnostic)
            throw error
          }
        })
        const gaps: string[] = result.widget.gaps
        const unexpected = gaps.filter(gap => !policy.knownGaps?.includes(gap))
        assert.deepEqual(unexpected, [], "Unexpected widget compatibility gaps")
        result.status = gaps.length ? "known-gap" : "pass"
        if (values["require-all"] && gaps.length) failed = true
        console.log(
          `${result.status.padEnd(10)} ${policy.name}${gaps.length ? " | " + gaps.join(", ") : ""}`
        )
      } catch (error) {
        failed = true
        result.status = "fail"
        result.error = error instanceof Error ? error.message : String(error)
        console.error(`fail       ${policy.name} | ${result.error}`)
        console.error(
          fixture.traffic
            .filter(entry => entry.path.startsWith(apiPath + "/"))
            .slice(-8)
        )
      }
      results.push(result)
    }
    if (values.report) {
      const artifacts = await Promise.all(
        ["js/simple-comment.js", "css/simple-comment-style.css"].map(
          async path => {
            const bytes = await readFile(join(directory, "dist", path))
            return {
              path,
              sha256: createHash("sha256").update(bytes).digest("hex"),
            }
          }
        )
      )
      await writeFile(
        values.report,
        JSON.stringify(
          { browser: browser.version.product, artifacts, profiles: results },
          null,
          2
        ) + "\n"
      )
    }
    if (failed) process.exitCode = 1
  } finally {
    try {
      await browser?.close()
    } finally {
      try {
        await Promise.all([fixture?.close(), server?.stop(), client?.close()])
      } finally {
        await mongo?.stop()
        await rm(directory, { recursive: true, force: true, maxRetries: 3 })
      }
    }
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
