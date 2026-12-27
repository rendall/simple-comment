import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals"
import type { APIGatewayEvent } from "aws-lambda"
import type { ClientResponse, MailService } from "@sendgrid/mail"
import type { Resend } from "resend"
import { inspect } from "node:util"
import { Collection, MongoClient, ObjectId } from "mongodb"
import type { Db } from "mongodb"
import * as jwt from "jsonwebtoken"
import type { Comment, Discussion, User } from "../../lib/simple-comment-types"
import { Privilege } from "../../lib/simple-comment-types"
import policy from "../../policy.json"

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }

type Handler = (typeof import("../../functions/comment"))["handler"]
type GetNotificationService =
  (typeof import("../../lib/getNotificationService"))["getNotificationService"]
type ConfigurationValidator =
  (typeof import("../../lib/env"))["getNotificationConfiguration"]
type EmailValidator =
  (typeof import("../../lib/shared-utilities"))["validateEmail"]
type ResendSend = Resend["emails"]["send"]
type ResendMail = { emails: Pick<Resend["emails"], "send"> }
type SendResponse = [ClientResponse, object]
const providers = ["sendgrid", "resend"] as const
type Provider = (typeof providers)[number]
const originalEnv = process.env
const actualMongo = jest.requireActual<typeof import("mongodb")>("mongodb")
const connect = MongoClient.connect.bind(MongoClient)
const databaseName = `${global.__MONGO_DB_NAME__}-comment-wiring`
const origin = "https://notifications.example.com"
const apiKey = "SG.synthetic-notification-test-key"
const verifiedSender = "sender@example.com"
const resendApiKey = "re_synthetic_endpoint_key"
const resendSender = "Simple Comment <resend-sender@example.com>"
const recipient = "moderator@example.com"
const jwtSecret = "synthetic-comment-endpoint-jwt-secret"
const author: User = {
  id: "endpoint-notification-author",
  name: "Endpoint Author",
  email: "author@example.com",
  isAdmin: false,
}
const topic: Discussion = {
  id: "endpoint-notification-topic",
  discussionId: "endpoint-notification-topic",
  title: "Endpoint notification wiring",
  isLocked: false,
  dateCreated: new Date("2026-01-01T00:00:00Z"),
}
const commentText = "A comment submitted through the real endpoint"
const accepted: SendResponse = [
  { statusCode: 202, body: {}, headers: undefined },
  {},
]
const resendAccepted = {
  data: { id: "synthetic-resend-email-id" },
  error: null,
  headers: null,
} satisfies Awaited<ReturnType<ResendSend>>
const tokenFor = (userId: string) =>
  jwt.sign({ user: userId }, jwtSecret, { expiresIn: "1h" })

const eventFor = (
  overrides: Partial<APIGatewayEvent> = {}
): APIGatewayEvent => ({
  resource: "/comment/{id}",
  path: `/.netlify/functions/comment/${topic.id}`,
  httpMethod: "POST",
  headers: { Authorization: `Bearer ${tokenFor(author.id)}`, Origin: origin },
  multiValueHeaders: {},
  queryStringParameters: null,
  multiValueQueryStringParameters: null,
  pathParameters: null,
  stageVariables: null,
  body: commentText,
  isBase64Encoded: false,
  requestContext: {
    accountId: "test",
    apiId: "test",
    authorizer: null,
    protocol: "HTTP/1.1",
    httpMethod: "POST",
    path: "/comment/{id}",
    stage: "test",
    requestId: "notification-test-request",
    requestTimeEpoch: 0,
    resourceId: "test",
    resourcePath: "/comment/{id}",
    identity: {
      accessKey: null,
      accountId: null,
      apiKey: null,
      apiKeyId: null,
      caller: null,
      clientCert: null,
      cognitoAuthenticationProvider: null,
      cognitoAuthenticationType: null,
      cognitoIdentityId: null,
      cognitoIdentityPoolId: null,
      principalOrgId: null,
      sourceIp: "127.0.0.1",
      user: null,
      userAgent: "notification-test",
      userArn: null,
    },
  },
  ...overrides,
})

const deferred = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => {
    resolve = res
  })
  return { promise, resolve }
}

