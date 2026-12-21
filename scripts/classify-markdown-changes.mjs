// Shared by Actions, local validation and Netlify's pre-install ignore command.
// Keep this file self-contained (Node 18). Actions reads it from the PR base.
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const git = (...args) =>
  execFileSync("git", ["--no-replace-objects", ...args], {
    stdio: ["ignore", "pipe", "pipe"],
  })

export const revision = ref =>
  git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}")
    .toString()
    .trim()

const guides = new Set([
  "AGENTS.md",
  "CLA.md",
  "CONTRIBUTING.md",
  "README.md",
  "SECURITY.md",
  "SERVICE_AGREEMENT.md",
  ".github/PULL_REQUEST_TEMPLATE.md",
])

const eligible = path =>
  guides.has(path) || (path.startsWith("docs/") && path.endsWith(".md"))

// null requires the full path. [] means a verified deletion-only change.
export function markdownDelta(base, head) {
  if (![base, head].every(sha => /^[0-9a-f]{40}$/.test(sha)) || base === head)
    return null
  const raw = git(
    "diff",
    "--raw",
    "-z",
    "--no-renames",
    "--no-ext-diff",
    "--ignore-submodules=none",
    "--no-abbrev",
    base,
    head,
    "--"
  )
  const records = new TextDecoder("utf-8", { fatal: true })
    .decode(raw)
    .split("\0")
  if (records.pop() !== "" || !records.length || records.length % 2) return null
  const files = []
  for (let i = 0; i < records.length; i += 2) {
    const [oldMode, newMode, , , status] = records[i].split(" ")
    const path = records[i + 1]
    if (
      !eligible(path) ||
      ![":000000 100644 A", ":100644 100644 M", ":100644 000000 D"].includes(
        [oldMode, newMode, status].join(" ")
      )
    )
      return null
    if (status !== "D") files.push(path)
  }
  return files
}

export function reviewChanges(base, head) {
  if (git("rev-parse", "--is-shallow-repository").toString().trim() !== "false")
    return null
  git("merge-base", "--is-ancestor", base, head)
  return markdownDelta(base, head)
}

function validationFiles(baseRef, eventHead) {
  if (git("status", "--porcelain", "-z", "--untracked-files=all").length)
    return null
  const base = revision(baseRef)
  const head = revision("HEAD")
  if (eventHead !== undefined) {
    // PR checks exercise GitHub's test merge. Verify parents and content.
    if (
      base !== baseRef ||
      !/^[0-9a-f]{40}$/.test(eventHead) ||
      git("show", "-s", "--format=%P", head).toString().trim() !==
        base + " " + eventHead ||
      !git("rev-parse", head + "^{tree}").equals(
        git("rev-parse", eventHead + "^{tree}")
      )
    )
      return null
  }
  return reviewChanges(base, eventHead ?? head)
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [, , selection, base, head] = process.argv
  let files = null
  try {
    files = validationFiles(base, head)
  } catch {
    console.error("Could not verify the Git comparison. Using full validation.")
  }
  if (files) writeFileSync(selection, JSON.stringify(files))
  console.log(files ? "markdown" : "full")
}
