import { styleText } from "node:util"
import { readOptionalModerationTerms } from "../src/lib/moderation-terms.ts"

try {
  const terms = readOptionalModerationTerms()
  if (terms === undefined) {
    console.log("Optional moderation-terms.txt file not found.")
  } else if (terms.length === 0) {
    console.log("No active terms found in moderation-terms.txt.")
  } else {
    console.log(
      styleText("green", "✔ Moderation terms validated successfully.")
    )
  }
} catch {
  console.error("The moderation terms file must be readable UTF-8 plain text.")
  process.exitCode = 1
}
