/// <reference types="cypress" />
import { sessionClaim } from "../../fixtures/session"
import { serveWidget } from "../../fixtures/widget-host"

const api = "/.netlify/functions"
const discussionId = "http-localhost-5000"
const form = "form.comment-form"
const submit = `${form} .comment-submit-button`
const draft = "A draft typed while checking the session"
const status = "Checking your session…"

const holdGet = (url, response, alias) => {
  let release
  const pending = new Promise(resolve => {
    release = resolve
  })
  cy.intercept("GET", url, request =>
    pending.then(() => request.reply(response))
  ).as(alias)
  return () => cy.then(() => release())
}

const beginDraft = () => {
  cy.clock(null, ["setTimeout", "clearTimeout"])
  cy.visit("/")
  cy.wait("@topic")
  cy.get(`${form} .comment-field`).should("be.enabled").type(draft)
  cy.get(submit).should("be.disabled")
  // The form handler also protects the draft from a direct submit event.
  cy.get(form).trigger("submit")
  cy.get("@writes.all").should("have.length", 0)
  cy.contains(form, "Authentication is already in progress.").should(
    "not.exist"
  )
}

const assertDraft = () =>
  cy.get(`${form} .comment-field`).should("have.value", draft)

describe("Comment submission during the initial session check", () => {
  beforeEach(() => {
    serveWidget()
    cy.intercept("GET", `${api}/topic/${discussionId}`, {
      statusCode: 200,
      body: {
        id: discussionId,
        title: "Test discussion",
        dateCreated: "2026-01-01T00:00:00.000Z",
        replies: [],
      },
    }).as("topic")
  })

  for (const slow of [false, true]) {
    it(`keeps the draft and allows guest validation after a ${slow ? "slow" : "fast"} signed-out check`, () => {
      const releaseVerify = holdGet(
        `${api}/verify`,
        { statusCode: 401, body: "Unauthenticated" },
        "verify"
      )
      cy.intercept("POST", `${api}/**`).as("writes")
      beginDraft()

      cy.tick(1999)
      cy.contains(form, status).should("not.exist")
      if (slow) {
        cy.tick(1)
        cy.contains(`${form} [role="status"]`, status).should("be.visible")
        cy.get(submit).should("be.disabled")
      }

      releaseVerify()
      cy.wait("@verify")
      cy.get(`${form} #guest-name`).should("be.visible")
      cy.get(submit).should("be.enabled")
      cy.tick(2000)
      cy.contains(form, status).should("not.exist")
      assertDraft()
      cy.get("@writes.all").should("have.length", 0)

      cy.get(submit).click()
      cy.get(`${form} #guest-name`)
        .closest(".input-field")
        .should("have.class", "is-error")
      cy.get(`${form} #guest-email`)
        .closest(".input-field")
        .should("have.class", "is-error")
      assertDraft()
      cy.get("@writes.all").should("have.length", 0)
    })
  }

  it("waits for the signed-in profile and posts only on a fresh submit", () => {
    const user = {
      id: "testuser",
      name: "Test User",
      email: "test@example.com",
    }
    const releaseVerify = holdGet(
      `${api}/verify`,
      { statusCode: 200, body: sessionClaim(user.id) },
      "verify"
    )
    const releaseProfile = holdGet(
      `${api}/user/${user.id}`,
      { statusCode: 200, body: user },
      "profile"
    )
    cy.intercept("POST", `${api}/**`, request => {
      expect(new URL(request.url).pathname).to.equal(
        `${api}/comment/${discussionId}`
      )
      expect(request.body).to.equal(draft)
      request.reply({
        statusCode: 201,
        body: {
          id: "submitted-comment",
          parentId: discussionId,
          text: draft,
          dateCreated: "2026-01-01T00:00:00.000Z",
          user,
        },
      })
    }).as("writes")
    beginDraft()

    cy.tick(2000)
    cy.contains(`${form} [role="status"]`, status).should("be.visible")
    releaseVerify()
    cy.wait("@verify")
    cy.get(submit).should("be.disabled")
    cy.contains(form, status).should("be.visible")

    releaseProfile()
    cy.wait("@profile")
    cy.get("#self-user-id").should("contain.text", `@${user.id}`)
    cy.get(submit).should("be.enabled")
    cy.contains(form, status).should("not.exist")
    assertDraft()
    cy.get("@writes.all").should("have.length", 0)

    cy.get(submit).click()
    cy.wait("@writes").its("response.statusCode").should("eq", 201)
    cy.contains("article.comment-body", draft).should("be.visible")
    cy.get("@writes.all").should("have.length", 1)
  })
})
