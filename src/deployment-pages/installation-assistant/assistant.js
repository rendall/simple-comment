import {
  trustedProjectSlug,
  serializeSettings,
  createSigningKey,
  isStepReady,
  productionOrigin,
  validateSetting,
} from "./settings.js"

const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"]
if (loopbackHosts.includes(location.hostname)) {
  document.getElementById("local-preview").hidden = false
}

const assistant = document.getElementById("assistant")
const steps = Array.from(assistant.querySelectorAll("[data-step]"))
const panels = steps.map(button =>
  document.getElementById(button.getAttribute("aria-controls"))
)

const refreshProgress = () => {
  const settings = readSettings()
  for (const button of steps) {
    const step = button.dataset.step
    const ready =
      step === "deploy" || (step !== "connect" && isStepReady(step, settings))
    button.dataset.ready = String(ready)
    const current = button.hasAttribute("aria-current")
    let state = current ? "Current step" : "Upcoming"
    if (ready) {
      state = step === "deploy" ? "Complete" : "Ready"
      if (current) state += " (current)"
    }
    button.querySelector(".step-state").textContent = state
  }
}

const selectStep = (step, moveFocus = true) => {
  for (const panel of panels) panel.hidden = panel.id !== step
  for (const button of steps) {
    if (button.dataset.step === step)
      button.setAttribute("aria-current", "step")
    else button.removeAttribute("aria-current")
  }
  refreshProgress()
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
  input.addEventListener("input", () => {
    // Update on edit so showing an error cannot move a button during a tap.
    touched.add(input)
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

const showFirstInvalid = (step = null) => {
  const candidates = step
    ? inputs.filter(input => document.getElementById(step).contains(input))
    : inputs
  for (const input of candidates) {
    refreshField(input)
    if (input.validity.valid) continue
    touched.add(input)
    refreshField(input)
    selectStep(input.closest("section").id, false)
    const details = input.closest("details")
    if (details) details.open = true
    input.focus()
    return true
  }
  return false
}

document.getElementById("continue-to-store").addEventListener("click", () => {
  if (!showFirstInvalid("configure")) selectStep("store")
})
document.addEventListener("settingschange", refreshProgress)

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

const preview = document.getElementById("settings-preview")
const previewValues = document.getElementById("preview-values")
const togglePreview = document.getElementById("toggle-preview")
const individualEntry = document.getElementById("individual-entry")
const privateSettings = new Set([
  "SIMPLE_COMMENT_MODERATOR_PASSWORD",
  "JWT_SECRET",
  "DB_CONNECTION_STRING",
])
let previewStep = "configure"
let secretsVisible = false

const renderPreview = () => {
  const { text, omitted } = serializeSettings(readSettings(), previewStep)
  previewValues.textContent = secretsVisible
    ? text
    : text
        .split("\n")
        .map(line => {
          const split = line.indexOf("=")
          const key = line.slice(0, split)
          return privateSettings.has(key) && line.length > split + 1
            ? key + "=••••••••"
            : line
        })
        .join("\n")
  individualEntry.hidden = omitted.length === 0
  individualEntry.textContent = omitted.length
    ? "Enter separately in Netlify: " +
      omitted.join(", ") +
      ". These settings are excluded from the copy. Use Add a variable and enter each name and its original value."
    : ""
}

togglePreview.addEventListener("click", () => {
  secretsVisible = !secretsVisible
  togglePreview.textContent = secretsVisible ? "Hide secrets" : "Show secrets"
  renderPreview()
})

document.addEventListener("stepchange", event => {
  const step = event.detail
  if (step === "configure" || step === "store") {
    previewStep = step
    document.getElementById(step + "-preview").append(preview)
    renderPreview()
  }
})
document.addEventListener("settingschange", renderPreview)
renderPreview()

const copyStatus = document.getElementById("copy-status")
const manualCopy = document.getElementById("manual-copy")
const manualValues = document.getElementById("manual-values")
let copyRevision = 0

const clearCopyResult = () => {
  copyRevision += 1
  copyStatus.textContent = ""
  manualCopy.hidden = true
  manualValues.hidden = true
  manualValues.value = ""
}

document.addEventListener("settingschange", clearCopyResult)

document.getElementById("copy-settings").addEventListener("click", async () => {
  clearCopyResult()
  if (showFirstInvalid()) return
  const revision = copyRevision
  const { text, omitted } = serializeSettings(readSettings())
  try {
    await navigator.clipboard.writeText(text)
    if (revision !== copyRevision) return
    copyStatus.textContent = omitted.length
      ? "Settings copied. Add " +
        omitted.join(", ") +
        " separately in Netlify using the original value."
      : "Settings copied. Paste them into Netlify to save them."
  } catch {
    if (revision !== copyRevision) return
    manualCopy.hidden = false
    copyStatus.textContent =
      "Clipboard unavailable. Select the settings below and use your browser’s Copy command."
  }
})

document.getElementById("select-manual").addEventListener("click", () => {
  if (showFirstInvalid()) return
  manualValues.value = serializeSettings(readSettings()).text
  manualValues.hidden = false
  manualValues.focus()
  manualValues.select()
})

const projectSlug =
  productionOrigin(location.href) && trustedProjectSlug(location.hostname)
if (projectSlug) {
  const dashboard = "https://app.netlify.com/projects/" + projectSlug
  const settingsLink = document.getElementById("netlify-settings-link")
  settingsLink.href = dashboard + "/configuration/env"
  settingsLink.hidden = false
  document.getElementById("netlify-settings-path").hidden = true
  const deploysLink = document.getElementById("netlify-deploys-link")
  deploysLink.href = dashboard + "/deploys"
  deploysLink.hidden = false
  document.getElementById("netlify-deploys-path").hidden = true
}
