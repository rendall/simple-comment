/**
 * @jest-environment jsdom
 */
import {
  debounceFunc,
  longFormatDate,
  threadComments,
} from "../../frontend-utilities"
import { Comment, Discussion } from "../../lib/simple-comment-types"
import mockDiscussion from "../mockDiscussion.json"

describe("threadComments", () => {
  const countThreadedReplies = <T extends { replies?: unknown[] }>(
    comment: T
  ): number =>
    (comment.replies ?? []).reduce<number>(
      (total, reply) => total + 1 + countThreadedReplies(reply as T),
      0
    )

  const countReachableReplyGroups = (
    rootId: string,
    replies: { id: string; parentId?: string | null }[]
  ) => {
    const childrenByParent = replies.reduce(
      (groups, reply) =>
        reply.parentId
          ? {
              ...groups,
              [reply.parentId]: [...(groups[reply.parentId] ?? []), reply],
            }
          : groups,
      {} as Record<string, { id: string; parentId?: string | null }[]>
    )

    const countChildGroups = (commentId: string): number => {
      const children = childrenByParent[commentId] ?? []
      return children.length === 0
        ? 0
        : 1 +
            children.reduce(
              (total, child) => total + countChildGroups(child.id),
              0
            )
    }

    return countChildGroups(rootId)
  }

  it("should thread comments correctly", () => {
    const comments = [
      { id: "1", parentId: null },
      { id: "2", parentId: "1" },
      { id: "3", parentId: "1" },
      { id: "4", parentId: "2" },
      { id: "5", parentId: "2" },
      { id: "6", parentId: "3" },
    ]

    const expected = {
      id: "1",
      parentId: null,
      replies: [
        {
          id: "2",
          parentId: "1",
          replies: [
            { id: "4", parentId: "2" },
            { id: "5", parentId: "2" },
          ],
        },
        {
          id: "3",
          parentId: "1",
          replies: [{ id: "6", parentId: "3" }],
        },
      ],
    }

    const result = threadComments(comments[0], comments)
    expect(result).toEqual(expected)
  })

  it("preserves comparator order and ties across parent groups with frozen inputs", () => {
    const staleReplies = [{ id: "stale" }]
    Object.freeze(staleReplies)
    const topic = Object.freeze({ id: "topic", replies: staleReplies })
    const first = { id: "z", parentId: topic.id, created: 1 }
    const second = { id: "a", parentId: topic.id, created: 1 }
    const newer = { id: "newer", parentId: topic.id, created: 2 }
    const firstChild = { id: "first-child", parentId: first.id, created: 1 }
    const secondChild = { id: "second-child", parentId: second.id, created: 1 }
    const newerChild = { id: "newer-child", parentId: newer.id, created: 1 }
    const replies = [firstChild, first, secondChild, second, newerChild, newer]
    replies.forEach(Object.freeze)
    Object.freeze(replies)

    expect(
      threadComments(topic, replies, (a, b) => b.created - a.created)
    ).toEqual({
      id: topic.id,
      replies: [
        { ...newer, replies: [newerChild] },
        { ...first, replies: [firstChild] },
        { ...second, replies: [secondChild] },
      ],
    })
    expect(topic.replies).toBe(staleReplies)
    expect(replies).toEqual([
      firstChild,
      first,
      secondChild,
      second,
      newerChild,
      newer,
    ])
  })

  it("omits stale replies and leaves disconnected comments outside the tree", () => {
    const topic = { id: "topic", replies: [{ id: "stale" }] }
    const leaf = {
      id: "leaf",
      parentId: topic.id,
      replies: [{ id: "stale-leaf" }],
    }
    const orphan = { id: "orphan", parentId: "absent" }

    expect(threadComments(topic, undefined)).toEqual({ id: topic.id })
    expect(threadComments(topic, [orphan, leaf])).toEqual({
      id: topic.id,
      replies: [{ id: "leaf", parentId: topic.id }],
    })
  })

  it("keeps deleted ancestors of a live reply and prunes branches with no live replies", () => {
    type Reply = Pick<Comment, "id" | "parentId" | "dateDeleted" | "replies">
    const topic: { id: string; replies?: Reply[] } = { id: "topic" }
    const dateDeleted = new Date("2026-01-01T12:00:00Z")
    const deletedParent = {
      id: "deleted-parent",
      parentId: topic.id,
      dateDeleted,
    }
    const deletedChild = {
      id: "deleted-child",
      parentId: deletedParent.id,
      dateDeleted,
    }
    const grandchild = { id: "grandchild", parentId: deletedChild.id }
    const deletedLeaf = { id: "deleted-leaf", parentId: topic.id, dateDeleted }
    const liveComment = { id: "live-comment", parentId: topic.id }
    const flatReplies: Reply[] = [
      deletedParent,
      deletedChild,
      grandchild,
      deletedLeaf,
      liveComment,
    ]
    flatReplies.forEach(Object.freeze)
    Object.freeze(flatReplies)

    const threadVisibleReplies = (replies: Reply[]) =>
      threadComments(
        topic,
        replies,
        (a, b) => a.id.localeCompare(b.id),
        reply => !reply.dateDeleted || Boolean(reply.replies?.length)
      ).replies

    expect(threadVisibleReplies(flatReplies)).toEqual([
      {
        ...deletedParent,
        replies: [{ ...deletedChild, replies: [grandchild] }],
      },
      liveComment,
    ])

    const deletedGrandchild = Object.freeze({ ...grandchild, dateDeleted })
    const repliesAfterDeletion = flatReplies.map(reply =>
      reply.id === grandchild.id ? deletedGrandchild : reply
    )
    Object.freeze(repliesAfterDeletion)

    expect(threadVisibleReplies(repliesAfterDeletion)).toEqual([liveComment])
    expect(repliesAfterDeletion).toEqual([
      deletedParent,
      deletedChild,
      deletedGrandchild,
      deletedLeaf,
      liveComment,
    ])
  })

  it("should thread mockDiscussion.json with one sibling sort per reply group", () => {
    const topic = mockDiscussion as unknown as Discussion
    const topicReplies = topic.replies as Comment[]
    const expectedSortCalls = countReachableReplyGroups(topic.id, topicReplies)
    const sortSpy = jest.spyOn(Array.prototype, "sort")

    const threadedTopic = threadComments(topic, topicReplies)

    expect(sortSpy).toHaveBeenCalledTimes(expectedSortCalls)
    expect(countThreadedReplies(threadedTopic)).toBe(topicReplies.length)

    sortSpy.mockRestore()
  })

  it("should thread 2000 flat replies with a single sibling sort", () => {
    const largeCommentsArray = Array.from({ length: 2000 }, (_, index) => ({
      id: `reply-${String(index).padStart(4, "0")}`,
      parentId: "large-topic",
    }))
    const topic: {
      id: string
      parentId: null
      replies?: typeof largeCommentsArray
    } = { id: "large-topic", parentId: null }
    const sortSpy = jest.spyOn(Array.prototype, "sort")

    const threadedTopic = threadComments(topic, largeCommentsArray)

    expect(sortSpy).toHaveBeenCalledTimes(1)
    expect(threadedTopic.replies).toHaveLength(2000)
    expect(countThreadedReplies(threadedTopic)).toBe(largeCommentsArray.length)
    expect(
      threadedTopic.replies?.every(
        (reply: {
          id: string
          parentId?: string | null
          replies?: unknown[]
        }) => !reply.replies
      )
    ).toBe(true)

    sortSpy.mockRestore()
  })
})

