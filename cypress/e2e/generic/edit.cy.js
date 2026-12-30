/// <reference types="cypress" />
import { sessionClaim, waitForSignedInDiscussion } from "../../fixtures/session"
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const rootId = "VWvscAzMyN19HcHO"
const userId = "testuser"
const commentId = `${rootId}-editable-comment`
const originalText = "Original editable comment"
const updatedText = "Updated deterministic comment"
const recentDate = new Date().toISOString()

const buildDiscussion = () => ({
  _id: rootId,
  id: rootId,
  discussionId: "/",
  text: null,
  title: "Simple Comment",
  user: {},
  dateCreated: "2023-05-05T06:11:26.781Z",
  dateDeleted: null,
  replies: [
    {
      id: commentId,
      parentId: rootId,
      text: originalText,
      dateCreated: recentDate,
      user: {
        id: userId,
        name: "Test User",
      },
      replies: [],
    },
  ],
})

describe("Comment edit", () => {
  it("updates an owned recent comment through PUT /comment/:id", () => {
    cy.intercept("POST", "/.netlify/functions/topic/%2F", req => {
      expect(req.method).to.equal("POST")
      req.reply({
        statusCode: 200,
        body: buildDiscussion(),
      })
    }).as("getTopic")

    cy.intercept("GET", "/.netlify/functions/verify", {
      statusCode: 200,
      body: sessionClaim(userId),
    }).as("verifyUser")

    cy.intercept("GET", `/.netlify/functions/user/${userId}`, {
      statusCode: 200,
      body: {
        id: userId,
        name: "Test User",
        email: "testuser@example.com",
        isAdmin: false,
      },
    }).as("getSelf")

    cy.intercept("PUT", `/.netlify/functions/comment/${commentId}`, req => {
      expect(req.method).to.equal("PUT")
      expect(req.url).to.include(`/.netlify/functions/comment/${commentId}`)
      expect(req.body).to.equal(updatedText)
      req.reply({
        statusCode: 200,
        body: {
          id: commentId,
          parentId: rootId,
          text: updatedText,
          dateCreated: recentDate,
          user: {
            id: userId,
            name: "Test User",
          },
        },
      })
    }).as("putComment")

    cy.visit("/")

    waitForSignedInDiscussion(userId)

    cy.get(`#${commentId} .overflow-menu-button`).click()
    cy.get(`#${commentId} .comment-edit-button`).click()
    cy.get(`#${commentId} form.comment-form .comment-field`)
      .should("be.visible")
      .clear()
      .type(updatedText)
    cy.get(`#${commentId} form.comment-form .comment-update-button`).click()

    cy.wait("@putComment")
    cy.get(`#${commentId}`).contains("article.comment-body p", updatedText)
  })
})
