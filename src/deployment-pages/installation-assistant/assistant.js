import {
  createSigningKey,
  productionOrigin,
  validateSetting,
} from "./settings.js"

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

const inputs = Array.from(assistant.querySelectorAll("input[name]"))
const touched = new Set()

const readSettings = () =>
  Object.fromEntries(inputs.map(input => [input.name, input.value]))

const refreshField = input => {
  const message = validateSetting(input.name, input.value)
  input.setCustomValidity(message)
  const error = document.getElementById(input.id + "-error")
  const showError = Boolean(message && touched.has(input))
  input.setAttribute("aria-invalid", String(showError))
  error.hidden = !showError
  error.textContent = showError ? message : ""
}

for (const input of inputs) {
  input.addEventListener("blur", () => {
    touched.add(input)
    refreshField(input)
  })
  input.addEventListener("input", () => {
    refreshField(input)
    document.dispatchEvent(new CustomEvent("settingschange"))
  })
}

for (const toggle of assistant.querySelectorAll("[data-toggle]")) {
  const input = document.getElementById(toggle.dataset.toggle)
  const label = input.labels[0].textContent.toLowerCase()
  toggle.addEventListener("click", () => {
    const reveal = input.type === "password"
    input.type = reveal ? "text" : "password"
    const action = reveal ? "Hide" : "Show"
    toggle.textContent = action
    toggle.setAttribute("aria-label", action + " " + label)
    toggle.setAttribute("aria-pressed", String(reveal))
  })
}

const addressInput = document.getElementById("service-origin")
addressInput.value = productionOrigin(location.href)
if (!addressInput.value) {
  document
    .getElementById("confirm-address")
    .append(addressInput.closest(".field"))
}

const keyInput = document.getElementById("signing-key")
const fallback = document.getElementById("manual-fallback")
const generateKey = () => {
  try {
    keyInput.value = createSigningKey()
  } catch {
    assistant.hidden = true
    fallback.hidden = false
    fallback.firstChild.textContent =
      "This browser couldn’t generate a secure sign-in key. To continue, follow the "
    return false
  }
  keyInput.dispatchEvent(new Event("input", { bubbles: true }))
  return true
}

document.getElementById("generate-key").addEventListener("click", generateKey)
if (generateKey()) {
  fallback.hidden = true
  assistant.hidden = false
  selectStep("configure", false)
}
