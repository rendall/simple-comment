import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { test } from "node:test"

test("backup preserves failures, restarts after stopping and marks only complete archives", t => {
  const tmp = mkdtempSync(join(tmpdir(), "sc-backup-"))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const cwd = join(tmp, "checkout")
  mkdirSync(join(cwd, "standalone"), { recursive: true })
  mkdirSync(join(cwd, ".simple-comment"))
  copyFileSync("standalone/database.sh", join(cwd, "standalone/database.sh"))
  writeFileSync(
    join(tmp, "docker"),
    `#!/bin/sh
echo "$2" >> calls
case "$2" in
  stop) exit "$STOP" ;;
  exec)
    if [ "$DUMP" != 0 ]; then exit "$DUMP"; fi
    if [ "$CORRUPT" = yes ]; then echo invalid; else echo records | gzip; fi ;;
  up) exit "$RESTART" ;;
  *) exit 99 ;;
esac
`,
    { mode: 0o700 }
  )

  for (const [scenario, stop, dump, restart, expected, complete] of [
    ["success", 0, 0, 0, 0, true],
    ["stop", 41, 0, 0, 41, false],
    ["dump", 0, 42, 0, 42, false],
    ["corrupt", 0, 0, 0, null, false],
    ["settings", 0, 0, 0, null, false],
    ["mongo.env", 0, 0, 0, null, false],
    ["moderation-terms.txt", 0, 0, 0, null, false],
    ["restart", 0, 0, 43, 43, true],
    ["dump and restart", 0, 42, 43, 42, false],
  ] as const) {
    const parent = join(tmp, scenario)
    mkdirSync(parent)
    writeFileSync(join(cwd, "calls"), "")
    const env = join(cwd, ".env")
    if (scenario === "settings") rmSync(env, { force: true })
    else writeFileSync(env, "example")
    for (const name of ["mongo.env", "moderation-terms.txt"]) {
      const path = join(cwd, ".simple-comment", name)
      if (scenario === name) rmSync(path, { force: true })
      else writeFileSync(path, "example")
    }
    const run = spawnSync("sh", [resolve("standalone/backup.sh"), parent], {
      cwd,
      encoding: "utf8",
      env: {
        PATH: tmp + ":" + process.env.PATH,
        STOP: String(stop),
        DUMP: String(dump),
        RESTART: String(restart),
        CORRUPT: scenario === "corrupt" ? "yes" : "no",
      },
    })
    assert.equal(run.signal, null)
    if (expected === null) assert(run.status, scenario)
    else assert.equal(run.status, expected, scenario)
    assert.equal(
      readFileSync(join(cwd, "calls"), "utf8"),
      stop ? "stop\n" : "stop\nexec\nup\n",
      scenario
    )
    const backup = join(parent, readdirSync(parent)[0])
    assert.equal(statSync(backup).mode & 0o077, 0)
    assert.equal(existsSync(join(backup, "COMPLETE")), complete, scenario)
    assert.equal(run.stdout.includes("Backup complete"), complete, scenario)
    if (restart) assert.match(run.stderr, /restart failed/)
  }
})
