import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import { MongoClient, type Db } from "mongodb"
import { MongoMemoryServer } from "mongodb-memory-server"
import { launchChromium, type Page } from "./measure-embed-browser.ts"
import {
  activate,
  exists,
  navigate,
  typeText,
  waitFor,
} from "./widget-csp/browser.ts"
import {
  apiPath,
  buildFixture,
  hosts,
  startBackend,
  startFixture,
  type Fixture,
} from "./widget-csp/fixture.ts"

const discussionId = "simple-comment-installation-test"
const topic = "session-root"
const form = ".simple-comment-discussion > form.comment-form"
const login =
  form + " .simple-comment-login:not(.is-loading) .selection-tab-login"

const exercise = async (
  page: Page,
  fixture: Fixture,
  db: Db,
  path: string,
  owner: { id: string; password: string }
) => {
  const { origins, traffic } = fixture
  const base = origins.service + path
  const comments = db.collection("comments")
  const visit = async (url: string) => {
    await navigate(page, url)
    await waitFor(
      page,
      `location.href === ${JSON.stringify(url)} && document.readyState === "complete"`,
      url
    )
  }
  const verify = async (user: string | null) => {
    const actual = await page.evaluate<string | null>(
      `fetch("${base}/verify", {credentials:"include"}).then(async r=>r.status===401 ? null : (await r.json()).user)`
    )
    assert.equal(actual, user)
  }
  const signIn = async () => {
    await visit(origins.service + "/")
    await typeText(page, "#username", owner.id)
    await typeText(page, "#password", owner.password)
    await activate(page, 'form button[type="submit"]')
    await exists(page, ".sign-out")
    await verify(owner.id)
  }
  const post = async (text: string, userId?: string) => {
    await typeText(page, form + " .comment-field", text)
    await activate(page, form + " .comment-submit-button")
    const rendered = `[...document.querySelectorAll(".comment-markdown")].some(e=>e.textContent.trim()===${JSON.stringify(text)})`
    await waitFor(page, rendered, text)
    const saved = await comments.findOne({ parentId: topic, text })
    if (userId) assert.equal(saved?.userId, userId)
    else assert.match(saved?.userId, /^guest-/)
    await verify(saved?.userId)
    const start = await page.evaluate<number>("performance.timeOrigin")
    await page.send("Page.reload")
    await waitFor(
      page,
      `performance.timeOrigin !== ${start} && ${rendered}`,
      "persisted post"
    )
    await verify(saved?.userId)
  }
  const approve = async (id: string) => {
    await visit(origins.service + "/")
    await exists(page, ".sign-out")
    await verify(owner.id)
    await page.evaluate('location.hash = "#review"')
    const row = `[data-comment="${id}"]`
    await activate(page, row + " button.primary")
    await waitFor(
      page,
      `!document.querySelector('${row}')`,
      "approved row to disappear"
    )
    assert.equal((await comments.findOne({ id }))?.isApproved, true)
    assert.ok(
      traffic.some(
        r =>
          r.path === path + "/comment/" + id + "/approve" &&
          r.method === "POST" &&
          r.status === 200
      )
    )
  }
  const logout = async () => {
    await activate(page, "#log-out-button")
    await exists(page, login)
    await verify(null)
  }

  await comments.insertOne({
    id: topic,
    discussionId,
    title: "Test",
    dateCreated: new Date(),
    isLocked: false,
  })
  await signIn()
  await page.evaluate('location.hash = "#test"')
  await post("Service Home", owner.id)
  await comments.insertMany(
    ["first", "second"].map(id => ({
      id,
      text: "Review " + id,
      parentId: topic,
      userId: owner.id,
      dateCreated: new Date(),
      isApproved: false,
    }))
  )
  await approve("first")
  console.log("Home post, reload and approval passed")

  for (const host of ["service", "publisher"] as const) {
    await visit(origins[host] + "/nested/widget")
    await exists(page, "#self-display")
    await verify(owner.id)
    await post("Post from " + host, owner.id)
    await logout()
    await visit(origins.service + "/")
    await exists(page, "#username")
    await verify(null)
    await signIn()
    console.log(host, "shared owner identity and logout with Home")
  }

  const externalUrl = origins.external + "/nested/widget"
  await visit(externalUrl)
  await exists(page, login)
  await verify(null)
  if (!(await page.evaluate('Boolean(document.querySelector("#guest-name"))')))
    await activate(page, form + " .selection-tab-guest")
  await typeText(page, "#guest-name", "Synthetic Guest")
  await typeText(page, "#guest-email", "guest@example.com")
  await post("Independent guest")
  const member = "fixture-member"
  const password = randomBytes(20).toString("hex")
  const registration = await page.evaluate<number>(
    `fetch("${base}/user",{method:"POST",credentials:"include",body:"id=${member}&name=Member&email=member%40example.com&password=${password}"}).then(r=>r.status)`
  )
  assert.equal(registration, 201)
  await logout()
  await activate(page, form + " .selection-tab-login")
  await typeText(page, "#login-user-id", member)
  await typeText(page, "#login-password", password)
  await post("Independent member", member)

  // The untrusted sibling of the external publisher shares its top-level site.
  // CORS prevents reading the response, so check the proxy and stored data.
  await visit(origins.denied + "/")
  const start = traffic.length
  await page.evaluate(
    `fetch("${base}/comment/${topic}",{credentials:"include",method:"POST",body:"Denied post"}).catch(()=>null)`
  )
  await visit(origins.external + "/restricted")
  await waitFor(
    page,
    'document.body.innerText.includes("TOPIC_CREATION_ALLOWED_PAGES")',
    "restricted first visit"
  )
  const writes = traffic.slice(start).filter(r => r.method === "POST")
  assert.deepEqual(
    writes.map(r => [r.host, r.path, r.hasCookie, r.status]),
    [
      [hosts.service, path + "/comment/" + topic, true, 403],
      [hosts.service, path + "/topic", true, 403],
    ]
  )
  assert.equal(
    await comments.countDocuments({
      $or: [{ text: "Denied post" }, { discussionId: "restricted" }],
    }),
    0
  )
  await visit(externalUrl)
  await exists(page, "#self-display")
  await verify(member)
  await logout()
  await approve("second")
  await activate(page, ".sign-out")
  await exists(page, "#username")
  await verify(null)
  console.log(
    "Unrelated guest and member, denied writes, fresh Home approval and sign-out passed"
  )
  for (const site of ["same-origin", "same-site", "cross-site"]) {
    assert.ok(
      traffic.some(
        r =>
          r.site === site &&
          r.method === "DELETE" &&
          r.path === path + "/auth" &&
          r.status === 202 &&
          r.partitioned
      ),
      site
    )
  }
  for (const r of traffic.filter(
    r => r.path.startsWith(path + "/") || r.path.startsWith(apiPath + "/")
  )) {
    assert.equal(r.host, hosts.service)
    assert.ok(r.path.startsWith(path + "/"))
  }
}

