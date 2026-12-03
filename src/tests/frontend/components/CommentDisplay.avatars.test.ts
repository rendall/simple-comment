import { screen, waitFor } from "@testing-library/svelte"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { getOneDiscussion } from "../../../apiClient"
import { idIconDataUrl } from "../../../frontend-utilities"
import { createAuthService } from "../../../lib/auth-service"
import type { Comment } from "../../../lib/simple-comment-types"

vi.mock("../../../apiClient", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../apiClient")>()),
  getOneDiscussion: vi.fn(),
}))

vi.mock("../../../frontend-utilities", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../frontend-utilities")>()),
  idIconDataUrl: vi.fn(),
}))

const observers: TestObserver[] = []
let testingLibrary: typeof import("@testing-library/svelte/pure")

class TestObserver {
  observed = new Set<Element>()

  constructor(private callback: IntersectionObserverCallback) {
    observers.push(this)
  }

  observe(target: Element) {
    this.observed.add(target)
  }

  unobserve(target: Element) {
    this.observed.delete(target)
  }

  deliver(target: Element, isIntersecting = true) {
    this.callback(
      [{ target, isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    )
  }
}

const topicId = "avatar-topic"
const comment = (id: string, name?: string): Comment => ({
  id,
  text: "A discussion comment",
  parentId: topicId,
  dateCreated: new Date("2026-01-01T00:00:00Z"),
  user: name ? { id: name.toLowerCase(), name } : undefined,
})

const discussion = (...replies: Comment[]) => ({
  body: {
    id: topicId,
    title: "Avatars",
    dateCreated: new Date("2026-01-01T00:00:00Z"),
    isLocked: false,
    replies,
  },
  ok: true,
  status: 200,
  statusText: "OK",
})

const generatedUrl = (seed: string) => `data:image/png;base64,${btoa(seed)}`

const showComment = async (entry: Comment) => {
  const { default: CommentDisplay } =
    await import("../../../components/CommentDisplay.svelte")
  return testingLibrary.render(CommentDisplay, {
    comment: entry,
    depth: 0,
    showReply: "",
    authService: createAuthService({}),
    onOpenCommentInput: () => vi.fn(),
  })
}

beforeEach(async () => {
  // Reload the component's shared observer and use the same Svelte runtime to mount it.
  vi.resetModules()
  testingLibrary = await import("@testing-library/svelte/pure")
  observers.length = 0
  vi.mocked(idIconDataUrl).mockImplementation(generatedUrl)
  vi.stubGlobal("IntersectionObserver", TestObserver)
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  Element.prototype.animate ??= vi.fn(
    () => ({ cancel: vi.fn(), finished: Promise.resolve() }) as never
  )
})

afterEach(() => {
  testingLibrary.cleanup()
  vi.unstubAllGlobals()
})

test("shares observation and releases generated and removed avatars", async () => {
  const { default: DiscussionDisplay } =
    await import("../../../components/DiscussionDisplay.svelte")
  const shown = comment("shown", "Shown")
  const removed = comment("removed", "Removed")
  const pending = comment("pending", "Pending")
  vi.mocked(getOneDiscussion)
    .mockResolvedValueOnce(discussion(shown, removed, pending))
    .mockResolvedValue(discussion(shown, pending))
  const widget = testingLibrary.render(DiscussionDisplay, {
    discussionId: topicId,
    authService: createAuthService({}),
  })
  const shownImage = await screen.findByRole("img", { name: "Shown avatar" })
  const removedImage = screen.getByRole("img", { name: "Removed avatar" })
  const pendingImage = screen.getByRole("img", { name: "Pending avatar" })
  expect(observers).toHaveLength(1)
  const [observer] = observers
  expect(observer.observed).toEqual(
    new Set([shownImage, removedImage, pendingImage])
  )
  expect(removedImage).toHaveAttribute("src", shownImage.getAttribute("src"))

  observer.deliver(shownImage, false)
  expect(idIconDataUrl).not.toHaveBeenCalled()
  observer.deliver(shownImage)
  expect(shownImage).toHaveAttribute("src", generatedUrl("shown"))
  expect(observer.observed.has(shownImage)).toBe(false)
  observer.deliver(shownImage)

  await widget.rerender({ viewerRevision: 1 })
  await waitFor(() => expect(removedImage).not.toBeInTheDocument())
  expect(observer.observed.has(removedImage)).toBe(false)
  observer.deliver(removedImage)
  expect(observer.observed.size).toBeGreaterThan(0)
  const outstanding = [...observer.observed]
  widget.unmount()
  expect(observer.observed.size).toBe(0)
  outstanding.forEach(image => observer.deliver(image))
  expect(idIconDataUrl).toHaveBeenCalledExactlyOnceWith("shown")
})

test("uses the latest pending seed and refreshes a generated avatar", async () => {
  const widget = await showComment(comment("anonymous"))
  const image = screen.getByRole("img", { name: "Anonymous avatar" })
  const [observer] = observers

  await widget.rerender({ comment: comment("anonymous", "Current") })
  expect(image).toHaveAccessibleName("Current avatar")
  expect(idIconDataUrl).not.toHaveBeenCalled()
  observer.deliver(image)
  expect(image).toHaveAttribute("src", generatedUrl("current"))

  await widget.rerender({ comment: comment("anonymous") })
  expect(image).toHaveAccessibleName("Anonymous avatar")
  expect(image).toHaveAttribute("src", generatedUrl("anonymous"))
  expect(observer.observed.size).toBe(0)
  expect(vi.mocked(idIconDataUrl).mock.calls).toEqual([
    ["current"],
    ["anonymous"],
  ])
})

test.each(["unavailable", "failing"])(
  "generates eagerly when the observer is %s",
  async capability => {
    const reject = vi.fn(() => {
      throw new Error("Observer initialization failed")
    })
    class UnavailableObserver {
      constructor() {
        reject()
      }
    }
    vi.stubGlobal(
      "IntersectionObserver",
      capability === "failing" ? UnavailableObserver : undefined
    )
    await showComment(comment("anonymous"))
    await showComment(comment("another", "Another"))
    expect(
      screen.getByRole("img", { name: "Anonymous avatar" })
    ).toHaveAttribute("src", generatedUrl("anonymous"))
    expect(screen.getByRole("img", { name: "Another avatar" })).toHaveAttribute(
      "src",
      generatedUrl("another")
    )
    expect(observers).toHaveLength(0)
    expect(reject).toHaveBeenCalledTimes(capability === "failing" ? 1 : 0)
  }
)
