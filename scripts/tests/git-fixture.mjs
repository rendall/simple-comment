import { execFileSync } from "node:child_process"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const classifier = fileURLToPath(
  new URL("../classify-markdown-changes.mjs", import.meta.url)
)

export function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "markdown-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim()
  const file = (path, content = "example\n") => {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), content)
  }
  const commit = () => {
    git("add", "-A")
    git("commit", "-qm", "fixture")
    return git("rev-parse", "HEAD")
  }
  git("init", "-q", "-b", "master")
  git("config", "user.email", "fixture@example.test")
  git("config", "user.name", "Fixture")
  file("README.md")
  file("app.js")
  const base = commit()
  const selected = join(dir, ".git", "selected")
  const mode = (...args) =>
    execFileSync(process.execPath, [classifier, selected, ...args], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim()
  return { dir, git, file, commit, base, mode, selected }
}
