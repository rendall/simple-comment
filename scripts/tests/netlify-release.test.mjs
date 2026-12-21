import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { test } from "node:test"
import { fixture } from "./git-fixture.mjs"

const production = {
  NETLIFY: "true",
  CONTEXT: "production",
  SITE_NAME: "fixture",
  BRANCH: "master",
  SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS: "1",
}
const release = sha => ({
  site: "fixture",
  context: "production",
  branch: "master",
  sha,
})
const marker = "dist/.well-known/simple-comment-release.json"

function build(t) {
  const history = fixture(t)
  const { dir, file, git } = history
  // Inject a controlled response into the actual pre-install command. Never use a real site.
  file(
    ".git/mock.cjs",
    `
 global.fetch=async (url,options)=>{
   const {origin,pathname,search}=new URL(url)
   console.log(origin+pathname)
   if(options.redirect!=="error" || !options.signal || options.headers["Cache-Control"]!=="no-cache") throw Error("unsafe read")
   if(origin!=="https://api.github.com" && !search.startsWith("?check=")) throw Error("missing nonce")
   const fixture=JSON.parse(process.env.FIXTURE)
   if(fixture.timeout) throw Error("timeout: synthetic-secret")
   return new Response(JSON.stringify(fixture.body),{status:fixture.status??200,headers:{
     date:new Date().toUTCString(),"cache-control":"no-store",...fixture.headers
   }})
 }
 `
  )
  function run(script, env, fixture = {}) {
    const result = spawnSync(
      process.execPath,
      ["--require", "./.git/mock.cjs", resolve("scripts", script + ".mjs")],
      {
        cwd: dir,
        encoding: "utf8",
        env: {
          PATH: process.env.PATH,
          ...production,
          COMMIT_REF: git("rev-parse", "HEAD"),
          ...env,
          FIXTURE: JSON.stringify(fixture),
        },
      }
    )
    assert.equal(result.stderr, "")
    assert.doesNotMatch(result.stdout, /synthetic-secret/)
    return result
  }
  const decide = (expected, body, env = {}, options = {}) => {
    const result = run("should-skip-netlify-build", env, { body, ...options })
    assert.equal(result.status, expected, result.stdout)
    assert.match(
      result.stdout,
      expected === 0 ? /Skipping verified/ : /Continuing/
    )
    return result.stdout
  }
  return {
    ...history,
    decide,
    write: env => run("write-netlify-release-marker", env),
  }
}

test("marker bootstraps only on verified releases and follows both build modes", t => {
  const { write, dir, base } = build(t)
  const path = join(dir, marker)
  for (const env of [
    { NETLIFY: "false" },
    { CONTEXT: "deploy-preview" },
    { COMMIT_REF: "invalid" },
    { SITE_NAME: "" },
    { SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS: "" },
  ]) {
    assert.equal(write(env).status, 0)
    assert.equal(existsSync(path), false)
  }
  assert.equal(
    write({
      SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS: "observe",
      PRIVATE: "synthetic-secret",
    }).status,
    0
  )
  assert.deepEqual(JSON.parse(readFileSync(path)), release(base))
  const config = readFileSync("netlify.toml", "utf8")
  assert.ok(
    config.includes(
      'command = "node scripts/build-netlify.mjs && node scripts/write-netlify-release-marker.mjs"'
    )
  )
  assert.ok(
    config.includes('ignore = "node ./scripts/should-skip-netlify-build.mjs"')
  )
  assert.ok(config.includes('for = "/.well-known/simple-comment-release.json"'))
  assert.match(config, /Cache-Control = "no-store"/)
})

