import {
  addHeaders,
  generateGuestId,
  getAllowOriginHeaders,
  getCookieToken,
  matchesTrustedOrigin,
  generateCommentId,
  hasTokenCookie,
  isApiError,
  isAllowedReferer,
  isTopicPageAllowed,
  isTokenClaim,
  parseQuery,
  toApiError,
  toErrorBody,
} from "../../../src/lib/backend-utilities"
import type { Email, Headers } from "../../../src/lib/simple-comment-types"
import { SESSION_COOKIE_NAME } from "../../lib/session-cookie"
import { isGuestId, validateEmail } from "../../lib/shared-utilities"

import { describe, it, expect, test } from "@jest/globals"

describe("test the `getAllowOriginHeaders` function", () => {
  it("should return {headers} if there is a header match", () => {
    const headers = {
      "Origin": "https://blog.example.com",
      "Pragma": "no-cache",
      "referer": "https://blog.example.com/",
    }
    const allowedOrigin = ["https://blog.example.com"]
    expect(getAllowOriginHeaders({ headers }, allowedOrigin)).toEqual({
      "Access-Control-Allow-Origin": "https://blog.example.com",
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    })
  })

  it("varies without a grant if there is no match", () => {
    const headers = {
      "Origin": "https://blog.example.com",
      "Pragma": "no-cache",
      "referer": "https://blog.example.com/",
    }
    const allowedOrigin = ["https://blog.no-example.com"]
    expect(getAllowOriginHeaders({ headers }, allowedOrigin)).toEqual({
      Vary: "Origin",
    })
  })

  it("should return { 'Access-Control-Allow-Origin': '*' } if allowed origin includes *", () => {
    const headers = {
      "Origin": "https://blog.example.com",
      "Pragma": "no-cache",
      "referer": "https://blog.example.com/",
    }
    const allowedOrigin = ["*"]
    expect(getAllowOriginHeaders({ headers }, allowedOrigin)).toEqual({
      "Access-Control-Allow-Origin": "*",
      Vary: "Origin",
    })
  })
})

describe("Test guest id utility", () => {
  test("isGuestId should pass id from generateGuestId", () => {
    //TODO: make this more random
    expect(isGuestId("rendall")).toBe(false)
    const guestId = generateGuestId()
    expect(isGuestId(guestId)).toBe(true)
  })
})
describe("generateCommentId", () => {
  const commentPattern = "[a-z0-9]{3}-[a-z0-9]{1,4}-[a-z0-9]{5}"
  test("generates a comment ID with a given parent ID", () => {
    const commentId = generateCommentId("topic-1")
    const expectedRegex = new RegExp(`^topic-1_${commentPattern}$`)
    expect(commentId).toMatch(expectedRegex)
  })

  test("has parent id in string", () => {
    const cId = "tuw-26xt-c1m4i"
    const pId = "not_in-string"
    const parentId = `${pId}_${cId}`
    const commentId = generateCommentId(parentId)
    const regex = new RegExp(`^${cId}_${commentPattern}`)
    expect(commentId).toContain(cId)
    expect(commentId).toMatch(regex)
    expect(commentId).not.toContain(pId)
  })

  test("generates a comment ID without a parent ID", () => {
    const commentId = generateCommentId()
    const regex = new RegExp(`^${commentPattern}$`)
    expect(commentId).toMatch(regex)
  })

  test("generates a valid comment even with Date(0, 0)", () => {
    const commentId = generateCommentId(undefined, new Date(0, 0))
    const regex = new RegExp(`^${commentPattern}$`)
    expect(commentId).toMatch(regex)
  })

  test("generates unique comment IDs", () => {
    const commentId1 = generateCommentId("parent1")
    const commentId2 = generateCommentId("parent2")
    expect(commentId1).not.toBe(commentId2)
  })
})

