import { readFile, readdir } from "node:fs/promises"
import { createServer, type ServerResponse } from "node:http"
import { extname, relative, resolve, sep } from "node:path"
import { gzipSync } from "node:zlib"

export const scenarios = ["empty", "small", "stress"] as const
export type Scenario = (typeof scenarios)[number]

const stylesheet = "/css/simple-comment-style.css"
const script = "/js/simple-comment.js"
export const verifyPath = "/.netlify/functions/verify"
const marker = "sample comment"
const date = "2026-01-01T00:00:00.000Z"

type FixtureComment = {
  id: string
  parentId: string
  text: string
  dateCreated: string
  user?: { id: string; name: string }
}

type TopicBody = {
  id: string
  replies?: { id: string }[]
  [key: string]: unknown
}

export type TopicFixture = {
  name: string
  commentId: string
  marker: string
  topic: TopicBody
}

type ServedFixture = {
  id: string
  topicPath: string
  commentId: string | null
  commentCount: number
  marker: string
  body: TopicBody
}

export const readTopicFixture = async (
  filename: string
): Promise<TopicFixture> => {
  const fixture = JSON.parse(
    await readFile(filename, "utf8")
  ) as Partial<TopicFixture> | null
  if (
    typeof fixture?.name !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fixture.name) ||
    scenarios.some(name => name === fixture.name) ||
    typeof fixture.topic?.id !== "string" ||
    !/^[a-z0-9][a-z0-9._-]*$/i.test(fixture.topic.id) ||
    typeof fixture.commentId !== "string" ||
    !fixture.commentId ||
    typeof fixture.marker !== "string" ||
    !fixture.marker ||
    !Array.isArray(fixture.topic.replies) ||
    !fixture.topic.replies.some(comment => comment?.id === fixture.commentId)
  ) {
    throw new Error(
      `Invalid topic fixture ${filename}. Provide a distinct name, topic with replies, commentId and marker.`
    )
  }
  return {
    name: fixture.name,
    topic: fixture.topic,
    commentId: fixture.commentId,
    marker: fixture.marker,
  }
}

const makeFixture = (
  scenario: Scenario,
  comments: FixtureComment[] = []
): ServedFixture => {
  const id = `performance-${scenario}`
  const first = comments[0]
  return {
    id,
    topicPath: `/.netlify/functions/topic/${id}`,
    commentId: first?.id ?? null,
    commentCount: comments.length,
    marker,
    body: {
      id,
      _id: id,
      title: "Performance discussion",
      dateCreated: date,
      ...(first && { replies: comments }),
    },
  }
}

const makeFixtures = async () => {
  const stressSource = JSON.parse(
    await readFile(
      new URL("../../cypress/fixtures/mockDiscussion.json", import.meta.url),
      "utf8"
    )
  ) as { id: string; replies: FixtureComment[] }
  const firstRoot = stressSource.replies
    .filter(comment => comment.parentId === stressSource.id)
    .sort((a, b) => Date.parse(b.dateCreated) - Date.parse(a.dateCreated))[0]
  if (!firstRoot) throw new Error("The stress fixture has no root comment")

  const adaptStressComment = (comment: FixtureComment) => ({
    ...comment,
    parentId:
      comment.parentId === stressSource.id
        ? "performance-stress"
        : comment.parentId,
    text:
      comment.id === firstRoot.id
        ? `**${marker}**\n\n${comment.text}`
        : comment.text,
  })
  const stressOrder = [
    firstRoot,
    ...stressSource.replies.filter(comment => comment.id !== firstRoot.id),
  ]

  return {
    empty: makeFixture("empty"),
    small: makeFixture(
      "small",
      Array.from({ length: 20 }, (_, index) => {
        const first = index === 0
        return {
          id: `performance-small-comment-${index}`,
          parentId: first ? "performance-small" : "performance-small-comment-0",
          text: first
            ? `Read this **${marker}** before replying.`
            : `This is fixture reply ${index}.`,
          dateCreated: date,
          user: { id: "guest-performance", name: "Fixture reader" },
        }
      })
    ),
    stress: makeFixture("stress", stressOrder.map(adaptStressComment)),
  }
}

const hostPage = (topicId: string, embed: boolean) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Simple Comment performance fixture</title>
  <link rel="icon" href="data:,">
  <style>body { margin: 24px; } main { max-width: 900px; margin: auto; }</style>
  ${embed ? `<link rel="stylesheet" href="${stylesheet}">` : ""}
