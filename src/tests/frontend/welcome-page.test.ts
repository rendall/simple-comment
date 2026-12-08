import { readFileSync } from "node:fs"
import { TextEncoder } from "node:util"
import { JSDOM } from "jsdom"

test("copies setup settings after correcting only the site address", async () => {
  const writeText = jest.fn().mockResolvedValue(undefined)
  const origin = "https://comments.example.com"
  const { window } = new JSDOM(
    readFileSync("src/deployment-pages/welcome.html", "utf8"),
    { url: origin, runScripts: "outside-only" }
  )

  try {
    Object.defineProperty(window, "TextEncoder", { value: TextEncoder })
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
    })
    const { document } = window
    window.eval(document.querySelector("script")!.textContent!)
    const input = (id: string) => document.querySelector<HTMLInputElement>(id)!
    const submit = document.querySelector<HTMLButtonElement>(
      "button[type=submit]"
    )!
    input("#owner-password").value = "fixture-password"
    input("#contact-email").value = "owner@example.com"
    input("#database-name").value = "simple-comment-demo"

    const siteAddress = input("#site-address")
    siteAddress.value = "ftp://example.com"
    submit.click()
    expect(siteAddress.validity.customError).toBe(true)
    expect(writeText).not.toHaveBeenCalled()

    siteAddress.value = origin
    siteAddress.dispatchEvent(new window.Event("input", { bubbles: true }))
    submit.click()
    await Promise.resolve()

    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("ALLOW_ORIGIN=" + origin)
    )
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("=/.netlify/functions")
    )
  } finally {
    window.close()
  }
})
