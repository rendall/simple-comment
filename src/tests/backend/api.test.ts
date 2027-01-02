import * as fs from "fs"
import type {
  AdminSafeUser,
  AuthToken,
  Comment,
  CommentId,
  Discussion,
  Error,
  GuestProfile,
  GuestSession,
  NewTopic,
  NewUser,
  PublicSafeUser,
  Success,
  TokenClaim,
  Topic,
  TopicId,
  UpdateUser,
  User,
  UserId,
} from "../../../src/lib/simple-comment-types"
import { AbstractDbService } from "../../../src/lib/AbstractDbService"
import { getNewTopicInfo } from "../../lib/backend-utilities"
import type { HeldPage } from "../../lib/held-comments"
import type { TopicPage } from "../../lib/topic-query"

type Method = "get" | "post" | "delete" | "put"

/**
 * Make sure that the OpenAPI 3 spec is represented in the code
 **/
describe("Ensures API specs match controller service", () => {
  // Does the OpenAPI 3 spec file exist?
  test("simple-comment-openapi3.json exists", () => {
    const doesApiSpecExist = fs.existsSync(
      `${process.cwd()}/src/schema/simple-comment-openapi3.json`
    )
    expect(doesApiSpecExist).toBe(true)
  })

  // Read the spec file
  const apiSpecText = fs.readFileSync(
    `${process.cwd()}/src/schema/simple-comment-openapi3.json`,
    "utf8"
  )

  // Parse the spec file
  const apiSpecJSON: {
    components: {
      schemas: Record<string, unknown>
      parameters: Record<string, unknown>
    }
    paths: {
      [route: string]: {
        [key in Method]: Record<string, unknown>
      }
    }
  } = JSON.parse(apiSpecText)

  test.each([
    ["/user", "post"],
    ["/gauth", "post"],
    ["/user/{userId}", "put"],
  ] as const)(
    "documents the display-name rejection for %s %s",
    (path, method) => {
      expect(apiSpecJSON.paths[path][method]).toMatchObject({
        responses: {
          400: {
            content: {
              "text/plain": {
                schema: { type: "string" },
                example: "Please choose another display name.",
              },
            },
          },
        },
      })
    }
  )

  test("documents guest creation and active-account verification", () => {
    expect(apiSpecJSON.paths["/gauth"].post).toMatchObject({
      requestBody: { required: true, content: { "text/plain": {} } },
      responses: {
        200: {
          content: {
            "application/json": {
              schema: {
                required: ["id"],
                properties: { id: { type: "string" } },
              },
            },
            "text/plain": { schema: { type: "string" } },
          },
        },
        400: {},
        409: {},
      },
    })
    expect(apiSpecJSON.paths["/verify"].get).toMatchObject({
      responses: {
        401: { description: expect.stringContaining("missing or deleted") },
        500: { description: expect.stringContaining("account lookup") },
      },
    })
  })

  test("uses public identifiers on topic routes and permanent parents for posting", () => {
    const topic = apiSpecJSON.paths["/topic/{discussionId}"]
    const { schemas, parameters } = apiSpecJSON.components
    const discussionId = { $ref: "#/components/schemas/DiscussionId" }
    expect(parameters.discussionId).toMatchObject({
      name: "discussionId",
      in: "path",
      required: true,
      schema: discussionId,
    })
    for (const operation of [topic.get, topic.put, topic.delete]) {
      expect(operation).toMatchObject({
        parameters: expect.arrayContaining([
          { $ref: "#/components/parameters/discussionId" },
        ]),
        responses: { 400: {}, 401: {}, 404: {} },
      })
    }
    const root = {
      required: expect.arrayContaining(["id", "discussionId"]),
      properties: { id: { type: "string" }, discussionId },
    }
    expect(schemas.Topic).toMatchObject(root)
    expect(schemas.Discussion).toMatchObject(root)
    expect(schemas.TopicPage).toMatchObject({
      properties: { items: { items: root } },
    })
    expect(schemas.HeldComment).toMatchObject({
      properties: { topic: { ...root, nullable: true } },
    })
    expect(apiSpecJSON.paths["/comment/{commentId}"].post).toMatchObject({
      parameters: [
        {
          name: "commentId",
          description: expect.stringMatching(/root id.*parent comment id/),
        },
      ],
    })
  })

  test("accepts the documented creation example and declares conflict and denial", () => {
    const post = apiSpecJSON.paths["/topic"].post
    const body = post.requestBody as {
      content: { "text/plain": { examples: Record<string, { value: string }> } }
    }
    const { standalone, publisher } = body.content["text/plain"].examples
    const topic = getNewTopicInfo(standalone.value)
    const origin = "https://example.org:8443"
    const request = {
      rawUrl: origin + "/topic",
      headers: { origin },
    }
    expect(getNewTopicInfo(publisher.value, request)).toEqual({
      discussionId: "spring",
      title: "Festival",
      isLocked: false,
      webpage: { url: origin + "/spring/", title: "Kevät" },
    })
    expect(topic).toEqual({
      discussionId: "/blog/Spring%20Festival",
      title: "Spring & Summer",
      isLocked: false,
    })
    expect(apiSpecJSON.components.schemas.DiscussionId).toMatchObject({
      type: "string",
      example: topic.discussionId,
    })
    expect(post.responses).toMatchObject({
      201: { content: { "text/plain": { schema: { type: "string" } } } },
      400: {},
      401: {},
      403: {},
      409: {},
    })
  })

  test("limits configuration and webpage reads to explicit projections", () => {
    const {
      paths,
      components: { schemas },
    } = apiSpecJSON
    const config = paths["/configuration"].get
    expect(config.security).toEqual([
      { CookieAuth: [] },
      { PartitionedCookieAuth: [] },
      { BearerAuth: [] },
    ])
    expect(config.responses).toMatchObject({
      200: {
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Configuration" },
          },
        },
      },
      400: {},
      401: {},
      403: {
        content: {
          "application/json": {
            schema: {
              properties: { code: { enum: ["configuration_read_disabled"] } },
            },
          },
        },
      },
    })
    expect(schemas.Configuration).toMatchObject({
      required: ["allowedOrigins"],
      properties: {
        allowedOrigins: { type: "array", items: { type: "string" } },
      },
    })
    const root = [
      "id",
      "discussionId",
      "title",
      "isLocked",
      "dateCreated",
      "webpages",
    ]
    for (const [operation, names] of [
      [config, ["allowedOrigins"]],
      [paths["/topic"].get, [...root, "commentCount"]],
      [paths["/topic/{discussionId}"].get, [...root, "replies"]],
    ] as const) {
      const params = operation.parameters as {
        name: string
        schema: { items: { enum: string[] } }
      }[]
      const selection = params.find(p => p.name === "fields")
      expect(selection).toMatchObject({
        in: "query",
        style: "form",
        explode: false,
        schema: { uniqueItems: true, minItems: 1 },
      })
      expect(selection?.schema.items.enum.slice().sort()).toEqual(
        [...names].sort()
      )
    }
    const webpages = {
      type: "array",
      maxItems: 32,
      items: { $ref: "#/components/schemas/Webpage" },
    }
    expect(schemas.SelectedDiscussion).toMatchObject({
      properties: { webpages },
    })
    expect(schemas.SelectedTopicPage).toMatchObject({
      properties: { items: { items: { properties: { webpages } } } },
    })
    for (const name of ["Topic", "Discussion"])
      expect(schemas[name]).not.toHaveProperty("properties.webpages")
    expect(schemas.TopicPage).not.toHaveProperty(
      "properties.items.items.properties.webpages"
    )
  })

  test("documents moderation responses and viewer-dependent fields", () => {
    const commentResponse = {
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/Comment" },
        },
      },
    }
    const comment = apiSpecJSON.paths["/comment/{commentId}"]
    expect(comment.post).toMatchObject({ responses: { 201: commentResponse } })
    expect(comment.put).toMatchObject({ responses: { 200: commentResponse } })
    expect(comment.get).toMatchObject({
      description: expect.stringContaining("even if it has no visible replies"),
      responses: { 200: commentResponse, 404: {} },
    })
    expect(comment.delete).toMatchObject({
      requestBody: {
        content: { "text/plain": { schema: { type: "string" } } },
      },
      responses: { 202: {}, 400: {} },
    })
    expect(
      apiSpecJSON.paths["/comment/{commentId}/approve"].post
    ).toMatchObject({
      requestBody: {
        required: true,
        content: { "text/plain": { schema: { type: "string" } } },
      },
      responses: { 200: {}, 404: {}, 409: {} },
    })
    expect(apiSpecJSON.paths["/user/{userId}"].put).toMatchObject({
      responses: { 403: {} },
    })
    expect(apiSpecJSON.components.schemas.Comment).toMatchObject({
      properties: {
        text: { nullable: true },
        dateDeleted: { type: "string", format: "date-time" },
        isApproved: { type: "boolean" },
        heldReason: {
          description: expect.stringContaining("author and moderators"),
        },
        deletedReason: {
          description: expect.stringContaining("author and moderators"),
        },
      },
    })
    expect(apiSpecJSON.components.schemas.User).toMatchObject({
      properties: {
        isAdmin: { readOnly: true },
        privilege: { readOnly: true },
      },
    })
  })

  test("documents the moderator hold request and responses", () => {
    const operation = apiSpecJSON.paths["/comment/{commentId}/hold"].post
    const textResponse = {
      content: { "text/plain": { schema: { type: "string" } } },
    }
    expect(operation).toMatchObject({
      requestBody: { required: true, ...textResponse },
      responses: Object.fromEntries(
        [200, 400, 401, 403, 404, 409, 500].map(status => [
          status,
          textResponse,
        ])
      ),
      security: [
        { CookieAuth: [] },
        { PartitionedCookieAuth: [] },
        { BearerAuth: [] },
      ],
    })
  })

  class TestService extends AbstractDbService {
    authDELETE = async (): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    authGET = async (
      _username: string,
      _password: string
    ): Promise<AuthToken | Error> => {
      throw "Error: not implemented"
    }

    authPOST = async (
      _username: string,
      _password: string
    ): Promise<AuthToken | Error> => {
      throw "Error: not implemented"
    }

    close = (): Promise<void> => {
      throw "Error: not implemented"
    }
    commentDELETE = async (
      _commentId: CommentId,
      _authUserId?: UserId,
      _deletedReason?: string
    ): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    commentListGET = async (): Promise<Success<HeldPage> | Error> => {
      throw "Error: not implemented"
    }

    commentAPPROVE = async (): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    commentHOLD = async (): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    commentGET = async (
      _targetId: TopicId | CommentId,
      _authUserId?: UserId
    ): Promise<Success<Comment | Discussion> | Error> => {
      throw "Error: not implemented"
    }

    commentPOST = async (
      _parentId: TopicId | CommentId,
      _text: string,
      _authUser?: UserId
    ): Promise<Success<Comment> | Error> => {
      throw "Error: not implemented"
    }

    commentPUT = async (
      _targetId: CommentId,
      _text: string,
      _authUser?: UserId
    ): Promise<Success<Comment> | Error> => {
      throw "Error: not implemented"
    }

    gauthPOST = async (
      _profile: GuestProfile
    ): Promise<Success<GuestSession> | Error> => {
      throw "Error: not implemented"
    }

    topicDELETE = async (
      _discussionId: string,
      _authUser?: UserId
    ): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    ownerReadError = async (
      _authUserId?: UserId
    ): Promise<Error | undefined> => {
      throw "Error: not implemented"
    }

    topicGET = async (
      _discussionId: string,
      _authUser?: UserId
    ): Promise<Success<Discussion> | Error> => {
      throw "Error: not implemented"
    }

    topicListGET = async (
      _authUser?: UserId
    ): Promise<Success<Discussion[]> | Error> => {
      throw "Error: not implemented"
    }

    topicPageGET = async (): Promise<Success<TopicPage> | Error> => {
      throw "Error: not implemented"
    }

    topicPOST = async (
      _topic: NewTopic,
      _authUserId?: UserId
    ): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    topicPUT = async (
      _discussionId: string,
      _topic: Partial<Pick<Topic, "title" | "isLocked">>,
      _authUserId?: UserId
    ): Promise<Success<Topic> | Error> => {
      throw "Error: not implemented"
    }

    userDELETE = async (
      _userId: UserId,
      _authUser: UserId
    ): Promise<Success | Error> => {
      throw "Error: not implemented"
    }

    userGET = async (
      _userId?: UserId,
      _authUserId?: UserId
    ): Promise<Success<Partial<User>> | Error> => {
      throw "Error: not implemented"
    }

    userListGET = async (
      _authUserId?: UserId
    ): Promise<Success<AdminSafeUser[] | PublicSafeUser[]> | Error> => {
      throw "Error: not implemented"
    }

    userPOST = async (
      _newUser: NewUser,
      _authUserId?: UserId
    ): Promise<Success<User> | Error> => {
      throw "Error: not implemented"
    }

    userPUT = async (
      _targetId: UserId,
      _user: UpdateUser,
      _authUserId?: UserId
    ): Promise<Success<User> | Error> => {
      throw "Error: not implemented"
    }

    verifyGET = async (
      _authToken: AuthToken
    ): Promise<Success<TokenClaim> | Error> => {
      throw "Error: not implemented"
    }
  }

  // TestService indirectly tests the abstract class AbstractDbService
  // This test relies on compile time flagging an error that TestService does not implment AbstractDbService
  const testService = new TestService()

  const expectedRouteToServiceMethodMap = [
    // The configuration handler builds the result after this account check.
    ["/configuration", "get", "ownerReadError"],
    ["/topic", "get", "topicListGET"],
    ["/topic", "post", "topicPOST"],
    ["/topic/{discussionId}", "get", "topicGET"],
    ["/topic/{discussionId}", "put", "topicPUT"],
    ["/topic/{discussionId}", "delete", "topicDELETE"],
    ["/comment", "get", "commentListGET"],
    ["/comment/{commentId}", "post", "commentPOST"],
    ["/comment/{commentId}", "get", "commentGET"],
    ["/comment/{commentId}", "put", "commentPUT"],
    ["/comment/{commentId}", "delete", "commentDELETE"],
    ["/comment/{commentId}/approve", "post", "commentAPPROVE"],
    ["/comment/{commentId}/hold", "post", "commentHOLD"],
    ["/user", "get", "userListGET"],
    ["/user", "post", "userPOST"],
    ["/user/{userId}", "get", "userGET"],
    ["/user/{userId}", "put", "userPUT"],
    ["/user/{userId}", "delete", "userDELETE"],
    ["/auth", "post", "authPOST"],
    ["/auth", "delete", "authDELETE"],
    ["/gauth", "post", "gauthPOST"],
    ["/verify", "get", "verifyGET"],
  ] as const

  const specRouteMethods = Object.entries(apiSpecJSON.paths)
    .flatMap(([route, methodMap]) =>
      Object.keys(methodMap).map(method => `${route} ${method}`)
    )
    .sort()

  const mappedRouteMethods = expectedRouteToServiceMethodMap
    .map(([route, method]) => `${route} ${method}`)
    .sort()

  test("OpenAPI route-to-service mapping table should match current spec paths", () => {
    expect(mappedRouteMethods).toEqual(specRouteMethods)
  })

  // Make sure that each explicit route/method mapping points to a corresponding
  // value in the AbstractDbService instance, `testService`
  expectedRouteToServiceMethodMap.forEach(([route, method, serviceMethod]) => {
    test(`${route} ${method} should map to ${serviceMethod} in AbstractDbService`, () => {
      const serviceRecord = testService as unknown as Record<string, unknown>
      expect(serviceRecord[serviceMethod]).toBeDefined()
    })
  })
})
