const parseAddress = value => {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

// Netlify inserts "--" between a temporary deploy reference and the site name.
export const trustedProjectSlug = hostname => {
  const match = /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.netlify\.app$/i.exec(
    hostname
  )
  return match && !match[1].includes("--") ? match[1] : null
}

export const productionOrigin = pageUrl => {
  const page = parseAddress(pageUrl)
  return page?.protocol === "https:" &&
    !page.port &&
    trustedProjectSlug(page.hostname)
    ? page.origin
    : ""
}

export const createSigningKey = (source = globalThis.crypto) =>
  Array.from(source.getRandomValues(new Uint8Array(32)), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("")

const validators = {
  ALLOW_ORIGIN: value => {
    const site = parseAddress(value)
    return site?.protocol === "https:" && site.origin === value
      ? ""
      : "Enter the production HTTPS address without a path or trailing slash."
  },
  SIMPLE_COMMENT_API_URL: value => {
    const relative = value.startsWith("/") && !value.startsWith("//")
    const url = parseAddress(value)
    const absolute =
      /^https?:\/\//.test(value) && url && !url.username && !url.password
    return (relative || absolute) &&
      !/[\s\\?#]/.test(value) &&
      !value.endsWith("/")
      ? ""
      : "Use a path starting with / or a full HTTP or HTTPS address, without a trailing slash, query or fragment."
  },
  JWT_SECRET: value =>
    /^[a-f\d]{64}$/i.test(value)
      ? ""
      : "Enter exactly 64 hexadecimal characters (0–9 and A–F), or choose Generate.",
  SIMPLE_COMMENT_MODERATOR_ID: value => {
    if (!/^[a-z0-9_-]{5,36}$/.test(value))
      return "Use 5–36 lowercase letters, numbers, dashes or underscores."
    if (/^guest-[a-z]{2}\d{3}-[a-z0-9]{5}$/.test(value))
      return "This username format is reserved for guests. Choose another username."
    return ""
  },
  SIMPLE_COMMENT_MODERATOR_PASSWORD: value =>
    value.trim() && /^[\x20-\x7e]+$/.test(value)
      ? ""
      : "Use a nonblank password with printable ASCII characters so you can sign in to the demo.",
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: value =>
    /^[\w.!#$%&'*+/=?^\x60{|}~-]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+$/i.test(
      value
    )
      ? ""
      : "Enter a contact email address, such as owner@example.com.",
}

export const validateSetting = (name, value) => validators[name](value)