describe("Test validations", () => {
  const badEmail: Email = "not-an-email"
  const goodEmail: Email = "commenter@example.com"

  const badEmailValidation = validateEmail(badEmail)
  const goodEmailValidation = validateEmail(goodEmail)

  test("bad email should fail", () => {
    expect(badEmailValidation).toMatchObject({ isValid: false })
  })

  test("good email should pass", () => {
    expect(goodEmailValidation).toMatchObject({ isValid: true })
  })

  test.each([
    ".alice@example.com",
    "alice.@example.com",
    "ali..ce@example.com",
    "alice@example..com",
    "alice@-example.com",
    "alice@example-.com",
  ])("rejects malformed mailbox structure: %s", email => {
    expect(validateEmail(email)).toEqual({
      isValid: false,
      reason: `'${email}' is not a valid email address.`,
    })
  })

  test.each([
    "alice@example.com",
    "first.last+moderation@sub.example.com",
    "alice@my-example.com",
  ])("accepts a valid mailbox: %s", email => {
    expect(validateEmail(email)).toEqual({ isValid: true })
  })

  test("preserves the required-email message", () => {
    expect(validateEmail("")).toEqual({
      isValid: false,
      reason: "Email is required.",
    })
  })

  test.each(["Display Name <alice@example.com>", "álîce@example.com"])(
    "preserves the plain-address and ASCII-local-part restrictions: %s",
    email => {
      expect(validateEmail(email)).toEqual({
        isValid: false,
        reason: `'${email}' is not a valid email address.`,
      })
    }
  )
})

describe("isAllowedReferer", () => {
  const normalAllowedOrigins = ["example.com", "example.com/*"]

  test.each([
    "https://example.com",
    "https://example.com/about/index.html",
    "https://www.example.com/blog",
  ])("%s should be allowed", (url: string) => {
    expect(isAllowedReferer(url, normalAllowedOrigins)).toBe(true)
  })

  test.each([
    "https://example.com/blog/no.html", // not in allowed patterns
    "https://other-example.com/about", // not in allowed patterns
    "https://yet-another-example.com", // completely different domain
  ])("%s should not be allowed", (url: string) => {
    expect(isAllowedReferer(url, normalAllowedOrigins)).toBe(false)
  })
})

describe("isAllowedReferer with advanced patterns", () => {
  const allowedOriginArray = [
    "*.example.com", // any subdomain of example.com
    "example.com/*/**/blog", // any path segment followed by /blog
    "example-*.com", // any domain that starts with 'example-' and ends with '.com'
    "example.com/about(/foo)?", // optional path segment after /about
  ]

  test.each([
    "https://example-123.com",
    "https://example.com/about",
    "https://example.com/about/foo",
    "https://example.com/foo/bar/baz/blog/",
    "https://example.com/foo/blog",
    "https://sub.example.com",
  ])("%s should be allowed", (url: string) => {
    expect(isAllowedReferer(url, allowedOriginArray)).toBe(true)
  })

  test.each([
    "https://example.com", // no subdomain or path
    "https://example.com/blog", // missing path segment before /blog
    "https://example123.com", // does not start with 'example-'
    "https://example.com/about/foo/bar", // extra path segment after /about/foo
    "https://other-example.com", // not in allowed patterns
  ])("%s should not be allowed", (url: string) => {
    expect(isAllowedReferer(url, allowedOriginArray)).toBe(false)
  })

  // normalization now allows these variants to match
  test.each([
    "https://example.com", // protocol is stripped by normalization
    "http://example.com", // protocol is stripped by normalization
    "www.example.com", // 'www' is always stripped
    "example.com/", // trailing slash is stripped by normalization
    "example.com/index.html", // directory index is stripped by normalization
    "example.com?foo=bar", // query parameters are stripped by normalization
    "example.com#foo", // hash is stripped by normalization
  ])("allowed origin %s should match after normalization", (url: string) => {
    expect(isAllowedReferer(url, [url])).toBe(true)
  })
})

