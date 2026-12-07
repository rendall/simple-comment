const setup = document.getElementById("setup-state")!
const message = setup.querySelector("p")!
const retry = setup.querySelector("button")!
const demo = document.querySelector<HTMLElement>(".showcase-demo")!

const loadModule = (src: string) =>
  new Promise<void>((resolve, reject) => {
    const script = document.createElement("script")
    script.type = "module"
    script.src = src
    script.addEventListener("load", () => resolve())
    script.addEventListener("error", event => reject(event))
    document.head.append(script)
  })

const loadSetup = async () => {
  retry.hidden = true
  message.textContent = "Checking your Simple Comment settings…"
  try {
    const response = await fetch("/.netlify/functions/setup-status")
    if (!response.ok) throw new Error()
    const stage: unknown = await response.json()
    if (stage === "ready_to_test") {
      await loadModule("/js/demo.js")
      await loadModule("/js/demo-layout.js")
      demo.hidden = false
      setup.hidden = true
    } else if (stage === "configure" || stage === "database") {
      document.body.dataset.setupStage = stage
      await loadModule("/js/setup-screen.js")
    } else {
      throw new Error()
    }
  } catch {
    message.textContent =
      "We couldn’t check your setup. Retry, or verify your environment settings in Netlify."
    retry.hidden = false
  }
}

setup.hidden = false
retry.addEventListener("click", () => void loadSetup())
void loadSetup()
export {}
