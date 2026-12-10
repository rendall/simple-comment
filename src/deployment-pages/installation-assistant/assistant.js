const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"]
if (loopbackHosts.includes(location.hostname)) {
  document.getElementById("local-preview").hidden = false
}

const assistant = document.getElementById("assistant")
const panels = Array.from(assistant.querySelectorAll("section"))
const steps = Array.from(assistant.querySelectorAll("[data-step]"))

const selectStep = (step, moveFocus = true) => {
  for (const panel of panels) panel.hidden = panel.id !== step
  for (const button of steps) {
    const current = button.dataset.step === step
    if (current) button.setAttribute("aria-current", "step")
    else button.removeAttribute("aria-current")
    const complete = button.dataset.step === "deploy"
    button.dataset.ready = String(complete)
    button.querySelector(".step-state").textContent = complete
      ? "Complete"
      : current
        ? "Current step"
        : "Upcoming"
  }
  if (moveFocus) document.getElementById(step + "-title").focus()
  document.dispatchEvent(new CustomEvent("stepchange", { detail: step }))
}

for (const button of assistant.querySelectorAll("[data-step], [data-go]")) {
  button.addEventListener("click", () =>
    selectStep(button.dataset.step || button.dataset.go)
  )
}

document.getElementById("manual-fallback").hidden = true
assistant.hidden = false
selectStep("configure", false)
