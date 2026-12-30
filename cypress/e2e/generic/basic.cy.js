/// <reference types="cypress" />
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const rootId = "VWvscAzMyN19HcHO"
const buildDiscussion = (discussionId, commentText) => ({
  id: rootId,
  discussionId,
  isLocked: false,
  title: `Discussion ${discussionId}`,
  dateCreated: "2023-05-05T06:11:26.781Z",
  replies: [
    {
      id: "Km7pQ2nRx8Ld4sZa",
      text: commentText,
      dateCreated: "2023-05-05T06:12:26.781Z",
      parentId: rootId,
      user: {
        id: "guest-baseline-user",
        name: "Baseline User",
      },
    },
  ],
})

const stubDiscussionBootstrap = (discussionId, commentText) => {
  cy.intercept("GET", "/.netlify/functions/verify", {
    statusCode: 401,
    body: { message: "Unauthenticated" },
  }).as("verifyUser")

  cy.intercept("POST", "/.netlify/functions/topic/*", req => {
    expect(req.method).to.equal("POST")
    expect(new URL(req.url).pathname).to.equal(
      "/.netlify/functions/topic/" + encodeURIComponent(discussionId)
    )
    req.reply({
      statusCode: 200,
      body: buildDiscussion(discussionId, commentText),
    })
  }).as("getTopic")
}

describe("Simple Comment frontend", () => {
  it("auto-inits into #simple-comment and loads the default discussion", () => {
    const discussionId = "/"
    const commentText = "Auto-init baseline discussion"

    stubDiscussionBootstrap(discussionId, commentText)

    cy.visit("/?source=home#comments")
    cy.wait("@getTopic")
    cy.contains("article.comment-body p", commentText).should("be.visible")
    cy.reload()
    cy.wait("@getTopic")
    cy.get("#simple-comment")
      .should("exist")
      .within(() => {
        cy.get(".simple-comment").should("exist")
        cy.get(".simple-comment-discussion").should("exist")
        cy.contains("article.comment-body p", commentText).should("exist")
      })
  })

  it("uses setSimpleCommentDiscussion before load for configured bootstrap", () => {
    const discussionId = "configured-discussion"
    const commentText = "Configured discussion baseline"

    stubDiscussionBootstrap(discussionId, commentText)

    cy.visit("/cypress/configured-discussion-host.html")

    cy.wait("@getTopic")
    cy.get("#simple-comment")
      .should("exist")
      .within(() => {
        cy.get(".simple-comment").should("exist")
        cy.get(".simple-comment-discussion").should("exist")
        cy.contains("article.comment-body p", commentText).should("exist")
      })
  })
})
