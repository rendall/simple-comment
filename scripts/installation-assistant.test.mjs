import assert from "node:assert/strict"
import test from "node:test"
import { parse } from "dotenv"
import { MongoClient } from "mongodb"
import {
  createSigningKey,
  deploymentSettings,
  isStepReady,
  normalizeOrigin,
  productionOrigin,
  serializeSettings,
  validateSetting,
} from "../src/deployment-pages/installation-assistant/settings.js"
import {
  classifySite,
  recommendSession,
} from "../src/deployment-pages/installation-assistant/site-classification.js"

const mixedCaseKey = "aB09".repeat(16)
const replicaSetUri =
  "mongodb://owner:p%40ss%3Aword@db-a.example.test:27017,db-b.example.test:27018/comments?replicaSet=rs0&authSource=admin"
const freshSettings = {
  SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
  SIMPLE_COMMENT_MODERATOR_PASSWORD: " a synthetic owner password ",
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner+review@example.test",
  JWT_SECRET: mixedCaseKey,
  ALLOW_ORIGIN: "https://my-comments.example.test",
  SIMPLE_COMMENT_API_URL: "https://my-comments.example.test/.netlify/functions",
  PARTITIONED_COOKIES: "false",
  DATABASE_NAME: "simple-comment-db",
  DB_CONNECTION_STRING: replicaSetUri,
}

const checkField = (name, { valid, invalid }) => {
  for (const value of valid) {
    assert.equal(
      validateSetting(name, value),
      "",
      `expected a valid ${name} fixture: ${JSON.stringify(value)}`
    )
  }
  for (const value of invalid) {
    assert.match(
      validateSetting(name, value),
      /\S/,
      `expected an invalid ${name} fixture: ${JSON.stringify(value)}`
    )
  }
}

test("owner ID accepts both length boundaries and excludes reserved guest IDs", () => {
  checkField("SIMPLE_COMMENT_MODERATOR_ID", {
    valid: ["a_b-9", "a".repeat(36), "site-owner"],
    invalid: [
      "",
      "abcd",
      "a".repeat(37),
      "Owner",
      "owner name",
      "guest-ab123-x4y7z",
    ],
  })
})

test("owner setup accepts a printable password and a single contact email", () => {
  checkField("SIMPLE_COMMENT_MODERATOR_PASSWORD", {
    valid: [freshSettings.SIMPLE_COMMENT_MODERATOR_PASSWORD, " .#$= "],
    invalid: ["", "   ", "line\nbreak", "a\u007fb"],
  })
  checkField("SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL", {
    valid: [freshSettings.SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL],
    invalid: ["", "owner", "first@example.test,second@example.test"],
  })
})

test("generated keys encode all 32 random bytes, including leading zeroes", () => {
  const key = createSigningKey({
    getRandomValues(bytes) {
      assert.ok(bytes instanceof Uint8Array)
      assert.equal(bytes.length, 32)
      for (let i = 0; i < bytes.length; i++) bytes[i] = i
      return bytes
    },
  })
  assert.equal(
    key,
    "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f"
  )
  assert.match(createSigningKey(), /^[0-9a-f]{64}$/i)
})

test("a manual fresh-install signing key accepts exactly 64 hexadecimal characters", () => {
  checkField("JWT_SECRET", {
    valid: [mixedCaseKey, "0".repeat(64)],
    invalid: ["", "f".repeat(63), "f".repeat(65), "g" + "0".repeat(63)],
  })
})

test("only a known production page supplies a default service origin", () => {
  assert.equal(
    productionOrigin("https://my-comments.netlify.app/setup/"),
    "https://my-comments.netlify.app"
  )
  for (const page of [
    "http://localhost:8000/",
    "http://127.0.0.1:8000/",
    "https://deploy-preview-123--my-comments.netlify.app/",
    "https://feature-docs--my-comments.netlify.app/",
    "https://abc123--my-comments.netlify.app/",
    "https://my-comments.netlify.app.example.test/",
    "https://my-comments.example.test/",
  ]) {
    assert.equal(productionOrigin(page), "", page)
  }
})

test("the server address must be an HTTPS origin", () => {
  checkField("server-origin", {
    valid: [freshSettings.ALLOW_ORIGIN],
    invalid: [
      "",
      "http://my-comments.example.test",
      "https://my-comments.example.test/path",
      "https://user@my-comments.example.test",
    ],
  })
})

