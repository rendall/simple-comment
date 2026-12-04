import { getBackendEnv } from "../../lib/env"

const httpsUrl = "https://comments.example.test/.netlify/functions/auth"
const loopbackUrl = "http://localhost:8888/.netlify/functions/auth"
const ordinaryCookie = "simple_comment_token"
const partitionedCookie = "__Host-simple_comment_partitioned_token"

test.each([
  [undefined, loopbackUrl, ordinaryCookie, "SameSite=Strict; HttpOnly"],
  [undefined, httpsUrl, ordinaryCookie, "SameSite=Strict; Secure; HttpOnly"],
  ["false", httpsUrl, ordinaryCookie, "SameSite=Strict; Secure; HttpOnly"],
  [
    "true",
    httpsUrl,
    partitionedCookie,
    "SameSite=None; Secure; Partitioned; HttpOnly",
  ],
])(
  "shares issuance and expiry scope with PARTITIONED_COOKIES=%s at %s",
  (mode, rawUrl, name, flags) => {
    const originalEnv = process.env
    process.env = { ...originalEnv }
    if (mode === undefined) delete process.env.PARTITIONED_COOKIES
    else process.env.PARTITIONED_COOKIES = mode

    try {
      jest.isolateModules(() => {
        const { SESSION_COOKIE_NAME, issueSessionCookie, expireSessionCookie } =
          jest.requireActual<typeof import("../../lib/session-cookie")>(
            "../../lib/session-cookie"
          )
        expect(SESSION_COOKIE_NAME).toBe(name)
        const scope = `path=/; ${flags}`

        expect(issueSessionCookie("member-jwt", rawUrl)).toBe(
          `${name}=member-jwt; ${scope}; Max-Age=31536000`
        )
        expect(issueSessionCookie("guest-jwt", rawUrl)).toBe(
          `${name}=guest-jwt; ${scope}; Max-Age=31536000`
        )
        expect(expireSessionCookie(rawUrl)).toBe(
          `${name}=logged-out; ${scope}; Expires=Thu, 01 Jan 1970 00:00:00 GMT;`
        )
      })
    } finally {
      process.env = originalEnv
    }
  }
)

test.each(["", "TRUE", "none"])(
  "rejects invalid PARTITIONED_COOKIES=%s",
  value => {
    expect(() =>
      getBackendEnv({ ...process.env, PARTITIONED_COOKIES: value })
    ).toThrow("PARTITIONED_COOKIES must be true or false")
  }
)