describe("debounce", () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.runOnlyPendingTimers()
    jest.clearAllTimers()
    jest.useRealTimers()
  })

  it("calls as expected", () => {
    const callingArgument = "debounce it!"
    const debounceCallback = jest.fn()
    const debounce = debounceFunc(debounceCallback)

    debounce(callingArgument)

    jest.advanceTimersByTime(250)

    expect(debounceCallback).toHaveBeenCalledWith(callingArgument)
  })

  it("does not call immediately", () => {
    const debounceCallback = jest.fn()
    const debounce = debounceFunc(debounceCallback)

    debounce()

    expect(debounceCallback).not.toHaveBeenCalled()

    jest.advanceTimersByTime(249)
    expect(debounceCallback).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1)
    expect(debounceCallback).toHaveBeenCalledTimes(1)
  })

  it("never calls callback while it is continuously retriggered", () => {
    const debounceCallback = jest.fn()
    const debounce = debounceFunc(debounceCallback)

    for (let index = 0; index < 10; index++) {
      debounce()
      jest.advanceTimersByTime(50)
    }

    expect(debounceCallback).not.toHaveBeenCalled()
  })

  it("calls after its wait time", () => {
    const waitTime = 1000
    const debounceCallback = jest.fn()
    const debounce = debounceFunc(debounceCallback, waitTime)

    debounce()

    jest.advanceTimersByTime(waitTime - 1)
    expect(debounceCallback).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1)
    expect(debounceCallback).toHaveBeenCalledTimes(1)
  })

  it("calls once only after debounce ends", () => {
    const debounceCallback = jest.fn()
    const debounce = debounceFunc(debounceCallback)

    for (let index = 0; index < 4; index++) {
      debounce()
      jest.advanceTimersByTime(50)
    }

    expect(debounceCallback).not.toHaveBeenCalled()

    jest.advanceTimersByTime(199)
    expect(debounceCallback).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1)
    expect(debounceCallback).toHaveBeenCalledTimes(1)
  })
})

