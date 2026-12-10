import assert from "node:assert/strict"
import test from "node:test"
import { parse } from "dotenv"
import { MongoClient } from "mongodb"
import {
  createSigningKey,
  isStepReady,
  productionOrigin,
  serializeSettings,
  validateSetting,
} from "../src/deployment-pages/installation-assistant/settings.js"

const mixedCaseKey = "aB09".repeat(16)
const replicaSetUri =
  "mongodb://owner:p%40ss%3Aword@db-a.example.test:27017,db-b.example.test:27018/comments?replicaSet=rs0&authSource=admin"
const freshSettings = {
  SIMPLE_COMMENT_MODERATOR_ID: "site-owner",
  SIMPLE_COMMENT_MODERATOR_PASSWORD: " a synthetic owner password ",
  SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: "owner+review@example.test",
  JWT_SECRET: mixedCaseKey,
  ALLOW_ORIGIN: "https://my-comments.example.test",
  SIMPLE_COMMENT_API_URL: "/.netlify/functions",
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

test("service origin and editable API address follow their separate contracts", () => {
  checkField("ALLOW_ORIGIN", {
    valid: [freshSettings.ALLOW_ORIGIN],
    invalid: [
      "",
      "http://my-comments.example.test",
      "https://my-comments.example.test/path",
      "https://user@my-comments.example.test",
    ],
  })
  checkField("SIMPLE_COMMENT_API_URL", {
    valid: ["/.netlify/functions", "https://service.example.test/api"],
    invalid: [
      "",
      "//service.example.test/api",
      "/api/",
      "/api?version=1",
      "/api#anchor",
    ],
  })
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

test("the Store export imports all eight settings; Configure previews its six core settings", () => {
  const { text, omitted } = serializeSettings(freshSettings)
  assert.deepEqual(omitted, [])
  assert.deepEqual(parse(text), freshSettings)
  assert.equal(text.split("\n").length, 8)
  const { DATABASE_NAME, DB_CONNECTION_STRING, ...core } = freshSettings
  const configure = serializeSettings(freshSettings, "configure")
  assert.deepEqual(parse(configure.text), core)
  assert.deepEqual(configure.omitted, [])
  assert.ok(!configure.text.includes(DATABASE_NAME))
  assert.ok(!configure.text.includes(DB_CONNECTION_STRING))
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
