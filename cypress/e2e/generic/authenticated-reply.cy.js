/// <reference types="cypress" />
import { sessionClaim } from "../../fixtures/session"
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const rootId = "VWvscAzMyN19HcHO"
const userId = "testuser"
const parentCommentId = `${rootId}-parent-comment`
const replyText = "Authenticated deterministic reply"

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
      id: parentCommentId,
      parentId: rootId,
      text: "Parent comment for authenticated reply",
      dateCreated: "2023-05-05T06:12:26.781Z",
      user: {
        id: "existing-user",
        name: "Existing User",
      },
      replies: [],
    },
  ],
})

const buildPostedReply = () => ({
  id: `${parentCommentId}-reply-1`,
  parentId: parentCommentId,
  text: replyText,
  dateCreated: "2023-05-05T06:13:26.781Z",
  user: {
    id: userId,
    name: "Test User",
  },
})

describe("Authenticated reply", () => {
  beforeEach(() => {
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
  })

  it("keeps a reply in place when only the comment list can scroll", () => {
    cy.viewport(375, 960)
    const discussion = buildDiscussion()
    const [parent] = discussion.replies
    discussion.replies = Array.from({ length: 20 }, (_, i) => ({
      ...parent,
      id: `row-${i}`,
      dateCreated: new Date(
        Date.parse(parent.dateCreated) + i * 1000
      ).toISOString(),
    }))
    cy.intercept("POST", "/.netlify/functions/topic/%2F", {
      body: discussion,
    })
    cy.visit("/")
    cy.wait("@getSelf")
    // Let the sign-in placeholder leave and Markdown finish laying out the rows.
    cy.get("#self-user-id").should("contain.text", userId)
    cy.get(".self-display.skeleton").should("not.exist")
    cy.get("ul.comment-replies.is-root .comment-markdown p").should(
      "have.length",
      discussion.replies.length
    )
    const row = "#row-10 > article"
    cy.document().then(doc => doc.fonts.ready)
    cy.get("ul.comment-replies.is-root").then($list => {
      $list.css({
        height: "480px",
        overflowY: "auto",
        scrollBehavior: "smooth",
      })
    })
    cy.document().should(doc => {
      const { scrollHeight, clientHeight } = doc.documentElement
      expect(scrollHeight).to.equal(clientHeight)
    })
    cy.get(row).then($row => {
      // Leave space for the reply editor and Cancel inside the scrolling list.
      $row[0].scrollIntoView({ block: "start", behavior: "instant" })
      const top = $row[0].getBoundingClientRect().top
      const checkPosition = () =>
        cy.get(row).then($body => {
          expect($body[0].getBoundingClientRect().top).to.be.closeTo(top, 1)
        })
      cy.get(row + " .comment-reply-button").click({ scrollBehavior: false })
      cy.get(row + " .comment-field").should("be.focused")
      checkPosition()
      cy.get(row + " .comment-cancel-button").click({ scrollBehavior: false })
      cy.get(row + " .comment-reply-button").should("be.focused")
      checkPosition()
    })
  })

  it("posts a reply as an authenticated user to the parent comment id", () => {
    cy.intercept(
      "POST",
      `/.netlify/functions/comment/${parentCommentId}`,
      req => {
        expect(req.method).to.equal("POST")
        expect(req.url).to.include(
          `/.netlify/functions/comment/${parentCommentId}`
        )
        expect(req.body).to.equal(replyText)
        req.reply({
          statusCode: 201,
          body: buildPostedReply(),
        })
      }
    ).as("postReply")

    cy.visit("/")

    cy.wait("@verifyUser")
    cy.wait("@getSelf")
    cy.wait("@getTopic")

    cy.get(`#${parentCommentId} button.comment-reply-button`).click()
    cy.get(`#${parentCommentId} form.comment-form .comment-field`)
      .should("be.visible")
      .type(replyText)
    cy.get(
      `#${parentCommentId} form.comment-form .comment-submit-button`
    ).click()

    cy.wait("@postReply")
    cy.get(`#${parentCommentId}`)
      .find("ul.comment-replies")
      .contains("article.comment-body p", replyText)
  })
})
