import type { ExampleEnvEntry } from "./env-utils"
import { getDeterministicSecretValue, isSensitiveEnvKey } from "./env-utils"

const bootstrapWithEntries = (
  entries: ExampleEnvEntry[],
  initialEnv: NodeJS.ProcessEnv = {}
) => {
  const previousEnv = { ...process.env }
  let bootstrappedEnv: NodeJS.ProcessEnv = {}

  process.env = { ...previousEnv, ...initialEnv }
  jest.resetModules()

  jest.doMock("./env-utils", () => ({
    getDeterministicSecretValue,
    isSensitiveEnvKey,
    parseExampleEnvText: () => entries,
    readExampleEnvText: () => "unused",
  }))

  try {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require("./setup-env")
      bootstrappedEnv = entries.reduce<NodeJS.ProcessEnv>((env, { key }) => {
        env[key] = process.env[key]
        return env
      }, {})
    })

    return bootstrappedEnv
  } finally {
    jest.dontMock("./env-utils")
    jest.resetModules()
    process.env = previousEnv
  }
}

describe("backend setup env bootstrap contract", () => {
  test("injects missing non-sensitive keys from example env entries", () => {
    expect(
      bootstrapWithEntries([
        { key: "SC_PUBLIC_VALUE", value: "public-default" },
      ])
    ).toEqual({
      SC_PUBLIC_VALUE: "public-default",
    })
  })

  test("injects deterministic non-default values for unset sensitive keys", () => {
    expect(
      bootstrapWithEntries([{ key: "SC_TEST_SECRET", value: "secret-default" }])
    ).toEqual({
      SC_TEST_SECRET: getDeterministicSecretValue("SC_TEST_SECRET"),
    })
  })

  test("replaces sensitive defaults when process.env still matches example env", () => {
    expect(
      bootstrapWithEntries(
        [{ key: "SC_TEST_PASSWORD", value: "password-default" }],
        { SC_TEST_PASSWORD: "password-default" }
      )
    ).toEqual({
      SC_TEST_PASSWORD: getDeterministicSecretValue("SC_TEST_PASSWORD"),
    })
  })

  test("does not overwrite pre-set non-default values", () => {
    expect(
      bootstrapWithEntries(
        [
          { key: "SC_PUBLIC_VALUE", value: "public-default" },
          { key: "SC_TEST_SECRET", value: "secret-default" },
        ],
        {
          SC_PUBLIC_VALUE: "already-custom",
          SC_TEST_SECRET: "already-secret",
        }
      )
    ).toEqual({
      SC_PUBLIC_VALUE: "already-custom",
      SC_TEST_SECRET: "already-secret",
    })
  })

  test("uses the shared sensitive-key classifier during bootstrap", () => {
    expect(
      bootstrapWithEntries([
        { key: "SC_BOOTSTRAP_SECRET", value: "secret-default" },
        { key: "SC_BOOTSTRAP_PUBLIC_VALUE", value: "public-default" },
      ])
    ).toEqual({
      SC_BOOTSTRAP_SECRET: getDeterministicSecretValue("SC_BOOTSTRAP_SECRET"),
      SC_BOOTSTRAP_PUBLIC_VALUE: "public-default",
    })
  })
})

describe("origin environment contract", () => {
  test("preserves an explicitly empty origin instead of applying example.env", () => {
    const env = bootstrapWithEntries(
      [{ key: "ALLOW_ORIGIN", value: "https://example.com" }],
      { ALLOW_ORIGIN: "" }
    )
    expect(env.ALLOW_ORIGIN).toBe("")
  })

  test("distinguishes omitted and empty settings", () => {
    const { getBackendEnv } =
      jest.requireActual<typeof import("../../lib/env")>("../../lib/env")
    const env: NodeJS.ProcessEnv = { ...process.env, ALLOW_ORIGIN: "" }
    delete env.TOPIC_CREATION_ALLOWED_PAGES
    expect(getBackendEnv(env)).toMatchObject({
      allowOrigin: "",
      topicCreationAllowedPages: undefined,
    })
    expect(
      getBackendEnv({ ...env, TOPIC_CREATION_ALLOWED_PAGES: "" })
        .topicCreationAllowedPages
    ).toBe("")
    expect(() => getBackendEnv({ ...env, ALLOW_ORIGIN: undefined })).toThrow(
      "ALLOW_ORIGIN"
    )
  })
})

test("a defined empty origin list grants no configured clients", () => {
  const previous = process.env
  try {
    process.env = { ...previous, ALLOW_ORIGIN: "" }
    jest.isolateModules(() => {
      const { getAllowedOrigins } = jest.requireActual<
        typeof import("../../lib/backend-utilities")
      >("../../lib/backend-utilities")
      expect(getAllowedOrigins()).toEqual([])
    })
  } finally {
    process.env = previous
  }
})
