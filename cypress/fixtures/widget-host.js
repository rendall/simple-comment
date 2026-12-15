// Keep the original URL (and its default topic slug) for widget specs only.
export const serveWidget = () => {
  cy.intercept(
    { method: "GET", pathname: "/" },
    { fixture: "widget-host.html" }
  )
}
