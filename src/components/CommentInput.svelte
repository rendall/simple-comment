<script lang="ts">
  import { getPublicErrorMessage } from "../lib/public-error"
  import Login from "./Login.svelte"
  import SkeletonCommentInput from "./low-level/SkeletonCommentInput.svelte"
  import { authRejectionMessage } from "../lib/auth-service"
  import type {
    Comment,
    CommentId,
    ServerResponse,
    User,
  } from "../lib/simple-comment-types"
  import type { StateValue } from "xstate"
  import { commentPostMachine } from "../lib/commentPost.xstate"
  import { createEventDispatcher, onDestroy, onMount } from "svelte"
  import { get } from "svelte/store"
  import { fade } from "svelte/transition"
  import { isResponseOk } from "../frontend-utilities"
  import { postComment } from "../apiClient"
  import { useMachine } from "@xstate/svelte"
  import { LoginTab } from "../lib/simple-comment-types"
  import type { AuthOutcomeState, AuthService } from "../lib/auth-service"
  import { useViewerRevision, useWriteFailure } from "../lib/discussion-viewer"
  export let currentUser: User | undefined
  export let commentId: CommentId
  export let authService: AuthService
  export let onCancel: (() => void) | null = null
  export let autofocus = false
  export let placeholder = "Your comment"

  export let commentText = ""
  export let posting = false
  let writer = currentUser?.id
  let authStatus = ""
  let showSessionStatus = false
  let sessionStatusTimer: ReturnType<typeof setTimeout> | undefined
  let textareaRef: HTMLTextAreaElement
  let textAreaWidth = "100%"
  let textAreaHeight = "7rem"
  let loginTabSelect: LoginTab = LoginTab.guest
  let pendingAuth: { requestId: string; accountOnly: boolean } | undefined
  let authOutcomeUser: User | undefined = undefined

  const { state, send } = useMachine(commentPostMachine)
  $: sessionState = authService.sessionState
  const getViewerRevision = useViewerRevision()
  const writeFailed = useWriteFailure()
  let requestViewer: number
  const dispatch = createEventDispatcher()

  const onSubmit = e => {
    e.preventDefault()
    if (submitDisabled) return
    authStatus = ""
    send({ type: "SUBMIT" })
  }

  const updateSessionStatus = (pending: boolean) => {
    clearTimeout(sessionStatusTimer)
    if (pending) {
      sessionStatusTimer = setTimeout(() => {
        showSessionStatus = true
      }, 2000)
    } else {
      showSessionStatus = false
    }
  }

  const fadeSessionStatus = (node: Element, duration: number) =>
    fade(node, {
      duration: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? 0
        : duration,
    })

  const validatingStateHandler = () => {
    if (loginTabSelect === LoginTab.guest && !hasText) {
      send({ type: "ERROR", error: "Comment is required." })
      return
    }
    const hasCurrentUser = currentUser !== undefined || authOutcomeUser !== undefined
    if (hasCurrentUser) send({ type: "SUCCESS" })
    else send("LOG_IN")
  }

  const validatedStateHandler = () => {
    if (hasText && commentId) send("POST")
    else send("RESET")
  }

  const loggingInStateHandler = () => {
    if (pendingAuth) return

    const { requestId, rejection } = authService.requestAuth("comment-submit")
    if (rejection) {
      authStatus = authRejectionMessage(rejection)
      send("RESET")
      return
    }

    // A parent arriving during authentication cannot turn sign-in into a post.
    pendingAuth = { requestId, accountOnly }
    handleAuthOutcome(get(authService.authOutcome))
  }

  const handleAuthOutcome = (authOutcome: AuthOutcomeState) => {
    if (!pendingAuth || authOutcome.status === "none") return
    if (authOutcome.requestId !== pendingAuth.requestId) return
    const { accountOnly } = pendingAuth
    pendingAuth = undefined

    switch (authOutcome.status) {
      case "success":
        authOutcomeUser = authOutcome.user
        dispatch("authenticated")
        authService.clearAuthOutcome(authOutcome.requestId)
        send(accountOnly ? "RESET" : "SUCCESS")
        break

      case "localValidationError":
      case "remoteError":
      case "cancelled":
        // Login owns authentication feedback. Keep the draft for the next submission.
        authService.clearAuthOutcome(authOutcome.requestId)
        send("RESET")
        break

      default:
        break
    }
  }

  const unsubscribeAuthOutcome =
    authService.authOutcome.subscribe(handleAuthOutcome)

  const postingStateHandler = async () => {
    requestViewer = getViewerRevision()
    try {
      const response = await postComment(commentId, commentText)
      if (requestViewer !== getViewerRevision()) return send("RESET")
      if (isResponseOk(response)) send({ type: "SUCCESS", response })
      else throw response
    } catch (error) {
      if (requestViewer !== getViewerRevision()) return send("RESET")
      writeFailed?.(error)
      send({ type: "ERROR", error })
    }
  }

  const postedStateHandler = () => {
    const { response } = $state.context
    if (!response) {
      console.warn("'posted' state reached without corresponding response")
      return
    }
    const { body } = response as ServerResponse<Comment>
    if (requestViewer === getViewerRevision()) {
      commentText = ""
      dispatch("posted", { comment: body })
    }
    send({ type: "RESET" })
  }

  const dismissEmptyReply = (event: KeyboardEvent) => {
    if (event.key === "Escape" && onCancel && !commentText && !isProcessing &&
      !event.isComposing && document.activeElement === textareaRef && !document.querySelector("dialog[open]"))
      onCancel()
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
    if (onCancel) textareaRef.focus({ preventScroll: true })
    resizeObserver.observe(textareaRef)
  })

  onDestroy(() => {
    clearTimeout(sessionStatusTimer)
    unsubscribeAuthOutcome()

    if (pendingAuth) {
      authService.cancelAuthRequest(pendingAuth.requestId)
    }
  })

  // Only a matching sign-in can transfer a submitted reply to its new owner.
  const changeWriter = (id?: string) => {
    if (onCancel && writer !== id && (!id || authOutcomeUser?.id !== id)) commentText = ""
    writer = id
    if (id) authOutcomeUser = undefined
  }
  $: changeWriter(currentUser?.id)

  $: {
    const stateHandlers: [string, () => void][] = [
      ["validating", validatingStateHandler],
      ["validated", validatedStateHandler],
      ["loggingIn", loggingInStateHandler],
      ["posting", postingStateHandler],
      ["posted", postedStateHandler],
    ]

    stateHandlers.forEach(([stateValue, stateHandler]) => {
      if ($state.value === stateValue) stateHandler()
    })
  }

  // Keep a pending post mounted if the reader opens a reply.
  $: posting = $state.value === "posting"
  $: isProcessing = (
    ["validating", "loggingIn", "posting", "deleting"] as StateValue[]
  ).includes($state.value)

  $: checkingSession =
    currentUser === undefined &&
    ($sessionState === "idle" || $sessionState === "verifying")
  $: updateSessionStatus(checkingSession && !isProcessing)

  $: hasText = onCancel ? commentText.trim().length > 0 : commentText.length > 0
  $: accountOnly = !currentUser && !authOutcomeUser &&
    (hasText ? !commentId : loginTabSelect !== LoginTab.guest)
  $: submitDisabled = checkingSession || isProcessing ||
    (!accountOnly && (!commentId || (!!onCancel && !hasText)))
  $: buttonCopy = accountOnly
    ? loginTabSelect === LoginTab.guest ? "Continue as guest" : loginTabSelect === LoginTab.signup ? "Sign up" : "Log in"
    : onCancel ? "Reply" : "Add comment"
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
    on:keydown={dismissEmptyReply}
    bind:value={commentText}
    required={loginTabSelect === LoginTab.guest}
    {autofocus}
    {placeholder}
    dir="auto"></textarea>
  <Login {authService} {currentUser} bind:selectedTab={loginTabSelect} />
  {#if $state.matches("error")}
    <p class="is-error" role="alert">
      {#if $state.context.error === "Comment is required."}
        Comment is required.
      {:else}
        {getPublicErrorMessage($state.context.error, "post")}{commentText ? " Your draft is still here." : ""}
      {/if}
    </p>
  {/if}
  <div role="status">
    {#if showSessionStatus}
      <p in:fadeSessionStatus={250} out:fadeSessionStatus={150}>
        Checking your session…
      </p>
    {:else if authStatus}
      <p>{authStatus}</p>
    {/if}
  </div>
  {#if onCancel || !currentUser || hasText}
    <div class="button-row">
      {#if onCancel !== null}
        <button class="comment-cancel-button" type="button" on:click={onCancel}
          >Cancel</button
        >
      {/if}
      <button
        class="comment-submit-button"
        type="submit"
        disabled={submitDisabled}>{buttonCopy}</button
      >
    </div>
  {/if}
</form>
