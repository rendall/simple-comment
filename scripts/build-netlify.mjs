import { spawnSync } from "node:child_process"
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { hasCoreBuildSettings } from "../src/lib/setup-readiness.ts"

const root = fileURLToPath(new URL("../", import.meta.url))

const coreSettings = [
  "DB_CONNECTION_STRING",
  "DATABASE_NAME",
  "JWT_SECRET",
  "SIMPLE_COMMENT_MODERATOR_ID",
  "SIMPLE_COMMENT_MODERATOR_PASSWORD",
  "SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL",
  "ALLOW_ORIGIN",
  "PARTITIONED_COOKIES",
  "VITE_SIMPLE_COMMENT_API_URL",
  "SIMPLE_COMMENT_API_URL",
]

const run = (command, args) => {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit" })
  if (result.error) throw result.error
  if (result.signal) console.error(`${command} terminated by ${result.signal}`)
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (coreSettings.some(name => Object.hasOwn(process.env, name))) {
  const buildReady = hasCoreBuildSettings(process.env)
  process.env.SC_SETUP_BUILD_READY = String(buildReady)
  if (buildReady) {
    run("yarn", ["test:environment"])
    run(process.execPath, ["scripts/fetch-moderation-terms.mjs"])
  }
  run("yarn", ["build"])
} else {
  const netlifyState = join(root, ".netlify")
  const stateEntry = lstatSync(netlifyState, { throwIfNoEntry: false })
  if (stateEntry && !stateEntry.isDirectory()) {
    throw new Error("Expected .netlify to be a local directory.")
  }

  for (const name of ["dist", "functions"]) {
    const directory = join(root, name)
    rmSync(directory, { recursive: true, force: true })
    mkdirSync(directory)
  }
  rmSync(join(netlifyState, "functions"), { recursive: true, force: true })
  const template = readFileSync(
    join(root, "src/deployment-pages/welcome.html"),
    "utf8"
  )
  const { default: ts } = await import("typescript")
  const form = ts.transpileModule(
    readFileSync(join(root, "src/deployment-pages/setup-form.ts"), "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
      },
    }
  ).outputText
  writeFileSync(
    join(root, "dist/index.html"),
    template.replace(
      "<!-- setup-form -->",
      () => `<script type="module">
${form}
bindSetupForm(document)
</script>`
    )
  )
  console.info("Published the Simple Comment welcome page.")
}
