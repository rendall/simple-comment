import { once } from "node:events"
import { isIP } from "node:net"
import { resolve } from "node:path"
import {
  applyRequiredIndexes,
  requirementName,
} from "../scripts/prepare-indexes"
import { requiredDatabaseIndexes } from "../scripts/database-indexes"
import {
  EnvContractError,
  getBackendEnv,
  getNotificationConfiguration,
} from "../src/lib/env"
import { readOptionalModerationTerms } from "../src/lib/moderation-terms"
import {
  validateEmail,
  validateRegisteredHandle,
} from "../src/lib/shared-utilities"
import { createServer } from "./http"

// Never include settings, driver errors, requests or private file contents
// in startup diagnostics.
class StartupError extends Error {}

const configuration = () => {
  const env = process.env
  env.ALLOW_ORIGIN ??= ""
  env.DATABASE_NAME ??= "simple-comment"
  const settings = getBackendEnv()
  const origin = env.PUBLIC_URL ?? ""
  const port = Number(env.PORT ?? 3000)
  const host = env.HOST ?? "127.0.0.1"
  if (!isIP(host)) throw new StartupError("HOST must be an IP address.")
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new StartupError("PORT must be between 1 and 65535.")
  if (!validateRegisteredHandle(settings.moderatorId).isValid)
    throw new StartupError(
      "SIMPLE_COMMENT_MODERATOR_ID must be a non-guest handle of 5–36 lowercase letters, digits, underscores or hyphens."
    )
  if (!validateEmail(settings.moderatorContactEmail).isValid)
    throw new StartupError(
      "Set SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL to one valid email address."
    )
  const password = settings.moderatorPassword
  if (
    !/^[ -~]{16,72}$/.test(password) ||
    password.trim() !== password ||
    password === "YOUR_NEW_OWNER_PASSWORD"
  )
    throw new StartupError(
      "Set SIMPLE_COMMENT_MODERATOR_PASSWORD to a unique 16–72 character printable ASCII password without surrounding spaces."
    )
  if (
    !/^[a-f0-9]{64}$/i.test(settings.jwtSecret) ||
    settings.jwtSecret === password
  )
    throw new StartupError(
      "Set JWT_SECRET to 32 independent random bytes encoded as 64 hex digits."
    )
  if (
    !/^[a-zA-Z0-9_-]{1,63}$/.test(settings.databaseName) ||
    /^(admin|config|local)$/i.test(settings.databaseName)
  )
    throw new StartupError(
      "Choose a dedicated DATABASE_NAME using letters, digits, underscores and hyphens."
    )
  if (!/^mongodb(?:\+srv)?:\/\/.+/.test(settings.dbConnectionString))
    throw new StartupError("Set DB_CONNECTION_STRING to a private MongoDB URI.")
  const { warnings } = getNotificationConfiguration(env)
  warnings.forEach(message => console.warn(message))
  return { origin, host, port, ...settings }
}

const loadTerms = () => {
  const path = process.env.MODERATION_TERMS_FILE
  if (path === undefined) return []
  try {
    const terms = readOptionalModerationTerms(path)
    if (terms) return terms
  } catch {
    // An explicitly requested list is mandatory, including after a restart.
  }
  throw new StartupError(
    "MODERATION_TERMS_FILE must point to a readable UTF-8 plain text file."
  )
}

const start = async () => {
  const {
    origin,
    host,
    port,
    allowOrigin,
    partitionedCookies,
    topicCreationAllowedPages,
  } = configuration()
  // The backend reads its environment at module initialization.
  const { matchesTrustedOrigin, parseTopicPages } = await import(
    /* webpackMode: "eager" */ "../src/lib/backend-utilities"
  )
  if (
    !matchesTrustedOrigin(origin, [origin]) ||
    !(
      origin.startsWith("https:") ||
      /^http:\/\/(localhost|127(?:\.\d+){3}|\[::1\])(:\d+)?$/.test(origin)
    )
  )
    throw new StartupError(
      "PUBLIC_URL must be an exact HTTPS origin without a trailing slash. HTTP is for loopback only."
    )
  if (partitionedCookies && !origin.startsWith("https:"))
    throw new StartupError("PARTITIONED_COOKIES requires HTTPS.")
  for (const raw of allowOrigin.split(",")) {
    const entry = raw.trim()
    if (entry === "*" || (!entry && !allowOrigin.trim())) continue
    // At most one wildcard can stand for a label or label prefix. Let the
    // API matcher validate its position and scope against a sample origin.
    const parts = entry.split("*")
    if (parts.length > 2 || !matchesTrustedOrigin(parts.join("a"), [entry]))
      throw new StartupError(
        "Invalid ALLOW_ORIGIN. Use comma-separated browser origins without paths or trailing slashes."
      )
  }
  if (
    topicCreationAllowedPages !== undefined &&
    !parseTopicPages(topicCreationAllowedPages)
  )
    throw new StartupError(
      "Invalid TOPIC_CREATION_ALLOWED_PAGES. Check page patterns."
    )
  const { initializeModerationTerms } = await import(
    /* webpackMode: "eager" */ "../src/lib/comment-publication"
  )
  initializeModerationTerms(loadTerms())

  const { getHandlerService, shareHandlerService } = await import(
    /* webpackMode: "eager" */ "../src/lib/handler-service"
  )
  const { getNotificationService } = await import(
    /* webpackMode: "eager" */ "../src/lib/getNotificationService"
  )
  const service = getHandlerService(getNotificationService)
  shareHandlerService(service)
  const handlers = await import(/* webpackMode: "eager" */ "./handlers")

  console.info("Connecting to MongoDB and preparing indexes…")
  const db = await service.getDb().catch(() => {
    throw new StartupError(
      "Cannot connect to MongoDB. Check DB_CONNECTION_STRING, credentials and network access."
    )
  })
  const results = await applyRequiredIndexes(db, requiredDatabaseIndexes)
  // One conflict can prevent creation of every missing index. Report the
  // entire inspection without logging operator-defined index names.
  const problems = results
    .filter(({ status }) => status !== "compatible")
    .map(
      ({ requirement, status, detail }) =>
        `${requirementName(requirement)} — ${status}. ${detail}`
    )
  if (problems.length) throw new StartupError(problems.join("\n"))

  let pending: Promise<boolean> | undefined
  const ready = async () => {
    pending ??= db
      .command({ ping: 1 }, { maxTimeMS: 1500 })
      .then(
        () => true,
        () => false
      )
      .finally(() => {
        pending = undefined
      })
    return Promise.race([
      pending,
      new Promise<boolean>(resolve =>
        setTimeout(() => resolve(false), 2000).unref()
      ),
    ])
  }
  const server = createServer({
    origin,
    dist: resolve(__dirname, "dist"),
    handlers,
    ready,
  })
  server.listen(port, host)
  await once(server, "listening").catch(() => {
    throw new StartupError(
      "Unable to listen. Check HOST and PORT and whether the port is in use."
    )
  })
  console.info("Simple Comment ready. All required indexes verified.")
  const shutdown = () => {
    console.info("Stopping Simple Comment…")
    setTimeout(() => process.exit(1), 15000).unref()
    server.close(() => {
      service.close().then(
        () => process.exit(0),
        () => process.exit(1)
      )
    })
  }
  process.once("SIGTERM", shutdown)
  process.once("SIGINT", shutdown)
}

start().catch(error => {
  if (error instanceof StartupError) console.error(error.message)
  else if (error instanceof EnvContractError)
    console.error("Missing or invalid setting:", error.key)
  else
    console.error(
      "Startup failed. Check the build artifacts, database and notification settings."
    )
  process.exit(1)
})
