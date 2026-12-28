import { expect, test } from "@jest/globals"
import {
  discussionIdFromPathname,
  isNewDiscussionId,
} from "../../lib/discussion-id"

test.each([
  ["/", "/"],
  ["/Blog//kevät/", "/Blog//kevät/"],
  ["/kev%C3%A4t/", "/kevät/"],
  ["/kev%c3%a4t/", "/kevät/"],
  ["/%E4%BA%AC%E9%83%BD/%F0%9F%8C%B7", "/京都/🌷"],
  ["/%C3%A9/e%CC%81", "/é/e\u0301"],
  ["/%2F%C3%A4%2f%20%25%3F%23%5C%41/", "/%2Fä%2f%20%25%3F%23%5C%41/"],
  ["/%252F/%25C3%25A4/50%", "/%252F/%25C3%25A4/50%"],
  [
    "/%00%0a%C2%80%C2%A0%E2%80%A8%EF%BB%BF",
    "/%00%0a%C2%80%C2%A0%E2%80%A8%EF%BB%BF",
  ],
  ["/%ZZ%C3%C3%A4%E2%80%", "/%ZZ%C3ä%E2%80%"],
  ["/%C0%AF%ED%A0%80%C3%A4%F4%90%80%80", "/%C0%AF%ED%A0%80ä%F4%90%80%80"],
])("derives a stable default discussion ID from %s", (pathname, expected) => {
  const id = discussionIdFromPathname(pathname)
  expect(id).toBe(expected)
  expect(isNewDiscussionId(id)).toBe(true)
  expect(discussionIdFromPathname(id)).toBe(id)
})
