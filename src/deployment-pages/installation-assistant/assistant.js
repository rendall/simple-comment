import {
  atlasConnectionString,
  trustedProjectSlug,
  serializeSettings,
  createSigningKey,
  deploymentSettings,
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
      step === "deploy" || (step !== "connect" && stepReady(step, settings))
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

const settingInputs = "input[name]:not([type=radio])"
const inputs = Array.from(assistant.querySelectorAll(settingInputs))
const touched = new Set()
const atlasMode = document.getElementById("atlas-mode")
const atlasFields = document.getElementById("atlas-fields")
const completeFields = document.getElementById("complete-fields")
const atlasUsername = document.getElementById("atlas-username")
const atlasPassword = document.getElementById("atlas-password")
const atlasTemplate = document.getElementById("atlas-template")
const completeUri = document.getElementById("database-uri")
const addressInput = document.getElementById("service-origin")
addressInput.value = productionOrigin(location.href)
const clientSites = document.getElementById("client-sites")
const clientTemplate = document.getElementById("client-site-row")
const clientInputs = () => Array.from(clientSites.querySelectorAll("input"))
const clientAddressError = value =>
  !value.trim() || normalizeOrigin(value)
    ? ""
    : "Enter the client site’s HTTPS address without a page path."
const stepReady = (step, settings) =>
  isStepReady(step, settings) &&
  (step !== "configure" ||
    clientInputs().every(input => !clientAddressError(input.value)))

const readSettings = () => ({
  ...Object.fromEntries(
    inputs
      .filter(
        input =>
          input !== addressInput && !input.closest("[data-connection-fields]")
      )
      .map(input => [input.name, input.value])
  ),
  DB_CONNECTION_STRING: atlasMode.checked
    ? atlasConnectionString(
        atlasTemplate.value,
        atlasUsername.value,
        atlasPassword.value
      )
    : completeUri.value,
  ...deploymentSettings(
    addressInput.value,
    clientInputs().map(input => input.value),
    selectedSessionMode()
  ),
})

const confirmLeaving = event => {
  event.preventDefault()
  event.returnValue = true
}

const refreshField = input => {
  const message =
    input.name === "client-origin"
      ? clientAddressError(input.value)
      : validateSetting(input.name, input.value)
  input.setCustomValidity(message)
  const error = document.getElementById(input.id + "-error")
  const showError = Boolean(message && touched.has(input))
  input.setAttribute("aria-invalid", String(showError))
  error.hidden = !showError
  error.textContent = showError ? message : ""
}

const settingsChanged = () =>
  document.dispatchEvent(new CustomEvent("settingschange"))

const onInput = event => {
  if (event.isTrusted) window.addEventListener("beforeunload", confirmLeaving)
  const input = event.currentTarget
  // Update on edit so showing an error cannot move a button during a tap.
  touched.add(input)
  refreshField(input)
  if (input.name === "client-origin") refreshClientRows()
  settingsChanged()
}

for (const input of inputs) input.addEventListener("input", onInput)

const setSecretVisibility = (toggle, reveal) => {
  const input = document.getElementById(toggle.dataset.toggle)
  const label = input.labels[0].textContent.toLowerCase()
  input.type = reveal ? "text" : "password"
  const action = reveal ? "Hide" : "Show"
  toggle.textContent = action
  toggle.setAttribute("aria-label", action + " " + label)
  toggle.setAttribute("aria-pressed", String(reveal))
}

for (const toggle of assistant.querySelectorAll("[data-toggle]")) {
  toggle.addEventListener("click", () =>
    setSecretVisibility(toggle, toggle.getAttribute("aria-pressed") !== "true")
  )
}

const syncDatabaseMode = () => {
  for (const [group, active] of [
    [atlasFields, atlasMode.checked],
    [completeFields, !atlasMode.checked],
  ]) {
    group.hidden = !active
    for (const field of group.querySelectorAll("input"))
      field.disabled = !active
    if (!active) {
      for (const toggle of group.querySelectorAll("[data-toggle]"))
        setSecretVisibility(toggle, false)
    }
  }
}

for (const mode of assistant.querySelectorAll('input[name="database-mode"]')) {
  mode.addEventListener("change", () => {
    syncDatabaseMode()
    settingsChanged()
  })
}
syncDatabaseMode()

let clientRowId = 0
const removeClientRow = input => {
  touched.delete(input)
  input.closest(".field").remove()
}

const addClientRow = () => {
  const row = clientTemplate.content.firstElementChild.cloneNode(true)
  const input = row.querySelector("input")
  const error = row.querySelector(".field-error")
  input.id = `client-origin-${++clientRowId}`
  error.id = input.id + "-error"
  input.setAttribute("aria-describedby", error.id)
  row.querySelector("label").htmlFor = input.id
  input.addEventListener("input", onInput)
  row.querySelector("button").addEventListener("click", () => {
    const index = clientInputs().indexOf(input)
    removeClientRow(input)
    refreshClientRows()
    const remaining = clientInputs()
    remaining[Math.min(index, remaining.length - 1)].focus()
    settingsChanged()
  })
  clientSites.append(row)
}

const refreshClientRows = () => {
  const current = clientInputs()
  while (
    current.length > 1 &&
    current.slice(-2).every(input => !input.value.trim())
  ) {
    removeClientRow(current.pop())
  }
  if (!current.length || current.at(-1).value.trim()) addClientRow()
  const updated = clientInputs()
  for (const [index, input] of updated.entries()) {
    const label = `Client site ${index + 1}`
    const remove = input.closest(".field").querySelector("button")
    input.labels[0].textContent = label
    remove.setAttribute("aria-label", `Remove ${label.toLowerCase()}`)
    remove.hidden = index === updated.length - 1
  }
}

refreshClientRows()

const sessionInputs = Array.from(
  assistant.querySelectorAll('input[name="session-mode"]')
)
const selectedSessionMode = () =>
  sessionInputs.find(input => input.checked).value
const sessionStatus = document.getElementById("session-recommendation")
let explicitMode = null
let sessionRecommendation = (server, clients) =>
  clients.every(client => client === server) ? "same-site" : null

const showSessionAdvice = (message, mismatch = false) => {
  sessionStatus.dataset.mismatch = String(mismatch)
  if (sessionStatus.textContent !== message) sessionStatus.textContent = message
}

const refreshSessionRecommendation = () => {
  const server = normalizeOrigin(addressInput.value)
  const clients = clientInputs()
    .map(input => normalizeOrigin(input.value))
    .filter(Boolean)
  const advice = sessionRecommendation(server, clients)
  if (!advice) {
    showSessionAdvice(
      "We couldn’t tell whether these addresses belong to the same site. Choose the mode that matches your setup."
    )
    return
  }
  const mismatch = Boolean(explicitMode && advice !== explicitMode)
  const recommended = sessionInputs.find(input => input.value === advice)
  if (!explicitMode) recommended.checked = true
  const label = recommended.labels[0].textContent
  const crossSiteWarning =
    "Visitors might have trouble signing in on the unrelated client sites. We recommend selecting Cross-site sessions above."
  const sameSiteWarning =
    "These addresses can share same-site sign-in sessions. We recommend selecting Same-site sessions above."
  const warning = advice === "cross-site" ? crossSiteWarning : sameSiteWarning
  showSessionAdvice(
    `${label} recommended.${mismatch ? ` ${warning}` : ""}`,
    mismatch
  )
}

const selectSessionMode = event => {
  const mode = event.currentTarget.value
  if (mode === explicitMode) return
  explicitMode = mode
  window.addEventListener("beforeunload", confirmLeaving)
  settingsChanged()
}

for (const input of sessionInputs) {
  // An already-checked radio can be affirmed without a change event. Chromium
  // also omits click when Space is pressed on the current choice.
  input.addEventListener("click", selectSessionMode)
  input.addEventListener("change", selectSessionMode)
  input.addEventListener("keydown", event => {
    if (event.key === " " && input.checked) selectSessionMode(event)
  })
}
document.addEventListener("settingschange", refreshSessionRecommendation)

const showFirstInvalid = (step = null) => {
  const fields = Array.from(assistant.querySelectorAll(settingInputs))
  const candidates = step
    ? fields.filter(input => document.getElementById(step).contains(input))
    : fields
  for (const input of candidates) {
    if (input.disabled) continue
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
    .filter(([step]) => !stepReady(step, settings))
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

document.addEventListener("settingschange", () => {
  // An edit can replace the credentials the installer chose to reveal.
  secretsVisible = false
  togglePreview.textContent = "Show secrets"
  renderPreview()
})
renderPreview()

const bindCopy = ({
  buttonId,
  statusId,
  manualId,
  valuesId,
  selectId,
  read,
  copied,
  unavailable,
}) => {
  const status = document.getElementById(statusId)
  const manual = document.getElementById(manualId)
  const values = document.getElementById(valuesId)
  let revision = 0

  const clear = () => {
    revision += 1
    status.textContent = ""
    manual.hidden = true
    values.hidden = true
    values.value = ""
  }

  document.getElementById(buttonId).addEventListener("click", async () => {
    clear()
    const content = read()
    if (!content) return
    const started = revision
    try {
      await navigator.clipboard.writeText(content.text)
      if (started === revision) status.textContent = copied(content)
    } catch {
      if (started !== revision) return
      manual.hidden = false
      status.textContent = unavailable
    }
  })

  document.getElementById(selectId).addEventListener("click", () => {
    const content = read()
    if (!content) return
    values.value = content.text
    values.hidden = false
    values.focus()
    values.select()
  })

  return clear
}

const clearSettingsCopy = bindCopy({
  buttonId: "copy-settings",
  statusId: "copy-status",
  manualId: "manual-copy",
  valuesId: "manual-values",
  selectId: "select-manual",
  read: () => (showFirstInvalid() ? null : serializeSettings(readSettings())),
  copied: ({ omitted }) =>
    omitted.length
      ? "Settings copied. Add " +
        omitted.join(", ") +
        " separately in Netlify using the original value."
      : "Settings copied. Paste them into Netlify to save them.",
  unavailable:
    "Clipboard unavailable. Select the settings below and use your browser’s Copy command.",
})
document.addEventListener("settingschange", clearSettingsCopy)

const embed = document.getElementById("embed")
const embedCode = document.getElementById("embed-code")
const clearEmbedCopy = bindCopy({
  buttonId: "copy-embed",
  statusId: "embed-copy-status",
  manualId: "embed-manual-copy",
  valuesId: "embed-manual-values",
  selectId: "select-embed-manual",
  read: () => (embed.hidden ? null : { text: embedCode.textContent }),
  copied: () => "Embed snippet copied.",
  unavailable:
    "Clipboard unavailable. Select the embed snippet below and use your browser’s Copy command.",
})

const renderEmbed = () => {
  const server = normalizeOrigin(addressInput.value)
  const snippet = server
    ? `<link rel="stylesheet" href="${server}/css/simple-comment-style.css">

<div id="simple-comment"></div>

<script type="module" src="${server}/js/simple-comment.js"></script>`
    : ""
  if (embedCode.textContent !== snippet) {
    embedCode.textContent = snippet
    clearEmbedCopy()
  }
  embed.hidden = !snippet
}

document.addEventListener("settingschange", renderEmbed)
renderEmbed()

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

const loadSessionClassifier = async () => {
  try {
    const { recommendSession } = await import("./site-classification.js")
    sessionRecommendation = recommendSession
  } catch {
    // Keep the address-based fallback and manual mode selection.
    return
  }
  const previous = sessionInputs.find(input => input.checked)
  refreshSessionRecommendation()
  if (!previous.checked) settingsChanged()
}

if (!assistant.hidden) void loadSessionClassifier()
