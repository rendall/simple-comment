<script lang="ts">
  export let troubleshooting: boolean
  export let assets: string
  const guide = "https://github.com/rendall/simple-comment/blob/master/docs/TROUBLESHOOTING.md#the-service-works-but-your-website-does-not"
</script>

{#if troubleshooting}
  <p>Check the published page before changing the code. Keep only one copy of Simple Comment on the page.</p>
  <details>
    <summary>Nothing at all</summary>
    <p>Save and publish your changes. If you use a template, check that this page uses it.
      Some website editors remove scripts from ordinary text blocks. Use a block that accepts HTML and scripts.</p>
  </details>
  <details>
    <summary>A loading message</summary>
    <p>Reload the page. Open your comment service in a private window. If it asks for a hosting login,
      your visitors may be unable to load the comment section.</p>
  </details>
  <details>
    <summary>An error message</summary>
    <p>If the message mentions website access, check the address above, including <code>https://</code>
      and any <code>www</code>. If the page can’t start a discussion, you can prepare one yourself
      under <strong>Check the code</strong>.</p>
  </details>
  <details>
    <summary>Something else</summary>
    <p>If the comments look different from what you expected, check that your stylesheet and script
      come from the same comment service. If the wrong comments appear, choose <strong>I see Simple Comment now</strong>
      and compare the conversations.</p>
  </details>
{:else}
  <details>
    <summary>Check the webpage address</summary>
    <p>Compare the address above with the one in your browser after the page opens.
      A redirect can change the address. Capital letters and a final slash matter.
      Use <strong>Change webpage</strong> to try the final address.</p>
  </details>
  <details>
    <summary>Check which conversation the page uses</summary>
    <p>Look for <code>setSimpleCommentDiscussion</code> or <code>discussionId</code> in your page or template.
      These can select a discussion by name. Search for that name in <strong>Browse discussions</strong>.</p>
  </details>
{/if}
<details>
  <summary>Check which comment service the page uses</summary>
  <p>Find <code>simple-comment.js</code> in your page or template.
    {#if assets}
      With the standard setup, its address should start with <bdi>{assets}/</bdi>.
    {:else}
      Check that your website sends comments to this service.
    {/if}
    Code from another installation or an old preview may show a different conversation.</p>
</details>
<a href={guide} target="_blank" rel="noopener noreferrer">More troubleshooting help</a>

<style>
  p { margin: 0.4rem 0 0.9rem; }
  details { border-top: 1px solid #dce7f1; }
  summary, a { color: #125fae; padding-block: 0.75rem; cursor: pointer; }
  a { display: inline-block; font-size: 0.96rem; text-underline-offset: 0.2em; }
  summary { font-weight: 580; }
</style>
