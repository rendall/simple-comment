import { afterEach, expect, jest, test } from "@jest/globals"
import { heldCursor, type HeldComment } from "../../lib/held-comments"
import { destinations, entryOrigin } from "./api-destinations"

afterEach(() => {
  jest.restoreAllMocks()
  jest.resetModules()
})

const item: HeldComment = {
  id: "some-id",
  parentId: "topic",
  dateCreated: "2026-01-02T10:30:00.000Z",
  text: "A comment",
  isManuallyHeld: false,
  heldReason: "Link",
  author: null,
  topic: null,
}
const cursor = heldCursor(item)
const topic = {
  id: "VWvscAzMyN19H_HO",
  discussionId: "/Åland/a%2Fb/🌷/",
  title: "Spring",
}
test.each(destinations)(
  "$setting sends a credentialed request using the chosen order and continuation",
  async ({ setting, url, automatic }) => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      SIMPLE_COMMENT_API_URL: setting,
    })
    const { initializeApiBase } = await import("../../lib/api-base")
    initializeApiBase(entryOrigin)
    const page = {
      items: [item, { ...item, id: "nested", topic }],
      nextCursor: null,
    }
    const request = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json(page))
    const { getHeldComments } = await import("../../entry/held-client")
    await expect(
      getHeldComments({
        held: "all",
        order: "newest",
        limit: 10,
        after: cursor,
      })
    ).resolves.toEqual(page)
    expect(request).toHaveBeenCalledWith(
      url +
        "/comment?held=all&order=newest&limit=10&after=" +
        encodeURIComponent(cursor),
      { credentials: "include", ...(automatic && { redirect: "error" }) }
    )
  }
)

test("does not mistake malformed responses or denied requests for an empty queue", async () => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    SIMPLE_COMMENT_API_URL: "https://service.example/api",
  })
  const request = jest.spyOn(globalThis, "fetch")
  const { getHeldComments } = await import("../../entry/held-client")
  for (const body of [
    null,
    {},
    { items: [{ ...item, text: null }], nextCursor: null },
    { items: [{ ...item, topic: { ...topic, id: "" } }], nextCursor: null },
    {
      items: [{ ...item, topic: { ...topic, discussionId: "/bad?query" } }],
      nextCursor: null,
    },
    { items: [], nextCursor: cursor },
    { items: [item], nextCursor: "unrelated" },
  ]) {
    request.mockResolvedValueOnce(Response.json(body))
    await expect(getHeldComments({ held: "automatic" })).rejects.toThrow(
      "Invalid held comments page"
    )
  }
  request.mockResolvedValueOnce(new Response("Denied", { status: 403 }))
  await expect(getHeldComments({ held: "all" })).rejects.toMatchObject({
    status: 403,
  })
})
