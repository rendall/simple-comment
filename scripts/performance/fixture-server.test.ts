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

test("only discussion reads accept a widget report", async t => {
  const server = await startFixtureServer("dist")
  t.after(() => server.close())
  const { topicPath } = Object.values(server.fixtures)[0]
  const url = server.origin + topicPath
  const report = {
    method: "POST",
    body: JSON.stringify({ url: server.origin + "/", title: "Test" }),
  }
  const response = await fetch(url, report)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), await (await fetch(url)).json())
  assert.equal(
    (await fetch(server.origin + "/.netlify/functions/topic", report)).status,
    404
  )
  assert.equal(
    (await fetch(server.origin + "/js/simple-comment.js", report)).status,
    404
  )
})
