<script lang="ts">
  export let parent: "discussions" | "review" | undefined = undefined
</script>

<nav aria-label="Breadcrumb">
  <a href="#home">Service home</a>
  {#if parent}
    <span aria-hidden="true">›</span>
    {#if parent === "review"}
      <a href="#review">Back to Moderate comments</a>
    {:else}
      <a href="#discussions">Discussions</a>
    {/if}
  {/if}
</nav>

<style>
  nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.55rem;
    color: #647d94;
    font-size: 0.95rem;
    margin-bottom: 0.65rem;
  }
  a {
    padding-block: 0.25rem;
    color: #125fae;
    text-underline-offset: 0.2em;
  }
</style>
