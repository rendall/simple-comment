import { getPublicErrorMessage } from "../../lib/public-error"

describe("public server errors", () => {
  const unavailable =
    "The comment service is temporarily unavailable. Please try again later. (503)"
  const database =
    "Cannot connect to the database. If this continues, please contact the site owner. (503)"

  test.each([
    null,
    "",
    "Database driver stack trace: private",
    "<html>private</html>",
    ["private"],
    { message: { message: "private" } },
    { message: "Cannot connect to the database. private", stack: "private" },
    { error: "private", code: "private" },
  ])("falls back safely for a 503 with body %j", body => {
    expect(
      getPublicErrorMessage(
        { status: 503, statusText: "private", body },
        "discussion"
      )
    ).toBe(unavailable)
  })

  test("requires an explicit database message and ignores extra fields", () => {
    const message = "Cannot connect to the database."
    for (const body of [message, { message, stack: "private" }])
      expect(getPublicErrorMessage({ status: 503, body }, "post")).toBe(
        database
      )
  })

  test("keeps status codes but never prints arbitrary text or transport details", () => {
    const generic =
      "Something went wrong with the comment service. Please try again later."
    expect(
      getPublicErrorMessage({ status: 500, body: "private" }, "auth")
    ).toBe(generic + " (500)")
    for (const error of [
      undefined,
      null,
      "private",
      new Error("private"),
      { status: "private", body: { message: "private" } },
    ])
      expect(getPublicErrorMessage(error, "auth")).toBe(generic)
    expect(getPublicErrorMessage(new TypeError("private"), "edit")).toBe(
      "Unable to reach the comment service. Please check your connection and try again."
    )
  })

  test.each([
    [
      403,
      "Guest accounts are forbidden according to policy `isGuestAccountAllowed:false`",
      "This site does not allow guest comments. Select Login to comment with an account.",
    ],
    [
      403,
      "Guest account creation is disabled by `canGuestCreateUser:false`",
      "This site is not accepting new guest accounts. Select Login to use an existing account.",
    ],
    [400, "Display name is required.", "Please enter a display name."],
    [
      400,
      "Display name is too short.",
      "Please enter a display name with at least two characters.",
    ],
    [
      400,
      "Display name is too long.",
      "Please enter a display name with 100 characters or fewer.",
    ],
    [
      400,
      "Display name is required. Private details",
      "Something went wrong with the comment service. Please try again later. (400)",
    ],
  ] as const)(
    "explains guest registration errors for %s %s",
    (status, message, expected) => {
      for (const body of [message, { message, stack: "private" }])
        expect(getPublicErrorMessage({ status, body }, "auth")).toBe(expected)
    }
  )

  test.each([
    [
      413,
      "Comment too long",
      "Your comment is too long. Please shorten it and try again.",
    ],
    [
      409,
      "Duplicate comment",
      "This comment appears to have already been submitted.",
    ],
    [
      400,
      "Comment text is same",
      "The comment is identical. Edit the comment and push 'Update comment'",
    ],
  ] as const)(
    "translates known %i text and JSON messages",
    (status, message, expected) => {
      for (const body of [message, { message, credentials: "private" }])
        expect(getPublicErrorMessage({ status, body }, "edit")).toBe(expected)
    }
  )
})
