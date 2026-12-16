/// <reference types="cypress" />

const placeholder = '<div id="simple-comment"></div>'
const entry = '<script type="module" src="/js/simple-comment.js"></script>'
const defaultId = "http-localhost-5000"
const api = "/.netlify/functions"

// Serve an ordinary host page only inside Cypress. Observe the first mount
// without changing the widget or replaying any browser events.
const visit = (body, head = "") => {
  cy.intercept("GET", "/", {
    headers: { "content-type": "text/html" },
    body: `<!doctype html><html><head><title>Host page</title>
      <link rel="stylesheet" href="/css/simple-comment-style.css">
      ${head}</head><body>${body}</body></html>`,
  })
  cy.visit("/", {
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
      ids.map(id => `${Cypress.config("baseUrl")}${api}/topic/${id}`)
    )
  })
}

describe("Production widget initialization", () => {
  beforeEach(() => {
    cy.intercept("GET", `${Cypress.config("baseUrl")}${api}/verify`, {
      statusCode: 401,
    }).as("verify")
    cy.intercept("GET", `${api}/topic/*`, req => {
      const id = req.url.split("/").pop()
      req.reply({
        body: {
          id,
          title: id,
          replies: [
            {
              id: `${id}-comment`,
              parentId: id,
              text: `Discussion ${id}`,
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
          r => new URL(r.name).pathname === `${api}/topic/${defaultId}`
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
    cy.intercept(
      { method: "GET", url: `${api}/topic/chosen`, times: 1 },
      { statusCode: 404, body: "Topic 'chosen' not found" }
    ).as("missing")
    cy.intercept("POST", `${api}/topic`, { statusCode: 200, body: {} }).as(
      "create"
    )
    visit(`${placeholder}<div id="custom"></div>${entry}<script type="module">
      window.record("configure")
      window.setSimpleCommentOptions({target: document.getElementById("custom"), title: "Chosen title"})
      window.setSimpleCommentDiscussion("chosen")
    </script>`)
    cy.window()
      .its("events")
      .should("deep.equal", [
        "configure:interactive",
        "ready:interactive",
        "mounted:interactive",
        "load:complete",
      ])
    cy.wait("@missing")
    cy.wait("@create").then(({ request }) => {
      const body = new URLSearchParams(request.body)
      expect(body.get("id")).to.equal("chosen")
      expect(body.get("title")).to.equal("Chosen title")
    })
    expectWidget("#custom", "chosen")
    cy.get("#simple-comment").should("be.empty")
    expectRequests("chosen")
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