test("HTTPS origins normalize without introducing a path or origin pattern", () => {
  assert.equal(
    normalizeOrigin(" HTTPS://BÜCHER.Example:443/ "),
    "https://xn--bcher-kva.example"
  )
  assert.equal(
    normalizeOrigin("https://example.com:8443/"),
    "https://example.com:8443"
  )
  assert.equal(
    normalizeOrigin("https://127.0.0.1:8443/"),
    "https://127.0.0.1:8443"
  )
  for (const address of [
    "example.com",
    "http://example.com",
    "https://example.com/path/..",
    "https://example.com/%2e",
    "https://example.com?",
    "https://example.com#",
    "https://@example.com",
    "https://name:password@example.com",
    "https://example.com:65536",
    "https://example.com:bad-port",
    "https://a.com,b.com",
    "https://a.com%2cb.com",
    "https://*.example.com",
    "https://{a,b}.example.com",
    "https://[a].example.com",
    "https://ex\nample.com",
    String.raw`https://example.com\path`,
  ])
    assert.equal(normalizeOrigin(address), "", address)
})

test("an installer without client sites still gets the canonical absolute API URL", () => {
  const server = "https://comments.example.org"
  assert.deepEqual(deploymentSettings(server, [], "same-site"), {
    ALLOW_ORIGIN: server,
    SIMPLE_COMMENT_API_URL: server + "/.netlify/functions",
    PARTITIONED_COOKIES: "false",
  })
  const incomplete = deploymentSettings(
    "",
    ["https://client.example.org"],
    "cross-site"
  )
  assert.equal(incomplete.ALLOW_ORIGIN, "")
  assert.equal(incomplete.SIMPLE_COMMENT_API_URL, "")
  assert.equal(
    isStepReady("configure", { ...freshSettings, ...incomplete }),
    false
  )
})

test("the nine-setting export preserves exact origins and the selected mode", () => {
  const server = "https://comments.example.org:8443"
  const clients = [
    "",
    " https://Blog.Example.org:443/ ",
    "https://blog.example.org",
    "https://comments.example.org:8443/",
    "https://independent.example.net",
    "  ",
  ]
  for (const [mode, partitioned] of [
    ["same-site", "false"],
    ["cross-site", "true"],
  ]) {
    const derived = deploymentSettings(server, clients, mode)
    const values = { ...freshSettings, ...derived }
    const serialized = serializeSettings(values)
    assert.deepEqual(serialized.omitted, [])
    assert.equal(serialized.text.split("\n").length, 9)
    assert.deepEqual(parse(serialized.text), {
      ...freshSettings,
      ALLOW_ORIGIN: [
        server,
        "https://blog.example.org",
        "https://independent.example.net",
      ].join(","),
      SIMPLE_COMMENT_API_URL: server + "/.netlify/functions",
      PARTITIONED_COOKIES: partitioned,
    })
  }
})

test("the pinned suffix list distinguishes schemeful sites and exact origins", () => {
  const cases = [
    ["https://site.example.test", "https://site.example.test", "same-origin"],
    ["https://comments.example.com", "https://www.example.com", "same-site"],
    ["https://example.com", "https://example.com:8443", "same-site"],
    [
      "https://comments.example.co.uk",
      "https://www.example.co.uk",
      "same-site",
    ],
    ["https://comments.netlify.app", "https://other.netlify.app", "cross-site"],
    ["https://comments.github.io", "https://other.github.io", "cross-site"],
    ["https://example.com", "https://publisher.example.test", "unknown"],
    ["https://example.com", "https://netlify.app", "unknown"],
  ]
  for (const [server, client, expected] of cases)
    assert.equal(
      classifySite(server, client),
      expected,
      `${server} and ${client}`
    )
})

test("session recommendations prioritize a confirmed cross-site client", () => {
  const server = "https://comments.example.com"
  const same = "https://www.example.com"
  const cross = "https://publisher.github.io"
  const unknown = "https://publisher.example.test"
  const cases = [
    [[], "same-site"],
    [[server, same], "same-site"],
    [[unknown], null],
    [[same, unknown], null],
    [[cross, unknown], "cross-site"],
    [[same, cross, unknown], "cross-site"],
    [[unknown, same, cross], "cross-site"],
  ]
  for (const [clients, expected] of cases)
    assert.equal(
      recommendSession(server, clients),
      expected,
      clients.join(", ")
    )
})

