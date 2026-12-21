import { skipBuild } from "./netlify-release.mjs"

// Netlify uses exit 1 to continue and 0 to cancel.
process.exitCode = 1
try {
  if (await skipBuild(process.env)) {
    console.log("Skipping verified repository Markdown changes.")
    process.exitCode = 0
  } else {
    console.log("Continuing the normal Netlify build.")
  }
} catch {
  console.log("Could not verify the comparison. Continuing the build.")
}
