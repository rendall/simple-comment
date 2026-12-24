import assert from "node:assert/strict"
import { readFileSync, chmodSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { fixture } from "./git-fixture.mjs"

test("all surviving docs, including literal unusual names and both merge parents", t => {
  const { git, file, commit, base, mode, selected } = fixture(t)
  const name = "docs/with space\n[abc]*.md"
  file(name)
  commit()
  git("mv", "README.md", "docs/moved.md")
  const head = commit()
  assert.equal(mode(base), "markdown")
  assert.deepEqual(JSON.parse(readFileSync(selected)), ["docs/moved.md", name])
  const merge = git(
    "commit-tree",
    "HEAD^{tree}",
    "-p",
    base,
    "-p",
    head,
    "-m",
    "test merge"
  )
  git("checkout", "-q", merge)
  assert.equal(mode(base, head), "markdown")
  assert.equal(mode(head, base), "full")
  const mismatch = git(
    "commit-tree",
    base + "^{tree}",
    "-p",
    base,
    "-p",
    head,
    "-m",
    "different tree"
  )
  git("checkout", "-q", mismatch)
  assert.equal(mode(base, head), "full")
})

test("deletion only, equal, missing, dirty, divergent and shallow comparisons", t => {
  const { dir, git, file, commit, base, mode, selected } = fixture(t)
  assert.equal(mode(base), "full")
  git("rm", "README.md")
  const head = commit()
  assert.equal(mode(base), "markdown")
  assert.deepEqual(JSON.parse(readFileSync(selected)), [])
  assert.equal(mode("missing"), "full")
  file("docs/file.md")
  assert.equal(mode(base), "full")
  git("checkout", "-qb", "side", base)
  commit()
  assert.equal(mode(head), "full")
  writeFileSync(join(dir, ".git/shallow"), git("rev-parse", "HEAD") + "\n")
  assert.equal(mode(base), "full")
})

test("earlier code, mixed, unknown, shipped and tooling inputs require full validation", t => {
  const { file, commit, base, mode } = fixture(t)
  file("app.js", "code")
  commit()
  file("docs/guide.md")
  let prev = commit()
  assert.equal(mode(base), "full")
  for (const path of [
    "src/static/file.md",
    "src/deployment-pages/installation-assistant/vendor/README.md",
    "src/static/labels.txt",
    "src/App.svelte",
    "other/guide.md",
    "docs/data.json",
    "package.json",
    "yarn.lock",
    "netlify.toml",
    ".github/workflows/netlify-api-test.yml",
    "scripts/classify-markdown-changes.mjs",
    "scripts/markdown-validation/package-lock.json",
  ]) {
    file(path)
    file("docs/guide.md", path)
    const head = commit()
    assert.equal(mode(prev), "full", path)
    prev = head
  }
})

test("moves across the boundary, executable mode and symlinks", t => {
  const { dir, git, commit, base, mode } = fixture(t)
  git("mv", "README.md", "web.txt")
  const first = commit()
  assert.equal(mode(base), "full")
  git("mv", "web.txt", "README.md")
  const second = commit()
  assert.equal(mode(first), "full")
  chmodSync(join(dir, "README.md"), 0o755)
  const third = commit()
  assert.equal(mode(second), "full")
  symlinkSync("app.js", join(dir, "SECURITY.md"))
  commit()
  assert.equal(mode(third), "full")
})

test("retargeting the same head changes the required validation", t => {
  const { git, file, commit, base, mode } = fixture(t)
  file("app.js", "integration change")
  const integration = commit()
  file("docs/guide.md")
  const head = commit()
  const checkoutMerge = target => {
    const merge = git(
      "commit-tree",
      head + "^{tree}",
      "-p",
      target,
      "-p",
      head,
      "-m",
      "test merge"
    )
    git("checkout", "-q", merge)
  }
  checkoutMerge(integration)
  assert.equal(mode(integration, head), "markdown")
  assert.equal(mode(base, head), "full")
  checkoutMerge(base)
  assert.equal(mode(base, head), "full")
  assert.equal(mode(integration, head), "full")
})
