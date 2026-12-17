<script module lang="ts">
  import { idIconDataUrl } from "../frontend-utilities"

  const avatarPlaceholder =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
  const pendingAvatars = new WeakMap<Element, () => void>()
  let avatarObserver: IntersectionObserver | null | undefined

  const releaseAvatar = (image: Element) => {
    if (pendingAvatars.delete(image)) avatarObserver?.unobserve(image)
  }

  const loadVisibleAvatars = (entries: IntersectionObserverEntry[]) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      const load = pendingAvatars.get(target)
      if (!load) continue
      releaseAvatar(target)
      load()
    }
  }

  const getAvatarObserver = () => {
    if (avatarObserver !== undefined) return avatarObserver
    try {
      avatarObserver =
        typeof IntersectionObserver === "function"
          ? new IntersectionObserver(loadVisibleAvatars)
          : null
    } catch {
      avatarObserver = null
    }
    return avatarObserver
  }

  const deferAvatar = (image: HTMLImageElement, seed: string) => {
    let generated = false
    const generate = () => {
      image.src = idIconDataUrl(seed)
      generated = true
    }

    const observer = getAvatarObserver()
    if (observer) {
      pendingAvatars.set(image, generate)
      observer.observe(image)
    } else {
      generate()
    }

    return {
      update(nextSeed: string) {
        if (seed === nextSeed) return
        seed = nextSeed
        if (generated) generate()
      },
      destroy: () => releaseAvatar(image),
    }
  }
</script>

