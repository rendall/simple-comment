import { afterEach, expect, jest, test } from "@jest/globals"
import { destinations, entryOrigin } from "./api-destinations"

const service = "https://comments.example.org/api"
const sample = {
  id: "VWvscAzMyN19Hc_H",
  discussionId: "winter-festival",
  title: "A title",
  isLocked: false,
  commentCount: 0,
  dateCreated: "2026-03-19T13:40:00.000Z",
}
const page = {
  items: [
    sample,
    ...["/春/🌷", "/a/b/", "/a%2Fb/", "/a%252Fb/"].map(
      (discussionId, index) => ({
        ...sample,
        id: "Km7pQ2nRx8Ld4s_" + index,
        discussionId,
        commentCount: index + 1,
      })
    ),
  ],
  hasMore: false,
}
const loadClient = async (setting = service) => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    SIMPLE_COMMENT_API_URL: setting,
  })
  const { initializeApiBase } = await import("../../lib/api-base")
  initializeApiBase(entryOrigin)
  return (await import("../../entry/topic-browser")).getTopicPage
}

afterEach(() => {
  jest.restoreAllMocks()
  jest.resetModules()
})

test.each(destinations)(
  "$setting sends a bounded, credentialed topic request and encodes a literal search",
  async ({ setting, url: base, automatic }) => {
    const getTopicPage = await loadClient(setting)
    const request = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json(page))
    const q = "A+B & =?. Ä"
    await expect(
      getTopicPage({ q, sort: "title", page: 3, limit: 10 })
    ).resolves.toEqual(page)
    expect(request).toHaveBeenCalledTimes(1)
    const [url, options] = request.mock.calls[0]
    expect(String(url).split("?")[0]).toBe(base + "/topic")
    const parsed = new URL(String(url), entryOrigin)
    expect(Object.fromEntries(parsed.searchParams)).toEqual({
      view: "summary",
      q,
      sort: "title",
      page: "3",
      limit: "10",
    })
    expect(options).toEqual({
      credentials: "include",
      ...(automatic && { redirect: "error" }),
    })
  }
)

test("preserves HTTP rejection and never treats malformed data as an empty page", async () => {
  const getTopicPage = await loadClient()
  const request = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response("", { status: 401 }))
  await expect(getTopicPage()).rejects.toMatchObject({ status: 401 })
  expect(request).toHaveBeenCalledWith(service + "/topic?view=summary", {
    credentials: "include",
  })
  for (const malformed of [
    [],
    {},
    null,
    { ...page, hasMore: true },
    { ...page, items: [sample, { ...sample, discussionId: "another" }] },
    { ...page, items: [sample, { ...sample, id: "another" }] },
    { ...page, items: [{ ...sample, id: "" }] },
    { ...page, items: [{ ...sample, discussionId: "../other" }] },
    { ...page, items: [{ ...sample, discussionId: undefined }] },
    ...[undefined, null, -1, 0.5, "12"].map(commentCount => ({
      ...page,
      items: [{ ...sample, commentCount }],
    })),
    { ...page, items: [{ ...sample, dateCreated: "invalid" }] },
    { ...page, items: [{ ...sample, isLocked: "false" }] },
    {
      ...page,
      items: [
        {
          ...sample,
          webpages: [{ title: "Private", url: "https://example.org/" }],
        },
      ],
    },
  ]) {
    request.mockResolvedValueOnce(Response.json(malformed))
    await expect(getTopicPage()).rejects.toThrow("Invalid topic summary page")
  }
})
