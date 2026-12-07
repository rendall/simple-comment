/// <reference types="vite/client" />

import welcome from "../deployment-pages/welcome.html?raw"
import databaseForm from "../deployment-pages/connect-database.html?raw"
import { bindSetupForm } from "../deployment-pages/setup-form"

const showSetupScreen = (stage: "configure" | "database") => {
  const parser = new DOMParser()
  const page = parser.parseFromString(welcome, "text/html")
  if (stage === "database") {
    const database = parser.parseFromString(databaseForm, "text/html")
    page.querySelector(".setup")!.replaceWith(database.body.firstElementChild!)
    page.getElementById("welcome-intro")!.remove()
    page.getElementById("setup-page-number")!.textContent = "Setup page 2 of 2"
    const steps = page.querySelectorAll(".progress li")
    steps[1].removeAttribute("aria-current")
    steps[1].querySelector("small")!.textContent = "Complete"
    steps[2].setAttribute("aria-current", "step")
    steps[2].querySelector("small")!.textContent = "Current step"
    page.getElementById("setup-next")!.textContent =
      "After you redeploy, return here to try the Simple Comment demo."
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
  document.head.append(document.importNode(page.querySelector("style")!, true))
  document.title = page.title
  document.body.replaceChildren(
    ...Array.from(page.body.children, child => document.importNode(child, true))
  )
  bindSetupForm(document)
}

const stage = document.body.dataset.setupStage
if (stage === "configure" || stage === "database") showSetupScreen(stage)