<script lang="ts">
  import { onMount, tick } from "svelte"
  import { isRtl } from "../lib/shared-utilities"
  import { loadCommentMarkdown } from "../lib/comment-markdown-loader"
  import type { CommentMarkdownRenderer } from "../lib/comment-markdown-loader"
  import {
    longFormatDate,
    shortFormatDate,
    toParagraphs,
  } from "../frontend-utilities"
  import type { Comment, ServerResponseError, User } from "../lib/simple-comment-types"
  import { apiRouteHint } from "../lib/public-error"
  import { approveComment, holdComment } from "../apiClient"
  import SkeletonCommentDelete from "./low-level/SkeletonCommentDelete.svelte"
  import CommentList from "./CommentList.svelte"
  import CommentInput from "./CommentInput.svelte"
  import CommentEdit from "./CommentEdit.svelte"
  import type { AuthService } from "../lib/auth-service"
  import { useViewerRevision, useWriteFailure } from "../lib/discussion-viewer"

  export let comment: (Comment & { isNew?: true }) | undefined = undefined
  export let showReply: string
  export let currentUser: User | undefined
  export let authService: AuthService
  export let onDeleteSuccess
  export let onDeleteCommentClick
  export let onOpenCommentInput
  export let onPostSuccess
  export let onUpdateSuccess
  export let depth
  export let handleReplyEvent
  export let refreshDiscussion: () => void
  export let isDeleting = false
  export let deleteError = ""
  export let viewerRevision = 0

  const isRoot = depth === 0

  let confirming = false
  let submitted = false
  let deleteButton: HTMLButtonElement
  let replyButton: HTMLButtonElement
  let removalReason = ""
  let isEditing = false
  let openMenu: {
    authorId?: string
    showReply: string
    isHeld: boolean
    canEdit: boolean
  } | undefined
  let actionButton: HTMLButtonElement
  let unpublishButton: HTMLButtonElement
  let reasonInput: HTMLTextAreaElement
  let staleText: string | undefined
  let isApproving = false
  let approvalError = ""
  let isEnteringHoldReason = false
  let holdReason = ""
  let isHiding = false
  let holdError = ""
  const getViewerRevision = useViewerRevision()
  const writeFailed = useWriteFailure()
  let visibleViewer = viewerRevision

  const closeHoldForm = () => {
    isEnteringHoldReason = false
    holdReason = ""
  }

  const changeViewer = (revision: number) => {
    if (revision === visibleViewer) return
    visibleViewer = revision
    staleText = undefined
    approvalError = ""
    isApproving = false
    holdError = ""
    isHiding = false
    closeHoldForm()
    removalReason = ""
    confirming = false
    isEditing = false
    openMenu = undefined
  }
  $: changeViewer(viewerRevision)

  let commentBodyHeight = 74
  let commentBodyRef
  let canEdit: (comment: Comment) => boolean
  let canDelete: (comment: Comment) => boolean
  const renderMarkdownSafely = (render: CommentMarkdownRenderer, source: string) => {
    try {
      return render(source)
    } catch {
      return null
    }
  }
  $: isHeld = comment?.isApproved === false
  $: own = currentUser && currentUser.id === comment?.user?.id
  $: deletion = own ? "Delete" : "Remove"
  $: manual = comment?.isManuallyHeld
  $: publication = manual ? "Unpublished." : "Awaiting moderation."
  $: canApprove = isHeld && comment?.text !== null && currentUser?.isModerator
  $: canHide = comment && !comment.dateDeleted && !isHeld && comment.text !== null && currentUser?.isModerator

  $: if (isEnteringHoldReason && !canHide) closeHoldForm()

  $: if (!canApprove || comment.text !== staleText) staleText = undefined

  const openHoldForm = async () => {
    holdError = ""
    isEnteringHoldReason = true
    await tick()
    reasonInput?.focus()
  }

  const cancelHold = async () => {
    closeHoldForm()
    holdError = ""
    await tick()
    unpublishButton?.focus()
  }

  const restoreActionFocus = async () => {
    await tick()
    if (document.activeElement === document.body) actionButton?.focus()
  }

  const onHide = async () => {
    const reason = holdReason.trim()
    if (!comment || !canHide || !reason || isHiding) return
    const viewer = getViewerRevision()
    isHiding = true
    holdError = ""
    try {
      await holdComment(comment.id, reason)
      if (viewer !== getViewerRevision()) return
      closeHoldForm()
      refreshDiscussion()
      void restoreActionFocus()
    } catch (error) {
      if (viewer !== getViewerRevision()) return
      writeFailed?.(error, true)
      const status = (error as ServerResponseError)?.status
      if (status === 401 || status === 403) {
        closeHoldForm()
        holdError = "You no longer have permission to unpublish this comment."
      } else if (status === 409) {
        holdError = "This comment is already out of public view. Review its current state."
        closeHoldForm()
        refreshDiscussion()
        void restoreActionFocus()
      } else {
        holdError = apiRouteHint(error) || "The comment could not be unpublished. Try again."
      }
    } finally {
      if (viewer === getViewerRevision()) isHiding = false
    }
  }

  const onApprove = async () => {
    if (!canApprove || !comment || comment.text === null || isApproving || comment.text === staleText) return
    const reviewed = comment.text
    const viewer = getViewerRevision()
    isApproving = true
    approvalError = ""
    try {
      await approveComment(comment.id, reviewed)
      if (viewer !== getViewerRevision()) return
      holdError = ""
      refreshDiscussion()
      void restoreActionFocus()
    } catch (error) {
      if (viewer !== getViewerRevision()) return
      writeFailed?.(error, true)
      if ((error as ServerResponseError)?.status === 409) {
        staleText = reviewed
        approvalError = "This comment changed. Review the updated text before trying again."
        refreshDiscussion()
      } else {
        approvalError = apiRouteHint(error) || (manual ? "The comment could not be published. Try again." : "The comment could not be approved. Try again.")
      }
    } finally {
      if (viewer === getViewerRevision()) isApproving = false
    }
  }

  const onEditClick = (comment: Comment) => {
    const commentId = comment?.id
    onOpenCommentInput(commentId)()
    isEditing = true
  }

  const onCancelEditClick = () => {
    isEditing = false
    onCloseCommentInput()
  }

  const onCloseCommentInput = onOpenCommentInput("")

  // Animate only the occupied space. Replace the form synchronously so an
  // outgoing editor never receives keystrokes or captures the next click.
  let movement: Animation
  let replying = false
  const resizeReply = async (opening: boolean) => {
    if (replying === opening) return
    replying = opening
    const body = commentBodyRef
    const before = body?.offsetHeight
    movement?.cancel()
    if (!body?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    await tick()
    if (replying === opening && body.isConnected)
      movement = body.animate(
        [{height: before + "px"}, {height: body.offsetHeight + "px"}],
        {id: "reply", duration: 180, easing: "ease-out"}
      )
  }
  $: resizeReply(showReply === comment.id && !isEditing)

  // An independently scrolling thread can keep its own anchor while the
  // top-level composer above it changes the document scroll position.
  const switchReply = async (opening: boolean) => {
    const body = commentBodyRef
    const top = body.getBoundingClientRect().top
    onOpenCommentInput(opening ? comment.id : "")()
    await tick()
    await tick()
    if (!opening) replyButton?.focus({ preventScroll: true })
    const shift = body.getBoundingClientRect().top - top
    if (shift && body.isConnected) window.scrollBy(0, shift)
  }

  const onCommentUpdated = (updated: Comment) => {
    isEditing = false
    onUpdateSuccess(updated)
  }

  const showConfirmation = (dialog: HTMLDialogElement) => {
    dialog.onkeydown = event => {
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault()
        return dismiss()
      }
      if (event.key !== "Tab") return
      event.preventDefault()
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>(":enabled"))
      const i = controls.indexOf(document.activeElement as HTMLElement)
      controls[(i + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus()
    }
    dialog.showModal()
    dialog.querySelector("button")?.focus()
  }

  const dismiss = async () => {
    if (isDeleting) return
    confirming = false
    removalReason = ""
    await tick()
    deleteButton?.focus()
  }

  const confirmDeletion = () => {
    if (isDeleting || !canDelete(comment) || (!own && !removalReason.trim())) return
    submitted = true
    onDeleteCommentClick(comment.id, own ? undefined : removalReason.trim(), commentBodyRef)()
  }

  onMount(() => {
    commentBodyHeight = commentBodyRef?.offsetHeight ?? 74
  })

  $: {
    // Can edit for two hours
    canEdit = (comment: Comment): boolean =>
      currentUser &&
      currentUser?.id === comment.user?.id &&
      new Date().valueOf() - new Date(comment.dateCreated).valueOf() <= 7200000
    canDelete = (comment: Comment): boolean =>
      Boolean(currentUser && (currentUser.isModerator || currentUser.id === comment.user?.id))
  }

  // CommentList keys rows by comment ID and changeViewer handles identity and roles.
  // A refresh can replace the comment object without changing any menu actions.
  const toggleActions = () => {
    openMenu = openMenu ? undefined : { authorId: comment.user?.id, showReply, isHeld, canEdit: canEdit(comment) }
  }

  $: if (openMenu && (
    openMenu.showReply !== showReply ||
    openMenu.authorId !== comment.user?.id ||
    openMenu.isHeld !== isHeld ||
    openMenu.canEdit !== canEdit(comment) ||
    comment.dateDeleted || comment.text === null
  )) {
    openMenu = undefined
  }

  $: if (!openMenu && confirming) {
    confirming = false
    removalReason = ""
  }

  const closeActions = (event: KeyboardEvent) => {
    if (openMenu && event.key === "Escape") {
      openMenu = undefined
      actionButton.focus()
    }
  }
</script>

<li
  class="comment"
  id={comment.id}
  class:is-root={isRoot}
  class:is-deleted={comment.dateDeleted}
  class:has-replies={comment.replies?.length > 0}
  class:is-new={comment.isNew}
  class:is-open={showReply === comment.id}
  class:is-rtl={isRtl(comment.text)}
>
  {#if confirming}
    <dialog aria-label={deletion + " comment"} use:showConfirmation on:cancel|preventDefault={dismiss}>
      <h3>{deletion} comment</h3>
      <p>The comment text will be removed. Visible replies will stay in the thread.</p>
      {#if !own}
        <p>Only the original author and moderators can see the reason.</p>
        <label>
          Reason for removal (required)
          <textarea dir="auto" bind:value={removalReason} required disabled={isDeleting}></textarea>
        </label>
      {/if}
      {#if submitted && deleteError}<p role="alert">{deleteError}</p>{/if}
      <div class="button-row">
        <button disabled={isDeleting} on:click={dismiss}>Cancel</button>
        <button class="confirm-delete" disabled={isDeleting || (!own && !removalReason.trim())}
          on:click={confirmDeletion}>{deletion} comment</button>
      </div>
    </dialog>
  {/if}
  {#if isDeleting && !comment.dateDeleted}
    <SkeletonCommentDelete commentHeight={commentBodyHeight} />
  {:else if comment.dateDeleted}
    <header class="comment-header">
      <div class="user-avatar">
        <div class="gray-block"></div>
      </div>
      <div class="comment-info">
        <div class="user-name">
          <div class="gray-block"></div>
          <div class="gray-block"></div>
        </div>
        <div class="comment-date">
          <div class="gray-block"></div>
        </div>
      </div>
    </header>
    <article class="comment-body">
      <p>Comment unavailable since {longFormatDate(comment.dateDeleted)}</p>
      {#if comment.deletedReason}<p dir="auto">{comment.deletedReason}</p>{/if}
    </article>
  {:else if isHeld && comment.text === null}
    <article class="comment-body">
      <p class="comment-publication-status" role="status">{publication}</p>
    </article>
  {:else}
    <header class="comment-header">
      <div class="user-avatar">
        <img
          src={avatarPlaceholder}
          use:deferAvatar={comment.user?.id ?? comment.id}
          alt={`${comment.user?.name ?? "Anonymous"} avatar`}
        />
      </div>
      <div class="comment-info">
        <p class="user-name" dir="auto">
          {comment.user?.name ?? "Anonymous"}
        </p>
        <p
          class="comment-date"
          dir="auto"
          title={longFormatDate(comment.dateCreated)}
        >
          {shortFormatDate(comment.dateCreated)}
        </p>
      </div>
    </header>
    <article class="comment-body" bind:this={commentBodyRef}>
      {#if isHeld}
        <p class="comment-publication-status" role="status">
          {publication} {#if comment.heldReason}<bdi>{comment.heldReason}</bdi>{/if}
        </p>
      {/if}
      {#if approvalError}
        <p role="alert">{approvalError}</p>
      {/if}
      {#if holdError}
        <p role="alert">{holdError}</p>
      {/if}
      {#if isEditing}
        <CommentEdit
          placeholder="Your edit"
          autofocus={isRoot ? true : false}
          commentId={comment.id}
          commentText={comment.text}
          onCancel={onCancelEditClick}
          {onCommentUpdated}
        />
      {:else if comment.text !== null}
        <div class="comment-markdown" dir="auto">
          {#snippet plainText()}
            {#each toParagraphs(comment.text) as paragraph}
              <p dir="auto">{paragraph}</p>
            {/each}
          {/snippet}
          {#await loadCommentMarkdown()}
            {@render plainText()}
          {:then render}
            {@const renderedMarkdown = renderMarkdownSafely(render, comment.text)}
            {#if renderedMarkdown === null}
              {@render plainText()}
            {:else}
              {@html renderedMarkdown}
            {/if}
          {:catch}
            {@render plainText()}
          {/await}
        </div>
      {/if}
      {#if isEnteringHoldReason && canHide}
        <form class="comment-hold-form" on:submit|preventDefault={onHide}>
          <p>Unpublish takes this comment out of public view. Choose Publish to restore it.</p>
          <p>Only the original author and moderators can see the reason.</p>
          <label>
            Reason for unpublishing (required)
            <textarea bind:this={reasonInput} dir="auto" bind:value={holdReason} required disabled={isHiding}></textarea>
          </label>
          <div class="comment-hold-actions">
            <button type="submit" disabled={isHiding || !holdReason.trim()}>
              {isHiding ? "Unpublishing…" : "Unpublish comment"}
            </button>
            <button type="button" disabled={isHiding} on:click={cancelHold}>
              Cancel
            </button>
          </div>
        </form>
      {:else if showReply === comment.id && !isEditing && !isHeld}
        <CommentInput
          {authService}
          placeholder="Your reply"
          commentId={comment.id}
          {currentUser}
          onCancel={() => switchReply(false)}
          on:posted={onPostSuccess}
        />
      {:else if !isEditing}
        <div
          class="button-row comment-footer"
          class:is-overflow={!!openMenu}
        >
          {#if !isHeld}
            <button
              bind:this={replyButton}
              on:pointerdown={event => {
                // An earlier reply can move this button between press and release.
                const button = event.currentTarget
                if (button.closest(".simple-comment-discussion")?.getAnimations({ subtree: true }).some(animation => animation.id === "reply"))
                  button.setPointerCapture(event.pointerId)
              }}
              on:click={() => switchReply(true)}
              class="comment-reply-button"
              title="Reply to this comment"
            >
              Reply
            </button>
          {/if}
          {#if canDelete(comment)}
            <button
              bind:this={actionButton}
              on:click={toggleActions}
              on:keydown={closeActions}
              class="overflow-menu-button"
              aria-expanded={!!openMenu}
              aria-label={currentUser.isModerator ? undefined : "Show more options for this comment"}
              title={currentUser.isModerator ? "Moderate this comment" : "Show more options for this comment"}
            >{currentUser.isModerator ? "Moderate" : "…"}</button>
          {/if}
          {#if openMenu}
            <div class="overflow-menu">
              {#if canEdit(comment)}
                <button
                  on:keydown={closeActions}
                  on:click={() => onEditClick(comment)}
                  class="comment-edit-button"
                  title="Click EDIT to edit this comment"
                >
                  Edit
                </button>
              {/if}

              {#if canDelete(comment)}
                <button
                  on:keydown={closeActions}
                  bind:this={deleteButton}
                  on:click={() => { submitted = false; confirming = true }}
                  class="comment-delete-button"
                  title={deletion + " this comment"}
                >
                  {deletion}
                </button>
              {/if}

              {#if canApprove}
                <button on:keydown={closeActions} on:click={onApprove} disabled={isApproving || comment.text === staleText}>
                  {#if manual}
                    {isApproving ? "Publishing…" : "Publish"}
                  {:else}
                    {isApproving ? "Approving…" : "Approve"}
                  {/if}
                </button>
              {/if}
              {#if canHide}
                <button bind:this={unpublishButton} on:keydown={closeActions} on:click={openHoldForm}>Unpublish</button>
              {/if}
            </div>
          {/if}
        </div>
      {/if}
    </article>
  {/if}
  {#if comment.replies && comment.replies.length > 0}
    <CommentList
      {authService}
      depth={depth + 1}
      on:delete={onDeleteSuccess}
      on:posted={onPostSuccess}
      on:updated={event => onUpdateSuccess(event.detail.comment)}
      on:reply={handleReplyEvent}
      replies={comment.replies}
      {currentUser}
      {showReply}
      {refreshDiscussion}
      {viewerRevision}
    />
  {/if}
</li>
