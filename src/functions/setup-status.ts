import { getSetupStatus } from "../lib/setup-readiness"

export const handler = async () => ({
  statusCode: 200,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  },
  body: JSON.stringify(
    getSetupStatus(process.env.SC_SETUP_BUILD_READY !== "false", process.env)
  ),
})
