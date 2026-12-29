import { apiRequest, resolveBody } from "../apiClient"
import {
  normalizeOrigin,
  trustedProjectSlug,
} from "../deployment-pages/installation-assistant/settings.js"
import { discussionIdFromPathname } from "../lib/discussion-id"
import { parseOrigin } from "../lib/origin"
import { readServerError } from "../lib/public-error"
import type { Discussion } from "../lib/simple-comment-types"
import type { TopicSummary } from "./topic-browser"

export type Choice = Pick<
  TopicSummary,
  "discussionId" | "title" | "commentCount"
>

const titleFromPath = (page: URL) => {
  const part = page.pathname.split("/").filter(Boolean).pop()
  if (!part) return page.hostname
  try {
    return decodeURIComponent(part)
      .replace(/\.html?$/i, "")
      .replace(/[-_]+/g, " ")
      .trim()
      .replace(/(^|\s)\p{L}/gu, initial => initial.toUpperCase())
  } catch {
    return part
  }
}

const webAddress = (address: string) => {
  const value = address.trim()
  if (
    !/^https?:\/\/[^/?#@\s]+(?:[/?#]|$)/i.test(value) ||
    /[\\\p{Cc}]/u.test(value)
  )
    return
  try {
    const page = new URL(value)
    if (page.username || page.password || !parseOrigin(page.origin)) return
    return page
  } catch {
    return
  }
}

export const parsePage = (address: string) => {
  const page = webAddress(address)
  if (!page) return
  const { href, origin, pathname, search, hash } = page
  return {
    address: address.trim(),
    href,
    origin,
    defaultDiscussionId: discussionIdFromPathname(pathname),
    title: titleFromPath(page),
    extras: !!(search || hash),
  }
}

export type Webpage = NonNullable<ReturnType<typeof parsePage>>

export type WebsiteStatus = "checking" | "allowed" | "unlisted" | "unknown"

export const checkWebsiteAccess = async (
  origin: string,
  signal: AbortSignal
) => {
  const response = await apiRequest("/website-access", {
    method: "POST",
    body: origin,
    redirect: "error",
    signal,
  })
  if (response.status !== 200 || response.redirected) throw response
  const result = await response.json()
  if (typeof result?.allowed !== "boolean")
    throw new Error("Invalid access result")
  return result.allowed ? "allowed" : "unlisted"
}

// A host's generic 404, a redirect and an unexpected topic are all inconclusive.
export const checkDiscussion = async (
  path: string,
  signal: AbortSignal
): Promise<Choice | null> => {
  try {
    const response = await apiRequest("/topic/" + encodeURIComponent(path), {
      signal,
      redirect: "error",
    })
    const result = await resolveBody<Discussion>(response)
    if (!result.ok) throw result
    const { status, body } = result
    if (
      status !== 200 ||
      !body?.id ||
      typeof body.id !== "string" ||
      body.discussionId !== path ||
      body.dateDeleted ||
      (body.title != null && typeof body.title !== "string") ||
      (body.replies !== undefined && !Array.isArray(body.replies))
    )
      throw new Error("Invalid discussion")
    return {
      discussionId: path,
      title: body.title ?? "",
      commentCount: (body.replies ?? []).filter(
        reply => !reply.dateDeleted && reply.isApproved !== false
      ).length,
    }
  } catch (error) {
    const { status, detail } = readServerError(error)
    if (
      status === 404 &&
      (detail === `Topic '${path}' not found` || detail === "Topic not found")
    )
      return null
    throw error
  }
}

export const configuration =
  "https://github.com/rendall/simple-comment/blob/master/docs/CONFIGURATION.md"

const permanentOrigin = (origin: string) => {
  if (!origin) return ""
  const host = new URL(origin).hostname.replace(/\.$/, "")
  if (!host.includes(".") || /(^|\.)localhost$|^127\./.test(host)) return ""
  if (host.endsWith(".netlify.app") && !trustedProjectSlug(host)) return ""
  return origin
}

export const installationFor = (api = "") => {
  const automatic = api.startsWith("*/")
  // An absolute custom prefix can answer for itself. A relative path on
  // the publisher's page may route to a different service than Service Home.
  const endpoint = automatic ? undefined : webAddress(api)
  const canCheckAccess =
    automatic || !!(endpoint && !endpoint.search && !endpoint.hash)
  const home = normalizeOrigin(location.origin)
  const suffix = "/.netlify/functions"
  const service = automatic
    ? home
    : api.endsWith(suffix)
      ? permanentOrigin(normalizeOrigin(api.slice(0, -suffix.length)))
      : ""
  const temporary =
    automatic &&
    !!home &&
    /^[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(new URL(home).hostname)
  const server = service && new URL(service)
  // Use Netlify's own project name, never a guess from a preview suffix.
  const site = process.env.SITE_NAME
  const project =
    server &&
    !server.port &&
    trustedProjectSlug(
      temporary && site && server.hostname.endsWith(`--${site}.netlify.app`)
        ? `${site}.netlify.app`
        : server.hostname
    )
  // Home and the widget normally ship together. Never guess a proxy's target.
  const assets = temporary
    ? home
    : permanentOrigin(service) && (permanentOrigin(home) || service)
  return {
    automatic,
    canCheckAccess,
    temporary,
    service,
    assets,
    project,
    relative: api.startsWith("/") && !api.startsWith("//"),
  }
}

export type Installation = ReturnType<typeof installationFor>

export const selectionModule = (id: string) => `<script type="module">
  window.setSimpleCommentDiscussion(${JSON.stringify(id).replace(/</g, "\\u003c")})
</script>`

export const embedParts = (origin: string, id?: string) => [
  {
    label: "Stylesheet",
    where: "Place inside <head>.",
    html: `<link rel="stylesheet" href="${origin}/css/simple-comment-style.css">`,
  },
  {
    label: "Comment box",
    where: "Place where the comments should appear.",
    html: '<div id="simple-comment"></div>',
  },
  {
    label: "Widget script",
    where: "Place after the box, near </body>.",
    html: `<script type="module" src="${origin}/js/simple-comment.js"></script>`,
  },
  ...(id
    ? [
        {
          label: "Discussion selection",
          where: "Place immediately after the module.",
          html: selectionModule(id),
        },
      ]
    : []),
]
