/// <reference types="cypress" />
import { sessionClaim } from "../../fixtures/session"

const discussionId = "configured-discussion"
const reviewer = {
  id: "markdown-reviewer",
  name: "Markdown reviewer",
  isModerator: true,
}
const dateCreated = "2023-05-05T06:11:26.781Z"
const longUrl = `https://markdown-assets.example.test/${"long-path".repeat(44)}?q=a%2Fb#section`
const shortUrl = "https://markdown-assets.example.test/story"
const imageUrl = "https://markdown-assets.example.test/image.png"
const longWord = "unbroken".repeat(60)
const historical = {
  id: "historical-markdown",
  parentId: discussionId,
  dateCreated,
  text: [
    `Earlier report: ${longUrl} and ${shortUrl}`,
    `> Quoted ${longWord}\n>\n> - Nested list\n>   - Nested \`${longWord}\``,
  ].join("\n\n"),
}
const held = {
  ...historical,
  id: "held-markdown",
  text: `Preview attempt: ![image](${imageUrl})\n\n<img src="${imageUrl}">`,
  isApproved: false,
  heldReason: "Awaiting a review",
}

const loadEmbed = () => {
  cy.intercept("GET", "/.netlify/functions/verify", {
    statusCode: 200,
    body: sessionClaim(reviewer.id),
  })
  cy.intercept("GET", `/.netlify/functions/user/${reviewer.id}`, {
    statusCode: 200,
    body: { ...reviewer, email: "reviewer@example.test" },
  })
  cy.intercept("POST", `/.netlify/functions/topic/${discussionId}`, {
    statusCode: 200,
    body: {
      id: discussionId,
      title: "Markdown embed",
      dateCreated,
      isLocked: false,
      replies: [historical, held],
    },
  })
  cy.visit("/cypress/configured-discussion-host.html")
}

describe("Markdown embed boundaries", () => {
  it("keeps historical links keyboard-accessible and does not load comment-supplied resources", () => {
    let requested = 0
    cy.intercept("https://markdown-assets.example.test/**", request => {
      requested += 1
      request.reply({ statusCode: 204 })
    })
    loadEmbed()

    const links = () => cy.get("#historical-markdown .comment-markdown a")
    links()
      .first()
      .should("have.text", longUrl)
      .and("have.attr", "href", longUrl)
    cy.get("#historical-markdown").find("[role=status]").should("not.exist")
    links().first().focus()
    cy.press(Cypress.Keyboard.Keys.TAB)
    links().last().should("be.focused").and("have.text", shortUrl)

    cy.get("#held-markdown .comment-markdown")
      .should("contain.text", "<img")
      .find("img")
      .should("not.exist")
    cy.then(() => expect(requested).to.equal(0))
  })

  for (const [width, font] of [
    [1024, "serif"],
    [375, "monospace"],
  ]) {
    it(`contains Markdown at ${width}px without styling other elements`, () => {
      cy.viewport(width, 800)
      loadEmbed()
      cy.get("#simple-comment").then(element => {
        element[0].style.setProperty("--comment-font-family", font)
      })
      cy.document().then(doc => {
        const outside = doc.createElement("div")
        outside.id = "outside"
        outside.className = "comment-markdown"
        const quote = doc.createElement("blockquote")
        quote.textContent = "Host quotation"
        outside.append(quote)
        doc.body.append(outside)
      })

      cy.get("#historical-markdown .comment-markdown").should(element => {
        const box = element[0]
        expect(element.css("font-family").split(",")[0]).to.equal(font)
        expect(box.scrollWidth).to.be.at.most(box.clientWidth + 1)
        expect(box.getBoundingClientRect().right).to.be.at.most(width)
      })
      cy.get("#historical-markdown blockquote ul ul code").should(
        "have.text",
        longWord
      )
      cy.get("#historical-markdown blockquote").should(
        "have.css",
        "border-inline-start-style",
        "solid"
      )
      cy.get("#outside blockquote").should(element => {
        expect(element).to.have.css("border-inline-start-style", "none")
        expect(element).to.have.css("overflow-wrap", "normal")
      })
      cy.get("#held-markdown [role=status]").should(element => {
        expect(element).to.have.css("overflow-wrap", "normal")
        expect(element).to.have.css("margin-bottom", "16px")
      })
      cy.get("#historical-markdown .comment-reply-button").should(
        "have.css",
        "overflow-wrap",
        "normal"
      )
    })
  }
})
