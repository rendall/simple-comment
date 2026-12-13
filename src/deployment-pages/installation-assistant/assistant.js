import {
  trustedProjectSlug,
  serializeSettings,
  createSigningKey,
  isStepReady,
  normalizeOrigin,
  productionOrigin,
  validateSetting,
} from "./settings.js"

const assistant = document.getElementById("assistant")
const steps = Array.from(assistant.querySelectorAll("[data-step]"))
const panels = steps.map(button =>
  document.getElementById(button.getAttribute("aria-controls"))
)

const stepLabels = {
  complete: "Complete",
  current: "Current step",
  incomplete: "Incomplete",
  upcoming: "Upcoming",
}

const continueButtons = {
  configure: document.getElementById("continue-to-store"),
  store: document.getElementById("continue-to-connect"),
}

const refreshProgress = () => {
  const settings = readSettings()
  const currentIndex = steps.findIndex(button =>
    button.hasAttribute("aria-current")
  )
  for (const [index, button] of steps.entries()) {
    const step = button.dataset.step
    const ready =
      step === "deploy" || (step !== "connect" && isStepReady(step, settings))
    let state = "upcoming"
    if (ready) state = "complete"
    else if (index === currentIndex) state = "current"
    else if (index < currentIndex) state = "incomplete"
    button.dataset.state = state
    button.querySelector(".step-state").textContent = stepLabels[state]
    const continueButton = continueButtons[step]
    if (continueButton) continueButton.dataset.ready = String(ready)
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
}

for (const button of assistant.querySelectorAll("[data-step], [data-go]")) {
  button.addEventListener("click", () =>
    selectStep(button.dataset.step || button.dataset.go)
  )
}

const inputs = Array.from(assistant.querySelectorAll("input[name]"))
const touched = new Set()

const readSettings = () => {
  const settings = Object.fromEntries(
    inputs.map(input => [input.name, input.value])
  )
  settings.ALLOW_ORIGIN = normalizeOrigin(settings.ALLOW_ORIGIN)
  return settings
}

const confirmLeaving = event => {
  event.preventDefault()
  event.returnValue = true
}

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
  input.addEventListener("input", event => {
    if (event.isTrusted) window.addEventListener("beforeunload", confirmLeaving)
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

continueButtons.configure.addEventListener("click", () => {
  if (!showFirstInvalid("configure")) selectStep("store")
})
continueButtons.store.addEventListener("click", () => {
  if (!showFirstInvalid("store")) selectStep("connect")
})
document.addEventListener("settingschange", refreshProgress)

const addressInput = document.getElementById("service-origin")
addressInput.value = productionOrigin(location.href)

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

document.getElementById("generate-key").addEventListener("click", () => {
  if (generateKey()) window.addEventListener("beforeunload", confirmLeaving)
})
if (generateKey()) {
  fallback.hidden = true
  assistant.hidden = false
  selectStep("configure", false)
}

const previewValues = document.getElementById("preview-values")
const settingsReadiness = document.getElementById("settings-readiness")
const togglePreview = document.getElementById("toggle-preview")
const individualEntry = document.getElementById("individual-entry")
const privateSettings = new Set([
  "SIMPLE_COMMENT_MODERATOR_PASSWORD",
  "JWT_SECRET",
  "DB_CONNECTION_STRING",
])
let secretsVisible = false

const renderPreview = () => {
  const settings = readSettings()
  const unfinished = [
    ["configure", "Configure"],
    ["store", "Database"],
  ]
    .filter(([step]) => !isStepReady(step, settings))
    .map(([, label]) => label)
  settingsReadiness.hidden = unfinished.length === 0
  settingsReadiness.textContent = unfinished.length
    ? `Finish entering valid settings in ${unfinished.join(" and ")} before copying.`
    : ""
  const { text, omitted } = serializeSettings(settings)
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
