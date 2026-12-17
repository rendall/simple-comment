import { afterEach, expect, jest, test } from "@jest/globals"
import { destinations, entryOrigin } from "./api-destinations"

afterEach(() => {
  jest.restoreAllMocks()
  jest.resetModules()
  Reflect.deleteProperty(globalThis, "window")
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
      body: "id=example&title=Example&isLocked=false",
    })
    await check(api.postComment("example", "Reply"), "/comment/example", {
      method: "POST",
      body: "Reply",
    })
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
