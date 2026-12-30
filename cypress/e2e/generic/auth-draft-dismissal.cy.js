/// <reference types="cypress" />
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const api = "/.netlify/functions"
const cookie = "simple_comment_token"
const discussion = "auth-draft-dismissal"
const guestName = "Lifecycle Guest"
const startingText = "Starting comment for authentication smoke"
const discardedText = "This dismissed reply should never post"
const nextText = "This deliberate comment uses the recovered session"
const form = "form.comment-form"

const interceptRootPost = (discussionId, alias) => {
  let rootId
  cy.intercept("POST", `${api}/topic/${discussionId}`, req => {
    req.on("response", ({ statusCode, body }) => {
      if (statusCode === 200) rootId = body.id
    })
  })
  cy.intercept("POST", `${api}/comment/*`, req => {
    expect(new URL(req.url).pathname).to.equal(`${api}/comment/${rootId}`)
  }).as(alias)
}

describe("Draft dismissal during returning guest sign-in", () => {
  it("recovers the cookie session without posting the dismissed reply", () => {
    interceptRootPost(discussion, "seedComment")
    cy.visit(`/?topicId=${discussion}`)
    cy.get(`${form} #guest-name`).should("be.visible").type(guestName)
    cy.get(`${form} #guest-email`).type("lifecycle-guest@example.test")
    cy.get(`${form} .comment-field`).type(startingText)
    cy.get(`${form} .comment-submit-button`).click()

    cy.wait("@seedComment").then(({ response }) => {
      expect(response.statusCode).to.equal(201)
      const { id, user } = response.body
      const comment = `[id="${id}"]`
      cy.getCookie(cookie, { log: false }).should("exist")

      cy.clearCookie(cookie, { log: false })
      cy.reload()
      cy.get(`${comment} button.comment-reply-button`).click()
      cy.get(`${comment} ${form} #guest-name`).should("have.value", guestName)
      cy.get(`${comment} ${form} .comment-field`).type(discardedText)

      let releaseProfile
      let profileRequested = false
      const heldProfile = new Promise(resolve => {
        releaseProfile = resolve
      })
      cy.intercept("GET", `${api}/user/${user.id}`, request => {
        profileRequested = true
        return heldProfile.then(() => request.continue())
      }).as("profile")
      cy.intercept("POST", `${api}/auth`).as("recoverGuest")
      cy.intercept("POST", `${api}/comment/**`).as("postAfterRecovery")
      cy.get(`${comment} ${form} .comment-submit-button`).click()
      cy.wait("@recoverGuest").its("response.statusCode").should("equal", 200)
      cy.wrap(null).should(() => expect(profileRequested).to.equal(true))

      cy.get(
        ".simple-comment-discussion > .button-row > .comment-reply-button"
      ).click()
      cy.get(`${comment} ${form}`).should("not.exist")
      cy.then(() => releaseProfile())

      cy.wait("@profile").its("response.body.id").should("equal", user.id)
      cy.get("#self-user-name").should("contain", guestName)
      cy.getCookie(cookie, { log: false }).should("exist")
      cy.request({ url: `${api}/verify`, log: false })
        .its("body.user")
        .should("equal", user.id)
      cy.get("@postAfterRecovery.all").should("have.length", 0)

      cy.get(`${form} .comment-field`).should("be.visible").type(nextText)
      cy.get(`${form} .comment-submit-button`).click()
      cy.wait("@postAfterRecovery").then(({ request, response }) => {
        expect(request.body).to.equal(nextText)
        expect(response.statusCode).to.equal(201)
      })
      cy.contains("article.comment-body", nextText).should("be.visible")
      cy.contains("article.comment-body", discardedText).should("not.exist")

      cy.intercept("DELETE", `${api}/auth`).as("logout")
      cy.get("#log-out-button").click()
      cy.wait("@logout")
        .its("response.statusCode")
        .should("be.within", 200, 299)
      cy.get("#self-display").should("not.exist")
      cy.getCookie(cookie, { log: false }).should("be.null")
      cy.request({ url: `${api}/verify`, failOnStatusCode: false, log: false })
        .its("status")
        .should("equal", 401)
    })
  })
})

describe("Draft retry after a rejected guest name", () => {
  // Use the same harmless term configured in the disposable Functions build.
  const term = Cypress.env("displayNameTerm")
  const testWithTerms = term ? it : it.skip

  testWithTerms(
    "keeps the draft until a permitted guest name is submitted",
    () => {
      const topic = "display-name-rejection"
      const text = "This draft posts only after the name is accepted"

      cy.intercept("POST", `${api}/gauth`).as("guestSignup")
      interceptRootPost(topic, "postDraft")
      cy.visit(`/?topicId=${topic}`)
      cy.get(`${form} #guest-name`).should("be.visible").type(`Ari ${term}son`)
      cy.get(`${form} #guest-email`).type("display-name-fixture@example.test")
      cy.get(`${form} .comment-field`).type(text)
      cy.get(`${form} .comment-submit-button`).click()

      cy.wait("@guestSignup").its("response.statusCode").should("equal", 400)
      cy.contains("Please choose another display name.").should("be.visible")
      cy.getCookie(cookie, { log: false }).should("be.null")
      cy.get("@postDraft.all").should("have.length", 0)
      cy.get(`${form} .comment-field`).should("have.value", text)

      cy.get(`${form} #guest-name`).clear().type("Ari Example")
      cy.get(`${form} .comment-submit-button`).click()
      cy.wait("@guestSignup").its("response.statusCode").should("equal", 200)
      cy.wait("@postDraft").its("response.statusCode").should("equal", 201)
      cy.contains("article.comment-body", text).should("be.visible")
    }
  )
})
