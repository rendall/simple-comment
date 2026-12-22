import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { chmodSync } from "node:fs"
import { join, resolve, delimiter } from "node:path"
import { test } from "node:test"
import { fixture } from "./git-fixture.mjs"

test("staging leases replace only a released pointer with the exact divergent candidate", t => {
  const { dir, git, file, commit, base } = fixture(t)
  const remote = join(dir, ".git", "temporary.git")
  git("init", "--bare", "-q", remote)
  git("remote", "add", "origin", remote)
  git("push", "-q", "origin", "master")
  const promote = (slot, sha, release, pr = "533") =>
    spawnSync(
      "bash",
      [resolve("scripts/promote-staging.sh"), slot, pr, sha, release],
      {
        cwd: dir,
        encoding: "utf8",
        env: {
          PATH: [join(dir, ".git"), process.env.PATH].join(delimiter),
          GIT_ALLOW_PROTOCOL: "file",
          ORIGINAL_PATH: process.env.PATH,
        },
      }
    )
  const tip = (slot = "staging") =>
    git("--git-dir", remote, "rev-parse", "refs/heads/" + slot)
  const refs = () => git("ls-remote", "--refs", "origin")
  file("first.js")
  const a = commit()
  const first = promote("staging", a, "new")
  assert.equal(first.status, 0, first.stderr)
  assert.ok(first.stdout.includes("PR #533"))
  assert.ok(first.stdout.includes(git("rev-parse", a + "^{tree}")))
  assert.equal(tip(), a)

  git("checkout", "-qb", "different", base)
  file("second.js")
  const b = commit()
  const unchanged = refs()
  for (const args of [
    ["master", b, "released:" + base],
    ["staging-3", b, "new"],
    ["staging", b, "active:" + a],
    ["staging", b, "released:" + base],
    ["staging", b, "new"],
    ["staging", a, "released:" + a],
    ["staging", b, "released:" + a, ""],
    ["staging", "HEAD", "released:" + a],
    ["staging", b, ""],
  ]) {
    assert.notEqual(promote(...args).status, 0)
    assert.equal(refs(), unchanged)
  }
  for (const marker of ["[skip netlify]", "[SKIP CI]", "[ci skip]"]) {
    git("commit", "-qm", "old subject", "-m", marker, "--allow-empty")
    const result = promote("staging", git("rev-parse", "HEAD"), "released:" + a)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /Skip directive/)
    assert.equal(refs(), unchanged)
  }
  assert.equal(promote("staging-2", a, "new").status, 0)
  // A local ref named after the candidate must not override its object ID.
  git("update-ref", "refs/heads/" + b, a)
  const moved = promote("staging", b, "released:" + a, "550")
  assert.equal(moved.status, 0, moved.stderr)
  git("update-ref", "-d", "refs/heads/" + b)
  assert.equal(tip(), b)
  assert.equal(tip("staging-2"), a)
  assert.equal(tip("master"), base)
  assert.equal(git("rev-parse", b + "^"), base)

  // Another operator moves the slot after ls-remote, before push.
  const race = (from, to) => {
    file(
      ".git/git",
      `#!/bin/sh
PATH="$ORIGINAL_PATH"
if [ "$1" = push ]; then
  git --git-dir=.git/temporary.git update-ref refs/heads/staging ${to} ${from} || exit 1
fi
exec git "$@"
`
    )
    chmodSync(join(dir, ".git/git"), 0o755)
    const result = promote("staging", a, "released:" + from)
    assert.notEqual(result.status, 0)
    assert.equal(tip(), to)
    return result
  }
  race(b, base)
  // Git reports success for "up to date" even if our lease is stale.
  assert.match(race(base, a).stderr, /no-op/i)
  assert.equal(tip("staging-2"), a)
  assert.equal(tip("master"), base)
})
