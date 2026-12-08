const parseUrl = (value: string) => {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

const httpAddress = (url: URL | null) =>
  url &&
  (url.protocol === "https:" || url.protocol === "http:") &&
  !url.username &&
  !url.password

const databaseUriError = (value: string) => {
  const match = /^(mongodb(?:\+srv)?):\/\/([^/?#]+)/.exec(value)
  if (!match) return "Paste the complete connection string from Atlas."
  if (/(?:<|%3c)(?:db[_-])?password(?:>|%3e)/i.test(value)) {
    return "Replace the password placeholder with your Atlas database user’s password."
  }
  if (
    /[<>]/.test(value) ||
    /%3c(?:db[_-])?(?:user(?:name)?|password|host)%3e/i.test(value)
  ) {
    return "Replace the credential or host placeholders from Atlas."
  }

  const authority = match[2]
  const separator = authority.indexOf("@")
  if (separator !== authority.lastIndexOf("@")) {
    return "Percent-encode @ in MongoDB credentials as %40."
  }
  const hosts = authority.slice(separator + 1).split(",")
  const hostPattern = /^(?:\[[0-9a-f:.]+\]|[a-z0-9._%~-]+)(?::\d+)?$/i
  if (
    /[\s\\#]|%(?![0-9a-f]{2})/i.test(value) ||
    !hosts.every(host => hostPattern.test(host))
  ) {
    return "Check the MongoDB host and percent-encode special characters in credentials."
  }
  if (
    match[1] === "mongodb+srv" &&
    (hosts.length !== 1 || hosts[0].includes(":"))
  ) {
    return "Use one Atlas SRV hostname without a port."
  }
  return ""
}

const fieldErrors: Record<string, (value: string) => string> = {
  "owner-id": value =>
    /^guest-[a-z]{2}\d{3}-[a-z0-9]{5}$/.test(value)
      ? "This username format is reserved for guest accounts."
      : "",
  "owner-password": value =>
    /^[\x20-\x7e]+$/.test(value) && value.trim()
      ? ""
      : "Use printable ASCII characters for the password so you can sign in to the demo.",
  "site-address": value => {
    const site = parseUrl(value)
    return site && httpAddress(site) && site.origin === value
      ? ""
      : "Enter the project’s HTTP or HTTPS origin without a path or trailing slash."
  },
  "api-path": value => {
    const relative = value.startsWith("/") && !value.startsWith("//")
    const validApiAddress =
      relative || (/^https?:\/\//.test(value) && httpAddress(parseUrl(value)))
    return validApiAddress && !/[\s\\?#]/.test(value) && !value.endsWith("/")
      ? ""
      : "Use a path beginning with / or a full HTTP or HTTPS address, without a trailing slash, query or fragment."
  },
  "database-name": value =>
    /[\s./\\$"\0]/.test(value) || new TextEncoder().encode(value).length > 63
      ? "Use your Atlas database name, up to 63 bytes, without spaces, slashes, dots, dollar signs or double quotes."
      : "",
  "database-uri": databaseUriError,
}

const requiredDatabaseValues: Record<string, string> = {
  "database-name": "Enter the database name you used in the Atlas guide.",
  "database-uri": "Paste your connection string from Atlas.",
}

// Use literal dotenv quoting to preserve the original values on import.
const dotenvValue = (value: string) => {
  if (
    value === value.trim() &&
    !value.includes("#") &&
    !/^['"\x60]/.test(value)
  )
    return value
  if (value.endsWith("\\")) return null
  if (!value.includes("'")) return "'" + value + "'"
  if (!value.includes('"') && !/\\[nr]/.test(value)) return '"' + value + '"'
  return null
}

const bindNetlifyLink = (document: Document, siteName?: string) => {
  const hostSite = /^([a-z0-9-]+)\.netlify\.app$/.exec(
    document.location.hostname
  )?.[1]
  // A double hyphen can mark a deploy preview or branch deploy.
  const slug = siteName || (hostSite?.includes("--") ? "" : hostSite)
  if (!slug || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug))
    return false

  const link = document.querySelector<HTMLAnchorElement>(
    "#open-netlify-settings"
  )!
  link.href = "https://app.netlify.com/projects/" + slug + "/configuration/env"
  link.hidden = false
  document.getElementById("netlify-manual-path")!.hidden = true
  document.getElementById("netlify-direct-path")!.hidden = false
  return true
}

export const bindSetupForm = (document: Document, siteName?: string) => {
  const form = document.querySelector<HTMLFormElement>("#settings")!
  const fields =
    document.querySelector<HTMLFieldSetElement>("#settings-fields")!
  const copy = form.querySelector<HTMLButtonElement>("button[type=submit]")!
  const readiness = document.getElementById("form-readiness")!
  const status = document.getElementById("copy-status")!
  const fallback = document.getElementById("copy-fallback")!
  const prepared =
    document.querySelector<HTMLTextAreaElement>("#prepared-settings")!
  const inputs = Array.from(
    form.querySelectorAll<HTMLInputElement>("input[data-setting]")
  )
  const database = form.dataset.setup === "database"
  const readyMessage = database ? "Ready to copy" : "Looks good — ready to copy"
  const hasNetlifyLink = database && bindNetlifyLink(document, siteName)
  const previewName = document.getElementById("preview-database-name")
  const previewUri = document.getElementById("preview-database-uri")
  const recovery = form.dataset.setup === "recovery"
  const generateRecoveryKey = form.querySelector<HTMLInputElement>(
    "#generate-recovery-key"
  )
  const browser = document.defaultView!
  let signingKey: string | undefined

  if (recovery) {
    document.getElementById("new-install-key")!.hidden = true
    document.getElementById("recovery-key-option")!.hidden = false
  }

  const siteAddress = document.querySelector<HTMLInputElement>("#site-address")
  if (
    siteAddress &&
    (browser.location.protocol === "https:" ||
      browser.location.protocol === "http:")
  ) {
    siteAddress.value = browser.location.origin
  }

  const errors = inputs.map(input => {
    const error = document.createElement("small")
    error.id = input.id + "-error"
    error.className = "field-error"
    error.hidden = true
    input.setAttribute(
      "aria-describedby",
      [input.getAttribute("aria-describedby"), error.id]
        .filter(Boolean)
        .join(" ")
    )
    input.parentElement!.append(error)
    return error
  })
  const touched = new Set<HTMLInputElement>()

  const validate = () => {
    inputs.forEach((input, index) => {
      const validation = fieldErrors[input.id]
      const message = input.value
        ? (validation?.(input.value) ?? "")
        : (requiredDatabaseValues[input.id] ?? "")
      const importError =
        database && input.value && dotenvValue(input.value) === null
          ? "This value cannot be copied safely. Enter it separately in Netlify’s name and value fields."
          : ""
      input.setCustomValidity(message || importError)
      const error = errors[index]
      const invalid = touched.has(input) && !input.validity.valid
      error.hidden = !invalid
      error.textContent = invalid ? input.validationMessage : ""
      if (invalid) input.setAttribute("aria-invalid", "true")
      else input.removeAttribute("aria-invalid")
    })
    const ready = form.checkValidity()
    copy.disabled = !database && !ready
    const readinessMessage = ready ? readyMessage : ""
    if (readiness.textContent !== readinessMessage) {
      readiness.textContent = readinessMessage
    }
    if (previewName && previewUri) {
      const [name, uri] = inputs
      previewName.textContent = name.validity.valid
        ? (dotenvValue(name.value) ?? "…")
        : "…"
      // Treat the entire string as private, including its connection options.
      previewUri.textContent = uri.validity.valid
        ? uri.value.slice(0, uri.value.indexOf("://") + 3) + "••••••••"
        : "…"
    }
    return ready
  }

  let copyAttempt = 0
  const clearCopyResult = () => {
    copyAttempt += 1
    status.textContent = ""
    fallback.hidden = true
    prepared.value = ""
  }
  generateRecoveryKey?.addEventListener("change", clearCopyResult)

  for (const input of inputs) {
    if (database) input.addEventListener("paste", () => touched.add(input))
    input.addEventListener("input", () => {
      if (!database) touched.add(input)
      clearCopyResult()
      validate()
    })
    input.addEventListener("blur", () => {
      touched.add(input)
      validate()
    })
  }

  form.addEventListener("submit", async event => {
    event.preventDefault()
    if (database) inputs.forEach(input => touched.add(input))
    if (!validate()) {
      if (database) {
        const firstInvalid = inputs.find(input => !input.validity.valid)!
        const label = firstInvalid.labels?.[0]?.textContent?.toLowerCase()
        status.textContent = "Check your " + label + " to copy the settings."
        firstInvalid.focus()
      }
      return
    }
    const settings = inputs.map(input => [input.dataset.setting!, input.value])
    const includeSigningKey =
      !database && (!recovery || generateRecoveryKey?.checked)
    if (includeSigningKey) {
      try {
        signingKey ??= Array.from(
          browser.crypto.getRandomValues(new Uint8Array(32)),
          byte => byte.toString(16).padStart(2, "0")
        ).join("")
      } catch {
        status.textContent =
          "This browser couldn’t generate a sign-in key. Follow the installation guide to prepare your settings."
        return
      }
      settings.push(["JWT_SECRET", signingKey])
    }
    const lines: string[] = []
    const separateKeys: string[] = []
    for (const [key, value] of settings) {
      const formatted = dotenvValue(value)
      if (formatted === null) separateKeys.push(key)
      else lines.push(key + "=" + formatted)
    }
    const text = lines.join("\n")
    const separateNote = separateKeys.length
      ? " Add " +
        separateKeys.join(", ") +
        " separately in Netlify’s name and value fields."
      : ""

    if (database) clearCopyResult()
    const attempt = copyAttempt
    try {
      await browser.navigator.clipboard.writeText(text)
      if (database && attempt !== copyAttempt) return
      status.textContent =
        (hasNetlifyLink
          ? "Copied. Open Netlify settings and paste the two lines."
          : "Settings copied. Paste them into Netlify.") + separateNote
    } catch {
      if (database && attempt !== copyAttempt) return
      if (includeSigningKey && recovery && !generateRecoveryKey?.checked) return
      prepared.value = text
      fallback.hidden = false
      status.textContent =
        "Copy the prepared settings below, then paste them into Netlify." +
        separateNote
      prepared.focus()
      prepared.select()
    }
  })

  fields.disabled = false
  validate()
}
