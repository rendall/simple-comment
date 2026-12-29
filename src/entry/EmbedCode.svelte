<script lang="ts">
  import { tick } from "svelte"
  import { configuration, embedParts, type Installation, type Webpage } from "./connection"
  import CopyField from "./CopyField.svelte"

  export let screen: "assistant" | "manual" | "builder" | "code"
  export let installation: Installation
  export let page: Webpage | undefined
  export let selection: string | undefined
  export let title: string | undefined
  export let send: (event: string) => void
  export let showTest = false
  export let needsChoice = false

  const docs = "https://github.com/rendall/simple-comment/blob/master/docs"
  $: parts = embedParts(installation.assets, selection)
  $: block = parts.map(part => part.html).join("\n")
  $: message = [
    "Please help me add a Simple Comment box to this page.",
    page?.address ?? "[Describe the page you want to update]",
    "First, check whether Simple Comment is already on this page or in its template. If it’s there, help me check that it works. Keep just one copy.",
    "If it’s missing, add the code below the article, before the site footer. Make the change on this page only. If you can’t edit the site, please walk me through it.",
    ...(selection ? ["Keep the " + (title?.trim() || selection) + " selection shown below."] : []),
    block,
    installation.temporary
      ? "Use this code for testing only. Show me how to check the test page. For the live site, ask me for the code from my permanent Simple Comment service."
      : "Show me how to publish the change and check the page afterward.",
    "Installation guide\n" + docs + "/INSTALLATION.md#add-comments-to-your-website",
  ].join("\n\n")

  let content: HTMLDivElement
  const reveal = async () => {
    showTest = true
    await tick()
    content?.focus({ preventScroll: true })
  }
</script>