describe("longFormatDate", () => {
  const locales = [
    "af-ZA",
    "ar-SA",
    "de-DE",
    "el-GR",
    "en-AU",
    "en-GB",
    "en-IN",
    "en-US",
    "es-ES",
    "es-MX",
    "fi-FI",
    "fr-CA",
    "fr-FR",
    "he-IL",
    "hi-IN",
    "id-ID",
    "it-IT",
    "ja-JP",
    "ko-KR",
    "nl-NL",
    "pl-PL",
    "pt-BR",
    "pt-PT",
    "ru-RU",
    "sv-SE",
    "th-TH",
    "tr-TR",
    "vi-VN",
    "zh-CN",
    "zh-TW",
  ]
  const utcDate = new Date(Date.UTC(2023, 6, 23, 13, 31, 0))
  const utcDateString = "2023-07-23T13:31:00.000Z"
  const dateFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  } as const
  const localeFamily = (locale: string) => locale.split("-")[0]

  it.each(locales)(
    "supports locale %s and resolves locale family without silent fallback",
    locale => {
      expect(Intl.DateTimeFormat.supportedLocalesOf([locale])).toEqual([locale])
      const resolvedLocale = new Intl.DateTimeFormat(
        locale,
        dateFormatOptions
      ).resolvedOptions().locale
      expect(localeFamily(resolvedLocale)).toBe(localeFamily(locale))
    }
  )

  it.each(locales)("formats %s for Date input", locale => {
    const result = longFormatDate(utcDate, locale)
    const formatter = new Intl.DateTimeFormat(locale, dateFormatOptions)

    expect(result).toBe(formatter.format(utcDate))
  })

  it("should handle undefined date", () => {
    const result = longFormatDate(undefined)
    expect(result).toBe("unknown")
  })

  it.each(locales)("formats %s for ISO UTC string input", locale => {
    const result = longFormatDate(utcDateString, locale)
    const formatter = new Intl.DateTimeFormat(locale, dateFormatOptions)

    expect(result).toBe(formatter.format(new Date(utcDateString)))
  })

  it("should handle invalid date", () => {
    const date = "invalid date"
    const result = longFormatDate(date)
    expect(result).toBe("Invalid Date")
  })
})

