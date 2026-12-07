import { handler as setupStatus } from "../../functions/setup-status"
import { guardSetup } from "../../lib/setup-function-guard"
import { getSetupStatus, hasCoreBuildSettings } from "../../lib/setup-readiness"

const build = {
  SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
  VITE_SIMPLE_COMMENT_API_URL: "/.netlify/functions",
}
const runtime = {
  SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
  SIMPLE_COMMENT_MODERATOR_PASSWORD: "fixture-password",
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner@example.com",
  JWT_SECRET: "fixture-key",
  ALLOW_ORIGIN: "https://comments.example.com",
}
const database = {
  DATABASE_NAME: "simple-comment-db",
  DB_CONNECTION_STRING: "mongodb://localhost:27017",
}

test("classifies setup using the settings visible to each scope", () => {
  expect(hasCoreBuildSettings(build)).toBe(true)
  expect(hasCoreBuildSettings(runtime)).toBe(false)
  expect(
    hasCoreBuildSettings({ ...build, SIMPLE_COMMENT_MODERATOR_ID: "" })
  ).toBe(false)
  expect(getSetupStatus(false, { ...runtime, ...database })).toBe("configure")
  expect(getSetupStatus(true, database)).toBe("configure")
  expect(getSetupStatus(true, runtime)).toBe("database")
  expect(
    getSetupStatus(true, { ...runtime, ...database, DATABASE_NAME: "" })
  ).toBe("database")
  expect(
    getSetupStatus(true, { ...runtime, ...database, DB_CONNECTION_STRING: "" })
  ).toBe("database")
  expect(getSetupStatus(true, { ...runtime, ...database })).toBe(
    "ready_to_test"
  )
})

afterEach(() => jest.restoreAllMocks())

test("keeps partial setup out of backend initialization and returns only safe status", async () => {
  jest.replaceProperty(process, "env", {
    ...runtime,
    SC_SETUP_BUILD_READY: "true",
    DB_CONNECTION_STRING: database.DB_CONNECTION_STRING,
  })
  const load = jest.fn()
  const handler = guardSetup(load)
  const event = {} as Parameters<typeof handler>[0]
  const context = {} as Parameters<typeof handler>[1]
  expect(await handler(event, context, jest.fn())).toMatchObject({
    statusCode: 503,
    body: "Setup incomplete.",
  })
  expect(load).not.toHaveBeenCalled()
  expect(await setupStatus()).toEqual({
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify("database"),
  })
})
