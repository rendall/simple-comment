/// <reference types="cypress" />

const api = "/.netlify/functions"
const staff = {
  id: "reader-reviewer",
  name: "Reader reviewer",
  email: "reader@example.test",
  privilege: 1,
  isModerator: true,
  isAdmin: false,
  isOwner: false,
}
const topic = index => ({
  id: "Root_" + index,
  discussionId: "book-" + index,
  title: "Book club",
  dateCreated: "2026-03-17T17:56:59.000Z",
  isLocked: false,
})

describe("Browse discussions", () => {
  beforeEach(() => {
    cy.viewport(375, 812)
    cy.intercept(
      "GET",
      "https://raw.githubusercontent.com/rendall/simple-comment/master/releases/latest.json",
      { body: { version: "1.0.0" } }
    )
    cy.intercept("GET", api + "/verify", {
      body: { user: staff.id, exp: Date.now() / 1000 + 3600 },
    })
    cy.intercept("GET", api + "/user/" + staff.id, { body: staff })
    cy.intercept("POST", api + "/topic*", () => {
      throw new Error("Browsing must not create discussions")
    })
  })

  const checkReturn = width => {
    cy.viewport(width, 812)
    cy.intercept({ method: "GET", pathname: api + "/topic" }, req => {
      expect(req.query.view).to.equal("summary")
      expect(req.query.limit).to.equal("25")
      const second = req.query.page === "2"
      if (second) {
        expect(req.query.sort).to.equal("title")
        expect(req.query.q).to.equal("book")
      }
      req.reply({
        body: {
          items: Array.from({ length: 25 }, (_, i) => ({
            ...topic((second ? 25 : 0) + i),
            commentCount: (i + 1) % 3,
          })),
          hasMore: !second,
        },
      })
    }).as("list")
    cy.intercept("GET", api + "/topic/book-42", {
      body: { ...topic(42), replies: [] },
    }).as("detail")
    cy.visit("/#discussions")
    cy.wait("@list")
    cy.contains("0 comments").should("be.visible")
    cy.contains("1 comment").should("be.visible")
    cy.contains("2 comments").should("be.visible")
    cy.get("#discussion-search").type("book{enter}")
    cy.wait("@list")
    cy.contains("label", "Sort by").find("select").select("Title A–Z")
    cy.wait("@list")
    cy.contains("button", "Next").click()
    cy.wait("@list")
    const row = 'a[href="#discussions/book-42"]'
    cy.get(row).scrollIntoView().focus()
    cy.window().its("scrollY").as("position", { type: "static" })
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait("@detail")
    cy.location("hash").should("eq", "#discussions/book-42")
    cy.contains("No comments yet.").should("be.visible")
    cy.contains("Copy identifier").should("not.exist")
    cy.go("back")
    cy.get(row).should("be.focused").and("contain.text", "0 comments")
    cy.get("@list.all").should("have.length", 4)
    cy.get("@position").then(top =>
      cy.window().its("scrollY").should("be.closeTo", top, 2)
    )
    cy.get("#discussion-search").should("have.value", "book")
    cy.contains("label", "Sort by").find("select").should("have.value", "title")
    cy.contains("Page 2").should("exist")
    cy.get(row).click()
    cy.wait("@detail")
    cy.contains("nav[aria-label=Breadcrumb] a", "Discussions").click()
    cy.get(row).should("be.focused").and("contain.text", "0 comments")
    cy.get("@list.all").should("have.length", 4)
    cy.document().then(doc =>
      expect(doc.documentElement.scrollWidth).to.be.at.most(width)
    )
  }

  for (const width of [375, 1280]) {
    it(`restores the list and counts on Back and explicit return at ${width}px`, () =>
      checkReturn(width))
  }

  it("edits by keyboard and preserves both discussions on a conflict", () => {
    cy.intercept("GET", api + "/user/" + staff.id, {
      body: { ...staff, privilege: 2, isAdmin: true },
    })
    const original = "/a/b/"
    const taken = "/a%2Fb/"
    const available = "/a%252Fb/"
    let current = original
    cy.intercept({ method: "GET", pathname: api + "/topic" }, req => {
      req.reply({
        items: [
          { ...topic(1), discussionId: current, commentCount: 2 },
          { ...topic(2), discussionId: taken, commentCount: 0 },
        ],
        hasMore: false,
      })
    }).as("list")
    cy.intercept("PUT", api + "/topic/*", req => {
      expect(new URL(req.url).pathname).to.eq(
        api + "/topic/" + encodeURIComponent(original)
      )
      const body = new URLSearchParams(req.body)
      expect(body.get("expectedId")).to.eq("Root_1")
      if (body.get("newDiscussionId") === taken) {
        req.reply({ statusCode: 409, body: "Discussion already exists" })
      } else {
        expect(body.get("newDiscussionId")).to.eq(available)
        current = available
        req.reply({ statusCode: 204 })
      }
    }).as("rename")
    cy.visit("/#discussions")
    cy.wait("@list")
    const activate = () => cy.press(Cypress.Keyboard.Keys.SPACE)
    const change = () => cy.contains("button", "Change discussion identifier")
    const input = "#new-discussion-identifier"
    cy.get("button.manage").first().click()
    change().scrollIntoView().focus().should("be.focused")
    activate()
    cy.get(input).should("be.focused").and("have.value", original)
    cy.contains("button", "Cancel")
      .scrollIntoView()
      .focus()
      .should("be.focused")
    activate()
    change().should("be.focused")
    cy.get("@rename.all").should("be.empty")
    activate()
    cy.get(input)
      .clear()
      .type("  " + taken + "  {enter}")
    cy.wait("@rename")
    cy.get('[role="alert"]')
      .should("contain.text", original)
      .and("contain.text", taken)
    cy.contains("a", "View discussion").should(
      "have.attr",
      "href",
      "#discussions/" + encodeURIComponent(taken)
    )
    cy.get(input)
      .should("have.value", taken)
      .clear()
      .type(" " + available + " {enter}")
    cy.wait("@rename")
    cy.wait("@list")
    cy.get(".results").should("be.focused")
    cy.get('.results [role="status"] a').should("have.text", available)
    cy.get(".results li a")
      .first()
      .should(
        "have.attr",
        "href",
        "#discussions/" + encodeURIComponent(available)
      )
    cy.get("@rename.all").should("have.length", 2)
    cy.get("@list.all").should("have.length", 2)
  })

  it("reads a deep link without re-creating a missing topic", () => {
    cy.intercept("GET", api + "/topic/book-9", {
      statusCode: 404,
      body: "Topic 'book-9' not found",
    })
    cy.visit("/#discussions/book-9")
    cy.contains("This discussion is unavailable.").should("be.visible")
    cy.contains("nav[aria-label=Breadcrumb] a", "Discussions").should(
      "have.attr",
      "href",
      "#discussions"
    )
    cy.get("textarea.comment-field").should("not.exist")
  })
})
