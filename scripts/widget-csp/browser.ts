import assert from "node:assert/strict"
import { setTimeout as pause } from "node:timers/promises"
import type { Page } from "../measure-embed-browser.ts"
import { hosts, type Fixture } from "./fixture.ts"
import { controls, type Control, type Policy } from "./policies.ts"

const pixel =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"

const readControlResults = async (denied: string, pixel: string) => {
  const colorApplied = (id: string) =>
    getComputedStyle(document.getElementById(id)!).color === "rgb(1, 2, 3)"
  const imageLoaded = (src: string) => {
    const image = new Image()
    image.src = src
    return image.decode().then(
      () => image.naturalWidth > 0,
      () => false
    )
  }
  let evalAllowed = false
  try {
    evalAllowed = eval("1 + 1") === 2
  } catch {
    // An eval-blocking policy throws before executing the expression.
  }
  const [fontOrigin, connectionOrigin, imageOrigin, dataImage] =
    await Promise.all([
      document.fonts.load("16px CSPControl").then(
        faces => faces.length > 0,
        () => false
      ),
      fetch(denied + "/control-data").then(
        response => response.ok,
        () => false
      ),
      imageLoaded(denied + "/img/twitter-card-logo.png"),
      imageLoaded(pixel),
    ])
  return {
    inlineScript: Reflect.get(window, "controlInlineScript") === true,
    eval: evalAllowed,
    scriptOrigin: Reflect.get(window, "controlExternalScript") === true,
    inlineStyleElement: colorApplied("inline-element"),
    inlineStyleAttribute: colorApplied("inline-attribute"),
    stylesheetOrigin: colorApplied("external-style"),
    fontOrigin,
    connectionOrigin,
    imageOrigin,
    dataImage,
  }
}

export const setUpControls = (fixture: Fixture) => {
  const { denied, service } = fixture.origins
  fixture.resources.set(hosts.service + "/control.js", {
    type: "text/javascript",
    body: `window.addEventListener("load", async () => {
      window.cspControlResult = await (${readControlResults})(${JSON.stringify(denied)}, ${JSON.stringify(pixel)})
    })`,
  })
  fixture.resources.set(hosts.service + "/control.css", {
    type: "text/css",
    body: `@font-face { font-family: CSPControl; src: url("${denied}/font/IBMPlexSans-Regular.woff2") }`,
  })
  fixture.resources.set(hosts.denied + "/control.js", {
    type: "text/javascript",
    body: "window.controlExternalScript = true",
  })
  fixture.resources.set(hosts.denied + "/control.css", {
    type: "text/css",
    body: "#external-style { color: rgb(1, 2, 3) }",
  })
  fixture.resources.set(hosts.denied + "/control-data", {
    type: "text/plain",
    body: "fixture",
  })
  return `<!doctype html>
    <link rel="icon" href="${service}/favicon.ico">
    <link rel="stylesheet" href="${service}/control.css">
    <link rel="stylesheet" href="${denied}/control.css">
    <script defer src="${service}/control.js"></script>
    <script defer src="${denied}/control.js"></script>
    <script>window.controlInlineScript = true</script>
    <style>#inline-element { color: rgb(1, 2, 3) }</style>
    <div id="inline-element">Inline style element</div>
    <div id="inline-attribute" style="color: rgb(1, 2, 3)">Inline style attribute</div>
    <div id="external-style">External stylesheet</div>`
}

type Violation = {
  directive: string
  blocked: string
  source: string
  line: number
}

const readViolations = (page: Page) =>
  page.evaluate<Violation[]>("window.cspViolations")

const collectViolations = () => {
  const violations: Violation[] = []
  Reflect.set(window, "cspViolations", violations)
  const safeUrl = (value: string) => {
    if (value.startsWith("data")) return "data"
    if (!/^https?:/.test(value)) return value
    const { origin, pathname } = new URL(value)
    return origin + pathname
  }
  window.addEventListener(
    "securitypolicyviolation",
    (event: SecurityPolicyViolationEvent) => {
      if (event.disposition !== "enforce") return
      violations.push({
        directive: event.effectiveDirective,
        blocked: safeUrl(event.blockedURI),
        source: safeUrl(event.sourceFile),
        line: event.lineNumber,
      })
    }
  )
}

export const navigate = async (page: Page, url: string, header?: string) => {
  await page.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `(${collectViolations})()`,
  })
  const received = Promise.withResolvers<string | undefined | null>()
  const off = page.on(event => {
    if (event.method !== "Network.responseReceived") return
    const { response, type } = event.params as {
      response: { url: string; headers: Record<string, string> }
      type: string
    }
    if (type !== "Document" || response.url !== url) return
    received.resolve(
      Object.entries(response.headers).find(
        ([name]) => name.toLowerCase() === "content-security-policy"
      )?.[1]
    )
  })
  const timeout = setTimeout(() => received.resolve(null), 8000)
  try {
    const { errorText } = await page.send<{ errorText?: string }>(
      "Page.navigate",
      { url }
    )
    assert.equal(
      errorText,
      undefined,
      `Could not navigate to ${url}: ${errorText}`
    )
    const observed = await received.promise
    assert.equal(observed, header, "Unexpected document CSP response header")
    return observed
  } finally {
    clearTimeout(timeout)
    off()
  }
}