{#if screen === "builder"}
  <h2 tabindex="-1">I use a website builder</h2>
  <p>Look for a <strong>Custom HTML</strong> or <strong>Embed</strong> block that allows scripts. Put it where you want the comments to appear.</p>
  <p>Paste the widget code there once, then publish the page. If you can already see the code printed on the page, remove that text first.</p>
  <button type="button" class="primary" on:click={() => send("CODE")}>Just give me the code</button>
  <h3>I can’t add scripts</h3>
  <p>You can ask whoever maintains your website to add the code, or give your AI assistant a message explaining what you need.</p>
  <button type="button" on:click={() => send("ASSISTANT")}>Give me instructions for my AI assistant</button>
{:else}
  {#if screen === "assistant"}
    <h2 tabindex="-1">Give this message to your AI assistant</h2>
    {#if page}
      <p>Review the address before you share it. Remove any private information.</p>
    {:else}
      <p>After you paste the message, replace the text in brackets with a description of your page. Leave out private information.</p>
    {/if}
  {:else if screen === "manual"}
    <h2 tabindex="-1">Add a comment box to your webpage</h2>
    <p>You’ll need to be comfortable editing your webpage’s HTML source code and publishing the changes. We’ll give you the code to paste.</p>
    <button type="button" class="link" on:click={() => send("BUILDER")}>I’m not sure how to edit the HTML</button>
  {:else}
    <h2 tabindex="-1">Just give me the code</h2>
    <p>Paste this block once where you want comments to appear.</p>
  {/if}

  <slot />
  {#if !installation.assets}
    <p>Open Service Home at its permanent HTTPS address to get the embed.
      {#if installation.relative}
        Your relative API path sends requests to the website that publishes the page.
        Check that your website forwards those requests to this service.
      {:else}
        For separate hosts, use the public widget files and build with the full API address.
      {/if}
    </p>
    <p><a href={configuration} target="_blank" rel="noreferrer">Check your API address</a></p>
  {:else}
    {#if installation.temporary}
      <div class="preview">
        <p><strong>Test installation.</strong> This code uses a temporary version of Simple Comment.
          For your live site, copy the code from your permanent service address.</p>
        {#if !showTest}
          <button type="button" on:click={reveal}>Get test code</button>
        {/if}
      </div>
    {/if}

    {#if !installation.temporary || showTest}
      <div tabindex="-1" bind:this={content}>
        {#if selection}
          <p class="hint">Every page using this selection will share the same comments.</p>
        {/if}
        {#if screen === "assistant"}
          <pre class="message">{message}</pre>
          <CopyField label="Message" value={message} />
        {:else if screen === "manual"}
          <h3>1. Find the end of the page</h3>
          <p>Open the page’s HTML file in a text editor. Keep a copy of the original. Find <code>&lt;/body&gt;</code> near the end.</p>

          <h3>2. Copy and paste the widget code</h3>
          <p>Paste it on a new line immediately above <code>&lt;/body&gt;</code>. Leave that tag in place.</p>
          <figure>
            <figcaption>End of your file</figcaption>
            <div class="example">
              <strong>Before</strong>
              <code>&lt;/article&gt;</code>
              <span class="gap">Paste the widget code here</span>
              <code>&lt;/body&gt;<br />&lt;/html&gt;</code>
            </div>
            <div class="example">
              <strong>After</strong>
              <code>&lt;/article&gt;</code>
              <code class="inserted">{block}</code>
              <code>&lt;/body&gt;<br />&lt;/html&gt;</code>
            </div>
          </figure>
          <CopyField label="Widget code" value={block} />

          <details>
            <summary>I’d like the comments above my footer</summary>
            <p>Paste the block just above the opening <code>&lt;footer&gt;</code> tag for your site’s footer instead. Use the block only once.</p>
          </details>
          <h3>3. Publish your changes</h3>
          <p>Save the HTML file and upload it to your web server, or publish the page the way you usually do.</p>
        {:else}
          <pre><code>{block}</code></pre>
          <CopyField label="Widget code" value={block} />

          <details>
            <summary>Copy one piece at a time</summary>
            <ol>
              {#each parts as part}
                <li>
                  <strong>{part.label}.</strong> {part.where}
                  <CopyField label={part.label === "Widget script" ? "Script" : part.label === "Discussion selection" ? "Selection" : part.label}
                    value={part.html} compact />
                </li>
              {/each}
            </ol>
          </details>
          <details>
            <summary>I’m using a website template</summary>
            {#if selection}
              <p>Use this code in your template only if all those pages should share one conversation.
                For separate discussions, leave out the last script that selects <bdi>{selection}</bdi>.</p>
            {:else}
              <p>Add the standard code once to your article template. Each distinct page path opens its own discussion on this service. If first visits are restricted, you may need to prepare discussions first.</p>
            {/if}
          </details>

          <p>Already have the code on your page? Keep one copy and check it before making changes.</p>
          <details>
            <summary>How do I update the existing code?</summary>
            <p>Check the addresses in your stylesheet and widget script against this code.
              Keep your other options and any custom startup code.</p>
            <p>Look for <code>setSimpleCommentDiscussion</code> or a discussion identifier in your options.
              {#if selection}
                Replace the old selection with the last script above, immediately after the widget script.
              {:else}
                Remove the old selection to use the page path.
              {/if}
            </p>
          </details>
        {/if}
      </div>
    {/if}
  {/if}
{/if}

<div class="actions">
  <button type="button" on:click={() => send("CHECK_PAGE")}>Help me check my page</button>
  {#if screen === "assistant"}
    <button type="button" class="link" on:click={() => send("EDIT_ASSISTANT")}>Change webpage</button>
  {:else if screen === "builder"}
    <button type="button" class="link" on:click={() => send("MANUAL")}>Back to the HTML instructions</button>
  {:else if screen === "code"}
    <button type="button" class="link" on:click={() => send("MANUAL")}>Show me how to do it myself</button>
    {#if !needsChoice}<button type="button" class="link" on:click={() => send("CHOOSE")}>Choose or prepare a discussion</button>{/if}
  {/if}
</div>
{#if screen === "code"}
  <p class="hint"><a href={docs + "/create-discussion.md#connect-the-webpage"} target="_blank" rel="noreferrer">How are comments connected to my pages?</a></p>
{/if}

<style>
  .preview { margin-block: 0.9rem; padding: 0.4rem 1rem 0.8rem; border-radius: 0.7rem; background: #fff7e6; color: #664a19; font-size: 0.95rem; }
  pre, figure {
    margin: 0.9rem 0;
    border-radius: 0.75rem;
    border: 1px solid #c8dff2;
    background: #f5faff;
    padding: 1rem;
    direction: ltr;
    overflow-wrap: anywhere;
  }
  pre, .example code { white-space: pre-wrap; font: 0.9rem/1.55 ui-monospace, monospace; }
  pre code, .inserted { user-select: all; }
  pre.message { font: 1rem/1.5 "SimpleComment interface", system-ui, sans-serif; }
  figcaption { font-weight: 650; }
  .example { margin-block: 0.8rem 0; }
  .example + .example { padding-top: 0.85rem; border-top: 1px solid #d5e5f4; }
  .example strong { display: block; color: #45617c; margin-bottom: 0.25rem; font-size: 0.94rem; }
  .example code { display: block; }
  .gap, .inserted {
    display: block;
    margin: 0.18rem -0.5rem;
    color: #104c86;
    background: #deefff;
    border-left: 3px solid #1770c7;
    padding: 0.5rem;
    border-radius: 0 0.4rem 0.4rem 0;
  }
  .gap { user-select: none; font-size: 0.93rem; font-weight: 600; padding-block: 0.25rem; }
  ol { padding-left: 1.5rem; margin-block: 0.5rem; }
  li { margin-bottom: 0.9rem; }
</style>