test("production skips consecutive docs including a move and deletion, honors force routes", t => {
  const { base, git, file, commit, decide } = build(t)
  file("docs/index.md")
  commit()
  git("mv", "README.md", "docs/moved.md")
  commit()
  git("rm", "docs/index.md")
  const head = commit()
  assert.equal(
    decide(0, release(base)).split("\n")[0],
    "https://fixture.netlify.app/.well-known/simple-comment-release.json"
  )
  for (const env of [
    { CONTEXT: "dev" },
    { NETLIFY: "false" },
    { INCOMING_HOOK_ID: "synthetic-secret" },
    { INCOMING_HOOK_URL: "synthetic-secret" },
    { COMMIT_REF: base },
    { SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS: "observe" },
    { SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS: "" },
  ])
    decide(1, release(base), env)
  for (const patch of [
    { site: "other" },
    { branch: "other" },
    { context: "branch-deploy" },
    { sha: head },
    { sha: "0".repeat(40) },
    { sha: "HEAD" },
  ])
    decide(1, { ...release(base), ...patch })
  for (const options of [
    { timeout: true },
    { status: 404 },
    { status: 302 },
    { headers: { age: "5" } },
    { headers: { date: new Date(0).toUTCString() } },
    { headers: { "cache-control": "public" } },
  ])
    decide(1, release(base), {}, options)
  decide(1, null)
  file(".git/shallow", head + "\n")
  decide(1, release(base))
})

test("a failed, rolled back or reverted code landing cannot hide behind newer documentation", t => {
  const { file, commit, base, decide, git } = build(t)
  file("app.js", "new")
  const code = commit()
  file("docs/guide.md")
  const docs = commit()
  decide(1, release(base), { CACHED_COMMIT_REF: code })
  decide(0, release(code))
  file("app.js")
  commit()
  decide(1, release(base), { CACHED_COMMIT_REF: docs })
  git("checkout", "-qb", "side", base)
  file("docs/other.md")
  const side = commit()
  decide(1, release(code))
  git("checkout", "-q", "master")
  git("merge", "-q", "--no-ff", "side", "-m", "merge docs")
  decide(1, release(side))
})

test("branch deploys compare to their own published branch only", t => {
  const { file, commit, base, decide, write, dir } = build(t)
  const env = {
    BRANCH: "trial",
    CONTEXT: "branch-deploy",
    DEPLOY_PRIME_URL: "https://trial--fixture.netlify.app",
  }
  assert.equal(write(env).status, 0)
  const branch = JSON.parse(readFileSync(join(dir, marker)))
  file(".git/info/exclude", "/dist/\n")
  file("docs/new.md")
  commit()
  assert.equal(
    decide(0, branch, env).split("\n")[0],
    "https://trial--fixture.netlify.app/.well-known/simple-comment-release.json"
  )
  decide(1, release(base), env)
  decide(1, branch, { ...env, DEPLOY_PRIME_URL: "https://fixture.netlify.app" })
})

test("preview uses the entire open GitHub PR and exact head, independent of production", t => {
  const { file, commit, base, decide } = build(t)
  const env = {
    CONTEXT: "deploy-preview",
    HEAD: "guide",
    REVIEW_ID: "42",
    PULL_REQUEST: "true",
    REPOSITORY_URL: "git@github.com:org/demo.git",
  }
  file("docs/test.md")
  commit()
  file("README.md", "changed")
  const head = commit()
  const pr = {
    state: "open",
    number: 42,
    base: { repo: { full_name: "org/demo" }, ref: "master", sha: base },
    head: { sha: head, ref: "guide" },
  }
  assert.equal(
    decide(0, pr, env).split("\n")[0],
    "https://api.github.com/repos/org/demo/pulls/42"
  )
  decide(1, { ...pr, state: "closed" }, env)
  decide(1, pr, { ...env, REVIEW_ID: "41" })
  decide(1, pr, env, { status: 403 })
  decide(1, pr, { ...env, REPOSITORY_URL: "https://example.com/other" })
  file("src/static/labels.md")
  commit()
  file("docs/later.md")
  const next = commit()
  decide(1, pr, env)
  decide(1, { ...pr, head: { sha: next, ref: "guide" } }, env)
})
