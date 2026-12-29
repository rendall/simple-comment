import { execFileSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { copyFile, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { root } from "../widget-csp/fixture.ts"

// Use only prebuilt local images, a random project and an empty volume.
// Never pick up the developer's Compose files, settings or database.
export const prepareCompose = async (
  tmp: string,
  image: string,
  port: number,
  settings: Record<string, string>
) => {
  const project = "sc-browser-" + randomBytes(10).toString("hex")
  for (const name of ["compose.yaml", ".env.example"])
    await copyFile(join(root, name), join(tmp, name))
  execFileSync("sh", [join(root, "standalone/init.sh")], { cwd: tmp })
  const file = join(tmp, ".env")
  const configured = (await readFile(file, "utf8"))
    .split("\n")
    .map(line => {
      const key = line.split("=", 1)[0]
      return Object.hasOwn(settings, key) ? key + "=" + settings[key] : line
    })
    .join("\n")
  await writeFile(file, configured)
  await writeFile(
    join(tmp, ".simple-comment/moderation-terms.txt"),
    "cranberry\n"
  )
  await writeFile(
    join(tmp, "image.yaml"),
    "services:\n  app:\n    image: ${SC_TEST_IMAGE:?}\n"
  )
  const compose = (...args: string[]) =>
    execFileSync(
      "docker",
      [
        "compose",
        "-p",
        project,
        "--env-file",
        ".env",
        "-f",
        "compose.yaml",
        "-f",
        "image.yaml",
        ...args,
      ],
      {
        cwd: tmp,
        env: { ...process.env, APP_PORT: String(port), SC_TEST_IMAGE: image },
        stdio: "inherit",
      }
    )
  return {
    start: () =>
      compose(
        "up",
        "-d",
        "--no-build",
        "--pull",
        "never",
        "--wait",
        "--wait-timeout",
        "90"
      ),
    stop: async () => compose("down", "--volumes"),
  }
}
