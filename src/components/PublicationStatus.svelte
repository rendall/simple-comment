<script lang="ts">
  export let manual = false
  export let reason: string | null | undefined = undefined
</script>

<div class="comment-publication-status" role="status">
  <strong>{manual ? "Unpublished" : "Awaiting moderation"}</strong>
  {#if reason}
    <div><span>Reason</span> <bdi>{reason}</bdi></div>
  {/if}
</div>
