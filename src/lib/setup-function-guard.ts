import type { Handler } from "aws-lambda"
import { getSetupStatus } from "./setup-readiness"

export const guardSetup =
  (load: () => Promise<{ handler: Handler }>): Handler =>
  async (event, context, callback) => {
    if (
      getSetupStatus(
        process.env.SC_SETUP_BUILD_READY === "true",
        process.env
      ) !== "ready_to_test"
    ) {
      return {
        statusCode: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
        body: "Setup incomplete.",
      }
    }

    return (await load()).handler(event, context, callback)
  }
