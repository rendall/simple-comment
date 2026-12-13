import { lstatSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { defineConfig, loadConfigFromFile } from "vite"
import defaultConfig from "./vite.default.config"

const customConfigPath = fileURLToPath(
  new URL("./vite.custom.config.ts", import.meta.url)
)

export default defineConfig(async env => {
  // This reserved adopter file lets forks move or replace the landing page or
  // customize the build without editing upstream files and causing sync conflicts.
  // See docs/DEVELOPMENT.md#customizing-your-server-site.
  if (!lstatSync(customConfigPath, { throwIfNoEntry: false }))
    return defaultConfig(env)

  const custom = await loadConfigFromFile(env, customConfigPath)
  if (!custom) throw new Error("Could not load vite.custom.config.ts.")
  return custom.config
})
