import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { parse } from "dotenv"
import { JSDOM } from "jsdom"
import { MongoClient } from "mongodb"
import {
  atlasConnectionString,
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
  SIMPLE_COMMENT_API_URL: "*/.netlify/functions",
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

test("the automatic API path still requires a valid server site", () => {
  const server = "https://comments.example.org"
  assert.deepEqual(deploymentSettings(server, [], "same-site"), {
    ALLOW_ORIGIN: server,
    SIMPLE_COMMENT_API_URL: "*/.netlify/functions",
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
      SIMPLE_COMMENT_API_URL: "*/.netlify/functions",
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

const atlasTarget =
  "cluster0.example.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0"
const atlasTemplate = "mongodb+srv://<db_username>:<db_password>@" + atlasTarget

test("guided Atlas entry encodes raw credentials once and preserves the exact destination", () => {
  const username = "reader+writer@example"
  const password = " p%40:/?#[]@!$&'()*,;=é "
  const expected =
    "mongodb+srv://reader%2Bwriter%40example:%20p%2540%3A%2F%3F%23%5B%5D%40%21%24%26%27%28%29%2A%2C%3B%3D%C3%A9%20@" +
    atlasTarget
  for (const prefix of [
    "<db_username>:<db_password>@",
    "existing:<password>@",
    "existing:pre%40filled@",
    "user:<db_password>@",
    "",
  ]) {
    const template = "mongodb+srv://" + prefix + atlasTarget
    const uri = atlasConnectionString(template, username, password)
    assert.equal(uri, expected)
    const client = new MongoClient(uri)
    assert.equal(client.options.credentials.username, username)
    assert.equal(client.options.credentials.password, password)
    const settings = { ...freshSettings, DB_CONNECTION_STRING: uri }
    assert.deepEqual(parse(serializeSettings(settings).text), settings)
  }
})

test("invalid or unfinished Atlas inputs never produce a connection string", () => {
  for (const template of [
    "",
    replicaSetUri,
    "https://cluster0.example.mongodb.net/",
    "mongodb+srv://owner:<password>@",
    "mongodb+srv://owner:<password>@cluster.mongodb.net.example.test/",
    "mongodb+srv://cluster.mongodb.net@evil.example.test/",
    "mongodb+srv://user:p@ss@cluster.mongodb.net/",
    "mongodb+srv://cluster.mongodb.net:27017/",
    "mongodb+srv://cluster.mongodb.net/<database>",
    "mongodb+srv://cluster.mongodb.net/?appName=<name>",
    "mongodb+srv://cluster.mongodb.net/?appName=bad%xx",
    atlasTemplate + '";',
    "mongodb+srv://cluster.mongodb.net/extra/path",
    atlasTemplate + "\nUNWANTED=1",
  ]) {
    assert.ok(validateSetting("atlas-template", template))
    assert.equal(atlasConnectionString(template, "owner", "sample"), "")
  }
  for (const bad of ["", "  ", "<db_password>", "line\nbreak", "\ud800"]) {
    assert.equal(atlasConnectionString(atlasTemplate, "owner", bad), "")
    assert.equal(atlasConnectionString(atlasTemplate, bad, "sample"), "")
  }
})

test("the Assistant validates only the selected entry method and protects the nine-setting export", async t => {
  const root = new URL(
    "../src/deployment-pages/installation-assistant/",
    import.meta.url
  )
  const { window } = new JSDOM(
    readFileSync(new URL("index.html", root), "utf8"),
    {
      url: freshSettings.ALLOW_ORIGIN,
    }
  )
  const { document, navigator } = window
  const copied = []
  navigator.clipboard = { writeText: async text => copied.push(text) }
  // Use one DOM realm for the real module and its events.
  const globals = {
    window,
    document,
    navigator,
    location: window.location,
    Event: window.Event,
    CustomEvent: window.CustomEvent,
  }
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous)
      else delete globalThis[key]
    })
  }
  t.after(() => window.close())
  await import(new URL("assistant.js", root))
  const get = id => document.getElementById(id)
  const edit = (id, value) => {
    get(id).value = value
    get(id).dispatchEvent(new window.Event("input", { bubbles: true }))
  }
  edit("owner-password", freshSettings.SIMPLE_COMMENT_MODERATOR_PASSWORD)
  edit("owner-email", freshSettings.SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL)
  edit("service-origin", freshSettings.ALLOW_ORIGIN)
  get("continue-to-store").click()
  assert.equal(get("store").hidden, false)
  assert.equal(get("atlas-username").value, "simple-comment-user")
  assert.equal(get("atlas-password").type, "password")
  assert.equal(get("atlas-template").type, "password")
  assert.equal(get("database-name").value, "simple-comment-db")
  edit("atlas-template", atlasTemplate)
  get("copy-settings").click()
  assert.equal(document.activeElement, get("atlas-password"))
  assert.equal(copied.length, 0)
  edit("atlas-password", "fixture@100%")
  edit("database-name", "my-community")
  get("continue-to-connect").click()
  assert.equal(get("connect").hidden, false)
  assert.equal(
    parse(get("preview-values").textContent).SIMPLE_COMMENT_API_URL,
    "*/.netlify/functions"
  )
  const embed = get("embed-code").textContent
  assert.ok(
    embed.includes(freshSettings.ALLOW_ORIGIN + "/js/simple-comment.js")
  )
  assert.ok(
    embed.includes(freshSettings.ALLOW_ORIGIN + "/css/simple-comment-style.css")
  )
  assert.doesNotMatch(
    get("preview-values").textContent,
    /fixture|mongodb|db_password/
  )
  get("copy-settings").click()
  const expected = {
    ...freshSettings,
    JWT_SECRET: get("signing-key").value,
    DATABASE_NAME: "my-community",
    DB_CONNECTION_STRING:
      "mongodb+srv://simple-comment-user:fixture%40100%25@" + atlasTarget,
  }
  assert.deepEqual(parse(copied[0]), expected)
  get("toggle-preview").click()
  assert.equal(get("preview-values").textContent, copied[0])
  document.querySelector('[data-step="store"]').click()
  document.querySelector('[data-toggle="atlas-password"]').click()
  assert.equal(get("atlas-password").type, "text")
  get("complete-mode").click()
  assert.equal(get("atlas-password").type, "password")
  assert.equal(get("toggle-preview").textContent, "Show secrets")
  get("continue-to-connect").click()
  assert.equal(document.activeElement, get("database-uri"))
  edit("database-uri", replicaSetUri)
  assert.doesNotMatch(get("preview-values").textContent, /mongodb/)
  get("copy-settings").click()
  assert.deepEqual(parse(copied[1]), {
    ...expected,
    DB_CONNECTION_STRING: replicaSetUri,
  })
  get("atlas-mode").click()
  edit("atlas-template", "broken")
  get("copy-settings").click()
  assert.equal(copied.length, 2)
  assert.equal(document.activeElement, get("atlas-template"))
  get("complete-mode").click()
  get("copy-settings").click()
  assert.equal(copied[2], copied[1])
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
      "mongodb+srv://owner:@cluster0.example.mongodb.net/",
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
