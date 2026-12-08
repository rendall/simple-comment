/// <reference types="vite/client" />

import welcome from "../deployment-pages/welcome.html?raw"
import databaseForm from "../deployment-pages/connect-database.html?raw"
import databaseStyles from "../deployment-pages/connect-database.css?raw"
import { bindSetupForm } from "../deployment-pages/setup-form"

const showSetupScreen = (stage: "configure" | "database") => {
  const parser = new DOMParser()
  const page = parser.parseFromString(welcome, "text/html")
  if (stage === "database") {
    const database = parser.parseFromString(databaseForm, "text/html")
    page.querySelector(".setup")!.replaceWith(database.querySelector(".setup")!)
    page
      .getElementById("netlify-setup")!
      .replaceWith(database.getElementById("netlify-setup")!)
    page.getElementById("welcome-intro")!.remove()
    page.getElementById("setup-page-number")!.remove()
    const heading = page.querySelector("header h1")!
    const brand = page.createElement("p")
    brand.className = "setup-brand"
    brand.append(heading.querySelector("span")!)
    heading.replaceWith(brand)
    const steps = page.querySelectorAll(".progress li")
    steps[1].removeAttribute("aria-current")
    steps[1].querySelector("small")!.textContent = "Complete"
    steps[2].setAttribute("aria-current", "step")
    steps[2].querySelector("small")!.textContent = "Current step"
    page.title = "Connect your database · Simple Comment"
  } else {
    page.querySelector<HTMLFormElement>("#settings")!.dataset.setup = "recovery"
    page.getElementById("welcome-intro")!.textContent =
      "Some core settings are missing or invalid. Review the settings in Netlify. If you already saved a sign-in key, keep that value."
  }

  for (const style of Array.from(
    document.querySelectorAll("style, link[rel=stylesheet]")
  )) {
    style.remove()
  }
  const style = document.importNode(page.querySelector("style")!, true)
  if (stage === "database") style.textContent += databaseStyles
  document.head.append(style)
  document.title = page.title
  document.body.classList.toggle("database-page", stage === "database")
  document.body.replaceChildren(
    ...Array.from(page.body.children, child => document.importNode(child, true))
  )
  bindSetupForm(document, process.env.SITE_NAME)
}

const stage = document.body.dataset.setupStage
if (stage === "configure" || stage === "database") showSetupScreen(stage)
