import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { startFixtureServer } from "./fixture-server.ts"

test("the browser fixture serves the production widget fonts", async t => {
  const server = await startFixtureServer("dist")
  t.after(() => server.close())

  const fonts = [
    "IBMPlexSans-Text.woff2",
    "IBMPlexMono-Text.woff2",
    "IBMPlexSans-Regular.woff2",
    "IBMPlexSans-Bold.woff2",
    "IBMPlexSans-Italic.woff2",
    "IBMPlexSans-BoldItalic.woff2",
  ]
  for (const font of fonts) {
    const path = `/font/${font}`
    const response = await fetch(server.origin + path)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get("content-type"), "font/woff2", path)
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.deepEqual(bytes, await readFile("dist" + path), path)
  }
})
