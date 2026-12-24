import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { copyFileSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { test } from "node:test"
import { fixture } from "./git-fixture.mjs"

test("locked document checker reports formatting and lint independently", t => {
  const { dir, file } = fixture(t)
  const run = files => {
    const selected = join(dir, ".git", "selection")
    writeFileSync(selected, JSON.stringify(files.map(f => join(dir, f))))
    return spawnSync(
      process.execPath,
      ["scripts/markdown-validation/check.mjs", selected],
      { encoding: "utf8" }
    )
  }
  const name = "docs/with [space]*\n.md"
  file(name, "# Hello\n")
  file("docs/broken.md", "###  Hello\n")
  assert.equal(run([name]).status, 0)
  assert.match(run([]).stdout, /Checking 0/)
  assert.match(run(["docs/broken.md"]).stderr, /Prettier/)
  file(name, "# Hello\n\n### Gap\n")
  const bad = run([name])
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /MD001/)
})

test("local route invokes the checker on clean docs and full install on uncertainty or force", t => {
  const { dir, file, git, commit } = fixture(t)
  mkdirSync(join(dir, "scripts"))
  for (const name of [
    "ci-local.sh",
    "validate-markdown.sh",
    "classify-markdown-changes.mjs",
  ])
    copyFileSync("scripts/" + name, join(dir, "scripts", name))
  symlinkSync(
    resolve("scripts/markdown-validation"),
    join(dir, "scripts/markdown-validation")
  )
  for (const name of [".prettierrc.json", ".markdownlint.json"])
    copyFileSync(name, join(dir, name))
  const bin = join(dir, ".git")
  // No network or app install in the fixture. Use the already installed checker.
  writeFileSync(join(bin, "npm"), "#!/bin/sh\nexit 0\n", { mode: 0o755 })
  writeFileSync(
    join(bin, "yarn"),
    '#!/bin/sh\necho 1.22.22\nif [ "$1" != --version ]; then exit 13; fi\n',
    { mode: 0o755 }
  )
  const run = (...args) =>
    spawnSync("bash", ["scripts/ci-local.sh", ...args], {
      cwd: dir,
      env: { ...process.env, PATH: bin + ":" + process.env.PATH },
      encoding: "utf8",
    })
  const base = commit()
  git("update-ref", "refs/remotes/origin/master", base)
  file("docs/foo.md", "# Hello\n")
  commit()
  assert.equal(run().status, 0)
  git("tag", "origin/master", "HEAD")
  assert.equal(
    run().status,
    0,
    "a local tag must not shadow the tracking branch"
  )
  assert.equal(run("--base", base).status, 0)
  assert.equal(run("--base", "missing").status, 13)
  assert.equal(run("--full").status, 13)
  file("docs/foo.md", "#  Hello\n")
  assert.equal(run().status, 13)
  commit()
  assert.equal(run().status, 1)
  file("code.ts")
  commit()
  assert.equal(run().status, 13)
})

test("aggregate accepts exactly two result combinations", () => {
  for (const [MODE, QUALITY, BUILD, TEST, expected] of [
    ["markdown", "success", "skipped", "skipped", 0],
    ["full", "success", "success", "success", 0],
    ["markdown", "failure", "skipped", "skipped", 1],
    ["markdown", "cancelled", "skipped", "skipped", 1],
    ["full", "failure", "skipped", "skipped", 1],
    ["full", "success", "success", "failure", 1],
    ["unknown", "success", "success", "success", 1],
    ["full", "success", "failure", "skipped", 1],
    ["full", "skipped", "skipped", "skipped", 1],
    ["full", "success", "success", "cancelled", 1],
    ["full", "success", "success", "skipped", 1],
    ["markdown", "success", "success", "skipped", 1],
    ["", "success", "success", "success", 1],
  ]) {
    assert.equal(
      spawnSync("bash", ["scripts/validation-result.sh"], {
        env: { MODE, QUALITY, BUILD, TEST },
      }).status,
      expected
    )
  }
})
