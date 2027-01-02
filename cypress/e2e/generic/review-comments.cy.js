/// <reference types="cypress" />
const api = "/.netlify/functions"
const reviewer = {
  id: "moderator",
  name: "Moderator",
  email: "mod@example.test",
  privilege: 1,
  isModerator: true,
  isAdmin: false,
  isOwner: false,
}
const author = { id: "reader", name: "Reader" }
const item = {
  author,
  id: "review-item",
  parentId: "parent",
  topic: {
    id: "Root_One",
    discussionId: "topic-one",
    title: "A moderated discussion",
  },
  dateCreated: "2026-01-03T09:00:00.000Z",
  text: "Look at this link\nhttps://example.test/" + "a".repeat(120),
  heldReason: "Contains a link.",
  isManuallyHeld: false,
}
const session = () => {
  cy.intercept(
    "GET",
    "https://raw.githubusercontent.com/rendall/simple-comment/master/releases/latest.json",
    { body: { version: null } }
  )
  cy.intercept("GET", api + "/verify", {
    body: { user: reviewer.id, exp: Date.now() / 1000 + 3600 },
  })
  cy.intercept("GET", api + "/user/" + reviewer.id, { body: reviewer })
}
describe("Moderate comments in Service Home", () => {
  it("uses the keyboard and returns from a selected nested comment on mobile", () => {
    cy.viewport(375, 812)
    session()
    const saved = { user: author, dateCreated: item.dateCreated }
    let approved = false
    cy.intercept("GET", api + "/comment?*", req => {
      expect(req.query.held).to.equal("all")
      expect(req.query.order).to.equal("oldest")
      req.reply({ body: { items: approved ? [] : [item], nextCursor: null } })
    }).as("held")
    cy.intercept("GET", api + "/topic/topic-one", {
      body: {
        ...item.topic,
        replies: [
          {
            ...saved,
            id: "parent",
            parentId: item.topic.id,
            text: "Original comment",
          },
          {
            ...saved,
            id: item.id,
            parentId: item.parentId,
            text: item.text,
            isApproved: false,
            heldReason: item.heldReason,
          },
          { ...saved, id: "child", parentId: item.id, text: "A reply" },
        ],
      },
    }).as("discussion")
    cy.intercept("POST", api + "/comment/review-item/approve", req => {
      expect(req.body).to.equal(item.text)
      approved = true
      req.reply(200, "Comment approved")
    }).as("approve")
    cy.visit("/#review")
    cy.wait("@held")
    cy.get("h1").should("have.text", "Moderate comments")
    cy.contains("label", "Show").should("not.exist")
    cy.contains("label", "Order").find("select").should("have.value", "oldest")
    cy.get("article").should("contain", "A moderated discussion")
    cy.document().then(doc =>
      expect(doc.documentElement.scrollWidth).to.be.at.most(375)
    )
    cy.contains("button", "Open in context")
      .scrollIntoView()
      .focus()
      .should("be.focused")
    cy.press(Cypress.Keyboard.Keys.SPACE)
    cy.wait("@discussion")
    cy.get("#parent #review-item").should("have.attr", "aria-current", "true")
    cy.get("#review-item #child").should("contain", "A reply")
    cy.get('[aria-label="Review navigation"]')
      .should("have.css", "position", "sticky")
      .within(() => {
        cy.get("h1").should("have.text", "A moderated discussion")
        cy.contains("a", "Back to Moderate comments").should("be.visible")
        cy.contains("button", "Next review item").should("be.visible")
      })
    cy.go("back")
    cy.wait("@held")
    cy.get("article").should("be.focused")
    cy.contains("button", "Approve").click()
    cy.wait("@approve")
    cy.contains("Comment approved.").should("be.visible")
    cy.get("article").should("not.exist")
  })
})
