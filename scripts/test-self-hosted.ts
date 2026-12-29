import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import { parseArgs } from "node:util"
import type { Page } from "./measure-embed-browser.ts"
import {
  activate,
  click,
  exists,
  navigate,
  readViolations,
  typeText,
  waitFor,
} from "./widget-csp/browser.ts"
import { apiPath } from "./widget-csp/fixture.ts"
import { withFixture, type Fixture } from "./self-hosted/fixture.ts"

const form = ".simple-comment-discussion > form.comment-form"
const article = "/articles/a%20story/"
const prepared = "prepared-discussion"
const homePolicy =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"

const exercise = async (page: Page, fixture: Fixture) => {
  const {
    service,
    website,
    denied,
    owner,
    password,
    pages,
    traffic,
    partitioned,
  } = fixture
  const base = service + apiPath
  const foreign = new Set<string>()
  const scripts: string[] = []
  page.on(event => {
    if (event.method !== "Network.requestWillBeSent") return
    const { request, type } = event.params as {
      request: { url: string }
      type: string
    }
    const { origin } = new URL(request.url)
    if (
      !request.url.startsWith("data:") &&
      ![service, website, denied].includes(origin)
    )
      foreign.add(origin)
    if (type === "Script") scripts.push(request.url)
  })
  const visit = async (url: string) => {
    await navigate(
      page,
      url,
      url.startsWith(service + "/") ? homePolicy : undefined
    )
    await waitFor(
      page,
      `location.href === ${JSON.stringify(url)} && document.readyState === "complete"`,
      url
    )
  }
  const expectText = (selector: string, text: string) =>
    waitFor(
      page,
      `document.querySelector('${selector}')?.textContent.trim() === ${JSON.stringify(text)}`,
      selector
    )
  const verify = async (user: string | null) => {
    const actual = await page.evaluate(
      `fetch("${base}/verify", {credentials:"include"}).then(async r=>r.status===401 ? null : (await r.json()).user)`
    )
    assert.equal(actual, user)
  }
  const signIn = async () => {
    await typeText(page, "#username", owner)
    await typeText(page, "#password", password)
    await activate(page, 'form button[type="submit"]')
    await exists(page, ".sign-out")
    await verify(owner)
  }
  const logout = async () => {
    await activate(page, "#log-out-button")
    await exists(page, form + " .selection-tab-login")
    await verify(null)
  }
  const post = async (text: string, target = form) => {
    await typeText(page, target + " .comment-field", text)
    await activate(page, target + " .comment-submit-button")
  }
  const replace = async (selector: string, text: string) => {
    await exists(page, selector)
    await page.evaluate(`document.querySelector('${selector}').select()`)
    await typeText(page, selector, text)
  }

  await visit(service + "/")
  await signIn()
  await activate(page, ".public-name button")
  await replace("#owner-display-name", "Service Owner")
  await activate(page, '.public-name button[type="submit"]')
  await expectText(".public-name strong", "Service Owner")
  await page.evaluate('location.hash = "#test"')
  await post("Installation check")
  await expectText(".comment-markdown", "Installation check")
  await page.evaluate('location.hash = "#help"')
  await waitFor(
    page,
    'document.body.innerText.includes("docs/INSTALLATION_SELF_HOSTED.md")',
    "local installation help"
  )
  assert.equal(
    await page.evaluate(
      "!!document.querySelector('footer [aria-label=\"Software updates\"] button')"
    ),
    false
  )
  await page.evaluate('location.hash = "#connect"')
  const embed = await waitFor<string>(
    page,
    "document.querySelector('textarea[aria-label=\"Embed HTML\"]')?.value",
    "Service Home embed"
  )
  await page.evaluate('location.hash = "#discussions"')
  await activate(page, ".listing-heading button")
  await typeText(page, "#new-topic-title", "Prepared discussion")
  await activate(page, 'form:has(#new-topic-title) button[type="submit"]')
  const snippet = await waitFor<string>(
    page,
    'document.querySelector(".setup pre code")?.textContent',
    "explicit selection"
  )
  assert.ok(snippet.includes(prepared))
  assert.deepEqual(await readViolations(page), [])
  const html = "<!doctype html><title>Website</title>" + embed
  pages.set(article, html)
  pages.set("/deliberate", html + snippet)

  // Use the exact HTML obtained above on a different HTTPS listener.
  const site = partitioned ? "cross-site" : "same-site"
  await visit(website + "/deliberate")
  await exists(
    page,
    partitioned
      ? form + " .comment-submit-button:not(:disabled)"
      : "#self-display"
  )
  assert.ok(
    traffic.some(
      r =>
        r.path === "/topic/" + prepared && r.status === 200 && r.site === site
    )
  )
  await verify(partitioned ? null : owner)
  if (!partitioned) {
    await post("Same-site owner")
    await expectText(".comment-markdown", "Same-site owner")
    await logout()
  }
  console.log(
    "Owner profile, prepared discussion and shared or isolated session passed"
  )

  const start = traffic.length
  scripts.length = 0
  await visit(website + article + "?campaign=ignored")
  await exists(page, form + " .comment-submit-button:not(:disabled)")
  const requests = traffic.slice(start)
  assert.ok(
    requests.some(
      r =>
        r.path === "/topic/" + encodeURIComponent(article) && r.status === 404
    )
  )
  assert.ok(
    requests.some(
      r => r.method === "POST" && r.path === "/topic" && r.status === 201
    )
  )
  assert.deepEqual(scripts, [service + "/js/simple-comment.js"])
  await activate(page, form + " .selection-tab-guest")
  await typeText(page, "#guest-name", "Article Guest")
  await typeText(page, "#guest-email", "guest@example.com")
  await post("Hello **reader**")
  await expectText(".comment-markdown strong", "reader")
  assert.ok(
    traffic.some(
      r => r.path === "/gauth" && r.status === 200 && r.site === site
    )
  )
  await visit(website + article)
  await exists(page, "#self-display")
  await expectText(".comment-markdown strong", "reader")
  await logout()
  console.log(
    "Automatic pathname, single initial module, Markdown, guest session and reload passed"
  )

  const pass = randomBytes(20).toString("hex")
  await activate(page, form + " .selection-tab-signup")
  await replace("#signup-name", "Member")
  await replace("#signup-email", "member@example.com")
  await typeText(page, "#signup-password", pass)
  await typeText(page, "#signup-password-confirm", pass)
  await activate(page, form + " .comment-submit-button")
  await exists(page, "#self-display")
  await verify("member")
  await activate(page, ".comment-reply-button")
  await post("A reply", "li.comment form")
  const reply = "li.comment li.comment"
  await expectText(reply + " .comment-markdown", "A reply")
  await activate(page, reply + " .overflow-menu-button")
  await activate(page, reply + " .comment-edit-button")
  await replace(reply + " .comment-field", "Add cranberry")
  await activate(page, reply + " .comment-update-button")
  await expectText(
    reply + " .comment-publication-status strong",
    "Awaiting moderation"
  )
  const id = await page.evaluate<string>(
    `document.querySelector("${reply}").id`
  )
  await visit(website + article)
  await expectText(reply + " .comment-markdown", "Add cranberry")
  await verify("member")

  if (partitioned) {
    // The untrusted origin shares this publisher's top-level site and cookie partition.
    const parent = await page.evaluate<string>(
      'document.querySelector("li.comment").id'
    )
    await visit(denied + "/")
    const result = await page.evaluate(`fetch("${base}/comment/${parent}", {
      credentials: "include", method: "POST", body: "Forbidden"
    }).then(() => "readable", () => "blocked")`)
    assert.equal(result, "blocked")
    assert.ok(
      traffic.some(
        r =>
          r.path === "/comment/" + parent &&
          r.method === "POST" &&
          r.hasCookie &&
          r.status === 403
      )
    )
    await visit(website + article)
    await exists(page, "#self-display")
  }

  await logout()
  await visit(website + article)
  await expectText(".comment-markdown strong", "reader")
  const publicView =
    await page.evaluate<string>(`fetch("${base}/topic/${encodeURIComponent(article)}", {
    credentials: "include"
  }).then(r => r.text())`)
  assert.ok(publicView.includes("Hello **reader**"))
  assert.ok(!publicView.includes("cranberry"))
  assert.ok(!publicView.includes("Forbidden"))
  console.log(
    "Registration, nested reply, edit, private terms and anonymous redaction passed"
  )

  await visit(service + "/")
  if (!partitioned) await signIn()
  await expectText(".public-name strong", "Service Owner")
  const approve = async () => {
    const start = traffic.length
    await page.evaluate('location.hash = "#review"')
    const row = `[data-comment="${id}"]`
    await activate(page, row + " .actions button:last-child")
    await waitFor(page, `!document.querySelector('${row}')`, "approval")
    assert.ok(
      traffic
        .slice(start)
        .some(r => r.path === "/comment/" + id + "/approve" && r.status === 200)
    )
  }
  await approve()
  await page.evaluate('location.hash = "#discussions"')
  const link = `.results a[href="#discussions/${encodeURIComponent(article)}"]`
  await expectText(link + " .metadata span", "2 comments")
  await click(page, link)
  await activate(page, reply + " .overflow-menu-button")
  await activate(page, reply + " .overflow-menu button:last-child")
  await typeText(page, ".comment-hold-form textarea", "Check publication")
  await activate(page, '.comment-hold-form button[type="submit"]')
  await expectText(reply + " .comment-publication-status strong", "Unpublished")
  await approve()
  await activate(page, ".sign-out")
  await exists(page, "#username")
  await verify(null)
  await visit(website + article)
  await expectText(reply + " .comment-markdown", "Add cranberry")
  await verify(null)

  for (const context of ["same-origin", site]) {
    const cookies = traffic.filter(
      r => r.site === context && r.cookieAttributes
    )
    assert.ok(cookies.some(r => r.method === "POST"))
    assert.ok(cookies.some(r => r.method === "DELETE"))
    for (const { cookieAttributes } of cookies) {
      assert.match(cookieAttributes!, /\bSecure\b/)
      assert.match(cookieAttributes!, /\bHttpOnly\b/)
      assert.match(
        cookieAttributes!,
        partitioned ? /SameSite=None/ : /SameSite=Strict/
      )
      assert.equal(cookieAttributes!.includes("Partitioned"), partitioned)
    }
  }
  assert.deepEqual([...foreign], [])
  console.log(
    "Approval, counts, unpublish and republish, cookie attributes, sign-out and no external page requests passed"
  )
}

const { values } = parseArgs({ options: { image: { type: "string" } } })
for (const partitioned of [false, true])
  await withFixture(partitioned, exercise, values.image)