describe("comment endpoint notification wiring", () => {
  let client: MongoClient
  let db: Db
  let endpointClients: MongoClient[]
  let send: jest.MockedFunction<MailService["send"]>
  let setApiKey: jest.MockedFunction<MailService["setApiKey"]>
  let resendSend: jest.MockedFunction<ResendSend>
  let resendConstructor: jest.Mock<
    (...args: ConstructorParameters<typeof Resend>) => ResendMail
  >
  let resolveService: jest.SpiedFunction<GetNotificationService>
  let validateConfiguration: jest.SpiedFunction<ConfigurationValidator>
  let validateEmail: jest.SpiedFunction<EmailValidator>
  let errorLog: jest.SpiedFunction<typeof console.error>

  beforeAll(async () => {
    client = await connect(global.__MONGO_URI__)
    db = client.db(databaseName)
  })

  beforeEach(async () => {
    endpointClients = []
    await db.collection("users").deleteMany({})
    await db.collection("comments").deleteMany({})
    await db.collection<User>("users").insertOne({ ...author })
    await db.collection<Discussion>("comments").insertOne({ ...topic })
    process.env = {
      ...originalEnv,
      NODE_ENV: "production", // Prevent dotenv from loading developer settings.
      DB_CONNECTION_STRING: global.__MONGO_URI__,
      DATABASE_NAME: databaseName,
      JWT_SECRET: jwtSecret,
      ALLOW_ORIGIN: origin,
      SIMPLE_COMMENT_MODERATOR_ID: "endpoint-moderator",
      SIMPLE_COMMENT_MODERATOR_PASSWORD: "synthetic-moderator-password",
      SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL: recipient,
      NOTIFICATION_SERVICE_API_KEY: apiKey,
      SENDGRID_VERIFIED_SENDER: verifiedSender,
    }
    // Isolate provider selection from any developer or CI notification settings.
    ;["SENDGRID_API_KEY", "RESEND_API_KEY", "RESEND_FROM"].forEach(
      key => delete process.env[key]
    )
    send = jest.fn<MailService["send"]>().mockResolvedValue(accepted)
    setApiKey = jest.fn<MailService["setApiKey"]>()
    const mail = { send, setApiKey }
    resendSend = jest.fn<ResendSend>().mockResolvedValue(resendAccepted)
    resendConstructor = jest
      .fn<(...args: ConstructorParameters<typeof Resend>) => ResendMail>()
      .mockReturnValue({ emails: { send: resendSend } })
    jest.resetModules()
    // Only provider SDK boundaries are stubbed. The handler, resolver, DB service,
    // adapters, environment validation, and JWT verification are real.
    jest.doMock("@sendgrid/mail", () => ({
      ...mail,
      MailService: jest.fn(() => mail),
    }))
    jest.doMock("resend", () => ({ Resend: resendConstructor }))
    jest.spyOn(globalThis, "fetch").mockImplementation(() => {
      throw new globalThis.Error("Endpoint tests must not make HTTP requests")
    })
    // Keep one real MongoDB module identity while isolating application modules.
    jest.doMock("mongodb", () => actualMongo)
    jest
      .spyOn(MongoClient, "connect")
      .mockImplementation(async (url, options) => {
        const endpointClient = await connect(url, options)
        endpointClients.push(endpointClient)
        return endpointClient
      })
    errorLog = jest.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(async () => {
    try {
      await Promise.all(endpointClients.map(connection => connection.close()))
    } finally {
      jest.restoreAllMocks()
      jest.dontMock("@sendgrid/mail")
      jest.dontMock("resend")
      jest.dontMock("mongodb")
      jest.resetModules()
      process.env = originalEnv
    }
  })

  afterAll(async () => {
    try {
      await db.dropDatabase()
    } finally {
      await client.close()
    }
  })

  const loadHandler = async (): Promise<Handler> => {
    let handler!: Handler
    await jest.isolateModulesAsync(async () => {
      const environment = await import("../../lib/env")
      const utilities = await import("../../lib/shared-utilities")
      // Observe real validation calls without changing their behavior.
      validateConfiguration = jest.spyOn(
        environment,
        "getNotificationConfiguration"
      )
      validateEmail = jest.spyOn(utilities, "validateEmail")
      const resolver = await import("../../lib/getNotificationService")
      // Observe the real resolver without replacing its behavior.
      resolveService = jest.spyOn(resolver, "getNotificationService")
      handler = (await import("../../functions/comment")).handler
    })
    return handler
  }

  const configureProvider = (provider: Provider) => {
    if (provider === "sendgrid") return send
    delete process.env.NOTIFICATION_SERVICE_API_KEY
    delete process.env.SENDGRID_VERIFIED_SENDER
    process.env.RESEND_API_KEY = resendApiKey
    process.env.RESEND_FROM = resendSender
    return resendSend
  }

  const forbidSendGridSdkLoading = () => {
    // The real SDK constructs a client as soon as its module is evaluated.
    const loadSdk = jest.fn(() => {
      throw new globalThis.Error(
        "SendGrid SDK must not load for this configuration"
      )
    })
    jest.doMock("@sendgrid/mail", loadSdk)
    return loadSdk
  }

  const expectSavedComment = async (
    response: Awaited<ReturnType<Handler>>,
    text = commentText
  ) => {
    expect(response.statusCode).toBe(201)
    const body = JSON.parse(response.body as string) as Comment
    expect(body).toMatchObject({
      text,
      parentId: topic.id,
      userId: author.id,
      user: { id: author.id },
    })
    expect(
      await db.collection("comments").findOne({ id: body.id })
    ).toMatchObject({ text, userId: author.id })
    expect(await db.collection("comments").countDocuments({ text })).toBe(1)
    expect(response.headers).toMatchObject({
      "Access-Control-Allow-Origin": origin,
      "Content-Type": "application/json",
    })
  }

  const existingComment: Comment = {
    id: "existing-endpoint-comment",
    parentId: topic.id,
    userId: author.id,
    text: "An existing comment",
    dateCreated: new Date("2026-01-02T00:00:00Z"),
  }

  it.each([
    { keyName: "SENDGRID_API_KEY", from: verifiedSender },
    { keyName: "NOTIFICATION_SERVICE_API_KEY", from: verifiedSender },
    { keyName: "SENDGRID_API_KEY", from: "Ops <sender@example.com>" },
    {
      keyName: "NOTIFICATION_SERVICE_API_KEY",
      from: "Ops <sender@example.com>",
    },
  ])(
    "sends through SendGrid using $keyName and $from after saving",
    async ({ keyName, from }) => {
      delete process.env.NOTIFICATION_SERVICE_API_KEY
      process.env[keyName] = apiKey
      process.env.SENDGRID_VERIFIED_SENDER = from
      let savedAtSend: Comment | null = null
      send.mockImplementation(async () => {
        savedAtSend = await db
          .collection<Comment>("comments")
          .findOne({ text: commentText })
        return accepted
      })
      const handler = await loadHandler()

      await expectSavedComment(await handler(eventFor()))

      expect(resolveService).toHaveBeenCalledTimes(1)
      expect(savedAtSend).toMatchObject({
        text: commentText,
        userId: author.id,
      })
      expect(setApiKey).toHaveBeenCalledWith(apiKey)
      expect(resendConstructor).not.toHaveBeenCalled()
      expect(resendSend).not.toHaveBeenCalled()
      expect(send).toHaveBeenCalledTimes(1)
      expect(send).toHaveBeenCalledWith({
        to: recipient,
        from,
        subject: "Simple Comment Notification",
        text: expect.stringContaining(
          `New comment posted by ${author.name} (${author.email})`
        ),
      })
      expect(send.mock.calls[0][0]).toHaveProperty(
        "text",
        expect.stringContaining(commentText)
      )
      expect(errorLog).not.toHaveBeenCalled()
    }
  )

  describe("when Resend is configured", () => {
    beforeEach(() => {
      configureProvider("resend")
    })

    it("uses the configured recipients for edits under a manual hold", async () => {
      const secondRecipient = "reviewer@example.com"
      process.env.SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL = `${recipient},${secondRecipient}`
      const reviewer = {
        ...author,
        id: "manual-reviewer",
        privilege: Privilege.Moderator,
      }
      await db.collection<User>("users").insertOne(reviewer)
      const id = "manual-hold-notice"
      await db.collection<Comment>("comments").insertOne({
        id,
        parentId: topic.id,
        userId: author.id,
        text: "Original text",
        dateCreated: new Date(),
      })
      const handler = await loadHandler()
      const path = `/.netlify/functions/comment/${id}`
      const reason = "Private reviewer reason"
      const hold = await handler(
        eventFor({
          path: `${path}/hold`,
          body: reason,
          headers: {
            Origin: origin,
            Authorization: `Bearer ${tokenFor(reviewer.id)}`,
          },
        })
      )
      expect(hold.statusCode).toBe(200)
      expect(resendSend).not.toHaveBeenCalled()

      const text = "Updated plain text"
      const edit = await handler(
        eventFor({ path, httpMethod: "PUT", body: text })
      )
      expect(edit.statusCode).toBe(200)
      expect(
        resendSend.mock.calls.map(([message]) => message.to).sort()
      ).toEqual([recipient, secondRecipient].sort())
      for (const [message] of resendSend.mock.calls) {
        expect(message).toHaveProperty("text", expect.stringContaining(text))
        expect(message).toHaveProperty(
          "text",
          expect.stringContaining(`Held for review: ${reason}`)
        )
      }
    })

    it("sends held submissions to every configured recipient", async () => {
      const secondRecipient = "reviewer@example.com"
      process.env.SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL = `${recipient},${secondRecipient}`
      const handler = await loadHandler()
      const text = "Look up example.org"
      const response = await handler(eventFor({ body: text }))
      expect(response.statusCode).toBe(201)
      const body = JSON.parse(response.body as string) as Comment
      expect(body.isApproved).toBe(false)
      expect(resendSend.mock.calls.map(([message]) => message.to)).toEqual(
        expect.arrayContaining([recipient, secondRecipient])
      )
      expect(resendSend).toHaveBeenCalledTimes(2)
      for (const [message] of resendSend.mock.calls) {
        expect(message).toHaveProperty("text", expect.stringContaining(text))
        expect(message).toHaveProperty(
          "text",
          expect.stringContaining(`Held for review: ${body.heldReason}`)
        )
        expect(message).toHaveProperty(
          "text",
          expect.stringContaining(`Comment ID: ${body.id}`)
        )
      }
    })

    it("saves the comment before sending through Resend", async () => {
      let savedAtSend: Comment | null = null
      resendSend.mockImplementation(async () => {
        savedAtSend = await db
          .collection<Comment>("comments")
          .findOne({ text: commentText })
        return resendAccepted
      })
      const handler = await loadHandler()

      await expectSavedComment(await handler(eventFor()))

      expect(resolveService).toHaveBeenCalledTimes(1)
      expect(savedAtSend).toMatchObject({
        text: commentText,
        userId: author.id,
      })
      expect(resendConstructor).toHaveBeenCalledTimes(1)
      expect(resendConstructor.mock.calls[0][0]).toBe(resendApiKey)
      expect(resendSend).toHaveBeenCalledTimes(1)
      expect(resendSend).toHaveBeenCalledWith({
        to: recipient,
        from: resendSender,
        subject: "Simple Comment Notification",
        text: expect.stringContaining(
          `New comment posted by ${author.name} (${author.email})`
        ),
      })
      expect(resendSend.mock.calls[0][0]).toHaveProperty(
        "text",
        expect.stringContaining(commentText)
      )
      expect(setApiKey).not.toHaveBeenCalled()
      expect(send).not.toHaveBeenCalled()
      expect(errorLog).not.toHaveBeenCalled()
    })

    it("does not load the SendGrid SDK during initialization", async () => {
      const loadSendGridSdk = forbidSendGridSdkLoading()

      await loadHandler()

      expect(loadSendGridSdk).not.toHaveBeenCalled()
    })
  })

  it.each(providers)(
    "sends through %s to every configured moderator",
    async provider => {
      const providerSend = configureProvider(provider)
      const recipients = [recipient, "second@example.com", "third@example.com"]
      process.env.SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL = ` ${recipient}, second@example.com, , third@example.com `
      const handler = await loadHandler()

      await expectSavedComment(await handler(eventFor()))

      expect(providerSend).toHaveBeenCalledTimes(3)
      recipients.forEach(to => {
        expect(providerSend).toHaveBeenCalledWith(
          expect.objectContaining({
            to,
            from: provider === "resend" ? resendSender : verifiedSender,
          })
        )
      })
    }
  )

  describe("when no notification provider is configured", () => {
    beforeEach(() => {
      delete process.env.NOTIFICATION_SERVICE_API_KEY
      delete process.env.SENDGRID_VERIFIED_SENDER
    })

    it("saves the comment with notifications disabled", async () => {
      // The required moderator contact address alone must not enable notifications.
      const handler = await loadHandler()

      await expectSavedComment(await handler(eventFor()))

      expect(resolveService).toHaveBeenCalledTimes(1)
      expect(setApiKey).not.toHaveBeenCalled()
      expect(send).not.toHaveBeenCalled()
      expect(resendConstructor).not.toHaveBeenCalled()
      expect(resendSend).not.toHaveBeenCalled()
      expect(errorLog).not.toHaveBeenCalled()
    })

    it("does not load the SendGrid SDK during initialization", async () => {
      const loadSendGridSdk = forbidSendGridSdkLoading()

      await loadHandler()

      expect(loadSendGridSdk).not.toHaveBeenCalled()
    })
  })

  // Invalid and conflicting settings belong to the build validation suite.
  describe("notification settings already checked by the build", () => {
    it.each(["resend", "sendgrid", "legacy SendGrid", "disabled"])(
      "does not validate notification settings during %s initialization",
      async configuration => {
        if (configuration === "resend") configureProvider("resend")
        if (configuration === "sendgrid") {
          delete process.env.NOTIFICATION_SERVICE_API_KEY
          process.env.SENDGRID_API_KEY = apiKey
        }
        if (configuration === "disabled") {
          delete process.env.NOTIFICATION_SERVICE_API_KEY
          delete process.env.SENDGRID_VERIFIED_SENDER
        }

        await loadHandler()

        // Count assertions avoid dumping process.env in fail-first diagnostics.
        expect(validateConfiguration).toHaveBeenCalledTimes(0)
        expect(validateEmail).toHaveBeenCalledTimes(0)
      }
    )

    it.each(providers)(
      "does not revalidate %s settings during successive warm requests",
      async provider => {
        configureProvider(provider)
        const handler = await loadHandler()
        // Measure warm requests separately from initialization, covered above.
        validateConfiguration.mockClear()
        validateEmail.mockClear()

        await expectSavedComment(await handler(eventFor()))
        const secondText = "Another comment without configuration validation"
        await expectSavedComment(
          await handler(eventFor({ body: secondText })),
          secondText
        )

        expect(validateConfiguration).toHaveBeenCalledTimes(0)
        expect(validateEmail).toHaveBeenCalledTimes(0)
      }
    )
  })

  it.each(providers)(
    "reuses the %s client for successive submissions",
    async provider => {
      const providerSend = configureProvider(provider)
      const handler = await loadHandler()
      await expectSavedComment(await handler(eventFor()))
      const secondText = "Another comment through the same warm handler"

      await expectSavedComment(
        await handler(eventFor({ body: secondText })),
        secondText
      )

      expect(resolveService).toHaveBeenCalledTimes(1)
      expect(setApiKey).toHaveBeenCalledTimes(provider === "sendgrid" ? 1 : 0)
      expect(resendConstructor).toHaveBeenCalledTimes(
        provider === "resend" ? 1 : 0
      )
      expect(providerSend).toHaveBeenCalledTimes(2)
      expect(
        await db.collection("comments").countDocuments({ userId: author.id })
      ).toBe(2)
    }
  )

  it("awaits delivery through the real adapter before completing the endpoint request", async () => {
    const entered = deferred<void>()
    const delivery = deferred<SendResponse>()
    send.mockImplementation(() => {
      entered.resolve()
      return delivery.promise
    })
    const handler = await loadHandler()
    let finished = false
    const request = handler(eventFor()).then(response => {
      finished = true
      return response
    })

    // A missing connection must fail assertions rather than hang this regression test.
    await Promise.race([entered.promise, request.then(() => {})])
    await new Promise<void>(resolve => setImmediate(resolve))
    const finishedBeforeDelivery = finished
    delivery.resolve(accepted)
    const response = await request

    await expectSavedComment(response)
    expect(send).toHaveBeenCalledTimes(1)
    expect(finishedBeforeDelivery).toBe(false)
  })

  it.each(["non-success response", "rejected promise", "synchronous throw"])(
    "preserves the endpoint's 201 response when SendGrid reports a %s",
    async outcome => {
      if (outcome === "non-success response") {
        send.mockResolvedValue([
          {
            statusCode: 503,
            body: { error: "Synthetic provider detail" },
            headers: undefined,
          },
          {},
        ])
      } else if (outcome === "rejected promise") {
        send.mockRejectedValue(
          Object.assign(new globalThis.Error("Synthetic provider detail"), {
            code: 503,
          })
        )
      } else {
        send.mockImplementation(() => {
          throw new TypeError("Synthetic provider detail")
        })
      }
      const handler = await loadHandler()

      await expectSavedComment(await handler(eventFor()))

      expect(send).toHaveBeenCalledTimes(1)
      expect(errorLog).toHaveBeenCalledWith(
        "Comment notification failed",
        expect.objectContaining({ commentId: expect.any(String) })
      )
    }
  )

  it.each(["provider error", "rejected promise", "synchronous throw"])(
    "preserves the saved comment and safe diagnostics after a Resend %s",
    async outcome => {
      configureProvider("resend")
      const privateValues = [
        resendApiKey,
        resendSender,
        recipient,
        "private-provider-trace",
        "private-provider-header",
      ]
      const detail = privateValues.join(" | ")
      const otherLogs = (
        ["warn", "info", "log", "debug", "trace"] as const
      ).map(method => jest.spyOn(console, method).mockImplementation(() => {}))
      if (outcome === "provider error") {
        resendSend.mockResolvedValue({
          data: null,
          error: {
            name: "application_error",
            statusCode: 503,
            message: detail,
          },
          headers: { authorization: detail },
        })
      } else if (outcome === "rejected promise") {
        resendSend.mockRejectedValue(new globalThis.Error(detail))
      } else {
        resendSend.mockImplementation(() => {
          throw new TypeError(detail)
        })
      }
      const handler = await loadHandler()

      const response = await handler(eventFor())

      await expectSavedComment(response)
      expect(resendSend).toHaveBeenCalledTimes(1)
      expect(send).not.toHaveBeenCalled()
      expect(setApiKey).not.toHaveBeenCalled()
      expect(errorLog).toHaveBeenCalledWith("Comment notification failed", {
        commentId: (JSON.parse(response.body as string) as Comment).id,
        statusCode: outcome === "provider error" ? 503 : 502,
      })
      if (outcome === "provider error") {
        expect(errorLog).toHaveBeenCalledWith(
          "Notification provider error",
          expect.objectContaining({
            statusCode: 503,
            body: expect.stringContaining("Check network access"),
          })
        )
      }
      const diagnostics = inspect(
        [errorLog.mock.calls, ...otherLogs.map(spy => spy.mock.calls)],
        { depth: null }
      )
      privateValues.forEach(value => {
        expect(inspect(response)).not.toContain(value)
        expect(diagnostics).not.toContain(value)
      })
      expect(diagnostics).not.toContain(commentText)
    }
  )

  it("completes the saved submission when Resend delivery times out", async () => {
    configureProvider("resend")
    const entered = deferred<void>()
    const delivery = deferred<Awaited<ReturnType<ResendSend>>>()
    resendSend.mockImplementation(() => {
      // Persistence uses real timers; fake only the notification wait that follows.
      jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] })
      entered.resolve()
      return delivery.promise
    })
    const handler = await loadHandler()
    let completed: Awaited<ReturnType<Handler>> | undefined
    const request = handler(eventFor()).then(response => {
      completed = response
      return response
    })

    try {
      await Promise.race([entered.promise, request.then(() => {})])
      const completedBeforeDeadline = completed
      // Exercise timeout handling without sleeping or asserting its duration.
      await jest.runOnlyPendingTimersAsync()
      const completedAtDeadline = completed
      // Also release the SDK promise if a regression removes the deadline.
      delivery.resolve(resendAccepted)
      const response = await request

      expect(resendSend).toHaveBeenCalledTimes(1)
      expect(completedBeforeDeadline).toBeUndefined()
      expect(completedAtDeadline).toBe(response)
    } finally {
      delivery.resolve(resendAccepted)
      jest.useRealTimers()
    }

    const response = await request
    await expectSavedComment(response)
    expect(errorLog).toHaveBeenCalledTimes(1)
    expect(errorLog).toHaveBeenCalledWith("Comment notification failed", {
      commentId: (JSON.parse(response.body as string) as Comment).id,
      statusCode: 504,
    })
    expect(send).not.toHaveBeenCalled()
  })

  it("does not notify Resend when authentication rejects a submission", async () => {
    configureProvider("resend")
    const handler = await loadHandler()

    const response = await handler(eventFor({ headers: { Origin: origin } }))

    expect(response.statusCode).toBe(401)
    expect(resendSend).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
    expect(
      await db.collection("comments").countDocuments({ userId: author.id })
    ).toBe(0)
  })

  it("does not notify Resend when comment insertion fails", async () => {
    configureProvider("resend")
    const handler = await loadHandler()
    jest
      .spyOn(Collection.prototype, "insertOne")
      .mockRejectedValueOnce(
        new globalThis.Error("Synthetic insertion failure")
      )

    const response = await handler(eventFor())

    expect(response.statusCode).toBe(500)
    expect(resendSend).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
    expect(
      await db.collection("comments").countDocuments({ userId: author.id })
    ).toBe(0)
  })

  it.each([
    {
      name: "missing authentication",
      overrides: { headers: { Origin: origin } },
      statusCode: 401,
    },
    { name: "missing body", overrides: { body: null }, statusCode: 400 },
    {
      name: "oversized comment",
      overrides: { body: "x".repeat(policy.maxCommentLengthChars + 1) },
      statusCode: 413,
    },
    {
      name: "unknown author",
      overrides: {
        headers: {
          Origin: origin,
          Authorization: `Bearer ${tokenFor("missing-user")}`,
        },
      },
      statusCode: 401,
    },
    {
      name: "missing parent",
      overrides: { path: "/.netlify/functions/comment/missing-topic" },
      statusCode: 404,
    },
  ])("does not send email after $name", async ({ overrides, statusCode }) => {
    const handler = await loadHandler()

    const response = await handler(eventFor(overrides))

    expect(response.statusCode).toBe(statusCode)
    expect(send).not.toHaveBeenCalled()
    expect(
      await db.collection("comments").countDocuments({ userId: author.id })
    ).toBe(0)
  })

  it.each(providers)(
    "does not notify %s again for a rejected duplicate",
    async provider => {
      const providerSend = configureProvider(provider)
      const handler = await loadHandler()
      await expectSavedComment(await handler(eventFor()))
      providerSend.mockClear()

      const response = await handler(eventFor())

      expect(response.statusCode).toBe(409)
      expect(providerSend).not.toHaveBeenCalled()
      expect(
        await db.collection("comments").countDocuments({ text: commentText })
      ).toBe(1)
    }
  )

  it.each(["unacknowledged", "thrown"])(
    "does not send email when insertion is %s",
    async outcome => {
      const handler = await loadHandler()
      const insert = jest.spyOn(Collection.prototype, "insertOne")
      if (outcome === "unacknowledged")
        insert.mockResolvedValueOnce({
          acknowledged: false,
          insertedId: new ObjectId(),
        })
      else
        insert.mockRejectedValueOnce(
          new globalThis.Error("Synthetic insertion failure")
        )

      const response = await handler(eventFor())

      expect(response.statusCode).toBe(500)
      expect(send).not.toHaveBeenCalled()
      expect(
        await db.collection("comments").countDocuments({ text: commentText })
      ).toBe(0)
    }
  )

  describe("edit notifications", () => {
    const administrator: User = {
      id: "endpoint-editing-administrator",
      name: "Editing Administrator",
      email: "editing-admin@example.com",
      privilege: Privilege.Admin,
    }
    const updatedText = "Edited text\n\n<b>Literal markup</b> & שלום"
    const editEvent = (overrides: Partial<APIGatewayEvent> = {}) =>
      eventFor({
        httpMethod: "PUT",
        path: `/.netlify/functions/comment/${existingComment.id}`,
        body: updatedText,
        ...overrides,
      })
    const expectSavedEdit = async (response: Awaited<ReturnType<Handler>>) => {
      expect(response.statusCode).toBe(200)
      expect(JSON.parse(response.body as string)).toMatchObject({
        id: existingComment.id,
        text: updatedText,
        userId: author.id,
      })
      expect(
        await db
          .collection<Comment>("comments")
          .findOne({ id: existingComment.id })
      ).toMatchObject({
        text: updatedText,
        userId: author.id,
      })
    }

    beforeEach(async () => {
      await db.collection<Comment>("comments").insertOne({ ...existingComment })
      await db
        .collection<User>("users")
        .insertMany([
          { ...administrator },
          { ...author, id: "endpoint-other-editor", name: "Another User" },
        ])
    })

    describe.each(providers)("%s", provider => {
      beforeEach(() => {
        configureProvider(provider)
      })
      const providerSend = () => (provider === "resend" ? resendSend : send)

      it("sends the persisted edit with the author's details", async () => {
        let savedAtSend: Comment | null = null
        const observeSaved = async () => {
          savedAtSend = await db
            .collection<Comment>("comments")
            .findOne({ id: existingComment.id })
        }
        if (provider === "resend") {
          resendSend.mockImplementation(async () => {
            await observeSaved()
            return resendAccepted
          })
        } else {
          send.mockImplementation(async () => {
            await observeSaved()
            return accepted
          })
        }
        const handler = await loadHandler()

        const response = await handler(
          editEvent({
            headers: {
              Origin: origin,
              Authorization: `Bearer ${tokenFor(author.id)}`,
            },
          })
        )

        await expectSavedEdit(response)
        expect(savedAtSend).toMatchObject({
          text: updatedText,
          userId: author.id,
        })
        expect(providerSend()).toHaveBeenCalledTimes(1)
        const message = providerSend().mock.calls[0][0]
        expect(message).toEqual({
          to: recipient,
          from: provider === "resend" ? resendSender : verifiedSender,
          subject: "Simple Comment Notification",
          text: expect.stringContaining(updatedText),
        })
        expect(message).toHaveProperty(
          "text",
          expect.stringMatching(/comment edited/i)
        )
        expect(message).toHaveProperty(
          "text",
          expect.stringContaining(author.name)
        )
        expect(message).toHaveProperty(
          "text",
          expect.stringContaining(author.email)
        )
        expect(message).not.toHaveProperty(
          "text",
          expect.stringContaining(administrator.email)
        )
        expect(provider === "resend" ? send : resendSend).not.toHaveBeenCalled()
        expect(errorLog).not.toHaveBeenCalled()
      })

      it.each([
        "provider error",
        "rejected promise",
        "synchronous throw",
      ] as const)(
        "keeps the saved edit successful and diagnostics private after a %s",
        async outcome => {
          const privateValues = [
            apiKey,
            resendApiKey,
            "synthetic-private-edit-provider-detail",
          ]
          const detail = privateValues.join(" | ")
          const otherLogs = (
            ["warn", "info", "log", "debug", "trace"] as const
          ).map(method =>
            jest.spyOn(console, method).mockImplementation(() => {})
          )
          if (outcome === "provider error") {
            if (provider === "resend") {
              resendSend.mockResolvedValue({
                data: null,
                error: {
                  name: "application_error",
                  statusCode: 503,
                  message: detail,
                },
                headers: null,
              })
            } else {
              send.mockResolvedValue([
                {
                  statusCode: 503,
                  body: { errors: [{ message: detail }] },
                  headers: undefined,
                },
                {},
              ])
            }
          } else if (outcome === "rejected promise") {
            if (provider === "resend")
              resendSend.mockRejectedValue(new globalThis.Error(detail))
            else send.mockRejectedValue(new globalThis.Error(detail))
          } else {
            const fail = () => {
              throw new globalThis.Error(detail)
            }
            if (provider === "resend") resendSend.mockImplementation(fail)
            else send.mockImplementation(fail)
          }
          const handler = await loadHandler()

          const response = await handler(editEvent())

          await expectSavedEdit(response)
          expect(providerSend()).toHaveBeenCalledTimes(1)
          expect(errorLog).toHaveBeenCalledWith(
            "Comment edit notification failed",
            {
              commentId: existingComment.id,
              statusCode: outcome === "provider error" ? 503 : 502,
            }
          )
          const diagnostics = inspect(
            [errorLog.mock.calls, ...otherLogs.map(log => log.mock.calls)],
            { depth: null }
          )
          privateValues.forEach(value => {
            expect(inspect(response)).not.toContain(value)
            expect(diagnostics).not.toContain(value)
          })
          expect(diagnostics).not.toContain(updatedText)
        }
      )

      it("finishes a saved edit when delivery reaches its deadline", async () => {
        const entered = deferred<void>()
        const delivery = deferred<void>()
        const waitForDelivery = () => {
          // Use real timers for MongoDB, then advance only the provider wait.
          jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] })
          entered.resolve()
          return delivery.promise
        }
        if (provider === "resend")
          resendSend.mockImplementation(async () => {
            await waitForDelivery()
            return resendAccepted
          })
        else
          send.mockImplementation(async () => {
            await waitForDelivery()
            return accepted
          })
        const handler = await loadHandler()
        let completed: Awaited<ReturnType<Handler>> | undefined
        const request = handler(editEvent()).then(response => {
          completed = response
          return response
        })

        try {
          await Promise.race([entered.promise, request.then(() => {})])
          const completedBeforeDeadline = completed
          await jest.runOnlyPendingTimersAsync()
          const completedAtDeadline = completed
          delivery.resolve()
          const response = await request

          expect(providerSend()).toHaveBeenCalledTimes(1)
          expect(completedBeforeDeadline).toBeUndefined()
          expect(completedAtDeadline).toBe(response)
        } finally {
          delivery.resolve()
          jest.useRealTimers()
        }

        await expectSavedEdit(await request)
        expect(errorLog).toHaveBeenCalledWith(
          "Comment edit notification failed",
          {
            commentId: existingComment.id,
            statusCode: 504,
          }
        )
      })

      it.each([
        {
          name: "missing authentication",
          editorId: null,
          text: updatedText,
          target: "existing",
          statusCode: 401,
        },
        {
          name: "unauthorized editor",
          editorId: "endpoint-other-editor",
          text: updatedText,
          target: "existing",
          statusCode: 403,
        },
        {
          name: "a non-author administrator",
          editorId: administrator.id,
          text: updatedText,
          target: "existing",
          statusCode: 403,
        },
        {
          name: "unchanged text",
          editorId: author.id,
          text: existingComment.text,
          target: "existing",
          statusCode: 400,
        },
        {
          name: "missing body",
          editorId: author.id,
          text: null,
          target: "existing",
          statusCode: 400,
        },
        {
          name: "missing comment",
          editorId: author.id,
          text: updatedText,
          target: "missing",
          statusCode: 404,
        },
        {
          name: "deleted comment",
          editorId: author.id,
          text: updatedText,
          target: "deleted",
          statusCode: 404,
        },
      ])(
        "does not send or change text for $name",
        async ({ editorId, text, target, statusCode }) => {
          if (target === "deleted")
            await db
              .collection("comments")
              .updateOne(
                { id: existingComment.id },
                { $set: { dateDeleted: new Date() } }
              )
          const handler = await loadHandler()

          const response = await handler(
            editEvent({
              body: text,
              path: `/.netlify/functions/comment/${target === "missing" ? "missing-comment" : existingComment.id}`,
              headers: {
                Origin: origin,
                ...(editorId
                  ? { Authorization: `Bearer ${tokenFor(editorId)}` }
                  : {}),
              },
            })
          )

          expect(response.statusCode).toBe(statusCode)
          expect(providerSend()).not.toHaveBeenCalled()
          expect(
            await db
              .collection<Comment>("comments")
              .findOne({ id: existingComment.id })
          ).toMatchObject({ text: existingComment.text })
        }
      )

      it("does not send when the database update fails", async () => {
        const handler = await loadHandler()
        jest
          .spyOn(Collection.prototype, "findOneAndUpdate")
          .mockRejectedValueOnce(
            new globalThis.Error("Synthetic edit database failure")
          )

        const response = await handler(editEvent())

        expect(response.statusCode).toBe(500)
        expect(providerSend()).not.toHaveBeenCalled()
        expect(
          await db
            .collection<Comment>("comments")
            .findOne({ id: existingComment.id })
        ).toMatchObject({ text: existingComment.text })
      })
    })

    it("saves edits with notifications disabled without loading a sending client", async () => {
      delete process.env.NOTIFICATION_SERVICE_API_KEY
      delete process.env.SENDGRID_VERIFIED_SENDER
      const handler = await loadHandler()

      await expectSavedEdit(await handler(editEvent()))

      expect(send).not.toHaveBeenCalled()
      expect(resendSend).not.toHaveBeenCalled()
      expect(setApiKey).not.toHaveBeenCalled()
      expect(resendConstructor).not.toHaveBeenCalled()
    })
  })

  describe.each(providers)("%s request methods", provider => {
    it.each([
      { method: "GET", statusCode: 200 },
      { method: "DELETE", statusCode: 202 },
      { method: "OPTIONS", statusCode: 200 },
      { method: "PATCH", statusCode: 405 },
    ])(
      "does not send email for $method requests",
      async ({ method, statusCode }) => {
        const providerSend = configureProvider(provider)
        await db
          .collection<Comment>("comments")
          .insertOne({ ...existingComment })
        const handler = await loadHandler()

        const response = await handler(
          eventFor({
            httpMethod: method,
            path: `/.netlify/functions/comment/${existingComment.id}`,
            body: "Updated existing comment",
          })
        )

        expect(response.statusCode).toBe(statusCode)
        expect(providerSend).not.toHaveBeenCalled()
        expect(
          await db.collection("comments").countDocuments({ text: commentText })
        ).toBe(0)
      }
    )
  })
})
