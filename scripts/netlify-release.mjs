// Built-ins only. Netlify evaluates ignore before package installation.
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import {
  markdownDelta,
  revision,
  reviewChanges,
} from "./classify-markdown-changes.mjs"

const marker = ".well-known/simple-comment-release.json"
const slug = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/

function release(env) {
  const { SITE_NAME: site, BRANCH: branch, CONTEXT: context } = env
  if (
    env.NETLIFY !== "true" ||
    context !== "production" ||
    !site ||
    site.length > 63 ||
    !slug.test(site) ||
    site.includes("--") ||
    !branch
  )
    return null
  return { site, branch, context }
}

export function publishMarker(env) {
  const identity = release(env)
  if (
    !identity ||
    !["observe", "1"].includes(env.SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS)
  )
    return
  try {
    if (revision("HEAD") !== env.COMMIT_REF) return
  } catch {
    console.warn("No verified release revision. A later push will build.")
    return
  }
  const { site, branch, context } = identity
  mkdirSync("dist/.well-known", { recursive: true })
  writeFileSync(
    "dist/" + marker,
    JSON.stringify({ site, branch, context, sha: env.COMMIT_REF })
  )
}

// Require a nonempty first-parent interval. Check each landing independently
// so even an application change followed by a revert forces a build.
function docsSincePublish(base, head) {
  if (
    typeof base !== "string" ||
    !/^[a-f0-9]{40}$/.test(base) ||
    base === head ||
    reviewChanges(base, head) === null
  )
    return false
  const chain = execFileSync(
    "git",
    [
      "--no-replace-objects",
      "rev-list",
      "--first-parent",
      "--max-count=101",
      head,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  )
    .trim()
    .split("\n")
  const end = chain.indexOf(base)
  return (
    end > 0 &&
    chain
      .slice(0, end)
      .every((commit, i) => markdownDelta(chain[i + 1], commit) !== null)
  )
}

export async function skipBuild(env, read = fetch) {
  const identity = release(env)
  if (
    !identity ||
    env.SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS !== "1" ||
    env.INCOMING_HOOK_ID ||
    env.INCOMING_HOOK_URL ||
    env.COMMIT_REF !== revision("HEAD")
  )
    return false

  const response = await read(
    `https://${identity.site}.netlify.app/${marker}?check=${randomUUID()}`,
    {
      redirect: "error",
      signal: AbortSignal.timeout(4000),
      headers: { "Cache-Control": "no-cache" },
    }
  )
  const cache = response.headers.get("cache-control") || ""
  const date = Date.parse(response.headers.get("date"))
  if (
    response.status !== 200 ||
    !cache.split(",").some(v => v.trim().toLowerCase() === "no-store") ||
    !(Math.abs(Date.now() - date) < 60000) ||
    ![null, "0"].includes(response.headers.get("age"))
  )
    return false
  const { site, branch, context, sha } = await response.json()
  return (
    site === identity.site &&
    branch === identity.branch &&
    context === identity.context &&
    docsSincePublish(sha, env.COMMIT_REF)
  )
}
