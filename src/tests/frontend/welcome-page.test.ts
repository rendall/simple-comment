import { readFileSync } from "node:fs"
import { JSDOM } from "jsdom"
import { bindSetupForm } from "../../deployment-pages/setup-form"

test("copies setup settings after correcting only the site address", async () => {
  const writeText = jest.fn().mockResolvedValue(undefined)
  const origin = "https://comments.example.com"
  const { window } = new JSDOM(
    readFileSync("src/deployment-pages/welcome.html", "utf8"),
    { url: origin, runScripts: "outside-only" }
  )

  try {
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
    })
    const { document } = window
    bindSetupForm(document)
    const input = (id: string) => document.querySelector<HTMLInputElement>(id)!
    const submit = document.querySelector<HTMLButtonElement>(
      "button[type=submit]"
    )!
    const set = (id: string, value: string) => {
      const field = input(id)
      field.value = value
      field.dispatchEvent(new window.Event("input", { bubbles: true }))
    }
    set("#owner-password", "fixture-password")
    set("#contact-email", "owner@example.com")
    set("#site-address", "ftp://example.com")
    const siteAddress = input("#site-address")
    submit.click()
    expect(siteAddress.validity.customError).toBe(true)
    expect(writeText).not.toHaveBeenCalled()

    set("#site-address", origin)
    submit.click()
    await Promise.resolve()

    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0][0]).not.toMatch(
      /DATABASE_NAME|DB_CONNECTION_STRING/
    )
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("ALLOW_ORIGIN=" + origin)
    )
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("=/.netlify/functions")
    )
    expect(writeText.mock.calls[0][0]).toMatch(/^JWT_SECRET=[a-f0-9]{64}$/m)
  } finally {
    window.close()
  }
})

test("copies a new sign-in key during recovery only when explicitly selected", async () => {
  const writeText = jest.fn().mockResolvedValue(undefined)
  const { window } = new JSDOM(
    readFileSync("src/deployment-pages/welcome.html", "utf8"),
    { url: "https://comments.example.com", runScripts: "outside-only" }
  )

  try {
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
    })
    const { document } = window
    document.querySelector<HTMLFormElement>("#settings")!.dataset.setup =
      "recovery"
    const generate = jest.spyOn(window.crypto, "getRandomValues")
    bindSetupForm(document)
    document.querySelector<HTMLInputElement>("#owner-password")!.value =
      "fixture-password"
    document.querySelector<HTMLInputElement>("#contact-email")!.value =
      "owner@example.com"
    const form = document.querySelector<HTMLFormElement>("#settings")!
    const copy = async () => {
      form.dispatchEvent(new window.Event("submit", { cancelable: true }))
      await Promise.resolve()
      return writeText.mock.lastCall![0]
    }

    expect(await copy()).not.toContain("JWT_SECRET=")
    expect(generate).not.toHaveBeenCalled()

    const optIn = document.querySelector<HTMLInputElement>(
      "#generate-recovery-key"
    )!
    expect(optIn.closest("[hidden]")).toBeNull()
    expect(optIn.checked).toBe(false)
    optIn.click()
    expect(await copy()).toMatch(/^JWT_SECRET=[a-f0-9]{64}$/m)
    expect(generate).toHaveBeenCalledTimes(1)

    optIn.click()
    expect(await copy()).not.toContain("JWT_SECRET=")
    expect(generate).toHaveBeenCalledTimes(1)
  } finally {
    window.close()
  }
})

test("prepares exactly the two database settings without changing an encoded URI", async () => {
  const writeText = jest.fn().mockResolvedValue(undefined)
  const { window } = new JSDOM(
    readFileSync("src/deployment-pages/connect-database.html", "utf8"),
    { url: "https://comments.example.com", runScripts: "outside-only" }
  )

  try {
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
    })
    const { document } = window
    bindSetupForm(document)
    const submit = document.querySelector<HTMLButtonElement>("button")!
    const name = document.querySelector<HTMLInputElement>("#database-name")!
    const uri = document.querySelector<HTMLInputElement>("#database-uri")!
    expect(name.value).toBe("simple-comment-db")
    expect(uri.type).toBe("password")
    expect(uri.value).toBe("")
    expect(submit.disabled).toBe(true)

    for (const invalid of [
      "https://cluster.example.com",
      "mongodb+srv://owner:<password>@cluster.example.com",
    ]) {
      uri.value = invalid
      uri.dispatchEvent(new window.Event("input", { bubbles: true }))
      expect(submit.disabled).toBe(true)
      expect(uri.validationMessage).toBeTruthy()
      expect(uri.validationMessage).not.toContain(invalid)
    }

    uri.value = "mongodb+srv://owner:fixture@pass@cluster.example.com"
    uri.dispatchEvent(new window.Event("input", { bubbles: true }))
    expect(submit.disabled).toBe(true)
    expect(
      document.getElementById("database-uri-error")!.textContent
    ).toContain("%40")
    expect(document.getElementById("form-readiness")!.textContent).toBe("")
    submit.click()
    expect(writeText).not.toHaveBeenCalled()

    for (const value of [
      "mongodb+srv://owner:fixture%40pass@cluster.example.com",
      "mongodb+srv://owner:fixture%23%40@cluster.example.com/?retryWrites=true&w=majority",
      "mongodb://one.example.com:27017,two.example.com:27017/?replicaSet=fixture",
    ]) {
      uri.value = value
      uri.dispatchEvent(new window.Event("input", { bubbles: true }))
      expect(submit.disabled).toBe(false)
      expect(document.getElementById("form-readiness")!.textContent).toBe(
        "Ready to copy. You’ll test the connection after you redeploy."
      )
      submit.click()
      await Promise.resolve()
      expect(writeText).toHaveBeenLastCalledWith(
        "DATABASE_NAME=simple-comment-db\nDB_CONNECTION_STRING=" + value
      )
    }
    name.value = "invalid.name"
    name.dispatchEvent(new window.Event("input", { bubbles: true }))
    expect(name.validity.customError).toBe(true)
    expect(submit.disabled).toBe(true)
    expect(document.getElementById("form-readiness")!.textContent).toBe("")
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0)
  } finally {
    window.close()
  }
})
