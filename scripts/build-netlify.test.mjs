import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, dirname, join } from "node:path"
import { test } from "node:test"

const assistant = new URL(
  "../src/deployment-pages/installation-assistant/",
  import.meta.url
)
const terms = "synthetic private terms fixture\n"
const configuredSteps = ["test:environment", "fetch-moderation-terms", "build"]
const databaseSettings = {
  DB_CONNECTION_STRING: "mongodb://fixture-user:fixture-password@example.test",
  DATABASE_NAME: "fixture-db",
}
const production = { NETLIFY: "true", CONTEXT: "production" }

const createFixture = t => {
  const root = mkdtempSync(join(tmpdir(), "simple-comment-netlify-"))
  t.after(() => rmSync(root, { force: true, recursive: true }))

  for (const dir of [
    "bin",
    "scripts",
    "src/deployment-pages",
    "dist/js",
    "functions",
    ".netlify/functions",
  ]) {
    mkdirSync(join(root, dir), { recursive: true })
  }

  copyFileSync(
    new URL("./build-netlify.mjs", import.meta.url),
    join(root, "scripts/build-netlify.mjs")
  )
  cpSync(assistant, join(root, "src/deployment-pages/installation-assistant"), {
    recursive: true,
  })
  writeFileSync(join(root, "dist/js/simple-comment.js"), "old widget")
  writeFileSync(join(root, "functions/verify.cjs"), "old function")
  writeFileSync(join(root, ".netlify/functions/verify.zip"), "old archive")
  writeFileSync(join(root, ".netlify/state.json"), "{}")
  writeFileSync(join(root, "moderation-terms.txt"), terms)

  const record =
    'import { appendFileSync } from "node:fs"\n' +
    'const step = process.argv[2] ?? "fetch-moderation-terms"\n' +
    'appendFileSync("commands.log", step + "\\n")\n' +
    'if (step === "build") appendFileSync("api.log", process.env.SIMPLE_COMMENT_API_URL ?? "")\n' +
    "if (process.env.SC425_FAIL_STEP === step) process.exit(23)\n"
  writeFileSync(join(root, "bin/yarn"), "#!/usr/bin/env node\n" + record, {
    mode: 0o755,
  })
  writeFileSync(join(root, "scripts/fetch-moderation-terms.mjs"), record)
  return root
}

const run = (
  root,
  settings,
  [program, ...args] = [process.execPath, "scripts/build-netlify.mjs"]
) => {
  const result = spawnSync(program, args, {
    cwd: root,
    encoding: "utf8",
    env: {
      PATH: [
        join(root, "bin"),
        dirname(process.execPath),
        process.env.PATH,
      ].join(delimiter),
      ...settings,
    },
  })
  assert.ifError(result.error)
  assert.equal(result.signal, null)
  return result
}

const welcomeCases = {
  "a clean build environment": {},
  "only platform and build metadata": {
    ...production,
    SITE_ID: "fixture-site",
    NODE_ENV: "production",
    CI: "true",
    SIMPLE_COMMENT_UNRELATED: "fixture",
  },
  "only Resend settings": {
    RESEND_API_KEY: "fixture-key",
    RESEND_FROM: "sender@example.com",
    RESEND_DEBUG: "true",
  },
  "only SendGrid settings": {
    SENDGRID_API_KEY: "fixture-key",
    SENDGRID_VERIFIED_SENDER: "sender@example.com",
  },
  "only the legacy notification key": {
    NOTIFICATION_SERVICE_API_KEY: "fixture-key",
  },
  "only private moderation settings": {
    SIMPLE_COMMENT_FETCH_MODERATION_TERMS: "true",
    SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN: "fixture-token",
  },
}

for (const [scenario, settings] of Object.entries(welcomeCases)) {
  test("publishes only the installation assistant with " + scenario, t => {
    const root = createFixture(t)
    const result = run(root, settings)
    assert.equal(result.status, 0, result.stderr)
    const dist = join(root, "dist")
    const entries = readdirSync(assistant, { recursive: true }).sort()
    assert.deepEqual(readdirSync(dist, { recursive: true }).sort(), entries)
    assert.ok(
      readdirSync(join(dist, "vendor")).some(file =>
        /^tldts-\d+\.\d+\.\d+\.js$/.test(file)
      ),
      "the published assistant needs a local classifier asset"
    )
    for (const entry of entries) {
      if (statSync(join(dist, entry)).isDirectory()) continue
      assert.deepEqual(
        readFileSync(join(dist, entry)),
        readFileSync(new URL(entry.replaceAll("\\", "/"), assistant))
      )
    }
    assert.deepEqual(readdirSync(join(root, "functions")), [])
    assert.equal(existsSync(join(root, ".netlify/functions")), false)
    assert.equal(readFileSync(join(root, ".netlify/state.json"), "utf8"), "{}")
    assert.equal(
      readFileSync(join(root, "moderation-terms.txt"), "utf8"),
      terms
    )
    assert.equal(existsSync(join(root, "commands.log")), false)
  })
}

const readSteps = root =>
  readFileSync(join(root, "commands.log"), "utf8").trimEnd().split("\n")

for (const base of ["*/.netlify/functions", "*/api/v1"]) {
  test("passes the literal API setting " + base + " to the build", t => {
    const root = createFixture(t)
    const result = run(root, { SIMPLE_COMMENT_API_URL: base })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(readSteps(root), configuredSteps)
    assert.equal(readFileSync(join(root, "api.log"), "utf8"), base)
  })
}

