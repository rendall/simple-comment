/// <reference types="cypress" />

const api = "/.netlify/functions"
const topic = "simple-comment-installation-test"
const owner = {
  id: "site-owner",
  name: "Site Owner",
  email: "owner@example.test",
  privilege: 3,
  isAdmin: true,
  isModerator: true,
  isOwner: true,
}

describe("Configured service home", () => {
  beforeEach(() => {
    cy.intercept(
      "GET",
      "https://raw.githubusercontent.com/rendall/simple-comment/master/releases/latest.json",
      {
        headers: { "access-control-allow-origin": "*" },
        body: { version: null },
      }
    )
  })
  it("uses the real entrance and limits the test view to authorized accounts", () => {
    cy.viewport(375, 812)
    cy.intercept("GET", api + "/verify", {
      statusCode: 401,
      body: "Signed out",
    })
    cy.intercept("GET", api + "/topic/*", () => {
      throw new Error("Unexpected discussion read")
    })
    cy.visit("/?topicId=another#test")
    cy.get("#username").should("be.visible")
    cy.get("#password").should("be.visible")
    cy.get("nav,.simple-comment-discussion,.selection-tab").should("not.exist")
    cy.document().then(doc =>
      expect(doc.documentElement.scrollWidth).to.be.at.most(375)
    )
    cy.intercept("POST", api + "/auth", {
      statusCode: 401,
      body: "Invalid credentials",
    })
    cy.get("#username").type("someone")
    cy.get("#password").type("sample-password{enter}", { log: false })
    cy.get("[role=alert]").should("be.visible")
    cy.intercept("GET", api + "/verify", {
      body: { user: "member", exp: Date.now() / 1000 + 3600 },
    })
    cy.intercept("GET", api + "/user/member", {
      body: {
        ...owner,
        id: "member",
        privilege: 0,
        isAdmin: false,
        isModerator: false,
        isOwner: false,
      },
    })
    cy.reload()
    cy.contains("You need a moderator, administrator or owner account").should(
      "be.visible"
    )
    cy.intercept("DELETE", api + "/auth", {
      statusCode: 202,
      body: "Signed out",
    })
    cy.contains("button", "Sign out").click()
    cy.get("#username").should("be.visible")
  })

  it("uses a single session for ordinary comments across reload and history", () => {
    const replies = []
    let signedIn = true
    cy.intercept("GET", api + "/verify", req => {
      req.reply(
        signedIn
          ? { body: { user: owner.id, exp: Date.now() / 1000 + 3600 } }
          : { statusCode: 401, body: "Expired" }
      )
    })
    cy.intercept("GET", api + "/user/" + owner.id, { body: owner })
    cy.intercept("GET", api + "/topic/*", req => {
      expect(req.url).to.include("/topic/" + topic)
      req.reply({
        body: {
          id: "Root_Test",
          discussionId: topic,
          title: "Test your installation",
          replies,
        },
      })
    }).as("read")
    cy.intercept("POST", api + "/comment/*", req => {
      const comment = {
        id: "test-post-" + (replies.length + 1),
        parentId: req.url.split("/").pop(),
        userId: owner.id,
        user: owner,
        text: req.body,
        dateCreated: new Date().toISOString(),
        isApproved: true,
      }
      replies.push(comment)
      req.reply({ statusCode: 201, body: comment })
    }).as("post")
    cy.visit("/?topicId=another")
    cy.contains("a", "Test your installation").focus().should("be.focused")
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.location("hash").should("eq", "#test")
    cy.wait("@read")
    cy.contains("By default, anyone can read it").should("be.visible")
    cy.get(".comment-field").type("Hello, world!")
    cy.get(".comment-submit-button").click()
    cy.wait("@post")
    cy.get("#test-post-1 button.comment-reply-button").click()
    cy.get("#test-post-1 .comment-field").type("Reply")
    cy.get("#test-post-1 .comment-submit-button").click()
    cy.wait("@post")
    cy.reload()
    cy.wait("@read")
    cy.get("#test-post-1").should("contain", "Hello, world!")
    cy.get("#test-post-2").should("contain", "Reply")
    cy.contains("Service home").click()
    cy.get("nav").should("be.visible")
    cy.go("back")
    cy.wait("@read")
    cy.then(() => {
      signedIn = false
    })
    cy.window().then(win => {
      win.dispatchEvent(new win.Event("pagehide"))
      win.dispatchEvent(new win.Event("pageshow"))
    })
    cy.get("#username").should("be.visible")
    cy.get(".simple-comment-discussion").should("not.exist")
  })
})
