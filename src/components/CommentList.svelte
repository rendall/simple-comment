<script lang="ts">
  import type { Comment, User } from "../lib/simple-comment-types"
  import { createEventDispatcher, tick } from "svelte"
  import { isResponseOk } from "../frontend-utilities"
  import { useMachine } from "@xstate/svelte"
  import { commentDeleteMachine } from "../lib/commentDelete.xstate"
  import { apiRouteHint } from "../lib/public-error"
  import { deleteComment } from "../apiClient"
  import CommentDisplay from "./CommentDisplay.svelte"
  import type { AuthService } from "../lib/auth-service"
  import { useViewerRevision, useWriteFailure } from "../lib/discussion-viewer"

  export let currentUser: User | undefined
  export let authService: AuthService
  export let replies: (Comment & { isNew?: true; isDelete?: true })[] = []
  export let depth: number = 0
  export let showReply = ""
  export let refreshDiscussion: () => void
  export let viewerRevision = 0

  const { state, send } = useMachine(commentDeleteMachine)
  const getViewerRevision = useViewerRevision()
  const writeFailed = useWriteFailure()
  let deleteError: { id: string; message: string; viewer: number } | undefined

  //TODO: Loosen tight coupling of CommentDisplay and CommentList
  // The refactor of splitting one component into CommentList and
  // CommentDisplay created a spaghetti of calls and pass-throughs.
  // For instance, follow what happens when a user presses "Cancel"
  // in CommentInput. Store may be more appropriate here.
  const dispatch = createEventDispatcher()
  const isRoot = depth === 0

  const handleReplyEvent = event => {
    const { commentId } = event.detail
    if (isRoot) showReply = commentId
    dispatch("reply", { commentId })
  }

  const onOpenCommentInput = commentId => () => {
    dispatch("reply", { commentId })
  }

  let nextFocus: HTMLElement[]
  const onDeleteCommentClick = (commentId: string, reason: string | undefined, body: HTMLElement) => () => {
    const row = body.parentElement!
    nextFocus = [
      row.matches(".has-replies") && row,
      row.nextElementSibling,
      row.previousElementSibling,
      row.parentElement!.closest("li.comment"),
      row.closest(".simple-comment-discussion"),
    ].filter(Boolean) as HTMLElement[]
    deleteError = undefined
    send({ type: "DELETE", commentId, reason })
  }

  const onDeleteSuccess = commentDeletedEvent => {
    const { commentId } = commentDeletedEvent.detail
    dispatch("delete", { commentId })
  }

  const deletingStateHandler = async () => {
    const viewer = getViewerRevision()
    const { commentId, reason } = $state.context
    try {
      const response = await deleteComment(commentId, reason)
      if (viewer !== getViewerRevision()) return send("RESET")
      if (isResponseOk(response)) {
        dispatch("delete", { commentId })
        send("SUCCESS")
        await tick()
        const next = nextFocus.find(node => node.isConnected)
        if (viewer === getViewerRevision() && next) {
          next.tabIndex = -1
          next.focus({ preventScroll: true })
        }
      } else throw response
    } catch (error) {
      if (viewer !== getViewerRevision()) return send("RESET")
      writeFailed?.(error, Boolean(reason))
      if (viewer !== getViewerRevision()) return send("RESET")
      send({ type: "ERROR", error })
    }
  }

  const closeReply = onOpenCommentInput("")

  const onPostSuccess = commentPostedEvent => {
    closeReply()
    const { comment } = commentPostedEvent.detail
    dispatch("posted", { comment })
  }

  const onUpdateSuccess = comment => {
    closeReply()
    dispatch("updated", { comment })
  }

  const errorStateHandler = () => {
    const { error, commentId, reason } = $state.context
    if (error && commentId) deleteError = {
      id: commentId,
      viewer: getViewerRevision(),
      message: apiRouteHint(error) || (reason ? "The comment could not be removed. Try again." : "The comment could not be deleted. Try again."),
    }
    send({ type: "RESET" })
  }

  $: if ($state.matches("deleting")) void deletingStateHandler()
  $: if ($state.matches("error")) errorStateHandler()
</script>

<ul class="comment-replies" class:is-root={isRoot} class:is-deep={depth > 4}>
  {#each replies as comment (comment.id)}
    <CommentDisplay
      {authService}
      {comment}
      {currentUser}
      {depth}
      {handleReplyEvent}
      {onDeleteCommentClick}
      isDeleting={$state.matches("deleting") && $state.context.commentId === comment.id}
      deleteError={deleteError?.id === comment.id && deleteError.viewer === viewerRevision ? deleteError.message : ""}
      {onDeleteSuccess}
      {onOpenCommentInput}
      {onPostSuccess}
      {onUpdateSuccess}
      {refreshDiscussion}
      {viewerRevision}
      {showReply}
    />
  {/each}
</ul>
