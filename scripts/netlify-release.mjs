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
    !site ||
    !slug.test(site) ||
    site.includes("--") ||
    !branch ||
    !["production", "branch-deploy"].includes(context)
  )
    return null
  const label = context === "production" ? site : branch + "--" + site
  if (!slug.test(label) || label.length > 63) return null
  const origin = "https://" + label + ".netlify.app"
  if (context === "branch-deploy" && env.DEPLOY_PRIME_URL !== origin)
    return null
  return { site, branch, context, origin }
}

export function publishMarker(env) {
  const identity = release(env)
  if (
    !identity ||
    env.NETLIFY !== "true" ||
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

const get = (read, url) =>
  read(url, {
    redirect: "error",
    signal: AbortSignal.timeout(4000),
    headers: { "Cache-Control": "no-cache" },
  })

async function published(env, read) {
  const identity = release(env)
  if (!identity) return false
  const response = await get(
    read,
    identity.origin + "/" + marker + "?check=" + randomUUID()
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

async function preview(env, read) {
  const number = env.REVIEW_ID
  if (env.PULL_REQUEST !== "true" || !/^[1-9]\d*$/.test(number)) return false
  const repo =
    /^(?:https:\/\/github\.com\/|git@github\.com:)([\w-]+\/[\w.-]+?)(?:\.git)?$/.exec(
      env.REPOSITORY_URL
    )?.[1]
  if (!repo) return false
  const response = await get(
    read,
    `https://api.github.com/repos/${repo}/pulls/${number}`
  )
  if (response.status !== 200) return false
  const pr = await response.json()
  if (
    pr.state !== "open" ||
    String(pr.number) !== number ||
    pr.base.repo.full_name !== repo ||
    pr.base.ref !== "master" ||
    pr.head.sha !== env.COMMIT_REF ||
    !env.HEAD ||
    pr.head.ref !== env.HEAD ||
    typeof pr.base.sha !== "string" ||
    !/^[a-f0-9]{40}$/.test(pr.base.sha)
  )
    return false
  return reviewChanges(pr.base.sha, env.COMMIT_REF) !== null
}

export async function skipBuild(env, read = fetch) {
  if (
    env.NETLIFY !== "true" ||
    env.SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS !== "1" ||
    env.INCOMING_HOOK_ID ||
    env.INCOMING_HOOK_URL ||
    env.COMMIT_REF !== revision("HEAD")
  )
    return false
  return env.CONTEXT === "deploy-preview"
    ? preview(env, read)
    : published(env, read)
}
