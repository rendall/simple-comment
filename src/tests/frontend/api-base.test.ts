import { afterEach, expect, jest, test } from "@jest/globals"

const entry = "https://service.example:4443/js/simple-comment.js?version=1"
const configure = async (value?: string) => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    SIMPLE_COMMENT_API_URL: value,
  })
  return import("../../lib/api-base")
}

afterEach(() => {
  jest.restoreAllMocks()
  jest.resetModules()
})

test.each([
  [
    "*/.netlify/functions",
    entry,
    "https://service.example:4443/.netlify/functions",
  ],
  ["*/api/v1", "https://home.example", "https://home.example/api/v1"],
  ["*/api", "http://localhost:5000", "http://localhost:5000/api"],
  ["*/api", "http://127.0.0.1:5000", "http://127.0.0.1:5000/api"],
  ["*/api", "http://[::1]:5000", "http://[::1]:5000/api"],
])("resolves %s from %s", async (value, source, url) => {
  const { getApiBase, initializeApiBase } = await configure(value)
  expect(() => getApiBase()).toThrow("SIMPLE_COMMENT_API_URL")
  initializeApiBase(source)
  expect(getApiBase()).toEqual({ automatic: true, url })
})

test.each(["/api/v1", "https://api.example:4444/v1"])(
  "preserves explicit %s independently of the asset host",
  async url => {
    const { getApiBase, initializeApiBase } = await configure(url)
    initializeApiBase(entry)
    expect(getApiBase()).toEqual({ automatic: false, url })
  }
)

test.each([
  undefined,
  "",
  "*",
  "*/",
  "auto",
  "auto:/api",
  "*https://other.example",
  "*//other.example",
  "*/a/",
  "*/a//b",
  "*/a\\b",
  " */a",
  "\u001f*/api",
  "*/ a",
  "*/a\n",
  "*/a\u0000",
  "*/a?x",
  "*/a#x",
  "*/.",
  "*/..",
  "*/a/../b",
  "*/a/./b",
  "*/%2e./b",
  "*/a%2fb",
  "*/%5Cb",
  "*/a%23b",
  "*/a%3Fb",
  "*/a%20b",
  "*/a%09b",
  "*/%252e%252e/b",
  "*/%zz",
])("rejects unsafe or missing setting %j before verification", async value => {
  const request = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({}))
  const { initializeApiBase } = await configure(value)
  expect(() => initializeApiBase(entry)).toThrow("SIMPLE_COMMENT_API_URL")
  const { verifyUser } = await import("../../apiClient")
  await expect(async () => verifyUser()).rejects.toThrow(
    "SIMPLE_COMMENT_API_URL"
  )
  expect(request).not.toHaveBeenCalled()
})

test.each([
  "http://service.example",
  "http://127.example.org",
  "data:text/plain,x",
  "blob:https://service.example/id",
  "file:///example.js",
  "null",
  "",
])("rejects unusable automatic source %j", async source => {
  const { getApiBase, initializeApiBase } = await configure("*/api")
  expect(() => initializeApiBase(source)).toThrow("SIMPLE_COMMENT_API_URL")
  expect(() => getApiBase()).toThrow("SIMPLE_COMMENT_API_URL")
})
