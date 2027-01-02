import { afterEach, expect, jest, test } from "@jest/globals"
import { currentWebpage } from "../../lib/webpage"
import { destinations, entryOrigin } from "./api-destinations"

afterEach(() => {
  jest.restoreAllMocks()
  jest.resetModules()
  Reflect.deleteProperty(globalThis, "window")
  Reflect.deleteProperty(globalThis, "document")
})

test.each(destinations)(
  "$setting applies one destination and redirect policy for reads and writes",
  async ({ setting, url, automatic }) => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      SIMPLE_COMMENT_API_URL: setting,
    })
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { btoa: globalThis.btoa },
    })
    const { initializeApiBase } = await import("../../lib/api-base")
    initializeApiBase(entryOrigin + "/js/simple-comment.js")
    const api = await import("../../apiClient")
    const request = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({}))
    const check = async (
      result: Promise<unknown>,
      path: string,
      options: RequestInit = {}
    ) => {
      await result
      expect(request).toHaveBeenCalledTimes(1)
      expect(request).toHaveBeenCalledWith(url + path, {
        credentials: "include",
        ...(automatic && { redirect: "error" }),
        ...options,
      })
      request.mockClear()
    }
    const profile = { name: "Example", email: "example@example.test" }
    const profileBody = "name=Example&email=example%40example.test"
    await check(api.verifyUser(), "/verify")
    await check(api.postAuth("example", "password"), "/auth", {
      method: "POST",
      headers: { Authorization: "Basic " + btoa("example:password") },
    })
    await check(api.deleteAuth(), "/auth", { method: "DELETE" })
    await check(api.createGuestSession(profile), "/gauth", {
      method: "POST",
      body: profileBody,
    })
    await check(api.getAllUsers(), "/user")
    await check(api.getOneUser("example"), "/user/example")
    await check(
      api.createUser({ ...profile, id: "example", password: "password" }),
      "/user",
      { method: "POST", body: profileBody + "&id=example&password=password" }
    )
    await check(
      api.updateUser({ ...profile, id: "example" }),
      "/user/example",
      {
        method: "PUT",
        body: profileBody,
      }
    )
    await check(api.getAllTopics(), "/topic")
    await check(api.getOneDiscussion("example"), "/topic/example")
    await check(api.createNewTopic("example", "Example"), "/topic", {
      method: "POST",
      body: "discussionId=example&title=Example&isLocked=false",
    })
    const page = { url: "https://example.org/a%2Fb/", title: "春 🌷" }
    await check(
      api.createNewTopic("example", "Example", false, page),
      "/topic",
      {
        method: "POST",
        body: "discussionId=example&title=Example&isLocked=false&webpageUrl=https%3A%2F%2Fexample.org%2Fa%252Fb%2F&webpageTitle=%E6%98%A5%20%F0%9F%8C%B7",
        redirect: "error",
      }
    )
    for (const id of ["VWvscAzMyN19HcHO", "Km7pQ2nRx8Ld4sZa"]) {
      await check(api.postComment(id, "Reply"), "/comment/" + id, {
        method: "POST",
        body: "Reply",
      })
    }
    await check(api.putComment("reply", "Edit"), "/comment/reply", {
      method: "PUT",
      body: "Edit",
    })
    await check(api.approveComment("reply", "Edit"), "/comment/reply/approve", {
      method: "POST",
      body: "Edit",
    })
    await check(api.holdComment("reply", "Reason"), "/comment/reply/hold", {
      method: "POST",
      body: "Reason",
    })
    await check(api.deleteComment("reply", "Reason"), "/comment/reply", {
      method: "DELETE",
      body: "Reason",
    })

    request.mockRejectedValue(new TypeError("private"))
    const { getPublicErrorMessage } = await import("../../lib/public-error")
    const message = await api.postComment("example", "Reply").then(
      () => "",
      error => getPublicErrorMessage(error, "post")
    )
    expect(message).toContain("Unable to reach the comment service")
    expect(message).not.toMatch(/private|redirect|password|database/)
    expect(message.includes("trailing slash")).toBe(automatic)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toBe(url + "/comment/example")
  }
)

