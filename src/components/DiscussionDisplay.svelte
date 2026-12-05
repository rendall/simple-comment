<script lang="ts">
  import CommentList from "./CommentList.svelte"
  import type {
    Discussion,
    Comment,
    User,
    ServerResponse,
  } from "../lib/simple-comment-types"
  import { useMachine } from "@xstate/svelte"
  import { createNewTopic, getOneDiscussion } from "../apiClient"
  import { discussionMachine } from "../lib/discussion.xstate"
  import { isResponseOk, threadComments } from "../frontend-utilities"
  import CommentInput from "./CommentInput.svelte"
  import SkeletonComment from "./low-level/SkeletonComment.svelte"
  import type { AuthService } from "../lib/auth-service"
  import { discussionViewer } from "../lib/discussion-viewer"
  import { onDestroy, setContext } from "svelte"

  export let discussionId: string
  export let title: string = ""
  export let currentUser: User | undefined
  export let authService: AuthService
  export let viewerRevision = 0
  export let getViewerRevision = () => viewerRevision
  setContext(discussionViewer, getViewerRevision)
  let visibleViewer = viewerRevision
  let latestLoad = 0
  let discussionReadPending = false
  onDestroy(() => latestLoad++)
  const emptyTopicMessages = [
    "Looks like this topic is waiting for its first thoughts. Be the pioneer and start the conversation!",
    "This space is all yours! Kick off the discussion with your insights.",
    "No comments yet. Share your perspective and spark the dialogue!",
    "It's quiet here... Why not break the ice with your viewpoint?",
    "A fresh topic awaits your input. Lead the way with your comment!",
  ]

  let repliesFlatArray: (Comment & { isNew?: true })[] = []
  let discussion: Discussion = {
    id: "",
    title,
    isLocked: false,
    dateCreated: undefined,
  }
  let showReply = discussionId

  const { state, send } = useMachine(discussionMachine)

  const updateStatusDisplay = (message = "", error = false) =>
    error ? console.error(message) : console.info(message)

  const loadingStateHandler = async () => {
    const viewer = getViewerRevision()
    const load = ++latestLoad
    const isCurrent = () => load === latestLoad && viewer === getViewerRevision()
    discussionReadPending = true
    try {
      const response = await getOneDiscussion(discussionId)
      if (!isCurrent()) return
      if (isResponseOk(response)) {
        const topic = response.body as Discussion
        updateDiscussionDisplay(topic, topic.replies)
        send({ type: "SUCCESS" })
      } else {
        send({ type: "ERROR", error: response })
      }
    } catch (error) {
      if (isCurrent()) send({ type: "ERROR", error })
    } finally {
      if (load === latestLoad) discussionReadPending = false
    }
  }

  const updateDiscussionDisplay = (
    topic: Discussion,
    topicReplies: Comment[] | undefined
  ) => {
    repliesFlatArray = topicReplies ?? []
    discussion = threadComments(
      topic,
      topicReplies,
      (a, b) =>
        new Date(b.dateCreated).valueOf() - new Date(a.dateCreated).valueOf(),
      reply => reply.text !== null || Boolean(reply.isManuallyHeld || reply.replies?.length || reply.deletedReason)
    )
  }

  const parseError = (error: ServerResponse | string): ServerResponse => {
    if (typeof error === "string") {
      // 404: Topic 'what-is-your-favorite-way-to-stay-active' not found
      console.error("Error is string:", error)
      const [statusCode, body] = error.split(":")

      const status = isNaN(parseInt(statusCode)) ? 500 : parseInt(statusCode)

      const statusText = status === 404 ? "Not Found" : "Unknown Error"

      return { status, statusText, body, ok: false }
    }
    return error
  }

  const errorStateHandler = () => {
    const contextError = $state.context.error
    if (!contextError) {
      console.error("Unknown error")
      console.trace()
      return
    }

    const error = parseError(contextError)

    const { status, statusText, ok, body } = error as ServerResponse
    if (ok) console.warn("Error handler caught an OK response", error)

    const isUnknownTopic = status === 404 && body.startsWith("Topic")

    if (isUnknownTopic) {
      setTimeout(() => {
        send("CREATE")
      }, 1)
      return
    }

    const isAllowOriginMismatch =
      status === 403 &&
      body.includes("referer") &&
      body.includes("does not match")

    if (isAllowOriginMismatch) {
      const currentOrigin = window.location.origin
      updateStatusDisplay(
        `Oops! It looks like this discussion topic could not be created because the backend may not allow this frontend URL yet. Check that ALLOW_ORIGIN includes '${currentOrigin}', then restart the backend and try again.`,
        true
      )
      return
    }

    const errorMessages = [
      [
        403,
        "User not authorized",
        "Oops! It looks like this discussion topic hasn't been created yet. The administrator needs to set it up. Please check back later or contact the site admin. Thanks for your patience!",
      ],
    ]

    const messageTuple = errorMessages.find(
      ([_code, text, _friendly]) => text === body
    )
    if (messageTuple) {
      const [code, _text, friendly] = messageTuple as [number, string, string]
      if (code !== status)
        console.warn(
          `Error response code ${status} does not match error message code ${code}`
        )
      updateStatusDisplay(friendly, true)
    } else updateStatusDisplay(`${status}:${statusText} ${body}`, true)
  }

  const creatingStateHandler = async () => {
    await createNewTopic(discussionId, title)
      .then(response => {
        if (isResponseOk(response)) send("SUCCESS")
        else send({ type: "ERROR", error: response })
      })
      .catch(error => send({ type: "ERROR", error }))
  }

  const onCommentPosted = commentPostedEvent => {
    const { comment } = commentPostedEvent.detail
    if (!repliesFlatArray.some(reply => reply.id === comment.id)) {
      repliesFlatArray = [{ ...comment, isNew: true }, ...repliesFlatArray]
      updateDiscussionDisplay(discussion, repliesFlatArray)
    }
    if (discussionReadPending) refreshDiscussion()
  }

  const onCommentUpdated = commentUpdatedEvent => {
    const { comment } = commentUpdatedEvent.detail
    repliesFlatArray = repliesFlatArray.map(reply =>
      reply.id === comment.id && !reply.dateDeleted
        ? { ...comment, isNew: true }
        : reply
    )
    updateDiscussionDisplay(discussion, repliesFlatArray)
    if (discussionReadPending) refreshDiscussion()
  }

  const onReply = event => {
    const { commentId } = event.detail
    showReply = commentId === "" ? discussionId : commentId
  }

  const onReplyClick = event => {
    event.preventDefault()
    showReply = discussionId
  }

  const refreshDiscussion = () => {
    if ($state.matches("loading")) void loadingStateHandler()
    else if ($state.matches("error")) send("RETRY")
    else send("LOAD")
  }

  const publicComment = (comment: Comment): Comment => {
    const {id, parentId, dateCreated, dateDeleted, isApproved, isManuallyHeld, user} = comment
    const structure = {id, parentId, dateCreated, dateDeleted, isApproved, isManuallyHeld}
    if (dateDeleted || isApproved === false) return { ...structure, text: null }
    return {
      ...structure,
      text: comment.text,
      user: user && {
        id: user.id,
        name: user.name,
        privilege: user.privilege,
        isModerator: user.isModerator,
        isAdmin: user.isAdmin,
        isOwner: user.isOwner,
      },
    }
  }

  const changeViewer = (revision: number) => {
    if (revision === visibleViewer) return
    visibleViewer = revision
    updateDiscussionDisplay(discussion, repliesFlatArray.map(publicComment))
    refreshDiscussion()
  }

  $: changeViewer(viewerRevision)

  // Update the single source of truth without roundtrip to the server
  const onCommentDeleted = commentDeletedEvent => {
    const { commentId } = commentDeletedEvent.detail
    const replies = repliesFlatArray.map(comment =>
      comment.id === commentId && !comment.dateDeleted
        ? {
            id: comment.id,
            parentId: comment.parentId,
            dateCreated: comment.dateCreated,
            text: null,
            dateDeleted: new Date(),
          }
        : comment
    )
    updateDiscussionDisplay(discussion, replies)
    refreshDiscussion()
  }

  $: {
    const stateHandlers: [string, () => void][] = [
      ["loading", loadingStateHandler],
      ["creating", creatingStateHandler],
      ["error", errorStateHandler],
    ]

    stateHandlers.forEach(([stateValue, stateHandler]) => {
      if ($state.value === stateValue) stateHandler()
    })
  }
</script>

<section class="simple-comment-discussion">
  {#if !discussion?.replies}
    <p class="instructions">
      {emptyTopicMessages[
        Math.floor(Math.random() * emptyTopicMessages.length)
      ]}
    </p>
  {/if}
  {#if showReply === discussionId}
    <CommentInput
      {authService}
      commentId={discussionId}
      {currentUser}
      on:posted={onCommentPosted}
    />
  {:else}
    <div class="button-row">
      <button on:click={onReplyClick} class="comment-reply-button">Reply</button
      >
    </div>
  {/if}

  {#if discussion?.replies}
    <CommentList
      {authService}
      {currentUser}
      {showReply}
      replies={discussion.replies}
      {refreshDiscussion}
      {viewerRevision}
      on:reply={onReply}
      on:delete={onCommentDeleted}
      on:posted={onCommentPosted}
      on:updated={onCommentUpdated}
    />
  {/if}
  {#if $state.value === "loading"}
    <SkeletonComment />
    <div style="margin-bottom:10rem"></div>
  {/if}
</section>
