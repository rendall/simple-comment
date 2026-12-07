import "../simple-comment"

const toTopic = (url: string) =>
  url.replace("://", "-").replace(/\/$/, "").replace(/\W/g, "-")

const params = new URLSearchParams(window.location.search)
const topicId = params.get("topicId") || toTopic(window.location.toString())

if (process.env.SC_SETUP_BUILD_READY === undefined) {
  window.setSimpleCommentDiscussion(topicId)
} else {
  window.loadSimpleComment({
    cancel: true,
    discussionId: topicId,
    target: document.getElementById("simple-comment")!,
    title: document.title,
  })
}