export const waitFor = async <T>(
  page: Page,
  expression: string,
  label: string
) => {
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    const result = await page.evaluate<T>(expression).catch(error => {
      if (
        !/execution context.*(destroyed|not found)|Cannot find context/i.test(
          error.message
        )
      )
        throw error
    })
    if (result) return result
    await pause(40)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

export const exists = (page: Page, selector: string) =>
  waitFor(
    page,
    `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
    selector
  )

const focusVisible = (page: Page, selector: string) =>
  waitFor(
    page,
    `(() => {
    const element = document.querySelector(${JSON.stringify(selector)})
    if (!element || element.disabled) return false
    element.scrollIntoView({ block: "nearest", behavior: "instant" })
    const { x, y, width, height } = element.getBoundingClientRect()
    if (!element.contains(document.elementFromPoint(x + width / 2, y + height / 2))) return false
    element.focus({ preventScroll: true })
    return document.activeElement === element
  })()`,
    `visible and focusable ${selector}`
  )

export const activate = async (page: Page, selector: string) => {
  await focusVisible(page, selector)
  // Use browser keyboard input so focus and post-auth relayout cannot move
  // a button between a pointer press and release.
  const key = { code: "Space", key: " ", windowsVirtualKeyCode: 32, text: " " }
  await page.send("Input.dispatchKeyEvent", { ...key, type: "keyDown" })
  await page.send("Input.dispatchKeyEvent", { ...key, type: "keyUp" })
}

export const click = async (page: Page, selector: string) => {
  const point = await waitFor<{ x: number; y: number }>(
    page,
    `(async () => {
    const element = document.querySelector(${JSON.stringify(selector)})
    if (!element || element.disabled) return
    element.scrollIntoView({ block: "nearest", behavior: "instant" })
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const { x, y, width, height } = element.getBoundingClientRect()
    const center = { x: x + width / 2, y: y + height / 2 }
    if (element.contains(document.elementFromPoint(center.x, center.y))) return center
  })()`,
    `clickable ${selector}`
  )
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point })
  for (const type of ["mousePressed", "mouseReleased"])
    await page.send("Input.dispatchMouseEvent", {
      type,
      ...point,
      button: "left",
      clickCount: 1,
    })
}

export const typeText = async (page: Page, selector: string, text: string) => {
  await focusVisible(page, selector)
  await page.send("Input.insertText", { text })
  assert.equal(
    await page.evaluate(
      `document.querySelector(${JSON.stringify(selector)}).value`
    ),
    text
  )
}

export const verifyControls = async (
  page: Page,
  fixture: Fixture,
  url: string,
  policy: Policy
) => {
  await navigate(page, url, policy.header)
  const probes = await waitFor<Record<Control, boolean>>(
    page,
    "window.cspControlResult",
    "CSP control probes"
  )
  const blocked = new Set(policy.blocked)
  for (const control of controls)
    assert.equal(
      probes[control],
      !blocked.has(control),
      `Unexpected control result for ${control}`
    )

  const denied = fixture.origins.denied
  const expected: Record<Control, [string, string]> = {
    inlineScript: ["script-src-elem", "inline"],
    eval: ["script-src", "eval"],
    scriptOrigin: ["script-src-elem", denied],
    inlineStyleElement: ["style-src-elem", "inline"],
    inlineStyleAttribute: ["style-src-attr", "inline"],
    stylesheetOrigin: ["style-src-elem", denied],
    fontOrigin: ["font-src", denied],
    connectionOrigin: ["connect-src", denied],
    imageOrigin: ["img-src", denied],
    dataImage: ["img-src", "data"],
  }
  const violationKeys = ({ directive, blocked }: Violation) =>
    `${directive}:${blocked.startsWith(denied) ? denied : blocked}`
  const violations = await readViolations(page)
  assert.deepEqual(
    [...new Set(violations.map(violationKeys))].sort(),
    [...blocked].map(control => expected[control].join(":")).sort(),
    "Negative-control CSP violations"
  )
  return { probes, violations }
}

export const observeRead = async (page: Page) => {
  await waitFor(
    page,
    'document.querySelector("#csp-marker .comment-markdown strong")?.textContent === "formatted CSP marker"',
    "formatted fixture comment"
  )
  const avatarSelector = "#csp-marker .user-avatar img"
  const placeholder =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
  // The generated source changes even under policies that block its decoding.
  await waitFor(
    page,
    `(() => {
      const source = document.querySelector("${avatarSelector}")?.getAttribute("src")
      return source && source !== "${placeholder}"
    })()`,
    "generated fixture avatar to replace the placeholder"
  )
  const result = await page.evaluate<{
    font: string
    loadedFonts: string[]
    avatarDecoded: boolean
    avatarWidth: number
    avatarRendered: number
  }>(`(async () => {
    const comment = document.querySelector("#csp-marker .comment-markdown")
    const font = getComputedStyle(comment).fontFamily
    const avatar = document.querySelector("${avatarSelector}")
    const avatarDecoded = await avatar.decode().then(() => true, () => false)
    await document.fonts.ready
    return {
      font,
      loadedFonts: [...new Set([...document.fonts].filter(font => font.status === "loaded").map(font => font.family))],
      avatarDecoded,
      avatarWidth: avatar.naturalWidth,
      avatarRendered: avatar.getBoundingClientRect().width
    }
  })()`)
  assert.match(result.font, /SimpleComment/i)
  assert.ok(
    result.loadedFonts.some(family => /SimpleComment comment/i.test(family)),
    "Widget comment font must load"
  )
  assert.ok(
    result.loadedFonts.some(family => /SimpleComment interface/i.test(family)),
    "Widget interface font must load"
  )
  return result
}

export { readViolations }
