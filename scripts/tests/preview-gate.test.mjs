import assert from "node:assert/strict"
import { test } from "node:test"
import { gate, previewResult } from "../preview-gate.mjs"

const sha = "a".repeat(40)
const env = {
  VALIDATION: "success",
  MODE: "full",
  GITHUB_REPOSITORY: "rendall/simple-comment",
  HEAD_SHA: sha,
  PR_NUMBER: "505",
}
function reports() {
  const external_id = "1".repeat(24)
  const status = [
    {
      context: "deploy/netlify",
      creator: { id: 40209326 },
      state: "success",
      target_url: "https://deploy-preview-505--simple-comment.netlify.app",
    },
  ]
  const checks = {
    total_count: 2,
    check_runs: ["Header rules", "Redirect rules"].map((name, i) => ({
      name,
      external_id,
      head_sha: sha,
      app: { id: 13473 },
      status: "completed",
      conclusion: i ? "neutral" : "success",
      details_url:
        "https://app.netlify.com/projects/simple-comment/deploys/" +
        external_id,
      output: { title: "No redirect rules processed" },
    })),
  }
  return { status, checks }
}

test("documentation requires successful validation and never queries Netlify results", async () => {
  const docs = { ...env, MODE: "markdown" }
  const unexpected = () => assert.fail("Unexpected lookup")
  assert.match(await gate(docs, unexpected), /No deployment/)
  for (const VALIDATION of ["failure", "skipped", "cancelled", ""]) {
    await assert.rejects(
      gate({ ...docs, VALIDATION }, unexpected),
      /validation did not pass/
    )
    await assert.rejects(
      gate({ ...env, VALIDATION }, unexpected),
      /validation did not pass/
    )
  }
  await assert.rejects(gate({ ...env, MODE: "" }, unexpected), /Unknown/)
})

test("head-specific full gate, timeout and lookup error", async () => {
  const { status, checks } = reports()
  const read = async url => {
    assert.ok(url.includes("/commits/" + sha + "/"))
    return Response.json(url.includes("/statuses?") ? status : checks)
  }
  assert.match(await gate(env, read, 1), /preview checks passed/)
  status[0].state = "failure"
  await assert.rejects(gate(env, read, 1), /results failed/)
  status[0].state = "pending"
  await assert.rejects(gate(env, read, 1), /No complete/)
  await assert.rejects(
    gate(env, async () => new Response(null, { status: 403 }), 1),
    /403/
  )
})

test("missing, stale, wrong provider, failed and ambiguous results cannot pass", () => {
  const { status, checks } = reports()
  const result = () => previewResult(sha, 505, status, checks)
  for (const change of [
    { state: "error" },
    { creator: { id: 123 } },
    { target_url: "https://deploy-preview-504--simple-comment.netlify.app" },
  ]) {
    const deploy = status[0]
    status[0] = { ...deploy, ...change }
    assert.equal(result(), "failure")
    status[0] = deploy
  }
  for (const change of [
    { conclusion: "failure" },
    { conclusion: "skipped" },
    { conclusion: "cancelled" },
    { conclusion: "neutral", output: {} },
    { app: { id: 123 } },
    { head_sha: "b".repeat(40) },
    { external_id: "2".repeat(24) },
  ]) {
    const run = checks.check_runs[1]
    checks.check_runs[1] = { ...run, ...change }
    assert.equal(result(), "failure")
    checks.check_runs[1] = run
  }
  status.push({
    context: "deploy/netlify",
    state: "pending",
    target_url: "different deploy",
  })
  assert.equal(result(), "failure")
  status.pop()
  checks.check_runs[0].status = "in_progress"
  assert.equal(result(), "waiting")
  checks.check_runs = []
  checks.total_count = 0
  assert.equal(result(), "waiting")
  status.length = 0
  assert.equal(result(), "waiting")
})
