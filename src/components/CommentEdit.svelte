<script lang="ts">
  import { getPublicErrorMessage } from "../lib/public-error"
  import SkeletonCommentInput from "./low-level/SkeletonCommentInput.svelte"
  import type { Comment, CommentId } from "../lib/simple-comment-types"
  import type { StateValue } from "xstate"
  import { commentEditMachine } from "../lib/commentEdit.xstate"
  import { onMount } from "svelte"
  import { putComment } from "../apiClient"
  import { useMachine } from "@xstate/svelte"
  import { useViewerRevision, useWriteFailure } from "../lib/discussion-viewer"
  export let commentId: CommentId
  export let onCancel = null
  export let expired = false
  export let autofocus = false
  export let placeholder = "Your comment"
  export let commentText = ""
  export let onCommentUpdated: (comment: Comment) => void

  let textareaRef
  let textAreaWidth = "100%"
  let textAreaHeight = "7rem"
  // A discussion refresh can replace the comment while this editor is open.
  const originalText = commentText
  let draft = originalText
  let errorText = ""

  const { state, send } = useMachine(commentEditMachine)
  const getViewerRevision = useViewerRevision()
  const writeFailed = useWriteFailure()
  let requestViewer: number

  const onSubmit = e => {
    e.preventDefault()
    if (expired) return
    errorText = ""
    send({ type: "SUBMIT", commentId })
  }

  const updatingStateHandler = async () => {
    if (draft === originalText || draft.trim() === "") {
      if (onCancel) onCancel()
      return
    }
    requestViewer = getViewerRevision()
    try {
      const response = await putComment(commentId, draft)
      if (requestViewer !== getViewerRevision()) return
      if (response.ok) send({ type: "SUCCESS", comment: response.body })
      else throw response
    } catch (error) {
      if (requestViewer !== getViewerRevision()) return
      writeFailed?.(error)
      send({ type: "ERROR", error })
    }
  }

  const updatedStateHandler = () => {
    const { comment } = $state.context
    if (comment && requestViewer === getViewerRevision()) onCommentUpdated(comment)
    send({ type: "RESET" })
  }

  const errorStateHandler = () => {
    errorText = getPublicErrorMessage($state.context.error, "edit")
    send({ type: "RESET" })
  }

  const resizeObserver = new ResizeObserver(([textArea]) => {
    if (isProcessing) return
    const { inlineSize, blockSize } = textArea.borderBoxSize[0] ?? {
      inlineSize: "100%",
      blockSize: "7rem",
    }
    textAreaWidth = `${inlineSize}px`
    textAreaHeight = `${blockSize}px`
  })

  onMount(() => {
    resizeObserver.observe(textareaRef)
  })

  $: {
    const stateHandlers: [StateValue, () => void][] = [
      ["updating", updatingStateHandler],
      ["updated", updatedStateHandler],
      ["error", errorStateHandler],
    ]

    stateHandlers.forEach(([stateValue, stateHandler]) => {
      if ($state.value === stateValue) stateHandler()
    })
  }

  $: isProcessing = (["updating"] as StateValue[]).includes($state.value)
</script>

<SkeletonCommentInput
  width={textAreaWidth}
  height={textAreaHeight}
  isHidden={!isProcessing}
/>
<form class="comment-form" class:is-hidden={isProcessing} on:submit={onSubmit}>
  <!-- svelte-ignore a11y-autofocus -->
  <textarea
    class="comment-field"
    bind:this={textareaRef}
    bind:value={draft}
    readonly={expired}
    {autofocus}
    {placeholder}
    dir="auto"
  ></textarea>
  {#if expired}
    <p role="status">This comment is public and the two-hour editing window has closed. You can copy your draft before selecting Cancel.</p>
  {:else if errorText}
    <p class="is-error" role="alert">{errorText} Your draft is still here.</p>
  {/if}
  <div class="button-row">
    {#if onCancel !== null}
      <button class="comment-cancel-button" type="button" on:click={onCancel}>
        Cancel
      </button>
    {/if}
    <button class="comment-update-button" type="submit" disabled={expired}>Save changes</button>
  </div>
</form>
