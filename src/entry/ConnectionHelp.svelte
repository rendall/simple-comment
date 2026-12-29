<script lang="ts">
  import { issueForm } from "./connection-report"

  export let screen: "error" | "missing" | "other"
  export let stillMissing: boolean
  export let checkedFooter: boolean
  export let send: (event: string) => void

  const docs = "https://github.com/rendall/simple-comment/blob/master/docs/"
</script>

{#snippet assistant()}
  <button type="button" on:click={() => send("MESSAGE")}>Prepare a message for my AI assistant</button>
{/snippet}

{#snippet help()}
  <div class="row">
    <button type="button" on:click={() => send("REPORT")}>Get help on GitHub</button>
    {@render assistant()}
  </div>
{/snippet}

{#snippet retry()}
  <button type="button" on:click={() => send("RETRY_PAGE")}>Check my page again</button>
{/snippet}

<button type="button" class="link" on:click={() => send("OBSERVE")}>Change my answer</button>

{#if screen === "error"}
  <h2 tabindex="-1">Let’s find out what happened</h2>
  <p>Leave the widget code in place. Keep the wording of the error handy. You can ask us for help right away.</p>
  <button type="button" class="primary" on:click={() => send("REPORT")}>Get help on GitHub</button>
  <p class="hint">GitHub issues are public. You can review your message before you share it.
    You can also <a href={issueForm} target="_blank" rel="noopener noreferrer">open a blank issue</a>.</p>

  <h3>What does the message say?</h3>
  <details>
    <summary>My website doesn’t have permission</summary>
    <p>Check the address in your browser after the page opens. Even a change to <code>www</code> can make a difference.</p>
    <button type="button" on:click={() => send("ACCESS")}>Check website access</button>
  </details>
  <details>
    <summary>This page can’t start a discussion</summary>
    <p>Your website may have access while automatic creation is off. You can prepare the discussion yourself or choose an existing one.</p>
    <button type="button" on:click={() => send("CHOOSE")}>Choose or prepare a discussion</button>
  </details>
  <details>
    <summary>I can’t post a comment</summary>
    <p>If the page says “Awaiting moderation”, check <strong>Review comments</strong> in Service Home before posting again.
      If it asks you to sign in, sign in on the page.</p>
    <a href={docs + "CONFIGURATION.md#partitioned-sessions"} target="_blank" rel="noopener noreferrer">Help with sign-in</a>
  </details>
  <details>
    <summary>I see a different message</summary>
    <p>Keep a copy of the message and remove private information. We can help you describe the problem.</p>
    <div class="row">
      <button type="button" on:click={() => send("REPORT")}>Prepare my report</button>
      {@render assistant()}
    </div>
  </details>
  <div class="actions">{@render retry()}</div>
{:else if screen === "missing"}
  <h2 tabindex="-1">Have you already added the Simple Comment code?</h2>
  <p>This includes code in a template that you use for several pages.</p>
  <details>
    <summary>Yes, I’ve added it</summary>
    <p>{#if !checkedFooter}Reload the published page and scroll past the footer.{/if} Make sure the file or template you published belongs to this page. Keep the existing code in place.</p>
    <div class="row">
      {@render retry()}
      <button type="button" on:click={() => send("STILL_MISSING")}>It’s still missing</button>
    </div>
  </details>
  <details>
    <summary>I’m not sure</summary>
    <p>Look for <code>simple-comment.js</code> in your editor, in the page and its template.
      If you find it, keep that copy. If you can’t check, we can help.</p>
    <div class="row">
      <button type="button" on:click={() => send("FOUND_CODE")}>I found the code</button>
      <button type="button" on:click={() => send("OPTIONS")}>There’s no code yet</button>
      {@render assistant()}
    </div>
  </details>
  <button type="button" class="link" on:click={() => send("OPTIONS")}>No, I need the code</button>
  <div class="actions">{@render help()}</div>
{:else}
  <h2 tabindex="-1">What do you see?</h2>
  {#if stillMissing}
    <p>We couldn’t tell why the comment box is missing. We can help you describe what you’ve checked.</p>
    {@render help()}
  {:else}
    <p>Choose the closest description, or ask us for help.</p>
  {/if}
  <details>
    <summary>I can see the code I pasted</summary>
    <p>Your editor may have treated the code as text. Remove the printed text and use an HTML block that allows scripts.</p>
    <button type="button" on:click={() => send("BUILDER")}>Help with my website builder</button>
  </details>
  <details>
    <summary>It keeps saying it’s loading</summary>
    <p>Reload the published page. If it still says it’s loading, check that the code came from your live comment service.
      A private preview may ask visitors to sign in.</p>
  </details>
  <details>
    <summary>I see comments from another page</summary>
    <p>Leave the comments where they are. Check which discussion this page opens before changing the code.</p>
    <button type="button" on:click={() => send("COMPARE")}>Check which discussion this page uses</button>
  </details>
  <details>
    <summary>The comment box looks unstyled</summary>
    <p>If you use our standard styling, compare the stylesheet address with the one in your widget code.
      Correct that address if needed and publish again.</p>
    <button type="button" on:click={() => send("CODE")}>Show the code</button>
  </details>
  <details>
    <summary>My comment didn’t appear</summary>
    <p>Look for “Awaiting moderation”. Check <strong>Review comments</strong> in Service Home before submitting it again.</p>
    <a href={docs + "MODERATION.md"} target="_blank" rel="noopener noreferrer">Learn about moderation</a>
  </details>
  {#if !stillMissing}{@render help()}{/if}
  <div class="actions">
    {@render retry()}
    <a href={docs + "TROUBLESHOOTING.md#the-service-works-but-your-website-does-not"} target="_blank" rel="noopener noreferrer">Troubleshooting guide</a>
  </div>
{/if}