for (const [name, value] of Object.entries({
  SIMPLE_COMMENT_API_URL: "/.netlify/functions",
  ALLOW_ORIGIN: "",
  SIMPLE_COMMENT_MODERATOR_ID: "",
  PARTITIONED_COOKIES: "false",
})) {
  test("runs configured commands in order when " + name + " is present", t => {
    const root = createFixture(t)
    const result = run(root, { [name]: value })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(readSteps(root), configuredSteps)
    assert.equal(existsSync(join(root, "dist/index.html")), false)
  })
}

for (const [index, step] of configuredSteps.entries()) {
  test("propagates failure from " + step, t => {
    const root = createFixture(t)
    const result = run(root, {
      SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
      SC425_FAIL_STEP: step,
    })
    assert.equal(result.status, 23, result.stderr)
    assert.deepEqual(readSteps(root), configuredSteps.slice(0, index + 1))
    assert.equal(existsSync(join(root, "dist/index.html")), false)
  })
}

for (const [label, context] of Object.entries({
  "a deploy preview": { ...production, CONTEXT: "deploy-preview" },
  "a branch deploy": { ...production, CONTEXT: "branch-deploy" },
  "a local build": { CONTEXT: "production", NETLIFY_LOCAL: "true" },
})) {
  test("skips database preparation on " + label, t => {
    const root = createFixture(t)
    const result = run(root, {
      ...context,
      ...databaseSettings,
      ALLOW_ORIGIN: "",
      SIMPLE_COMMENT_API_URL: "/.netlify/functions",
    })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(readSteps(root), configuredSteps)
  })
}

for (const [label, invalidSettings, missing] of [
  [
    "both database settings are absent",
    {},
    "DB_CONNECTION_STRING, DATABASE_NAME",
  ],
  [
    "the URI is absent",
    { DATABASE_NAME: "fixture-db" },
    "DB_CONNECTION_STRING",
  ],
  [
    "the name is absent",
    { DB_CONNECTION_STRING: databaseSettings.DB_CONNECTION_STRING },
    "DATABASE_NAME",
  ],
  [
    "the URI is blank",
    { ...databaseSettings, DB_CONNECTION_STRING: "" },
    "DB_CONNECTION_STRING",
  ],
  [
    "the name is whitespace-only",
    { ...databaseSettings, DATABASE_NAME: " \t" },
    "DATABASE_NAME",
  ],
]) {
  test("rejects configured production when " + label, t => {
    const root = createFixture(t)
    const result = run(root, {
      ...production,
      SIMPLE_COMMENT_MODERATOR_ID: "fixture-owner",
      ...invalidSettings,
    })
    assert.equal(result.status, 1, result.stderr)
    assert.ok(
      result.stderr.includes(`Missing production build settings: ${missing}.`)
    )
    assert.match(result.stderr, /Builds and Functions scope/)
    assert.match(result.stderr, /docs\.netlify\.com.*secrets-controller/)
    assert.equal(
      result.stderr.includes(databaseSettings.DB_CONNECTION_STRING),
      false
    )
    assert.equal(existsSync(join(root, "commands.log")), false)
  })
}

test("prepares the database exactly once before building production", t => {
  const root = createFixture(t)
  const result = run(root, { ...production, ...databaseSettings })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(readSteps(root), [
    "test:environment",
    "setup:database",
    "fetch-moderation-terms",
    "build",
  ])
})

for (const [index, step] of ["test:environment", "setup:database"].entries()) {
  test("stops the production build when " + step + " fails", t => {
    const root = createFixture(t)
    const result = run(root, {
      ...production,
      ...databaseSettings,
      SC425_FAIL_STEP: step,
    })
    assert.equal(result.status, 23, result.stderr)
    assert.deepEqual(
      readSteps(root),
      ["test:environment", "setup:database"].slice(0, index + 1)
    )
  })
}

test("the Netlify command adds the marker only after either build path succeeds", t => {
  const root = createFixture(t)
  for (const name of [
    "classify-markdown-changes",
    "netlify-release",
    "write-netlify-release-marker",
  ]) {
    copyFileSync(
      new URL(`./${name}.mjs`, import.meta.url),
      join(root, "scripts", name + ".mjs")
    )
  }
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim()
  git("init", "-q", "-b", "master")
  git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.test",
    "commit",
    "-qm",
    "fixture",
    "--allow-empty"
  )
  const sha = git("rev-parse", "HEAD")
  const marker = join(root, "dist/.well-known/simple-comment-release.json")
  const command =
    "node scripts/build-netlify.mjs && node scripts/write-netlify-release-marker.mjs"
  assert.ok(
    readFileSync(new URL("../netlify.toml", import.meta.url), "utf8").includes(
      `command = "${command}"`
    )
  )
  const build = settings =>
    run(
      root,
      {
        ...production,
        SITE_NAME: "fixture",
        BRANCH: "master",
        COMMIT_REF: sha,
        SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS: "observe",
        ...settings,
      },
      ["sh", "-c", command]
    )
  assert.equal(
    build({ ...databaseSettings, SC425_FAIL_STEP: "build" }).status,
    23
  )
  assert.equal(existsSync(marker), false)
  for (const settings of [databaseSettings, {}]) {
    const result = build(settings)
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(JSON.parse(readFileSync(marker)), {
      site: "fixture",
      context: "production",
      branch: "master",
      sha,
    })
    rmSync(marker)
  }
  assert.equal(existsSync(join(root, "dist/index.html")), true)
})
