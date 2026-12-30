/// <reference types="cypress" />
import { sessionClaim, waitForSignedInDiscussion } from "../../fixtures/session"
import { serveWidget } from "../../fixtures/widget-host"

const api = "/.netlify/functions"
const topic = "VWvscAzMyN19HcHO"
const user = { id: "author", name: "Test Author", email: "author@example.test" }
const original = {
  id: "original",
  parentId: topic,
  text: "Original text",
  dateCreated: new Date().toISOString(),
  user,
}
const unavailable =
  "The comment service is temporarily unavailable. Please try again later. (503)"

describe("Readable server errors", () => {
  beforeEach(serveWidget)

  it("shows a safe discussion error instead of inviting the first comment", () => {
    cy.intercept("GET", `${api}/verify`, { statusCode: 401 })
    cy.intercept("POST", `${api}/topic/%2F`, {
      statusCode: 503,
      body: { message: "Private details", stack: "Private stack" },
    })
    cy.visit("/")
    cy.get(".simple-comment-discussion > [role=alert]").should(
      "have.text",
      unavailable
    )
    cy.get(".instructions, .skeleton-comment").should("not.exist")
    cy.get("body").should("not.contain", "Private")
  })

  it("keeps login guidance readable after an empty response and a known text error", () => {
    cy.intercept("GET", `${api}/verify`, { statusCode: 401 })
    cy.intercept("POST", `${api}/topic/%2F`, {
      body: { id: topic, discussionId: "/", replies: [] },
    })
    cy.intercept("POST", `${api}/auth`, {
      statusCode: 401,
      body: "Bad credentials",
    })
    cy.intercept(
      { method: "POST", pathname: `${api}/auth`, times: 1 },
      { statusCode: 503, body: "" }
    )
    cy.visit("/")
    cy.get(".selection-tab-login").click()
    cy.get("#login-user-id").type(user.id)
    cy.get("#login-password").type("example")
    cy.get(".comment-submit-button").click()
    cy.get("#status-display").should("have.text", unavailable)
    cy.get(".comment-submit-button").click()
    cy.get("#status-display").should(
      "contain",
      "The password you entered is incorrect."
    )
  })

  for (const method of ["POST", "PUT"]) {
    it(`keeps the ${method} draft until a deliberate resubmission succeeds`, () => {
      const edit = method === "PUT"
      const draft = "Unsaved draft"
      cy.intercept("GET", `${api}/verify`, { body: sessionClaim(user.id) }).as(
        "verifyUser"
      )
      cy.intercept("GET", `${api}/user/${user.id}`, { body: user }).as(
        "getSelf"
      )
      cy.intercept("POST", `${api}/topic/%2F`, {
        body: { id: topic, discussionId: "/", replies: [original] },
      }).as("getTopic")
      let attempts = 0
      cy.intercept(
        method,
        `${api}/comment/${edit ? original.id : topic}`,
        req => {
          expect(req.body).to.equal(draft)
          if (++attempts === 1) {
            req.reply(503, {
              message: "Cannot connect to the database.",
              stack: "Private stack",
            })
          } else {
            req.reply(edit ? 200 : 201, {
              ...original,
              id: edit ? original.id : "new-comment",
              text: draft,
            })
          }
        }
      ).as("write")
      cy.visit("/")
      waitForSignedInDiscussion(user.id)
      if (edit) {
        cy.get("#original .overflow-menu-button").click()
        cy.get("#original .comment-edit-button").click()
      }
      const form = edit
        ? "#original form.comment-form"
        : ".simple-comment-discussion > form.comment-form"
      const submit = edit ? ".comment-update-button" : ".comment-submit-button"
      cy.get(form).find("textarea").clear().type(draft)
      cy.get(form).find(submit).click()
      cy.wait("@write")
      cy.get(form)
        .find("[role=alert]")
        .should("be.visible")
        .and("contain", "Cannot connect to the database.")
        .and("contain", "contact the site owner. (503)")
        .and("contain", "Your draft is still here.")
      cy.get("body").should("not.contain", "Private stack")
      cy.get(form).find("textarea").should("have.value", draft)
      cy.get("@write.all").should("have.length", 1)
      cy.get(form).find(submit).click()
      cy.wait("@write")
      cy.contains("article.comment-body p", draft).should("be.visible")
      cy.get("[role=alert]").should("not.exist")
      cy.get("@write.all").should("have.length", 2)
    })
  }
})
