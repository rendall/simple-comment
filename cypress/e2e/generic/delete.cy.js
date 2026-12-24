/// <reference types="cypress" />
import { sessionClaim, waitForSignedInDiscussion } from "../../fixtures/session"
import { serveWidget } from "../../fixtures/widget-host"

beforeEach(serveWidget)

const discussionId = "http-localhost-5000"
const userId = "testuser"
const commentId = `${discussionId}-deletable-comment`
const commentText = "Comment to delete deterministically"
const recentDate = new Date().toISOString()

const leafComment = {
  id: commentId,
  parentId: discussionId,
  text: commentText,
  dateCreated: recentDate,
  user: {
    id: userId,
    name: "Test User",
  },
  replies: [],
}

const buildDiscussion = (replies = [leafComment]) => ({
  _id: discussionId,
  id: discussionId,
  parentId: null,
  text: null,
  title: "Simple Comment",
  user: {},
  dateCreated: "2023-05-05T06:11:26.781Z",
  dateDeleted: null,
  replies,
})

describe("Comment delete", () => {
  beforeEach(() => {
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

  describe("Open menu during sign-in", () => {
    const trigger = `#${commentId} .overflow-menu-button`
    const remove = `#${commentId} .comment-delete-button`

    const hold = () => {
      let release
      const pending = new Promise(resolve => {
        release = resolve
      })
      return { pending, release }
    }

    const openDuringRefresh = ({
      signedFirst = false,
      refreshed = leafComment,
    } = {}) => {
      const verify = hold()
      const late = hold()
      let reads = 0
      let deleted = false
      cy.intercept("DELETE", "/.netlify/functions/comment/*", req => {
        expect(new URL(req.url).pathname).to.equal(
          `/.netlify/functions/comment/${commentId}`
        )
        deleted = true
        req.reply(202, { message: "Deleted" })
      }).as("remove")

      cy.intercept("GET", "/.netlify/functions/verify", req =>
        verify.pending.then(() => req.reply(sessionClaim(userId)))
      )
      const topic = `/.netlify/functions/topic/${discussionId}`
      cy.intercept({ method: "GET", pathname: topic }, req => {
        if (deleted) {
          req.alias = "afterDelete"
          return req.reply(buildDiscussion([]))
        }
        const signed = ++reads > 1
        req.alias = signed === signedFirst ? "earlyTopic" : "lateTopic"
        const reply = () =>
          req.reply(buildDiscussion([signed ? refreshed : leafComment]))
        if (signed !== signedFirst) return late.pending.then(reply)
        reply()
      })

      cy.visit("/", {
        onBeforeLoad(win) {
          // Give concurrent reads distinct cache keys so Chromium can deliver either first.
          const fetch = win.fetch.bind(win)
          let read = 0
          win.fetch = (url, init) =>
            fetch(url === topic ? `${topic}?read=${++read}` : url, init)
        },
      })
      if (signedFirst) cy.wrap(null).should(() => expect(reads).to.equal(1))
      else cy.get(`#${commentId}`).should("contain", commentText)
      cy.then(() => verify.release())
      cy.wait("@earlyTopic")
      cy.get(trigger).click()
      cy.get(remove).should("be.visible")
      cy.then(() => late.release())
      cy.wait("@lateTopic")
      cy.get(".simple-comment-discussion .skeleton-comment").should("not.exist")
    }

    for (const signedFirst of [false, true]) {
      it(`keeps actions usable when the ${signedFirst ? "public" : "signed-in"} response arrives last`, () => {
        openDuringRefresh({ signedFirst })
        cy.get(trigger).should("have.attr", "aria-expanded", "true")
        cy.get(`#${commentId} .comment-edit-button`).should("be.visible")
        cy.get(remove).click()
        cy.get("dialog .confirm-delete").click()
        cy.wait("@remove")
        cy.wait("@afterDelete")
        cy.get(`#${commentId}`).should("not.exist")
      })
    }

    it("removes all controls when ownership changes", () => {
      openDuringRefresh({
        refreshed: {
          ...leafComment,
          user: { id: "other", name: "Other Author" },
        },
      })
      cy.get(`#${commentId}`).should("contain", "Other Author")
      cy.get(`#${commentId} .overflow-menu`).should("not.exist")
      cy.get(trigger).should("not.exist")
    })

    it("closes the menu when Edit expires even though Delete remains allowed", () => {
      openDuringRefresh({
        refreshed: { ...leafComment, dateCreated: "2020-01-01T00:00:00Z" },
      })
      cy.get(trigger).should("be.visible")
      cy.get(remove).should("not.exist")
      cy.get(trigger).click()
      cy.get(remove).should("be.visible")
      cy.get(`#${commentId} .comment-edit-button`).should("not.exist")
    })
  })

  it("deletes an owned comment through DELETE /comment/:id", () => {
    let deleted = false
    cy.intercept("GET", `/.netlify/functions/topic/${discussionId}`, req => {
      expect(req.method).to.equal("GET")
      req.reply({
        statusCode: 200,
        body: buildDiscussion(deleted ? [] : [leafComment]),
      })
    }).as("getTopic")

    cy.intercept("DELETE", `/.netlify/functions/comment/${commentId}`, req => {
      expect(req.method).to.equal("DELETE")
      expect(req.url).to.include(`/.netlify/functions/comment/${commentId}`)
      deleted = true
      req.reply({
        statusCode: 202,
        body: { message: "Deleted" },
      })
    }).as("deleteComment")

    cy.visit("/")

    waitForSignedInDiscussion(userId)

    cy.get(`#${commentId}`).contains("article.comment-body p", commentText)
    cy.get(`#${commentId} .overflow-menu-button`).click()
    cy.get(`#${commentId} .comment-delete-button`).click()

    cy.get("dialog").contains("button", "Cancel").should("be.focused")
    cy.press(Cypress.Keyboard.Keys.ESC)
    cy.get(`#${commentId} .comment-delete-button`).should("be.focused").click()
    cy.get("dialog .confirm-delete").click()
    cy.wait("@deleteComment")
    cy.get(`#${commentId}`).should("not.exist")
  })

  it("hides a deleted branch after its last live reply is deleted and after reload", () => {
    const parent = {
      id: `${discussionId}-deleted-parent`,
      parentId: discussionId,
      text: null,
      dateCreated: "2023-05-06T00:00:00.000Z",
      dateDeleted: "2023-05-07T00:00:00.000Z",
    }
    const reply = { ...leafComment, parentId: parent.id }
    const deletedReply = {
      id: reply.id,
      parentId: parent.id,
      text: null,
      dateCreated: reply.dateCreated,
      dateDeleted: recentDate,
    }
    const unrelatedComment = {
      ...leafComment,
      id: `${discussionId}-unrelated-comment`,
      text: "A live comment outside the deleted branch",
    }
    let replyDeleted = false

    cy.intercept("GET", `/.netlify/functions/topic/${discussionId}`, req => {
      req.reply({
        statusCode: 200,
        body: buildDiscussion([
          parent,
          replyDeleted ? deletedReply : reply,
          unrelatedComment,
        ]),
      })
    }).as("getTopic")
    cy.intercept("DELETE", `/.netlify/functions/comment/${reply.id}`, req => {
      replyDeleted = true
      req.reply({ statusCode: 202, body: "Comment deleted" })
    }).as("deleteReply")

    cy.visit("/")
    waitForSignedInDiscussion(userId)

    cy.get(`#${parent.id}`).contains("Comment unavailable since")
    cy.get(`#${parent.id} #${reply.id}`).contains(
      "article.comment-body p",
      commentText
    )
    cy.get(`#${reply.id} .overflow-menu-button`).click()
    cy.get(`#${reply.id} .comment-delete-button`).click()

    cy.get("dialog .confirm-delete").click()
    cy.wait("@deleteReply")
    cy.get(`#${reply.id}`).should("not.exist")
    cy.get(`#${parent.id}`).should("not.exist")

    cy.reload()
    waitForSignedInDiscussion(userId)
    cy.get(`#${unrelatedComment.id}`).should("be.visible")
    cy.get(`#${reply.id}`).should("not.exist")
    cy.get(`#${parent.id}`).should("not.exist")
  })
})
