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
   if(!search.startsWith("?check=")) throw Error("missing nonce")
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

test("only verified production builds opt into the published marker", t => {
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
    config.includes('ignore = "node ./scripts/should-skip-netlify-build.mjs"')
  )
  assert.ok(config.includes('for = "/.well-known/simple-comment-release.json"'))
  assert.ok(config.includes('Cache-Control = "no-store"'))
  assert.ok(config.includes('Netlify-CDN-Cache-Control = "no-store"'))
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

test("staging, previews and unknown contexts bypass Git, HTTP and marker creation", t => {
  const { dir, decide, write, base, file, commit } = build(t)
  file("docs/guide.md")
  commit()
  for (const [CONTEXT, BRANCH] of [
    ["branch-deploy", "staging"],
    ["branch-deploy", "staging-2"],
    ["branch-deploy", "trial"],
    ["deploy-preview", "master"],
    ["dev", "master"],
    ["unknown", "master"],
    ["", "master"],
  ]) {
    // An empty PATH also catches Git reads that would otherwise succeed.
    const env = { CONTEXT, BRANCH, PATH: "" }
    assert.equal(
      decide(1, release(base), env),
      "Continuing the normal Netlify build.\n"
    )
    const result = write(env)
    assert.equal(result.status, 0)
    assert.equal(result.stdout, "")
    assert.equal(existsSync(join(dir, marker)), false)
  }
})

test("only a bounded first-parent range of guides can skip", t => {
  const { base, file, commit, decide } = build(t)
  for (let i = 1; i <= 100; i++) {
    file("docs/guide.md", String(i))
    commit()
  }
  decide(0, release(base))
  file("docs/guide.md", "101")
  commit()
  decide(1, release(base))
})

test("a mixed merge followed by a guide must deploy", t => {
  const { base, file, git, commit, decide } = build(t)
  git("checkout", "-qb", "feature")
  file("src/static/labels.md")
  file("docs/guide.md")
  commit()
  git("checkout", "-q", "master")
  git("merge", "-q", "--no-ff", "feature", "-m", "ship labels")
  file("docs/later.md")
  commit()
  decide(1, release(base))
})
