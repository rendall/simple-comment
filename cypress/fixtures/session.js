export const sessionClaim = user => {
  const iat = Math.floor(Date.now() / 1000)
  return { user, iat, exp: iat + 3600 }
}

export const waitForSignedInDiscussion = userId => {
  cy.wait("@verifyUser").its("response.statusCode").should("eq", 200)
  cy.wait("@getSelf").its("response.body.id").should("eq", userId)
  cy.wait("@getTopic")
  cy.get("#self-user-id").should("be.visible").and("contain.text", `@${userId}`)
  // Wait for the signed-in refresh before testing actions on settled comments.
  cy.wait("@getTopic").its("response.statusCode").should("eq", 200)
  cy.get(".simple-comment-discussion .skeleton-comment").should("not.exist")
}
