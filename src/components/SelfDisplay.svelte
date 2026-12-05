<script lang="ts">
  import { onDestroy } from "svelte"
  import SkeletonText from "./low-level/SkeletonText.svelte"
  import type {
    AuthRuntimeSnapshot,
    AuthService,
  } from "../lib/auth-service"
  import type { SelfProfile, User } from "../lib/simple-comment-types"
  import { isValidResult, validateDisplayName } from "../lib/shared-utilities"
  import { fade } from "svelte/transition"
  import { idIconDataUrl } from "../frontend-utilities"

  export let authService: AuthService
  export let currentUser: User | undefined = undefined

  let authState: AuthRuntimeSnapshot["state"] | undefined
  let authNextEvents: AuthRuntimeSnapshot["nextEvents"] = []
  let isProcessing: boolean
  let viewerId: string | undefined
  let viewerRevision = 0
  let editingName = false
  let savingName = false
  let proposedName = ""
  let nameError = ""
  let reviewingNames = false
  const loadNameReviewPanel = () => import("./NameReviewPanel.svelte")
  $: nameModeration = (currentUser as SelfProfile | undefined)?.nameModeration

  const changeViewer = (id: string | undefined) => {
    if (id === viewerId) return
    viewerId = id
    viewerRevision++
    editingName = false
    reviewingNames = false
    savingName = false
    proposedName = ""
    nameError = ""
  }
  $: changeViewer(currentUser?.id)

  const saveName = async (event: SubmitEvent) => {
    event.preventDefault()
    if (savingName) return
    const check = validateDisplayName(proposedName)
    if (!isValidResult(check)) {
      nameError = check.reason
      return
    }
    const revision = viewerRevision
    savingName = true
    nameError = ""
    try {
      await authService.updateDisplayName(proposedName)
      if (revision === viewerRevision) {
        editingName = false
        proposedName = ""
      }
    } catch (error) {
      if (revision === viewerRevision)
        nameError = error instanceof Error ? error.message : "Could not save your display name."
    } finally {
      if (revision === viewerRevision) savingName = false
    }
  }

  const unsubscribeAuthRuntimeSnapshot = authService.authRuntimeSnapshot.subscribe(
    ({ state, nextEvents }) => {
      authState = state
      authNextEvents = nextEvents
    }
  )

  onDestroy(() => {
    viewerRevision++
    unsubscribeAuthRuntimeSnapshot()
  })

  $: {
    isProcessing =
      authState === undefined ||
      authState === "verifying" ||
      authState === "loggingIn" ||
      authState === "loggingOut"
  }
  const onLogoutClick = async (e: Event) => {
    e.preventDefault()
    await authService.logout()
  }
</script>

<div
  class="self-display-container"
  class:is-closed={!isProcessing && !currentUser}
  class:has-account={!!currentUser}
>
  {#if isProcessing}
    <section class="skeleton self-display" transition:fade>
      <div class="self-avatar skeleton"><SkeletonText avatar /></div>
      <div class="self-info">
        <h2><SkeletonText width="30%" height="1.2rem" /></h2>
        <p><SkeletonText width="50%" /></p>
        <p><SkeletonText width="45%" /></p>
      </div>
      <div><SkeletonText width="7rem" height="2rem" /></div>
    </section>
  {/if}

  {#if currentUser}
    <section class="self-display" id="self-display">
      <div class="self-avatar">
        <img src={idIconDataUrl(currentUser.id)} alt="" />
      </div>
      <div class="self-info">
        <h2 id="self-user-name" dir="auto">{currentUser.name}</h2>
        <p id="self-user-id">
          @{currentUser.id}
          {currentUser.isAdmin ? "(admin)" : ""}
        </p>
        <p id="self-email">{currentUser.email}</p>
      </div>
      {#if authNextEvents.includes("LOGOUT")}
        <button id="log-out-button" on:click={onLogoutClick}>Log out</button>
      {/if}
    </section>
    {#if nameModeration?.pendingName}
      <p role="status">Your proposed display name <bdi>{nameModeration.pendingName}</bdi> is awaiting review.</p>
    {:else if nameModeration?.manuallyHeld}
      <p role="status">Your public display name is hidden. You can submit a replacement for review.</p>
    {/if}
    {#if editingName}
      <form on:submit={saveName}>
        <label>Proposed display name <input bind:value={proposedName} required /></label>
        <button type="submit" disabled={savingName}>Save display name</button>
        <button type="button" disabled={savingName} on:click={() => { editingName = false; nameError = "" }}>Cancel</button>
        {#if nameError}<p role="alert">{nameError}</p>{/if}
      </form>
    {:else}
      <button type="button" on:click={() => editingName = true}>Change display name</button>
    {/if}
    {#if currentUser.isModerator}
      {#key currentUser.id}
        <button type="button" aria-expanded={reviewingNames} on:click={() => reviewingNames = !reviewingNames}>Review display names</button>
        {#if reviewingNames}
          {#await loadNameReviewPanel()}
            <p role="status">Loading name review…</p>
          {:then { default: NameReviewPanel }}
            <svelte:component this={NameReviewPanel} />
          {:catch}
            <p role="alert">Could not open name review.</p>
          {/await}
        {/if}
      {/key}
    {/if}
  {/if}
</div>

<style lang="scss">
  .self-display-container {
    display: block;
    height: 10rem;
    max-height: 10rem; /* Set the initial max-height */
    overflow: hidden; /* Hide content that exceeds the max-height */
    position: relative;
    transition: max-height 0.3s ease; /* Add a smooth transition effect */
    width: 100%;

    &.has-account {
      height: auto;
      max-height: none;
    }

    &.is-closed {
      max-height: 0;
    }

    .self-display.skeleton {
      position: absolute;
      width: 100%;
    }
  }
</style>
