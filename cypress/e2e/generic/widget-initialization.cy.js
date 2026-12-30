/// <reference types="cypress" />

const placeholder = '<div id="simple-comment"></div>'
const entry = '<script type="module" src="/js/simple-comment.js"></script>'
const defaultId = "/"
const api = "/.netlify/functions"
const topicPath = id => `${api}/topic/${encodeURIComponent(id)}`

// Serve an ordinary host page only inside Cypress. Observe the first mount
// without changing the widget or replaying any browser events.
const visit = (body, head = "", address = "/", title = "Host page") => {
  // Cypress makes a Node request before the browser can serialize Unicode.
  const { pathname, href } = new URL(address, Cypress.config("baseUrl"))
  cy.intercept(
    { method: "GET", pathname },
    {
      headers: { "content-type": "text/html; charset=utf-8" },
      body: `<!doctype html><html><head><title>${title}</title>
      <link rel="stylesheet" href="/css/simple-comment-style.css">
      ${head}</head><body>${body}</body></html>`,
    }
  )
  cy.visit(href, {
    onBeforeLoad(win) {
      const doc = win.document
      win.events = []
      win.record = name => win.events.push(`${name}:${doc.readyState}`)
      doc.addEventListener("DOMContentLoaded", () => win.record("ready"))
      win.addEventListener("load", () => win.record("load"))
      const observer = new win.MutationObserver(() => {
        if (doc.querySelector(".simple-comment")) {
          win.record("mounted")
          observer.disconnect()
        }
      })
      observer.observe(doc, { childList: true, subtree: true })
    },
  })
}

const expectWidget = (target = "#simple-comment", id = defaultId) => {
  cy.get(`${target} > .simple-comment`)
    .should("have.length", 1)
    .find(".comment-markdown p")
    .should("be.visible")
    .and("have.text", `Discussion ${id}`)
}

const expectRequests = (...ids) => {
  cy.get("@verify.all").should("have.length", ids.length)
  cy.get("@topic.all").should(requests => {
    const urls = requests.map(({ request }) => request.url)
    expect(urls).to.have.members(
      ids.map(id => Cypress.config("baseUrl") + topicPath(id))
    )
  })
}