test("database names fit the 63-byte bound and supported character set", () => {
  checkField("DATABASE_NAME", {
    valid: ["simple-comment-db", "a".repeat(63), "é".repeat(31) + "a"],
    invalid: [
      "",
      "a".repeat(64),
      "é".repeat(32),
      "two words",
      "a.b",
      "a/b",
      "a$b",
      'a"b',
      "a\\b",
    ],
  })
})

test("offline URI validation accepts replica sets and Atlas strings recognized by the installed driver", () => {
  const accepted = [
    replicaSetUri,
    "mongodb+srv://owner:p%40ss%2Fword@cluster.example.test/?retryWrites=true&w=majority",
    "mongodb://[2001:db8::1]:27017,[2001:db8::2]:27017/?replicaSet=rs0",
    "mongodb://localhost:27017/",
  ]
  for (const uri of accepted) {
    // Constructor parsing is local. No DNS, sockets, or MongoDB instance are needed.
    assert.doesNotThrow(() => new MongoClient(uri))
  }
  checkField("DB_CONNECTION_STRING", {
    valid: accepted,
    invalid: [
      "",
      "https://cluster.example.test",
      "mongodb://",
      "mongodb+srv://owner:<db_password>@cluster.example.test/",
    ],
  })
})

test("readiness follows the edited step and leaves other fields and the signing key intact", () => {
  const settings = { ...freshSettings, JWT_SECRET: createSigningKey() }
  const key = settings.JWT_SECRET
  assert.ok(isStepReady("configure", settings))
  assert.ok(isStepReady("store", settings))

  settings.DB_CONNECTION_STRING = ""
  assert.ok(isStepReady("configure", settings))
  assert.equal(isStepReady("store", settings), false)

  settings.DB_CONNECTION_STRING = replicaSetUri
  settings.SIMPLE_COMMENT_MODERATOR_ID = "bad"
  assert.equal(isStepReady("configure", settings), false)
  assert.ok(isStepReady("store", settings))
  assert.equal(settings.JWT_SECRET, key)
})

test("the Connect export imports all nine settings", () => {
  const { text, omitted } = serializeSettings(freshSettings)
  assert.deepEqual(omitted, [])
  assert.deepEqual(parse(text), freshSettings)
  assert.equal(text.split("\n").length, 9)
})

test("bulk-import literals preserve punctuation, significant spaces and encoded credentials", () => {
  // Retained examples of the dotenv literals accepted by Netlify's import format.
  const literals = [
    { value: " p=a$$#fragment ", literal: "' p=a$$#fragment '" },
    { value: "'starts with a quote", literal: '"\'starts with a quote"' },
    { value: '"starts with a quote', literal: `'"starts with a quote'` },
    { value: " owner's #password ", literal: '" owner\'s #password "' },
    { value: String.raw`a\n\t\cost=$5`, literal: String.raw`a\n\t\cost=$5` },
    { value: "in\"ner'quotes", literal: "in\"ner'quotes" },
  ]
  for (const { value, literal } of literals) {
    const expected = {
      ...freshSettings,
      SIMPLE_COMMENT_MODERATOR_PASSWORD: value,
    }
    const { text, omitted } = serializeSettings(expected)
    assert.equal(
      parse("SIMPLE_COMMENT_MODERATOR_PASSWORD=" + literal)
        .SIMPLE_COMMENT_MODERATOR_PASSWORD,
      value
    )
    assert.deepEqual(omitted, [])
    assert.deepEqual(parse(text), expected)
  }
})

test("an individual-entry exception names the omitted setting without corrupting the remaining values", () => {
  const password = "both'\" and ` # end\\"
  const { text, omitted } = serializeSettings({
    ...freshSettings,
    SIMPLE_COMMENT_MODERATOR_PASSWORD: password,
  })
  const remaining = { ...freshSettings }
  delete remaining.SIMPLE_COMMENT_MODERATOR_PASSWORD
  assert.equal(
    validateSetting("SIMPLE_COMMENT_MODERATOR_PASSWORD", password),
    ""
  )
  assert.deepEqual(omitted, ["SIMPLE_COMMENT_MODERATOR_PASSWORD"])
  assert.deepEqual(parse(text), remaining)
  assert.doesNotMatch(text, /^SIMPLE_COMMENT_MODERATOR_PASSWORD=/m)
  assert.ok(!text.includes(password))
})
