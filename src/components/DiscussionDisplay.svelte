<script lang="ts">
  import type { Webpage } from "../lib/webpage"
  import { getPublicErrorMessage } from "../lib/public-error"
  import ActionIcon from "./ActionIcon.svelte"
  import CommentList from "./CommentList.svelte"
  import type {
    Discussion,
    Comment,
    User,
  } from "../lib/simple-comment-types"
  import { useMachine } from "@xstate/svelte"
  import { createNewTopic, getOneDiscussion } from "../apiClient"
  import { discussionMachine } from "../lib/discussion.xstate"
  import { isResponseOk, threadComments } from "../frontend-utilities"
  import CommentInput from "./CommentInput.svelte"
  import SkeletonComment from "./low-level/SkeletonComment.svelte"
  import type { createAuthService } from "../lib/auth-service"
  import { discussionViewer, discussionWriteFailed } from "../lib/discussion-viewer"
  import { onDestroy, setContext, tick } from "svelte"

  export let webpage: Webpage | undefined = undefined
  export let discussionId: string
  export let title: string = ""
  export let currentUser: User | undefined
  export let authService: ReturnType<typeof createAuthService>
  export let viewerRevision = 0
  export let restoring = false
  export let getViewerRevision = () => viewerRevision
  let denied = false
  let invalidations = 0
  setContext(discussionViewer, () => getViewerRevision() + invalidations)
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
    discussionId,
    title,
    isLocked: false,
    dateCreated: undefined,
  }
  let showReply = ""
  let draft = ""
  let posting = false
  let submissionViewer: number | undefined

  const { state, send } = useMachine(discussionMachine)

  let discussionError = ""

  const onDiscussionReadError = (error: unknown) => {
    const { status, body } = (error ?? {}) as { status?: unknown; body?: unknown }
    if (discussion.id && (status === 401 || status === 403 || status === 404)) draft = ""
    // The single read after creation must never start another creation.
    if (status === 404 && body === `Topic '${discussionId}' not found` && !$state.history?.matches("creating")) {
      send("CREATE")
    } else {
      send({ type: "ERROR", error })
    }
  }

  const loadingStateHandler = async () => {
    const viewer = getViewerRevision()
    const load = ++latestLoad
    const isCurrent = () => load === latestLoad && viewer === getViewerRevision()
    discussionReadPending = true
    try {
      const response = webpage
        ? await getOneDiscussion(discussionId, webpage)
        : await getOneDiscussion(discussionId)
      if (!isCurrent()) return
      if (isResponseOk(response)) {
        const topic = response.body as Discussion
        updateDiscussionDisplay(topic, topic.replies)
        send({ type: "SUCCESS" })
      } else {
        onDiscussionReadError(response)
      }
    } catch (error) {
      if (isCurrent()) onDiscussionReadError(error)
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

  const errorStateHandler = () => {
    const error = $state.context.error
    discussionError = getPublicErrorMessage(error, "discussion")
    console.error(discussionError)
  }

  const creatingStateHandler = async () => {
    try {
      const response = await createNewTopic(discussionId, title)
      if (!isResponseOk(response)) throw response
    } catch (error) {
      const { status, body } = (error ?? {}) as { status?: unknown; body?: unknown }
      if (status !== 409 || body !== "Discussion already exists")
        return send({ type: "ERROR", error })
    }
    send("SUCCESS")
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
    showReply = commentId
  }

  const onReplyClick = event => {
    event.preventDefault()
    showReply = ""
  }

  const refreshDiscussion = () => {
    if (denied) return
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

  // A denied moderator write can signal a role change before the viewer
  // subscription catches up. Redact immediately and invalidate old writes.
  setContext(discussionWriteFailed, async (error: { status?: number }, moderation = false) => {
    if (denied || (error?.status !== 401 && error?.status !== 403)) return
    // A write can be refused even when the viewer still has access.
    if (!moderation) return authService.reverify()
    draft = ""
    denied = true
    invalidations++
    const invalidated = ++latestLoad
    discussionReadPending = false
    updateDiscussionDisplay(discussion, repliesFlatArray.map(publicComment))
    const result = await authService.reverify()
    await tick()
    if (denied && !result && latestLoad === invalidated) {
      denied = false
      refreshDiscussion()
    }
  })

  const changeViewer = (revision: number) => {
    if (revision === visibleViewer) return
    visibleViewer = revision
    // Keep text during the initial session check or this composer's own sign-in.
    if (!restoring && revision !== submissionViewer) draft = ""
    submissionViewer = undefined
    denied = false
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
  {#if $state.matches("error") && discussionError}
    <p class="is-error" role="alert">{discussionError}</p>
  {:else if !discussion?.replies}
    <p class="instructions">
      {emptyTopicMessages[
        Math.floor(Math.random() * emptyTopicMessages.length)
      ]}
    </p>
  {/if}
  {#if !showReply || posting}
    <CommentInput
      {authService}
      commentId={discussion.id}
      bind:commentText={draft} bind:posting
      on:authenticated={() => submissionViewer = getViewerRevision()}
      {currentUser}
      on:posted={onCommentPosted}
    />
  {:else}
    <div class="button-row">
      <button on:click={onReplyClick} class="comment-reply-button">
        <ActionIcon name="reply" /> Reply
      </button>
    </div>
  {/if}

  {#if denied}<p role="alert">Moderator access could not be verified. Reload to try again.</p>{/if}
  {#if discussion?.replies}
    <CommentList
      {authService}
      currentUser={denied ? undefined : currentUser}
      {showReply}
      replies={discussion.replies}
      {refreshDiscussion}
      viewerRevision={viewerRevision + invalidations}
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