describe("comment date formatter reuse", () => {
  const date = "2025-02-11T13:42:00.000Z"
  const originalTemporal = Object.getOwnPropertyDescriptor(
    globalThis,
    "Temporal"
  )

  const loadDateHelpers = (temporal: unknown) => {
    Object.defineProperty(globalThis, "Temporal", {
      configurable: true,
      value: temporal,
    })
    let helpers!: typeof import("../../frontend-utilities")
    jest.isolateModules(() => {
      helpers = jest.requireActual("../../frontend-utilities")
    })
    return helpers
  }

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
    if (originalTemporal)
      Object.defineProperty(globalThis, "Temporal", originalTemporal)
    else Reflect.deleteProperty(globalThis, "Temporal")
  })

  it("reuses a formatter for matching formats, locales and live zones", () => {
    const now = {
      zone: "UTC",
      timeZoneId() {
        return this.zone
      },
    }
    const helpers = loadDateHelpers({ Now: now })
    const construct = jest.spyOn(Intl, "DateTimeFormat")

    const first = helpers.longFormatDate(date)
    expect(helpers.longFormatDate(date)).toBe(first)
    expect(construct).toHaveBeenCalledTimes(1)

    helpers.longFormatDate(date, "en-GB")
    helpers.shortFormatDate(date)
    now.zone = "America/Los_Angeles"
    helpers.longFormatDate(date)
    expect(construct).toHaveBeenCalledTimes(4)
  })

  it("evicts cached formatters when the eight-entry bound is exceeded", () => {
    const helpers = loadDateHelpers({ Now: { timeZoneId: () => "UTC" } })
    const construct = jest.spyOn(Intl, "DateTimeFormat")
    const locales = [
      "en-US",
      "en-GB",
      "de-DE",
      "es-ES",
      "fr-FR",
      "it-IT",
      "ja-JP",
      "ko-KR",
    ]

    for (const locale of locales) helpers.longFormatDate(date, locale)
    helpers.longFormatDate(date, locales[0])
    expect(construct).toHaveBeenCalledTimes(8)

    helpers.longFormatDate(date, "nl-NL")
    helpers.longFormatDate(date, locales[0])
    expect(construct).toHaveBeenCalledTimes(10)
  })

  it("clears the cache in a microtask", async () => {
    const helpers = loadDateHelpers({ Now: { timeZoneId: () => "UTC" } })
    const construct = jest.spyOn(Intl, "DateTimeFormat")
    const cleanup = jest.spyOn(globalThis, "queueMicrotask")

    helpers.longFormatDate(date)
    helpers.longFormatDate(date)
    expect(construct).toHaveBeenCalledTimes(1)
    expect(cleanup).toHaveBeenCalledTimes(1)

    await Promise.resolve()

    helpers.longFormatDate(date)
    expect(construct).toHaveBeenCalledTimes(2)
  })

  it.each([
    ["absent Temporal", undefined],
    ["missing Now", {}],
    ["a non-callable method", { Now: { timeZoneId: "UTC" } }],
    ["an empty time-zone result", { Now: { timeZoneId: () => "" } }],
    [
      "a throwing method",
      {
        Now: {
          timeZoneId: () => {
            throw new Error("Unavailable time zone")
          },
        },
      },
    ],
  ])("uses native formatting for %s without cache work", (_label, temporal) => {
    const expected = longFormatDate(date, "en-US")
    const helpers = loadDateHelpers(temporal)
    const construct = jest.spyOn(Intl, "DateTimeFormat")
    const cleanup = jest.spyOn(globalThis, "queueMicrotask")
    const native = jest.spyOn(Date.prototype, "toLocaleDateString")

    expect(helpers.longFormatDate(date, "en-US")).toBe(expected)
    expect(native).toHaveBeenCalledTimes(1)
    expect(construct).not.toHaveBeenCalled()
    expect(cleanup).not.toHaveBeenCalled()
  })

  it("preserves same-day locale choice and native invalid-input behavior", () => {
    const today = new Date("2026-02-11T13:42:00.000Z")
    jest.useFakeTimers({ now: today, doNotFake: ["queueMicrotask"] })
    const helpers = loadDateHelpers({ Now: { timeZoneId: () => "UTC" } })

    expect(helpers.shortFormatDate(today, "bad_locale")).toBe(
      today.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    )
    expect(helpers.shortFormatDate(undefined)).toBe("unknown")
    expect(helpers.longFormatDate("")).toBe("unknown")
    expect(helpers.shortFormatDate("invalid", "bad_locale")).toBe(
      "Invalid Date"
    )
    expect(helpers.longFormatDate(new Date(NaN), "bad_locale")).toBe(
      "Invalid Date"
    )
    expect(() => helpers.longFormatDate(date, "bad_locale")).toThrow(RangeError)
  })
})
