import { fork } from "node:child_process"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import {
  MongoClient,
  MongoNetworkError,
  MongoServerError,
  MongoServerSelectionError,
} from "mongodb"

type DatabaseTarget = { uri: string; database: string }
type ProbeOutcome = "connected" | "retry" | "failed"

const probeDeadlineMs = 5_000
// Give the driver time to report a selection error and its cause before the
// outer deadline terminates the probe. The index client keeps its own options.
const probeSelectionTimeoutMs = 3_000
const retryDelaysMs = [250, 500]
const transientNetworkCodes = new Set([
  "EAI_AGAIN",
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTDOWN",
  "EHOSTUNREACH",
  "ENETDOWN",
  "ENETRESET",
  "ENETUNREACH",
  "EPIPE",
  "ESERVFAIL",
  "ETIMEOUT",
  "ETIMEDOUT",
])

// Connectivity and election errors in the driver's retryable-read table.
const transientServerCodes = new Set([
  6, 7, 89, 91, 189, 9001, 10107, 11600, 11602, 13435, 13436,
])

const canRetry = (error: unknown): boolean => {
  if (error instanceof MongoServerSelectionError) {
    const reason = error.reason?.error
    return reason ? canRetry(reason) : true
  }
  if (error instanceof MongoNetworkError) {
    return error.cause ? canRetry(error.cause) : true
  }
  if (error instanceof MongoServerError) {
    return (
      typeof error.code === "number" && transientServerCodes.has(error.code)
    )
  }
  if (error instanceof AggregateError) return error.errors.some(canRetry)
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    transientNetworkCodes.has(error.code)
  )
}

const ping = async ({
  uri,
  database,
}: DatabaseTarget): Promise<ProbeOutcome> => {
  let client: MongoClient | undefined
  try {
    client = new MongoClient(uri, {
      readPreference: "primary",
      serverSelectionTimeoutMS: probeSelectionTimeoutMs,
    })
    await client.db(database).command({ ping: 1 })
    return "connected"
  } catch (error) {
    return canRetry(error) ? "retry" : "failed"
  } finally {
    await client?.close()
  }
}

const probeOnce = (target: DatabaseTarget): Promise<ProbeOutcome> =>
  new Promise(resolve => {
    const deadline = performance.now() + probeDeadlineMs
    // MongoDB 5.9 resolves SRV/TXT records before creating a topology.
    // Terminating the process bounds DNS, server selection, ping and cleanup.
    const child = fork(fileURLToPath(import.meta.url), { silent: true })
    child.stdout?.resume()
    child.stderr?.resume()

    let outcome: ProbeOutcome = "failed"
    let timedOut = false
    const timer = setTimeout(
      () => {
        timedOut = true
        child.kill("SIGKILL")
      },
      Math.max(0, deadline - performance.now())
    )
    child.on("error", () => {
      outcome = "failed"
    })
    child.once("message", message => {
      if (message === "connected" || message === "retry") outcome = message
    })
    child.once("close", code => {
      clearTimeout(timer)
      resolve(timedOut ? "retry" : code === 0 ? outcome : "failed")
    })
    // Pass the URI over IPC so it is absent from the process argument list.
    child.send(target, error => {
      if (error) outcome = "failed"
    })
  })

export const probeDatabase = async (target: DatabaseTarget) => {
  let outcome = await probeOnce(target)
  for (const delay of retryDelaysMs) {
    if (outcome !== "retry") break
    await sleep(delay)
    outcome = await probeOnce(target)
  }
  return outcome === "connected"
}

if (import.meta.main && process.send) {
  process.once("message", (target: DatabaseTarget) => {
    const report = (outcome: ProbeOutcome) => {
      process.send?.(outcome, () => process.disconnect?.())
    }
    void ping(target).then(report, () => report("failed"))
  })
}
