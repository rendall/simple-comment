import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { configDotenv } from "dotenv"
import { MongoClient } from "mongodb"
import { requiredDatabaseIndexes } from "./database-indexes.ts"
import {
  applyRequiredIndexes,
  inspectRequiredIndexes,
  requirementName,
  type IndexInspection,
} from "./prepare-indexes.ts"
import { probeDatabase } from "./probe-database.ts"

export { applyRequiredIndexes, inspectRequiredIndexes }

const reportInspection = ({
  requirement,
  status,
  name,
  detail,
}: IndexInspection) => {
  const indexName = name === undefined ? "" : ` (${JSON.stringify(name)})`
  console.info(
    `${requirementName(requirement)}${indexName} — ${status}. ${detail}`
  )
}

const readSelection = (args: string[]) => {
  const { values } = parseArgs({
    args,
    options: {
      check: { type: "boolean" },
      only: { type: "string", multiple: true },
    },
  })
  const selections = values.only ?? []
  const requirements = selections.length
    ? requiredDatabaseIndexes.filter(
        index => requirementName(index) === selections[0]
      )
    : requiredDatabaseIndexes
  if (selections.length > 1 || requirements.length === 0) {
    throw new Error("Invalid index selection")
  }
  return { check: values.check ?? false, requirements }
}

const main = async (args: string[]) => {
  let selection
  try {
    selection = readSelection(args)
  } catch {
    console.error(
      "Usage: yarn setup:database [--check] [--only=collection.field]"
    )
    console.error(
      `Available indexes: ${requiredDatabaseIndexes.map(requirementName).join(", ")}`
    )
    return 1
  }

  const localEnv: Record<string, string> = {}
  const { error } = configDotenv({
    path: fileURLToPath(new URL("../.env", import.meta.url)),
    processEnv: localEnv,
  })
  if (error && (!("code" in error) || error.code !== "ENOENT")) {
    console.error(
      "Could not read the repository's .env file. Check its permissions."
    )
    return 1
  }
  const uri = process.env.DB_CONNECTION_STRING ?? localEnv.DB_CONNECTION_STRING
  const database = process.env.DATABASE_NAME ?? localEnv.DATABASE_NAME
  if (!uri?.trim() || !database?.trim()) {
    console.error(
      "Set DB_CONNECTION_STRING and DATABASE_NAME to nonempty values before running setup."
    )
    return 1
  }

  if (!(await probeDatabase({ uri, database }))) {
    console.error(
      "Could not connect to MongoDB. For Netlify production, verify DB_CONNECTION_STRING and DATABASE_NAME in Builds scope. Check Atlas credentials and MongoDB network access."
    )
    return 1
  }

  let client: MongoClient | undefined
  try {
    client = new MongoClient(uri, { readPreference: "primary" })
    const db = client.db(database)
    console.info(`Database ${JSON.stringify(db.databaseName)}`)
    const run = selection.check ? inspectRequiredIndexes : applyRequiredIndexes
    const results = await run(db, selection.requirements)
    results.forEach(reportInspection)
    return results.every(index => index.status === "compatible") ? 0 : 1
  } catch {
    console.error(
      "Database setup failed. Verify DB_CONNECTION_STRING and DATABASE_NAME."
    )
    return 1
  } finally {
    await client?.close()
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    code => {
      process.exitCode = code
    },
    () => {
      console.error(
        "Database setup failed. Verify the target database and network access."
      )
      process.exitCode = 1
    }
  )
}