describe("parseQuery()", () => {
  it("should parse correctly", () => {
    const query = "key1=value1&key2=value2"
    const expected = { key1: "value1", key2: "value2" }
    expect(parseQuery(query)).toEqual(expected)
  })

  it("should decode URI components", () => {
    const query = "key1=value%20with%20spaces&key2=value%2Bwith%2Bpluses"
    const expected = { key1: "value with spaces", key2: "value+with+pluses" }
    expect(parseQuery(query)).toEqual(expected)
  })

  it("should handle empty strings", () => {
    const query = ""
    const expected = {}
    expect(parseQuery(query)).toEqual(expected)
  })

  it("should handle keys without values", () => {
    const query = "key1=&key2"
    const expected = { key1: "", key2: "" }
    expect(parseQuery(query)).toEqual(expected)
  })

  it("should handle values without keys", () => {
    const query = "=value1&=value2"
    const expected = { "": "value2" } // Only the last value will be kept
    expect(parseQuery(query)).toEqual(expected)
  })

  it("should throw an error for malformed URI sequences", () => {
    const query = "key1=%C0%C1"
    expect(() => parseQuery(query)).toThrow()
  })
})

describe("addHeaders", () => {
  it("should add headers to a response without a body", () => {
    const res = {
      statusCode: 200,
    }
    const headers = {
      "Custom-Header": "CustomValue",
    }
    const result = addHeaders(res, headers)
    expect(result).toEqual({
      statusCode: 200,
      headers: {
        "Custom-Header": "CustomValue",
      },
    })
  })

  it("should add headers and stringify a JSON body", () => {
    const res = {
      statusCode: 200,
      body: { key: "value" },
    }
    const headers = {
      "Custom-Header": "CustomValue",
    }
    const result = addHeaders(res, headers)
    expect(result).toEqual({
      statusCode: 200,
      body: JSON.stringify({ key: "value" }),
      headers: {
        "Custom-Header": "CustomValue",
        "Content-Type": "application/json",
      },
    })
  })

  it("should add headers and leave a string body as is", () => {
    const res = {
      statusCode: 200,
      body: "Hello, world!",
    }
    const headers = {
      "Custom-Header": "CustomValue",
    }
    const result = addHeaders(res, headers)
    expect(result).toEqual({
      statusCode: 200,
      body: "Hello, world!",
      headers: {
        "Custom-Header": "CustomValue",
        "Content-Type": "text/plain",
      },
    })
  })
})

describe("backend error utilities", () => {
  test("isApiError should detect API-style error objects", () => {
    expect(isApiError({ statusCode: 400, body: "Bad Request" })).toBe(true)
    expect(isApiError(new Error("boom"))).toBe(false)
    expect(isApiError({ statusCode: 400, body: { nope: true } })).toBe(false)
  })

  test("toApiError should return fallback for unknown errors", () => {
    const fallback = { statusCode: 500, body: "Internal Server Error" }
    expect(toApiError("boom", fallback)).toEqual(fallback)
  })

  test("toApiError should keep API-style errors", () => {
    const apiError = { statusCode: 401, body: "Unauthorized" }
    const fallback = { statusCode: 500, body: "Internal Server Error" }
    expect(toApiError(apiError, fallback)).toEqual(apiError)
  })

  test("toErrorBody should normalize unknown values to strings", () => {
    expect(toErrorBody("boom")).toBe("boom")
    expect(toErrorBody(new Error("nope"))).toBe("nope")
    expect(toErrorBody({ reason: "failure" })).toBe(
      JSON.stringify({ reason: "failure" })
    )
    expect(toErrorBody(undefined)).toBe("undefined")
    expect(toErrorBody(Symbol("boom"))).toBe("Symbol(boom)")
  })
})

describe("Session cookie selection", () => {
  const name = SESSION_COOKIE_NAME

  test.each([
    [undefined, undefined],
    [`${name}_old=old; unrelated=${name}=other`, undefined],
    [`${name}_old=old;${name}=active`, "active"],
    [`${name}=active; ${name}_old=old`, "active"],
    [`${name}=`, null],
    [name, null],
    [`${name}=first; ${name}=second`, null],
    [`${name}=; ${name}=second`, null],
  ])("reads cookie header %s", (header, expected) => {
    const headers: Headers = header === undefined ? {} : { Cookie: header }
    expect(getCookieToken({ headers })).toBe(expected)
    expect(hasTokenCookie({ headers })).toBe(expected !== undefined)
  })

  it("rejects duplicate active cookies across header fields", () => {
    const headers = { Cookie: `${name}=one`, cookie: `${name}=two` }
    expect(getCookieToken({ headers })).toBeNull()
    expect(hasTokenCookie({ headers })).toBe(true)
  })
})

