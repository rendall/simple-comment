import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { readModerationTerms } from "../../lib/moderation-terms"

describe("Private moderation terms", () => {
  let directory: string
  let file: string

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "simple-comment-terms-"))
    file = join(directory, "moderation-terms.txt")
  })

  afterEach(() => rmSync(directory, { recursive: true }))

  const validate = (color = false) => {
    const env = { ...process.env }
    delete env.NO_COLOR
    delete env.NODE_DISABLE_COLORS
    delete env.FORCE_COLOR
    if (color) env.FORCE_COLOR = "1"
    return spawnSync(
      process.execPath,
      [resolve("scripts/validate-moderation-terms.mjs")],
      {
        cwd: directory,
        encoding: "utf8",
        env,
      }
    )
  }

  test("reports success only for a populated list and respects terminal color", () => {
    writeFileSync(file, "# private note\nprivate example\n")
    const message = "✔ Moderation terms validated successfully."
    expect(validate()).toMatchObject({
      status: 0,
      stdout: message + "\n",
      stderr: "",
    })
    expect(validate(true)).toMatchObject({
      status: 0,
      stdout: "\x1b[32m" + message + "\x1b[39m\n",
      stderr: "",
    })
  })

  test("distinguishes a missing file from zero active terms without green output", () => {
    expect(validate(true)).toMatchObject({
      status: 0,
      stdout: "Optional moderation-terms.txt file not found.\n",
      stderr: "",
    })
    for (const contents of ["", "  \n# private example\n"]) {
      writeFileSync(file, contents)
      expect(validate(true)).toMatchObject({
        status: 0,
        stdout: "No active terms found in moderation-terms.txt.\n",
        stderr: "",
      })
    }
  })

  test("rejects malformed input without printing private content or success", () => {
    writeFileSync(
      file,
      Buffer.concat([Buffer.from("private example"), Buffer.from([0xff])])
    )
    expect(validate(true)).toMatchObject({
      status: 1,
      stdout: "",
      stderr: "The moderation terms file must be readable UTF-8 plain text.\n",
    })
  })

  test("accepts absent and empty files", () => {
    expect(readModerationTerms(file)).toEqual([])
    writeFileSync(file, "\n # Comments and blank lines\r\n\n")
    expect(readModerationTerms(file)).toEqual([])
  })

  test("normalizes literal terms and skips blank and comment lines", () => {
    writeFileSync(file, "# Fixture\n PAPER CRANE  \r\n\nCafe\u0301\n(a+b)\n")
    expect(readModerationTerms(file)).toEqual(["paper crane", "café", "(a+b)"])
  })

  test("rejects an unreadable path and invalid UTF-8", () => {
    expect(() => readModerationTerms(directory)).toThrow(/readable UTF-8/)
    writeFileSync(file, Buffer.from([0xff, 0xfe]))
    expect(() => readModerationTerms(file)).toThrow(/readable UTF-8/)
  })

  test("fails open on a file error while still holding links", () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined)
    try {
      jest.isolateModules(() => {
        const terms = jest.requireActual<
          typeof import("../../lib/moderation-terms")
        >("../../lib/moderation-terms")
        jest.spyOn(terms, "readModerationTerms").mockImplementation(() => {
          throw new Error("private fixture details")
        })
        const { containsModerationTerm, getCommentPublication } =
          jest.requireActual<typeof import("../../lib/comment-publication")>(
            "../../lib/comment-publication"
          )
        expect(containsModerationTerm("Paper Crane Guest")).toBe(false)
        expect(getCommentPublication("Plain comment", false)).toEqual({
          isApproved: true,
        })
        expect(getCommentPublication("Link example.org", false)).toEqual({
          isApproved: false,
          heldReason: "This comment contains a link and requires review.",
        })
      })
      expect(log).toHaveBeenCalledTimes(1)
      expect(log).toHaveBeenCalledWith(
        "The moderation terms file could not be loaded. Term filtering is disabled."
      )
    } finally {
      jest.restoreAllMocks()
    }
  })
})