describe("Production widget initialization", () => {
  beforeEach(() => {
    cy.intercept("GET", `${Cypress.config("baseUrl")}${api}/verify`, {
      statusCode: 401,
    }).as("verify")
    const roots = new Map()
    cy.intercept("POST", `${api}/topic/*`, req => {
      const discussionId = decodeURIComponent(
        new URL(req.url).pathname.split("/").pop()
      )
      if (!roots.has(discussionId)) roots.set(discussionId, roots.size)
      const index = roots.get(discussionId)
      const id = `VWvscAzMyN19HcH${index}`
      req.reply({
        body: {
          id,
          discussionId,
          title: discussionId,
          isLocked: false,
          replies: [
            {
              id: `Km7pQ2nRx8Ld4sZ${index}`,
              parentId: id,
              text: `Discussion ${discussionId}`,
              dateCreated: "2026-01-01T12:00:00Z",
              user: { id: "reader", name: "Reader" },
            },
          ],
        },
      })
    }).as("topic")
  })

  for (const inHead of [true, false]) {
    it(`starts once with the module in the ${inHead ? "head" : "body"}`, () => {
      visit(inHead ? placeholder : placeholder + entry, inHead ? entry : "")
      expectWidget()
      expectRequests(defaultId)
      cy.window().then(win => {
        // Count startup scripts before the discussion can trigger deferred Markdown.
        const resources = win.performance.getEntriesByType("resource")
        const topic = resources.find(
          r => new URL(r.name).pathname === topicPath(defaultId)
        )
        const scripts = resources.filter(
          r =>
            r.startTime <= topic.startTime &&
            new URL(r.name).pathname.endsWith(".js")
        )
        expect(
          scripts.map(script => new URL(script.name).pathname)
        ).to.deep.equal(["/js/simple-comment.js"])
      })
    })
  }

  for (const address of [
    "/?source=search#latest",
    "/About",
    "/about",
    "/about/",
    "/about//",
    "/about/index.html",
    "/blog/Spring Festival",
    "/a/b/",
    "/a%2Fb/",
    "/a%2fb/",
    "/a%252Fb/",
    "/春/🌷",
  ]) {
    it(`loads only the browser pathname for ${address}`, () => {
      const id = new URL(address, Cypress.config("baseUrl")).pathname
      visit(placeholder + entry, "", address, "Another title")
      cy.location("pathname").should("equal", id)
      cy.get("@topic")
        .its("request.body")
        .should(body => {
          expect(JSON.parse(body)).to.deep.equal({
            url: Cypress.config("baseUrl") + id,
            title: "Another title",
          })
        })
      expectWidget("#simple-comment", id)
      expectRequests(id)
    })
  }

  for (const id of [
    "winter-festival",
    "/blog/Spring Festival",
    "/blog/Spring%20Festival",
    "/é🌷",
    "/e\u0301🌷",
    "/%C3%A9",
    "/a%2Fb/",
    "/50%",
  ]) {
    it(`honors the explicit identifier ${id} on another page`, () => {
      const body = `${placeholder}${entry}<script type="module">
        window.setSimpleCommentDiscussion(${JSON.stringify(id)})
      </script>`
      visit(body, "", "/one/?source=search#latest")
      expectWidget("#simple-comment", id)
      if (id === "winter-festival") {
        visit(body, "", "/two/", "Another title")
        expectWidget("#simple-comment", id)
        expectRequests(id, id)
      } else expectRequests(id)
    })
  }

  it("never substitutes a default for an invalid explicit selection", () => {
    visit(`${placeholder}${entry}<script type="module">
      window.setSimpleCommentOptions({discussionId: "broken/name"})
    </script>`)
    cy.get(".simple-comment-discussion [role=alert]").should("be.visible")
    cy.get("@topic.all").should("have.length", 0)
  })

  it("falls back to the body when the placeholder is absent", () => {
    visit(entry)
    expectWidget("body")
    expectRequests(defaultId)
  })

  it("finds a placeholder added by the following module", () => {
    visit(`${entry}<script type="module">
      window.record("insert")
      const target = document.createElement("div")
      target.id = "simple-comment"
      document.body.append(target)
    </script>`)
    cy.window()
      .its("events")
      .should("deep.equal", [
        "insert:interactive",
        "ready:interactive",
        "mounted:interactive",
        "load:complete",
      ])
    expectWidget()
    expectRequests(defaultId)
  })

  it("accepts options before DOMContentLoaded while interactive", () => {
    const chosen = "/a+b&title=50%"
    const title = "Chosen title +&=50%"
    cy.intercept(
      { method: "POST", url: topicPath(chosen), times: 1 },
      { statusCode: 404, body: `Topic '${chosen}' not found` }
    ).as("missing")
    cy.intercept("POST", `${api}/topic`, {
      statusCode: 201,
      body: "Created",
    }).as("create")
    visit(`${placeholder}<div id="custom"></div>${entry}<script type="module">
      window.record("configure")
      window.setSimpleCommentOptions({target: document.getElementById("custom"), title: ${JSON.stringify(title)}})
      window.setSimpleCommentDiscussion(${JSON.stringify(chosen)})
    </script>`)
    cy.window()
      .its("events")
      .should("deep.equal", [
        "configure:interactive",
        "ready:interactive",
        "mounted:interactive",
        "load:complete",
      ])
    cy.wait("@missing").then(({ request }) => {
      expect(JSON.parse(request.body)).to.deep.equal({
        url: Cypress.config("baseUrl") + "/",
        title: "Host page",
      })
    })
    cy.wait("@create").then(({ request }) => {
      expect([...new URLSearchParams(request.body)]).to.deep.equal([
        ["discussionId", chosen],
        ["title", title],
        ["isLocked", "false"],
      ])
    })
    expectWidget("#custom", chosen)
    cy.get("#simple-comment").should("be.empty")
    expectRequests(chosen)
  })

  for (const event of ["DOMContentLoaded", "load"]) {
    it(`starts when inserted after ${event}`, () => {
      // A script inserted during DOMContentLoaded delays load until it runs.
      visit(`${placeholder}<script>
        window.addEventListener("${event}", () => {
          const script = document.createElement("script")
          script.type = "module"
          script.src = "/js/simple-comment.js"
          script.onload = () => window.record("evaluated")
          document.head.append(script)
        })
      </script>`)
      const phase = event === "load" ? "complete" : "interactive"
      cy.window()
        .its("events")
        .should(events => {
          expect(events[0]).to.equal("ready:interactive")
          expect(events).to.include(`evaluated:${phase}`)
          expect(events).to.include(`mounted:${phase}`)
        })
      expectWidget()
      expectRequests(defaultId)
    })
  }

  it("accepts duplicate inclusion of the same module URL", () => {
    visit(placeholder + entry + entry)
    expectWidget()
    expectRequests(defaultId)
  })

  it("keeps the original manual mount through automatic startup", () => {
    visit(`${placeholder}${entry}<script type="module">
      window.loadSimpleComment({discussionId: "original"})
      window.original = document.querySelector(".simple-comment")
    </script>`)
    cy.get(".simple-comment").should("have.length", 1)
    cy.window().then(win => {
      expect(win.document.querySelector(".simple-comment")).to.equal(
        win.original
      )
    })
    expectWidget("#simple-comment", "original")
    expectRequests("original")
  })

  it("ignores another manual call on an occupied target", () => {
    visit(placeholder + entry)
    expectWidget()
    cy.window().then(win => {
      const first = win.document.querySelector(".simple-comment")
      win.loadSimpleComment({ discussionId: "replacement" })
      expect(win.document.querySelector(".simple-comment")).to.equal(first)
    })
    expectWidget()
    expectRequests(defaultId)
  })

  for (const startup of ["manual", "automatic"]) {
    it(`ignores a nested call during ${startup} mounting`, () => {
      // A host can wrap fetch and call back into the widget before mount returns.
      visit(`${placeholder}${entry}<script type="module">
        const originalFetch = window.fetch
        window.fetch = (...args) => {
          window.fetch = originalFetch
          window.record("nested")
          window.loadSimpleComment({ discussionId: "nested" })
          return originalFetch(...args)
        }
        if ("${startup}" === "manual") {
          window.loadSimpleComment({ cancel: true })
        }
      </script>`)
      cy.window().its("events").should("include", "nested:interactive")
      expectWidget()
      expectRequests(defaultId)
    })
  }

  it("rethrows a mount failure and lets the same element retry", () => {
    visit(`${placeholder}${entry}<script type="module">
      window.setSimpleCommentOptions({ cancel: true })
    </script>`)
    cy.window().then(win => {
      const target = win.document.getElementById("simple-comment")
      const error = new Error("Host rejected insertion")
      target.appendChild = () => {
        throw error
      }
      let thrown
      try {
        win.loadSimpleComment({ target })
      } catch (cause) {
        thrown = cause
      } finally {
        delete target.appendChild
      }
      expect(thrown).to.equal(error)
      win.loadSimpleComment({ target })
    })
    expectWidget()
    expectRequests(defaultId)
  })

  it("allows deliberate independent mounts after cancellation", () => {
    visit(`${placeholder}<div id="second"></div>${entry}<script type="module">
      window.setSimpleCommentOptions({cancel: true})
    </script>`)
    cy.window()
      .its("events")
      .should("deep.equal", ["ready:interactive", "load:complete"])
    cy.get(".simple-comment").should("not.exist")
    expectRequests()
    cy.window().then(win => {
      for (const id of ["simple-comment", "second"])
        win.loadSimpleComment({
          target: win.document.getElementById(id),
          discussionId: id,
        })
    })
    expectWidget("#simple-comment", "simple-comment")
    expectWidget("#second", "second")
    cy.get("#simple-comment .comment-field").type("First draft")
    cy.get("#second .comment-field")
      .should("have.value", "")
      .type("Second draft")
    cy.get("#simple-comment .comment-field").should("have.value", "First draft")
    expectRequests("simple-comment", "second")
  })
})
