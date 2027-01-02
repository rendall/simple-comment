import { readFileSync } from "node:fs"

const { paths, components } = JSON.parse(
  readFileSync("src/schema/simple-comment-openapi3.json", "utf8")
)
const topics = paths["/topic"]
const held = paths["/comment"].get

test("review is a private read with explicit selection and bounded continuation", () => {
  expect(held.security).toEqual([
    { CookieAuth: [] },
    { PartitionedCookieAuth: [] },
    { BearerAuth: [] },
  ])
  expect(held.parameters).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "held",
        required: true,
        schema: expect.objectContaining({
          enum: ["automatic", "manual", "all"],
        }),
      }),
      expect.objectContaining({
        name: "limit",
        schema: expect.objectContaining({ maximum: 50, default: 25 }),
      }),
      expect.objectContaining({
        name: "order",
        schema: expect.objectContaining({
          enum: ["oldest", "newest"],
          default: "oldest",
        }),
      }),
      expect.objectContaining({
        name: "after",
        schema: expect.objectContaining({ maxLength: 512 }),
      }),
    ])
  )
  expect(held.responses).toMatchObject({
    200: { headers: { "Cache-Control": {} } },
    400: {},
    401: {},
    403: {},
  })
  expect(components.schemas.HeldComment.properties.topic.nullable).toBe(true)
  expect(components.schemas.HeldPage.properties.nextCursor.nullable).toBe(true)
})
test("summary pages coexist with the original topic list and explicit manual creation", () => {
  expect(
    topics.get.responses[200].content["application/json"].schema.anyOf
  ).toEqual([
    expect.objectContaining({ type: "array" }),
    { $ref: "#/components/schemas/TopicPage" },
    { $ref: "#/components/schemas/SelectedTopicPage" },
  ])
  const summary = components.schemas.TopicPage.properties.items.items
  expect(summary.required).toContain("commentCount")
  expect(summary.properties.commentCount).toMatchObject({
    type: "integer",
    minimum: 0,
  })
  expect(topics.get.parameters).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "view",
        schema: expect.objectContaining({ enum: ["summary"] }),
      }),
      expect.objectContaining({
        name: "q",
        schema: expect.objectContaining({ maxLength: 100 }),
      }),
      expect.objectContaining({
        name: "page",
        schema: expect.objectContaining({
          minimum: 1,
          maximum: 10000,
          default: 1,
        }),
      }),
      expect.objectContaining({
        name: "limit",
        schema: expect.objectContaining({
          minimum: 1,
          maximum: 50,
          default: 25,
        }),
      }),
      expect.objectContaining({
        name: "sort",
        schema: expect.objectContaining({
          enum: ["newest", "oldest", "title"],
        }),
      }),
    ])
  )
  expect(topics.post.parameters).toContainEqual(
    expect.objectContaining({
      name: "manual",
      schema: expect.objectContaining({ enum: ["true"] }),
    })
  )
})
