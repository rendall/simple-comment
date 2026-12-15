/// <reference types="cypress" />
import { sessionClaim, waitForSignedInDiscussion } from "../../fixtures/session"
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const discussionId = "http-localhost-5000"
const user = { id: "markdown-author", name: "Markdown author" }
const dateCreated = new Date().toISOString()
const comment = (id, text) => ({
  id,
  parentId: discussionId,
  dateCreated,
  text,
  user,
  isApproved: true,
})

const showDiscussion = (replies, isLocked = false) => {
  cy.intercept("GET", `/.netlify/functions/topic/${discussionId}`, req => {
    req.reply({
      statusCode: 200,
      body: {
        id: discussionId,
        title: "Markdown comments",
        dateCreated,
        isLocked,
        replies,
      },
    })
  }).as("getTopic")
}

const enterText = (selector, text) => {
  cy.get(selector).invoke("val", text).trigger("input")
}

describe("Comment Markdown in the browser", () => {
  it("sends, reads, and edits the original source including compound emoji", () => {
    const posted = "**Original** 👩🏽‍💻\nSecond line"
    const revised = "*Revised* 👩🏽‍💻\nSecond line"
    const id = "markdown-editable"
    const replies = []
    showDiscussion(replies)

    cy.intercept("GET", "/.netlify/functions/verify", {
      statusCode: 200,
      body: sessionClaim(user.id),
    }).as("verifyUser")
    cy.intercept("GET", `/.netlify/functions/user/${user.id}`, {
      statusCode: 200,
      body: { ...user, email: "author@example.test" },
    }).as("getSelf")
    cy.intercept("POST", `/.netlify/functions/comment/${discussionId}`, req => {
      expect(req.body).to.equal(posted)
      const saved = comment(id, posted)
      replies.push(saved)
      req.reply({ statusCode: 201, body: saved })
    }).as("postComment")
    cy.intercept("PUT", `/.netlify/functions/comment/${id}`, req => {
      expect(req.body).to.equal(revised)
      const saved = comment(id, revised)
      replies[0] = saved
      req.reply({ statusCode: 200, body: saved })
    }).as("editComment")

    cy.visit("/")
    waitForSignedInDiscussion(user.id)
    enterText("form.comment-form .comment-field", posted)
    cy.get("form.comment-form .comment-submit-button").click()
    cy.wait("@postComment")
    cy.get(`#${id} .comment-markdown strong`).should("have.text", "Original")
    cy.get(`#${id} .comment-markdown`).should("contain.text", "👩🏽‍💻")

    cy.reload()
    waitForSignedInDiscussion(user.id)
    cy.get(`#${id} .overflow-menu-button`).click()
    cy.get(`#${id} .comment-edit-button`).click()
    const editField = `#${id} form.comment-form .comment-field`
    cy.get(editField).should("have.value", posted)
    enterText(editField, revised)
    cy.get(`#${id} .comment-update-button`).click()
    cy.wait("@editComment")
    cy.get(`#${id} .comment-markdown em`).should("have.text", "Revised")
    cy.get(`#${id} .comment-markdown`).should("contain.text", "👩🏽‍💻")
  })

  it("preserves visible whitespace and handles mixed-direction formatting", () => {
    const url = "https://example.test/page?q=one#section"
    showDiscussion(
      [
        comment("inline", "id**io**t"),
        comment("space", "**idi** *ot*"),
        comment("soft", "idi\not"),
        comment("hard", "idi  \not"),
        comment("paragraphs", "idi\n\not"),
        comment("items", "- idi\n- ot"),
        comment("strike", "~~idiot~~"),
        comment("multiline", "Hello everyone.\nI have a question.\nThank you."),
        comment("hebrew", `שלום **עולם** ${url} לכולם\n\nAn English paragraph`),
        comment("arabic", `مرحبًا *بكم* ${url} جميعًا`),
      ],
      true
    )
    cy.intercept("GET", "/.netlify/functions/verify", { statusCode: 401 })
    cy.visit("/")
    cy.wait("@getTopic")

    cy.get("#inline .comment-markdown p").should("have.text", "idiot")
    cy.get("#space .comment-markdown p").should("have.text", "idi ot")
    cy.get("#soft .comment-markdown p br, #hard .comment-markdown p br").should(
      "have.length",
      2
    )
    cy.get("#paragraphs .comment-markdown p").should("have.length", 2)
    cy.get("#items .comment-markdown li").should("have.length", 2)
    cy.get("#strike .comment-markdown s").should("have.text", "idiot")
    cy.get("#multiline .comment-markdown p br").should("have.length", 2)

    cy.get("#hebrew .comment-markdown p")
      .first()
      .should("have.css", "direction", "rtl")
    cy.get("#hebrew .comment-markdown p")
      .last()
      .should("have.css", "direction", "ltr")
    cy.get("#hebrew .comment-markdown strong").should("have.text", "עולם")
    cy.get("#arabic .comment-markdown p").should("have.css", "direction", "rtl")
    cy.get("#arabic .comment-markdown em").should("have.text", "بكم")
    cy.get("#hebrew .comment-markdown a, #arabic .comment-markdown a").each(
      link => {
        expect(link).to.have.text(url)
        expect(link).to.have.attr("href", url)
        expect(link).to.have.css("direction", "ltr")
      }
    )
  })
})
