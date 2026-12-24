const parseAddress = value => {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

export const normalizeOrigin = value => {
  const address = value.trim()
  // Check the entered syntax before URL can normalize away a path or credentials.
  if (!/^https:\/\/[^/:@?#\\%\s]+(?::\d+)?\/?$/i.test(address)) return ""
  const url = parseAddress(address)
  // The assistant emits exact origins only. Wildcards require manual review.
  const dnsName =
    /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)*[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.?$/i
  return url && dnsName.test(url.hostname) ? url.origin : ""
}

export const deploymentSettings = (serverAddress, clientAddresses, mode) => {
  const server = normalizeOrigin(serverAddress)
  const origins = server
    ? new Set([server, ...clientAddresses.map(normalizeOrigin).filter(Boolean)])
    : []
  return {
    ALLOW_ORIGIN: Array.from(origins).join(","),
    SIMPLE_COMMENT_API_URL: server ? `${server}/.netlify/functions` : "",
    PARTITIONED_COOKIES: String(mode === "cross-site"),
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

const checkMongoUri = value => {
  const match = /^(mongodb(?:\+srv)?):\/\/([^/?#]+)(?:[/?].*)?$/.exec(value)
  if (!match || /[\s#]/.test(value))
    return "Paste the connection string beginning with mongodb+srv:// or mongodb://."
  if (/<[^>]*>/.test(value))
    return "Replace the placeholders in the connection string with your database details."

  // A MongoDB authority may contain a seed list, which a web URL cannot parse.
  const authority = match[2]
  const at = authority.lastIndexOf("@")
  if (at >= 0) {
    const credentials = authority.slice(0, at)
    if (
      credentials.endsWith(":") &&
      /\.mongodb\.net$/i.test(authority) &&
      !/[?&]authMechanism=/i.test(value)
    )
      return "The Atlas password is empty. Choose guided entry to fill it in."
    if (
      !/^[^:@/?#[\]]+(?::[^:@/?#[\]]*)?$/.test(credentials) ||
      /%(?![a-f\d]{2})/i.test(credentials)
    )
      return "Use your database username and encode special characters in the credentials."
  }
  const hosts = authority.slice(at + 1).split(",")
  const srv = match[1] === "mongodb+srv"
  if (srv && (hosts.length !== 1 || hosts[0].includes(":")))
    return "An Atlas SRV address uses one hostname without a port."
  const validHost = host => {
    if (!srv && /^%2f.+\.sock$/i.test(host)) return true
    if (!host || /[\\@]/.test(host)) return false
    return Boolean(parseAddress("http://" + host)?.hostname)
  }
  return hosts.every(validHost)
    ? ""
    : "Include a MongoDB hostname and check each host and port in the address."
}

// Only the guided path fills in credentials. Keep the driver's host, path
// and query verbatim, including percent escapes and the order of options.
const atlasTarget = template => {
  const match =
    /^mongodb\+srv:\/\/(?:([^@/?#\s]+)@)?([^/?#\s]+)(\/[^\s#<>\\]*)?$/.exec(
      template
    )
  if (!match || /[\s\0]|%(?![\da-f]{2})/i.test(template)) return ""
  const [, credentials, host, rest = ""] = match
  if (
    host.length > 253 ||
    !/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+mongodb\.net$/i.test(host)
  )
    return ""
  // A copied code sample can include a closing quote or another statement.
  if (/["'\x60]|^\/[^?]*\//.test(rest)) return ""
  if (
    credentials &&
    !/^(?:<(?:db_)?username>|[^:<>\\]+)(?::(?:<(?:db_)?password>|[^:<>\\]*))?$/.test(
      credentials
    )
  )
    return ""
  return host + rest
}

const encodeCredential = value => {
  if (
    !value.trim() ||
    /[\r\n\0]|^<(?:db_)?(?:username|password)>$/i.test(value)
  )
    return ""
  try {
    return encodeURIComponent(value).replace(
      /[!'()*]/g,
      character => "%" + character.charCodeAt(0).toString(16).toUpperCase()
    )
  } catch {
    // A partial Unicode character cannot be represented in a URI.
    return ""
  }
}

export const atlasConnectionString = (template, username, password) => {
  const target = atlasTarget(template)
  const user = encodeCredential(username)
  const secret = encodeCredential(password)
  return target && user && secret
    ? "mongodb+srv://" + user + ":" + secret + "@" + target
    : ""
}

const validators = {
  "atlas-username": value =>
    encodeCredential(value)
      ? ""
      : "Enter the username you created in Database Users.",
  "atlas-password": value =>
    encodeCredential(value)
      ? ""
      : "Enter the original database password you saved in Atlas.",
  "atlas-template": value =>
    atlasTarget(value)
      ? ""
      : "Copy just the mongodb+srv:// address from Atlas → Connect → Drivers. For another format, select the complete connection string option.",
  DATABASE_NAME: value =>
    value &&
    !/[\s./\\$"\0]/.test(value) &&
    new TextEncoder().encode(value).length <= 63
      ? ""
      : "Use a database name of up to 63 bytes without spaces, slashes, dots, dollar signs or double quotes.",
  DB_CONNECTION_STRING: checkMongoUri,
  "server-origin": value =>
    normalizeOrigin(value)
      ? ""
      : "Enter the HTTPS address of your server site without a page path.",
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
      : "Use a password containing standard letters (A-Z, a-z), numbers, spaces or punctuation. It must not be blank.",
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: value =>
    /^[\w.!#$%&'*+/=?^\x60{|}~-]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+$/i.test(
      value
    )
      ? ""
      : "Enter a contact email address, such as owner@example.com.",
}

export const validateSetting = (name, value) => validators[name](value)

const ownerKeys = [
  "SIMPLE_COMMENT_MODERATOR_ID",
  "SIMPLE_COMMENT_MODERATOR_PASSWORD",
  "SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL",
  "JWT_SECRET",
]
const configureKeys = [
  ...ownerKeys,
  "ALLOW_ORIGIN",
  "SIMPLE_COMMENT_API_URL",
  "PARTITIONED_COOKIES",
]
const storeKeys = ["DATABASE_NAME", "DB_CONNECTION_STRING"]

export const isStepReady = (step, settings) => {
  const keys = step === "configure" ? ownerKeys : storeKeys
  return (
    (step !== "configure" || Boolean(settings.ALLOW_ORIGIN)) &&
    keys.every(name => !validateSetting(name, settings[name] ?? ""))
  )
}

// Netlify imports dotenv literals. Keep a value for individual entry when the
// bulk format would change it, for example a quoted password ending in a backslash.
const dotenvValue = value => {
  if (/[\r\n]/.test(value) || value.includes("\0")) return null
  if (value === value.trim() && !value.includes("#") && !/^['"`]/.test(value))
    return value
  if (value.endsWith("\\")) return null
  if (!value.includes("'")) return "'" + value + "'"
  if (!value.includes('"') && !/\\[nr]/.test(value)) return '"' + value + '"'
  return null
}

export const serializeSettings = values => {
  const lines = []
  const omitted = []
  for (const key of [...configureKeys, ...storeKeys]) {
    const literal = dotenvValue(values[key] ?? "")
    if (literal === null) omitted.push(key)
    else lines.push(key + "=" + literal)
  }
  return { text: lines.join("\n"), omitted }
}
