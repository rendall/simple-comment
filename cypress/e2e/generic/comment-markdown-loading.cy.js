/// <reference types="cypress" />
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const parserChunk = "**/assets/comment-markdown-*.js"
const dateCreated = "2026-01-01T12:00:00.000Z"

const comment = (discussionId, id, text, status) => ({
  id,
  parentId: discussionId,
  text,
  dateCreated,
  user: { id: "markdown-author", name: "Markdown author" },
  isApproved: true,
  ...status,
})

const discussion = (id, replies) => ({
  id,
  title: id,
  isLocked: false,
  dateCreated,
  replies,
})

const hold = () => {
  let release
  const pending = new Promise(resolve => {
    release = resolve
  })
  return { pending, release }
}

const serveUncached = request =>
  request.continue(response => {
    response.headers["cache-control"] = "no-store"
  })

const mockDiscussion = (id, replies) =>
  cy.intercept("GET", `**/.netlify/functions/topic/${id}`, {
    statusCode: 200,
    body: discussion(id, replies),
  })

const mountWidget = (targetId, discussionId) =>
  cy.window().then(win => {
    const target = win.document.createElement("div")
    target.id = targetId
    win.document.body.append(target)
    win.loadSimpleComment({ target, discussionId, title: discussionId })
  })

describe("Deferred Markdown downloads in the production widget", () => {
  beforeEach(() => {
    cy.intercept("GET", "**/.netlify/functions/verify", { statusCode: 401 })
  })

  for (const hasPlaceholder of [false, true]) {
    it(`skips the download while loading and with ${hasPlaceholder ? "only a placeholder" : "no comments"}`, () => {
      const id = "markdown-dormant"
      const topic = hold()
      let requests = 0
      const replies = hasPlaceholder
        ? [
            comment(id, "redacted", null, {
              isApproved: false,
              isManuallyHeld: true,
            }),
          ]
        : []
      cy.intercept("GET", parserChunk, request => {
        requests += 1
        serveUncached(request)
      })
      cy.intercept("GET", `**/.netlify/functions/topic/${id}`, request =>
        topic.pending.then(() =>
          request.reply({ statusCode: 200, body: discussion(id, replies) })
        )
      ).as("topic")

      cy.visit(`/?topicId=${id}`)
      cy.get("#simple-comment .skeleton-comment").should("exist")
      cy.then(() => {
        expect(requests).to.equal(0)
        topic.release()
      })

      cy.wait("@topic")
      cy.get("#simple-comment .skeleton-comment").should("not.exist")
      if (hasPlaceholder)
        cy.contains("Hidden pending moderation.").should("be.visible")
      cy.get("#simple-comment .comment-markdown").should("not.exist")
      cy.then(() => expect(requests).to.equal(0))
    })
  }

  it("starts with a plain body and shares the load across the Icebreakers and regular widgets", () => {
    const id = "lazy-markdown"
    const regular = "markdown-regular"
    const later = "markdown-later"
    const download = hold()
    let requests = 0
    mockDiscussion(id, [comment(id, "first-plain", "שלום לכולם\nSecond line")])
    mockDiscussion(regular, [
      comment(regular, "matching-body", "**Second widget**"),
    ])
    mockDiscussion(later, [comment(later, "later-body", "**Later body**")])
    cy.intercept("GET", parserChunk, request => {
      requests += 1
      return download.pending.then(() => serveUncached(request))
    }).as("parser")

    cy.visit("/icebreakers/", {
      onBeforeLoad(win) {
        win.history.replaceState(null, "", `/icebreakers/${id}`)
        win.localStorage.setItem(
          "icebreakerQuestions",
          JSON.stringify(["Lazy Markdown"])
        )
        win.localStorage.setItem(
          "icebreakerQuestionsTimeStamp",
          "9999999999999"
        )
      },
    })
    cy.contains(".question-of-the-day", "Lazy Markdown").should("be.visible")
    cy.get('#first-plain .comment-markdown > p[dir="auto"]').should(
      paragraphs => {
        expect(paragraphs).to.have.length(2)
        const [hebrew, english] = paragraphs
        const view = hebrew.ownerDocument.defaultView
        expect(hebrew.textContent).to.equal("שלום לכולם")
        expect(view.getComputedStyle(hebrew).direction).to.equal("rtl")
        expect(english.textContent).to.equal("Second line")
        expect(view.getComputedStyle(english).direction).to.equal("ltr")
      }
    )
    cy.wrap(null).should(() => expect(requests).to.equal(1))

    mountWidget("regular-widget", regular)
    cy.get("#regular-widget .comment-markdown p").should(
      "have.text",
      "**Second widget**"
    )
    cy.then(() => {
      expect(requests).to.equal(1)
      download.release()
    })
    cy.wait("@parser")
    cy.get("#first-plain .comment-markdown br").should("exist")
    cy.get("#regular-widget .comment-markdown strong").should(
      "have.text",
      "Second widget"
    )

    mountWidget("later-widget", later)
    cy.get("#later-widget .comment-markdown strong").should(
      "have.text",
      "Later body"
    )
    cy.then(() => expect(requests).to.equal(1))
  })

  it("keeps source readable after a failed download and tries again on a fresh page", () => {
    const id = "markdown-recovery"
    const later = "markdown-after-failure"
    const source = "**Try again** and <em>literal</em>"
    let blocked = true
    let requests = 0
    mockDiscussion(id, [comment(id, "recoverable", source)])
    mockDiscussion(later, [comment(later, "unformatted", "**Still readable**")])
    cy.intercept("GET", parserChunk, request => {
      requests += 1
      if (blocked) {
        request.reply({
          statusCode: 503,
          headers: {
            "cache-control": "no-store",
            "content-type": "text/plain",
          },
          body: "Markdown chunk unavailable",
        })
      } else {
        serveUncached(request)
      }
    }).as("parser")

    cy.visit(`/?topicId=${id}`)
    cy.wait("@parser").its("response.statusCode").should("equal", 503)
    cy.get("#recoverable .comment-markdown p").should("have.text", source)
    cy.get("#recoverable .comment-markdown em").should("not.exist")
    mountWidget("later-widget", later)
    cy.get("#later-widget .comment-markdown p").should(
      "have.text",
      "**Still readable**"
    )
    cy.then(() => {
      expect(requests).to.equal(1)
      blocked = false
    })

    cy.reload()
    cy.wait("@parser").its("response.statusCode").should("equal", 200)
    cy.get("#recoverable .comment-markdown strong").should(
      "have.text",
      "Try again"
    )
    cy.then(() => expect(requests).to.equal(2))
  })
})