describe("Session claim shape", () => {
  it("accepts a user ID and a numeric expiration", () => {
    expect(isTokenClaim({ user: "member", exp: 9999999999 })).toBe(true)
  })

  test.each([
    null,
    { user: "", exp: 9999999999 },
    { user: ["member"], exp: 9999999999 },
    { user: "member" },
    { user: "member", exp: "9999999999" },
    { user: "member", exp: Infinity },
  ])("rejects an invalid claim %p", claim => {
    expect(isTokenClaim(claim)).toBe(false)
  })
})

// Tests to do:
// decodeAuthHeader
// getAuthCredentials
// getAuthHeaderValue
// getNewTopicInfo
// getNewUserInfo
// getTargetId
// getTokenClaim
// getUpdateTopicInfo
// getUpdatedUserInfo
// getUserId
// getUserIdPassword
// hasBasicScheme
// hasBearerScheme
// isAdminSafeUser
// isError
// isPublicSafeUser
// parseAuthHeader
// toAdminSafeUser
// toPublicSafeUser
// toSafeUser
// toTopic
// toUpdatedUser

describe("optional topic page restrictions", () => {
  const article = "https://www.example.org/blog/first/index.html?draft=1"
  test("omission needs no page evidence", () => {
    expect(isTopicPageAllowed(undefined, undefined)).toBe(true)
  })
  test.each([
    "",
    "  ",
    ",",
    "example.org/blog/**,",
    "example.org/blog/**,bad host",
    "example.org/blog/**,example.org/[",
    "!other.example.org/**",
  ])("rejects invalid list %s", list => {
    expect(isTopicPageAllowed(article, list)).toBe(false)
  })
  test("uses the existing page normalization only for a supplied list", () => {
    const pages = "example.org/news/**, example.org/blog/first"
    expect(isTopicPageAllowed(article, pages)).toBe(true)
    expect(isTopicPageAllowed("https://example.org/about", pages)).toBe(false)
    expect(isTopicPageAllowed(undefined, pages)).toBe(false)
  })
  test("an origin alone can satisfy a host rule but never a path glob", () => {
    const origin = "https://example.org/"
    expect(isTopicPageAllowed(origin, "example.org")).toBe(true)
    expect(isTopicPageAllowed(origin, "example.org/**")).toBe(false)
    expect(isTopicPageAllowed(origin, "example.org/blog/**")).toBe(false)
    expect(isTopicPageAllowed(article, "example.org/blog/**")).toBe(true)
  })
})

