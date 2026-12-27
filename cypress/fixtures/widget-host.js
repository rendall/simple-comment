// Serve the widget at the root pathname for these specs only.
export const serveWidget = () => {
  cy.intercept(
    { method: "GET", pathname: "/" },
    { fixture: "widget-host.html" }
  )
}
