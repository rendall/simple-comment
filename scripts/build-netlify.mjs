import { spawnSync } from "node:child_process"
import { cpSync, lstatSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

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
  "SIMPLE_COMMENT_API_URL",
  "SIMPLE_COMMENT_API_URL",
]

const run = (command, args) => {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit" })
  if (result.error) throw result.error
  if (result.signal) console.error(`${command} terminated by ${result.signal}`)
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (coreSettings.some(name => Object.hasOwn(process.env, name))) {
  const isNetlifyProduction =
    process.env.NETLIFY === "true" && process.env.CONTEXT === "production"
  if (isNetlifyProduction) {
    const missing = ["DB_CONNECTION_STRING", "DATABASE_NAME"].filter(
      name => !process.env[name]?.trim()
    )
    if (missing.length) {
      console.error(`Missing production build settings: ${missing.join(", ")}.`)
      console.error(
        "Set both database variables for the Production context, with Builds and Functions scope where available."
      )
      console.error(
        "Scopes: https://docs.netlify.com/build/environment-variables/overview/#configuration-options-and-limitations"
      )
      console.error(
        "Secrets: https://docs.netlify.com/build/environment-variables/secrets-controller/"
      )
      process.exit(1)
    }
  }

  run("yarn", ["test:environment"])
  if (isNetlifyProduction) run("yarn", ["setup:database"])
  run(process.execPath, ["scripts/fetch-moderation-terms.mjs"])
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
  cpSync(
    join(root, "src/deployment-pages/installation-assistant"),
    join(root, "dist"),
    { recursive: true }
  )
  console.info("Published the Simple Comment Installation Assistant.")
}
