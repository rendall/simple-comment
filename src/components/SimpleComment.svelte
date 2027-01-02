<script lang="ts">
  import type { Webpage } from "../lib/webpage"
  import { onDestroy, onMount } from "svelte"
  import { createAuthService } from "../lib/auth-service"
  import type { User } from "../lib/simple-comment-types"
  import DiscussionDisplay from "./DiscussionDisplay.svelte"
  import SelfDisplay from "./SelfDisplay.svelte"
  export let webpage: Webpage | undefined = undefined
  export let discussionId
  export let title
  export let currentUser: User | undefined = undefined

  const authService = createAuthService({
    initialUser: currentUser,
  })
  let restoring = !currentUser
  let viewerRevision = 0
  const getViewerRevision = () => viewerRevision
  const unsubscribeAuthCurrentUser = authService.currentUser.subscribe(
    value => {
      if (
        currentUser?.id !== value?.id ||
        currentUser?.isModerator !== value?.isModerator ||
        currentUser?.isAdmin !== value?.isAdmin
      ) viewerRevision++
      currentUser = value
    }
  )

  onMount(() => {
    authService.init().finally(() => restoring = false)
  })

  onDestroy(() => {
    unsubscribeAuthCurrentUser()
    authService.destroy()
  })
</script>

<section class="simple-comment">
  <SelfDisplay {authService} {currentUser} />
  {#key discussionId}
    <DiscussionDisplay {webpage} {authService} {currentUser} {discussionId} {title} {viewerRevision} {getViewerRevision} {restoring} />
  {/key}
</section>