</head>
<body>
  <main>
    <h1 elementtiming="host-heading">Host article</h1>
    <p>This same article appears with and without comments.</p>
    <div id="simple-comment"></div>
  </main>
  ${
    embed
      ? `<script type="module">
    import "${script}"
    window.setSimpleCommentDiscussion(${JSON.stringify(topicId)})
  </script>`
      : ""
  }
</body>
</html>`

const contentTypes = new Map([
  [".js", "text/javascript"],
  [".mjs", "text/javascript"],
  [".css", "text/css"],
  [".woff2", "font/woff2"],
])

const readAssets = async (directory: string) => {
  const root = resolve(directory)
  const entries = await readdir(root, { withFileTypes: true, recursive: true })
  const assets = new Map<string, { bytes: Buffer; type: string }>()
  for (const entry of entries) {
    const type = contentTypes.get(extname(entry.name))
    if (!entry.isFile() || !type) continue
    const path = resolve(entry.parentPath, entry.name)
    const url = "/" + relative(root, path).split(sep).join("/")
    assets.set(url, {
      type,
      bytes: gzipSync(await readFile(path), { level: 6 }),
    })
  }
  for (const path of [script, stylesheet]) {
    if (!assets.has(path))
      throw new Error(`Build directory ${directory} is missing ${path}`)
  }
  return assets
}

const send = (
  res: ServerResponse,
  status: number,
  type: string,
  body: Buffer | string,
  gzip = false
) => {
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...(gzip && { "Content-Encoding": "gzip" }),
  })
  res.end(body)
}

export const startFixtureServer = async (
  directory: string,
  customFixture?: TopicFixture
) => {
  const [builtIns, assets] = await Promise.all([
    customFixture ? {} : makeFixtures(),
    readAssets(directory),
  ])
  const fixtures: Record<string, ServedFixture> = { ...builtIns }
  if (customFixture) {
    const { name, topic, commentId, marker } = customFixture
    fixtures[name] = {
      id: topic.id,
      topicPath: `/.netlify/functions/topic/${topic.id}`,
      commentId,
      commentCount: topic.replies?.length ?? 0,
      marker,
      body: topic,
    }
  }
  const topics = new Map(
    Object.values(fixtures).map(fixture => [
      fixture.topicPath,
      gzipSync(JSON.stringify(fixture.body), { level: 6 }),
    ])
  )
  const verification = gzipSync(
    JSON.stringify({ message: "Unauthenticated" }),
    { level: 6 }
  )
  const pages = new Map<string, string>(
    Object.entries(fixtures).flatMap(([scenario, { id }]) => {
      return [
        [`/fixture/${scenario}/off`, hostPage(id, false)],
        [`/fixture/${scenario}/on`, hostPage(id, true)],
      ] as const
    })
  )
  const server = createServer((request, response) => {
    if (!request.url?.startsWith("/")) {
      send(response, 404, "text/plain", "Unexpected fixture request")
      return
    }
    const pathname = new URL(request.url, "http://127.0.0.1").pathname
    const page = pages.get(pathname)
    const topic = topics.get(pathname)
    const asset = assets.get(pathname)
    // A widget introduction replaces the topic GET. Only the exact fixture
    // topic accepts POST and the fixture remains read-only.
    if (request.method !== "GET" && !(topic && request.method === "POST")) {
      send(response, 404, "text/plain", "Unexpected fixture request")
      return
    }
    if (page) send(response, 200, "text/html; charset=utf-8", page)
    else if (pathname === verifyPath)
      send(response, 401, "application/json", verification, true)
    else if (topic) send(response, 200, "application/json", topic, true)
    else if (asset) send(response, 200, asset.type, asset.bytes, true)
    else send(response, 404, "text/plain", "Unknown fixture path")
  })

  await new Promise<void>((ready, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", ready)
  })
  const address = server.address()
  if (!address || typeof address === "string") {
    server.close()
    throw new Error("The fixture server did not receive a loopback port")
  }
  const origin = `http://127.0.0.1:${address.port}`
  return {
    origin,
    fixtures,
    url: (scenario: string, embed: boolean) =>
      `${origin}/fixture/${scenario}/${embed ? "on" : "off"}`,
    close: () =>
      new Promise<void>((done, fail) => {
        server.close(error => (error ? fail(error) : done()))
      }),
  }
}