test.each([2047, 2048, 2049])(
  "creates from an international page with a %i-byte serialized URL",
  async bytes => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      SIMPLE_COMMENT_API_URL: "/api",
    })
    const location = new URL(
      "https://name:hidden@example.org:8443/春/🌷/a%2Fb/?private#secret"
    )
    location.pathname += "x".repeat(
      bytes - location.origin.length - location.pathname.length
    )
    const url = location.origin + location.pathname
    expect(Buffer.byteLength(url)).toBe(bytes)
    const title = "🌷".repeat(256)
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { location },
    })
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { title: "  " + title + "extra" },
    })
    const { createNewTopic } = await import("../../apiClient")
    const request = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({}))
    await createNewTopic(
      location.pathname,
      "Discussion",
      false,
      currentWebpage()
    )
    expect(request).toHaveBeenCalledTimes(1)
    expect([
      ...new URLSearchParams(String(request.mock.calls[0][1]?.body)),
    ]).toEqual([
      ["discussionId", location.pathname],
      ["title", "Discussion"],
      ["isLocked", "false"],
      ...(bytes <= 2048
        ? [
            ["webpageUrl", url],
            ["webpageTitle", title],
          ]
        : []),
    ])
  }
)

test.each([
  ["winter-festival", "winter-festival"],
  ["/", "%2F"],
  ["/About", "%2FAbout"],
  ["/about", "%2Fabout"],
  ["/about/", "%2Fabout%2F"],
  ["/about//", "%2Fabout%2F%2F"],
  ["/about/index.html", "%2Fabout%2Findex.html"],
  ["/blog/Spring Festival", "%2Fblog%2FSpring%20Festival"],
  ["/blog/Spring%20Festival", "%2Fblog%2FSpring%2520Festival"],
  ["/a/b/", "%2Fa%2Fb%2F"],
  ["/a%2Fb/", "%2Fa%252Fb%2F"],
  ["/a%2fb/", "%2Fa%252fb%2F"],
  ["/a%252Fb/", "%2Fa%25252Fb%2F"],
  ["/é🌷", "%2F%C3%A9%F0%9F%8C%B7"],
  ["/e\u0301🌷", "%2Fe%CC%81%F0%9F%8C%B7"],
  ["/%C3%A9", "%2F%25C3%25A9"],
  ["/A+B&title=50%", "%2FA%2BB%26title%3D50%25"],
])(
  "reads and creates the exact discussion %s",
  async (discussionId, segment) => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      SIMPLE_COMMENT_API_URL: "/api",
    })
    const { getOneDiscussion, createNewTopic } = await import("../../apiClient")
    const request = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({}))
    const title = "Spring + Summer & isLocked=50%"
    await getOneDiscussion(discussionId)
    await createNewTopic(discussionId, title, true)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0][0]).toBe("/api/topic/" + segment)
    const [url, options] = request.mock.calls[1]
    expect(url).toBe("/api/topic")
    expect(options?.method).toBe("POST")
    expect([...new URLSearchParams(String(options?.body))]).toEqual([
      ["discussionId", discussionId],
      ["title", title],
      ["isLocked", "true"],
    ])
  }
)

test.each([
  "",
  "About",
  "about/",
  "name with spaces",
  "winter-festival?other",
  "winter-festival#fragment",
  "winter_festival",
  "/path?query",
  "/path#fragment",
  "/path\\part",
  "/path\n",
  "https://example.test/other",
  null,
  undefined,
  42,
])("rejects explicit choice %p before requesting any topic", async choice => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    SIMPLE_COMMENT_API_URL: "/api",
  })
  const { getOneDiscussion } = await import("../../apiClient")
  const request = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error())
  await expect(getOneDiscussion(choice as string)).rejects.toBeDefined()
  expect(request).not.toHaveBeenCalled()
})
