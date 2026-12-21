// Read GitHub's results for this head. Never trigger a deployment or post a status.
import { setTimeout as delay } from "node:timers/promises"
import { pathToFileURL } from "node:url"

export function previewResult(sha, number, statuses, checks) {
  if (statuses.length >= 100 || checks.total_count !== checks.check_runs.length)
    return "failure"
  // Individual statuses include creator identity. Combined status omits it.
  const [deploy, previous] = statuses.filter(
    item => item.context === "deploy/netlify"
  )
  if (!deploy || deploy.state === "pending") return "waiting"
  if (
    deploy.creator?.id !== 40209326 ||
    deploy.state !== "success" ||
    deploy.target_url !==
      `https://deploy-preview-${number}--simple-comment.netlify.app`
  )
    return "failure"

  let id
  for (const name of ["Header rules", "Redirect rules"]) {
    const matches = checks.check_runs.filter(run => run.name === name)
    if (!matches.length) return "waiting"
    const [run] = matches
    if (matches.length !== 1 || run.head_sha !== sha || run.app?.id !== 13473)
      return "failure"
    if (run.status !== "completed") return "waiting"
    // Netlify returns neutral when the deploy has no rules of this kind.
    const empty =
      run.conclusion === "neutral" &&
      run.output?.title === `No ${name.toLowerCase()} processed`
    if (run.conclusion !== "success" && !empty) return "failure"
    if (
      !/^[a-f0-9]{24}$/.test(run.external_id) ||
      run.details_url !==
        `https://app.netlify.com/projects/simple-comment/deploys/${run.external_id}` ||
      (id && run.external_id !== id)
    )
      return "failure"
    // A retry can reuse a SHA. Match the pending deploy URL when available.
    // Manual retries sometimes emit only a final status (observed on #533).
    if (
      previous?.state === "pending"
        ? previous.target_url !== run.details_url
        : previous &&
          !(Date.parse(run.completed_at) > Date.parse(previous.created_at))
    )
      return "failure"
    id = run.external_id
  }
  return "success"
}

export async function gate(
  { MODE, VALIDATION, GITHUB_REPOSITORY, HEAD_SHA, PR_NUMBER, GH_TOKEN },
  read = fetch,
  attempts = 15
) {
  if (VALIDATION !== "success") throw Error("Required validation did not pass")
  if (MODE === "markdown")
    return "Repository Markdown validated. No deployment required."
  if (
    MODE !== "full" ||
    !/^[a-f0-9]{40}$/.test(HEAD_SHA) ||
    !/^[1-9]\d*$/.test(PR_NUMBER)
  )
    throw Error("Unknown validation path or revision")
  if (GITHUB_REPOSITORY !== "rendall/simple-comment")
    throw Error(
      "Configure the site's preview identity before requiring this check"
    )
  const get = async endpoint => {
    const response = await read(
      `https://api.github.com/repos/rendall/simple-comment/commits/${HEAD_SHA}/${endpoint}`,
      {
        headers: { Authorization: `Bearer ${GH_TOKEN}` },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      }
    )
    if (!response.ok)
      throw Error(`GitHub result lookup failed (${response.status})`)
    return response.json()
  }
  for (let i = 0; i < attempts; i++) {
    if (i) await delay(20000)
    const [status, checks] = await Promise.all([
      get("statuses?per_page=100"),
      get("check-runs?filter=latest&per_page=100"),
    ])
    const result = previewResult(HEAD_SHA, PR_NUMBER, status, checks)
    if (result === "success")
      return `Full validation and Netlify preview checks passed for ${HEAD_SHA}.`
    if (result === "failure")
      throw Error("Netlify results failed or could not be verified")
    console.log("Awaiting Netlify results on GitHub for", HEAD_SHA)
  }
  throw Error(
    "No complete Netlify results for this head. Check the build allowance, PR title and deploy status."
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(await gate(process.env))