describe("bounded trusted origins", () => {
  const wildcard = "https://*.preview.example.org"
  const first = "https://a.preview.example.org"
  test.each([
    first,
    "https://review-42.preview.example.org",
    "https://xn--bcher-kva.preview.example.org",
  ])("permits one label %s", origin => {
    expect(matchesTrustedOrigin(origin, [wildcard])).toBe(true)
  })
  test.each([
    "http://localhost:5000",
    "http://127.0.0.1",
    "http://[::1]:8080",
    "https://example.org.",
    "https://review.netlify.app",
  ])("preserves exact %s", origin => {
    expect(matchesTrustedOrigin(origin, [origin])).toBe(true)
    expect(matchesTrustedOrigin(origin, ["*"])).toBe(false)
  })
  test.each([
    "https://preview.example.org",
    "https://x.y.preview.example.org",
    first + ".evil.test",
    first + ".",
    first + ":8443",
    "http://a.preview.example.org",
    "https://xpreview.example.org",
  ])("rejects out-of-bound %s", origin => {
    expect(matchesTrustedOrigin(origin, [wildcard])).toBe(false)
  })
  test.each([
    "null",
    first + "/",
    first + "?a",
    first + "#f",
    first + ":443",
    first + ":0443",
    first + ":0",
    first + "@evil.org",
    first + ", " + first,
    first + " ",
    "https://%61.preview.example.org",
    "https://a..example.org",
    "https://.preview.example.org",
    "https://-a.preview.example.org",
    "https://a_.preview.example.org",
    "https://" + "a".repeat(64) + ".preview.example.org",
    "https://A.preview.example.org",
    "ftp://example.org",
    "https://127.1",
  ])("rejects invalid or ambiguous %s even if configured literally", origin => {
    expect(matchesTrustedOrigin(origin, [origin, wildcard])).toBe(false)
  })
  test.each([
    "netlify.app",
    "mine.netlify.app",
    "github.io",
    "co.uk",
    "test",
    "example.test",
    "localhost",
    "127.0.0.1",
  ])("excludes wildcard parent %s", parent => {
    expect(
      matchesTrustedOrigin("https://a." + parent, ["https://*." + parent])
    ).toBe(false)
  })
  test("requires a nonempty prefix and exact label ending and port", () => {
    const rules = ["https://*--review.preview.example.org:8443"]
    expect(
      matchesTrustedOrigin(
        "https://pr-2--review.preview.example.org:8443",
        rules
      )
    ).toBe(true)
    for (const prefix of ["", "a.b", "a-", "-x"]) {
      expect(
        matchesTrustedOrigin(
          "https://" + prefix + "--review.preview.example.org:8443",
          rules
        )
      ).toBe(false)
    }
    expect(
      matchesTrustedOrigin(
        "https://pr--reviews.preview.example.org:8443",
        rules
      )
    ).toBe(false)
    expect(
      matchesTrustedOrigin("https://pr--review.preview.example.org", rules)
    ).toBe(false)
    expect(
      matchesTrustedOrigin("https://pr--site.netlify.app", [
        "https://*--site.netlify.app",
      ])
    ).toBe(false)
    expect(
      matchesTrustedOrigin(first, [
        "https://**.preview.example.org",
        "https://*.*.example.org",
        wildcard + "/**",
        "trust:" + wildcard,
      ])
    ).toBe(false)
  })
})

test("grants credentials only to explicit matches even in a mixed list", () => {
  const Origin = "https://a.preview.example.org"
  const explicit = "https://*.preview.example.org"
  for (const entries of [
    [explicit, "*"],
    ["*", explicit],
    ["*", Origin],
  ]) {
    expect(
      getAllowOriginHeaders({ headers: { Origin } }, entries)
    ).toMatchObject({
      "Access-Control-Allow-Origin": Origin,
      "Access-Control-Allow-Credentials": "true",
    })
    for (const invalid of ["null", Origin + "/", Origin + ", " + Origin, ""]) {
      expect(
        getAllowOriginHeaders({ headers: { Origin: invalid } }, entries)
      ).not.toHaveProperty("Access-Control-Allow-Origin")
    }
    expect(
      getAllowOriginHeaders(
        {
          headers: { Origin },
          multiValueHeaders: { origin: [Origin, Origin] },
        },
        entries
      )
    ).not.toHaveProperty("Access-Control-Allow-Origin")
  }
})

test.each([
  ["Accept-Encoding", "Accept-Encoding, Origin"],
  ["Accept-Encoding, origin", "Accept-Encoding, origin"],
  ["*", "*"],
])(
  "merges Vary with %s on responses with or without a body",
  (vary, expected) => {
    for (const body of [undefined, "error"]) {
      const response = addHeaders(
        { statusCode: 403, headers: { vArY: vary }, body },
        { Vary: "Origin" }
      )
      expect(response.headers).toMatchObject({ Vary: expected })
      expect(response.headers).not.toHaveProperty("vArY")
    }
  }
)

test("varies cached grants independently of request order", () => {
  const site = "https://blog.example.org"
  const origins = [site, "https://other.example.org", undefined]
  for (const order of [origins, origins.slice().reverse()]) {
    for (const Origin of order) {
      const headers = getAllowOriginHeaders({ headers: { Origin } }, [site])
      expect(headers.Vary).toBe("Origin")
      expect(headers["Access-Control-Allow-Origin"]).toBe(
        Origin === site ? site : undefined
      )
    }
  }
})
