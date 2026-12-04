test.each([
  [undefined, "SameSite=Strict; HttpOnly"],
  ["false", "SameSite=Strict; HttpOnly"],
  ["true", "SameSite=None; Secure; HttpOnly"],
])("shares issuance and expiry scope with IS_CROSS_SITE=%s", (mode, flags) => {
  const originalEnv = process.env
  process.env = { ...originalEnv }
  if (mode === undefined) delete process.env.IS_CROSS_SITE
  else process.env.IS_CROSS_SITE = mode

  try {
    jest.isolateModules(() => {
      const { SESSION_COOKIE_NAME, issueSessionCookie, expireSessionCookie } =
        jest.requireActual<typeof import("../../lib/session-cookie")>(
          "../../lib/session-cookie"
        )
      expect(SESSION_COOKIE_NAME).toBe("simple_comment_token")
      const scope = `path=/; ${flags}`

      expect(issueSessionCookie("member-jwt")).toBe(
        `simple_comment_token=member-jwt; ${scope}; Max-Age=31536000`
      )
      expect(issueSessionCookie("guest-jwt")).toBe(
        `simple_comment_token=guest-jwt; ${scope}; Max-Age=31536000`
      )
      expect(expireSessionCookie()).toBe(
        `simple_comment_token=logged-out; ${scope}; Expires=Thu, 01 Jan 1970 00:00:00 GMT;`
      )
    })
  } finally {
    process.env = originalEnv
  }
})