const run = async (path: string) => {
  const tmp = await mkdtemp(join(tmpdir(), "widget-sessions-"))
  let fixture: Fixture | undefined
  let backend: Awaited<ReturnType<typeof startBackend>> | undefined
  let mongo: MongoMemoryServer | undefined
  let client: MongoClient | undefined
  let browser: Awaited<ReturnType<typeof launchChromium>> | undefined
  try {
    fixture = await startFixture(tmp, path)
    const current = fixture
    const { origins, pages } = fixture
    await buildFixture(tmp, "*" + path)
    pages.set(hosts.service + "/", {
      html: await readFile(join(tmp, "dist/index.html"), "utf8"),
    })
    const widget = (id: string) => `<!doctype html>
      <link rel="stylesheet" href="${origins.service}/css/simple-comment-style.css">
      <div id="simple-comment"></div>
      <script type="module" src="${origins.service}/js/simple-comment.js"></script>
      <script type="module">window.setSimpleCommentDiscussion("${id}")</script>`
    for (const host of [hosts.service, hosts.publisher, hosts.external])
      pages.set(host + "/nested/widget", { html: widget(discussionId) })
    pages.set(hosts.external + "/restricted", { html: widget("restricted") })
    pages.set(hosts.denied + "/", { html: "<!doctype html>" })
    mongo = await MongoMemoryServer.create({ binary: { version: "8.2.1" } })
    client = await new MongoClient(mongo.getUri()).connect()
    const db = client.db("widget-csp")
    backend = await startBackend(
      tmp,
      mongo.getUri(),
      [origins.publisher, origins.external],
      true,
      [hosts.external + "/nested/**"]
    )
    fixture.setBackend(backend.origin)
    const { owner } = backend
    browser = await launchChromium({
      origins: [origins.service, ...Object.values(origins)],
      certificateSpki: fixture.certificateSpki,
      noSandbox: values["no-sandbox"],
    })
    console.log(browser.version.product, path)
    await browser.withPage(page => exercise(page, current, db, path, owner))
  } catch (error) {
    console.error(fixture?.traffic.slice(-10))
    throw error
  } finally {
    await Promise.allSettled([
      browser?.close(),
      backend?.stop(),
      fixture?.close(),
      client?.close(),
    ])
    await mongo?.stop()
    await rm(tmp, { recursive: true, force: true, maxRetries: 3 })
  }
}
const { values } = parseArgs({ options: { "no-sandbox": { type: "boolean" } } })
for (const path of [apiPath, "/api/v1"]) await run(path)
