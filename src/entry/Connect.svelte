<script lang="ts">
  import { onDestroy, tick } from "svelte"
  import { useMachine } from "@xstate/svelte"
  import { connectionGuide } from "./connection-guide"
  import ConnectionHelp from "./ConnectionHelp.svelte"
  import ConnectionReport from "./ConnectionReport.svelte"
  import type { Drafts, Symptom } from "./connection-report"
  import ArrowRight from "carbon-icons-svelte/lib/ArrowRight.svelte"
  import ArrowLeft from "carbon-icons-svelte/lib/ArrowLeft.svelte"
  import CheckmarkFilled from "carbon-icons-svelte/lib/CheckmarkFilled.svelte"
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"
  import Code from "carbon-icons-svelte/lib/Code.svelte"
  import Chat from "carbon-icons-svelte/lib/Chat.svelte"
  import Edit from "carbon-icons-svelte/lib/Edit.svelte"
  import { canFirstVisitCreateTopic } from "../policy.json"
  import { readServerError } from "../lib/public-error"
  import { checkDiscussion, checkWebsiteAccess, installationFor, parsePage, type Choice, type Webpage, type WebsiteStatus } from "./connection"
  import CreateDiscussion from "./CreateDiscussion.svelte"
  import DiscussionPicker from "./DiscussionPicker.svelte"
  import EmbedCode from "./EmbedCode.svelte"
  import WebsiteAccess from "./WebsiteAccess.svelte"
  import WebsiteSettings from "./WebsiteSettings.svelte"

  export let api: string | undefined
  export let viewerRevision: number
  export let getViewerRevision: () => number
  export let onAccessLost: () => void

  const installation = installationFor(api)
  const disabled = installation.automatic && !canFirstVisitCreateTopic
  const isCurrent = () => active && location.hash === "#connect" && viewerRevision === getViewerRevision()
  let active = true
  const { state, send: transition } = useMachine(connectionGuide)
  $: screen = $state.value as string
  let root: HTMLDivElement
  let field: HTMLInputElement
  let address = ""
  let invalid = false
  let page: Webpage | undefined
  let showTest = false
  let installing = false
  let checkedFooter = false
  let stillMissing = false
  let symptom: Symptom = "other"
  let drafts: Drafts = {}
  let editor: "browse" | "prepare" | undefined
  let pending = false

  let access: WebsiteStatus = "unknown"
  let websiteCheck: AbortController | undefined
  // An occupied custom name may need resolving while the page lookup is in flight.
  const checks = new Map<string, AbortController>()
  let result: "idle" | "checking" | "found" | "missing" | "unknown" = "idle"
  let matched: Choice | undefined
  let selected: Choice | undefined
  let conflict: Choice | undefined

  // Keep the intended ID even when a read fails or a saved discussion moves.
  $: targetId = selected?.discussionId ?? page?.defaultDiscussionId
  $: override = selected && selected.discussionId !== page?.defaultDiscussionId ? selected.discussionId : undefined
  $: unavailable = !!selected && result === "missing"
  $: needsDiscussion = disabled && result === "missing"
  $: problem = access === "unlisted" || needsDiscussion || unavailable
  $: checkingSetup = access === "checking" || (!!(disabled || selected) && result === "checking")
  $: ready = !problem && !checkingSetup
  $: known = [unavailable ? undefined : selected, matched, conflict]
    .filter((item): item is Choice => !!item)
    .filter((item, index, list) => list.findIndex(other => other.discussionId === item.discussionId) === index)

  const cancelLookups = () => {
    for (const controller of checks.values()) controller.abort()
    checks.clear()
  }
  const cancelChecks = () => {
    cancelLookups()
    websiteCheck?.abort()
    websiteCheck = undefined
    result = "idle"
    access = "unknown"
  }
  onDestroy(() => {
    active = false
    cancelChecks()
  })

  const focusScreen = async () => {
    await tick()
    if (!isCurrent()) return
    const heading = root.querySelector<HTMLElement>("h2")
    if (!heading) return
    heading.tabIndex = -1
    heading.focus({preventScroll: true})
    // Keep the back action in view, including after a long help page.
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView?.({block: "start"})
  }

  const send = (type: string) => {
    if (!isCurrent() || pending) return
    const from = screen
    if (type === "VISIBLE" || (type === "COMPARE" && from !== "success")) retryLookup()
    if (type === "RETRY_PAGE" && from === "missing") checkedFooter = true
    if (type === "MISSING" || type === "OTHER") {
      stillMissing = false
      symptom = type === "MISSING" ? "missing" : "other"
    }
    if (type === "ERROR") symptom = "error"
    if (type === "STILL_MISSING") stillMissing = true
    if (type === "CHANGE" || type === "EDIT_ASSISTANT" || (!page && (type === "CHECK_PAGE" || type === "ASSISTANT"))) {
      address = page?.address ?? ""
      invalid = false
    }
    if (type === "CHECK_PAGE") installing = from !== "options"
    if ((type === "REPORT" || type === "MESSAGE") && (from === "observe" || from === "access" || from === "success" || from === "compare")) {
      symptom = from === "observe" || from === "access" || (from === "success" && access === "unlisted") ? "access" : "other"
    }
    editor = type === "BROWSE" ? "browse" : undefined
    transition({ type, from, hasPage: !!page })
    if (type === "CHANGE" || type === "EDIT_ASSISTANT") void tick().then(() => field?.focus())
    else if (!editor) void focusScreen()
  }

  const accessLost = () => {
    cancelChecks()
    matched = selected = conflict = page = editor = undefined
    address = ""
    drafts = {}
    pending = invalid = installing = checkedFooter = stillMissing = showTest = false
    send("ACCESS_LOST")
    onAccessLost()
  }

  const checkAccess = async () => {
    if (!page || !installation.canCheckAccess || !isCurrent() || websiteCheck) return
    const controller = new AbortController()
    websiteCheck = controller
    access = "checking"
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const answer = await checkWebsiteAccess(page.origin, controller.signal)
      if (isCurrent() && controller === websiteCheck) access = answer
    } catch (error) {
      if (!isCurrent() || controller !== websiteCheck) return
      access = "unknown"
      const { status } = readServerError(error)
      if (status === 401 || status === 403) accessLost()
    } finally {
      clearTimeout(timeout)
      if (controller === websiteCheck) websiteCheck = undefined
    }
  }

  const retryAccess = async () => {
    const currentPage = page
    await checkAccess()
    if (!isCurrent() || page !== currentPage || access !== "allowed") return
    if (screen === "access") send("OBSERVE")
    else if (screen === "observe" && document.activeElement === document.body) void focusScreen()
  }

  const lookup = async (id: string, resolvingConflict = false) => {
    checks.get(id)?.abort()
    const controller = new AbortController()
    checks.set(id, controller)
    if (!resolvingConflict) result = "checking"
    const timeout = setTimeout(() => controller.abort(), 12000)
    let choice: Choice | null | undefined
    try {
      choice = await checkDiscussion(id, controller.signal)
    } catch (error) {
      if (!isCurrent() || checks.get(id) !== controller) return
      const { status } = readServerError(error)
      if (status === 401 || status === 403) return accessLost()
    } finally {
      clearTimeout(timeout)
    }
    if (!isCurrent() || checks.get(id) !== controller) return
    checks.delete(id)
    if (resolvingConflict) conflict = choice ?? undefined
    if (id === page?.defaultDiscussionId) matched = choice ?? undefined
    if (id === (selected?.discussionId ?? page?.defaultDiscussionId)) {
      if (choice && selected) selected = choice
      result = choice === undefined ? "unknown" : choice ? "found" : "missing"
    }
  }
  const retryLookup = () => {
    if (targetId) void lookup(targetId)
  }

  // The retry button disappears during the read. Keep focus on the stable
  // heading, and leave it alone if the owner moves on before the reply.
  const retryFromButton = () => {
    retryLookup()
    void focusScreen()
  }

  const setPage = (next?: Webpage) => {
    cancelChecks()
    checkedFooter = false
    page = next
    matched = conflict = undefined
    if (next) {
      void checkAccess()
      void lookup(selected?.discussionId ?? next.defaultDiscussionId)
    }
    send(next ? "CONTINUE" : "SKIP")
  }
  const submit = () => {
    const target = parsePage(address)
    if (target) setPage(target)
    else {
      invalid = true
      field.focus()
    }
  }
  const select = (choice?: Choice) => {
    if (!isCurrent()) return
    cancelLookups()
    if (choice && choice.discussionId === page?.defaultDiscussionId) matched = choice
    selected = choice
    conflict = undefined
    result = choice || matched ? "found" : "idle"
    pending = false
    send("CODE")
    if (!choice && page && !matched) void lookup(page.defaultDiscussionId)
  }
  const created = (discussionId: string, title: string) => select({ discussionId, title, commentCount: 0 })
</script>

{#snippet conversation(discussion: Choice)}
  <div class="panel saved">
    <strong dir="auto">{discussion.title || "Untitled discussion"}</strong>
    <bdi>{discussion.discussionId}</bdi>
    <div class="row">
      <small>{discussion.commentCount} published {discussion.commentCount === 1 ? "comment" : "comments"}</small>
      <a href={"#discussions/" + encodeURIComponent(discussion.discussionId)} target="_blank" rel="noopener noreferrer">Open discussion <Launch size={16} /></a>
    </div>
  </div>
{/snippet}

{#snippet options()}
  <button type="button" class="link back" disabled={pending} on:click={() => send("OPTIONS")}><ArrowLeft size={17} /> Back to all options</button>
{/snippet}
{#snippet choose()}
  <button type="button" class="link" on:click={() => send("CHOOSE")}>Choose or prepare a discussion</button>
{/snippet}
{#snippet home()}
  <a href="#home">Return to Service Home</a>
{/snippet}
{#snippet restriction()}
  {#if needsDiscussion}
    <p>First visits can’t start this discussion. Choose an existing one or prepare it before publishing.</p>
  {:else if unavailable}
    <p>We couldn’t find the selected discussion, <bdi>{targetId}</bdi>, on this service.</p>
  {/if}
{/snippet}

<div class="connect" bind:this={root}>
  {#if screen === "options"}
    <p>The Simple Comment widget puts a comment box on your webpage.</p>
    <section class="intro panel">
      <div>
        <h2>Already added it, or not sure?</h2>
        <p>You may be all set.</p>
        <button type="button" class="primary" on:click={() => send("CHECK_PAGE")}>Help me check my page <ArrowRight size={18}/></button>
      </div>
      <svg width="142" height="114" viewBox="0 0 142 114" fill="none" aria-hidden="true">
        <circle cx="71" cy="58" r="55" fill="#deefff" />
        <g stroke="#216bb3" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="11" y="12" width="95" height="78" rx="8" fill="#fff" />
          <path d="M12 30h93M22 21h1m7 0h1m7 0h1" />
          <path d="M25 45h43m-43 12h26M25 69h21" stroke="#92bce6" stroke-width="5" />
          <path d="M72 48h49a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10h-8v13L96 92H72a10 10 0 0 1-10-10V58a10 10 0 0 1 10-10Z" fill="#136ac2" />
          <path d="M81 70h1m14 0h1m14 0h1" stroke="white" stroke-width="6" />
          <path d="M122 22v12m-6-6h12M9 99h10m-5-5v10" stroke="#198879" />
        </g>
      </svg>
    </section>
    <h2>Add a comment box</h2>
    <p>You or someone who edits your website will need to add a small block of code to the page.</p>
    <div class="answers">
      <button type="button" on:click={() => send("ASSISTANT")}><Chat size={20} /><span>Give me instructions for my AI assistant</span><ArrowRight size={18} /></button>
      <button type="button" on:click={() => send("MANUAL")}><Edit size={20} /><span>Show me how to do it myself</span><ArrowRight size={18} /></button>
      <button type="button" on:click={() => send("CODE")}><Code size={20} /><span>Just give me the code</span><ArrowRight size={18} /></button>
    </div>
    {#if selected && !unavailable}<p class="hint">Discussion selected · <bdi>{selected.title || selected.discussionId}</bdi></p>{/if}
    <div class="actions">{@render choose()} {@render home()}</div>
  {:else if screen === "address" || screen === "assistantAddress"}
    {@render options()}
    <h2>{screen === "address" ? "Which webpage would you like to check?" : "Which page should your assistant help with?"}</h2>
    <p>Paste the address from your browser. You can also use the address of a page you’re planning.</p>
    <form class="panel" on:submit|preventDefault={submit} autocomplete="off" novalidate>
      <label for="webpage">Webpage address</label>
      <input bind:this={field} bind:value={address} id="webpage" type="url" inputmode="url"
        placeholder="https://garden.example.org/blog/spring-festival/" spellcheck="false"
        autocomplete="off" autocapitalize="off" aria-invalid={invalid} aria-describedby={invalid ? "invalid privacy" : "privacy"}
        on:input={() => invalid = false} />
      {#if invalid}
        <p role="alert" id="invalid">Enter a full webpage address starting with https:// or http://, without a username or password.</p>
      {/if}
      <p class="hint" id="privacy">Your service checks whether this website is allowed and looks for a discussion. We won’t visit your page or save its address.</p>
      <div class="row">
        <button class="primary" type="submit">{screen === "address" ? "Continue" : "Show me the message"} <ArrowRight size={18} /></button>
        <button type="button" class="link" on:click={() => setPage()}>I don’t have an address yet</button>
      </div>
    </form>
  {:else if screen === "assistant" || screen === "manual" || screen === "builder" || screen === "code"}
    {@render options()}
    <EmbedCode {screen} {installation} {page} selection={override} title={selected?.title} {send} bind:showTest
      needsChoice={needsDiscussion || unavailable}>
      {#if selected && !unavailable && screen === "code"}
        <p class="confirmation"><CheckmarkFilled size={19} /> Discussion selected</p>
        {@render conversation(selected)}
      {/if}
      {#if needsDiscussion || unavailable}
        {@render restriction()}
        {@render choose()}
      {/if}
    </EmbedCode>
    {#if screen === "assistant" && page && (access === "unlisted" || access === "unknown")}
      <p role="status">{access === "unlisted" ? "This website isn’t on your allowed list" : "We couldn’t check website access. You can keep going and check your settings manually."}</p>
      <button type="button" on:click={() => send("ACCESS")}>Check website access</button>
    {/if}
    {#if screen === "code"}
      <WebsiteSettings {installation} origin={page?.origin} automatic={!selected && !disabled} />
    {/if}
  {:else if (screen === "observe" || screen === "access") && page}
    {#if screen === "observe"}
      {@render options()}
      <h2>Check your published page</h2>
    {:else}
      <button type="button" class="link" on:click={() => send("OBSERVE")}>Back to the page check</button>
      <h2>Check website access</h2>
    {/if}
    <WebsiteAccess {installation} {page} {access} checkAccess={retryAccess} {send} standalone={screen === "access"} />
    {#if needsDiscussion || unavailable}{@render restriction()}{@render choose()}{/if}
    {#if screen === "observe"}
      <p>Open your webpage in a new tab. Scroll to the bottom, even past the footer.
        Look for <strong>Your comment</strong> or <strong>Add comment</strong>. Then come back here and tell us what you see.</p>
      <a class="visit" href={page.href} target="_blank" rel="noreferrer noopener">Visit webpage <Launch size={18} /></a>
      {#if !disabled && access !== "unlisted"}<p class="hint">Opening the page can start its discussion automatically.</p>{/if}
      <h3>What do you see?</h3>
      <p>If you see an error as well as a comment box, choose “I see an error message.”</p>
      <div class="answers">
        <button type="button" on:click={() => send("VISIBLE")}>I see the comment box! <ArrowRight size={18}/></button>
        <button type="button" on:click={() => send("ERROR")}>I see an error message. <ArrowRight size={18}/></button>
        <button type="button" on:click={() => send("MISSING")}>I don’t see the comment box. <ArrowRight size={18}/></button>
        <button type="button" on:click={() => send("OTHER")}>Something else is wrong. <ArrowRight size={18}/></button>
      </div>
      <div class="actions">
        {#if access === "allowed" || access === "checking"}
          <button type="button" class="link" on:click={() => send("CHANGE")}>Change webpage</button>
        {/if}
        <button type="button" class="link" on:click={() => send("OPTIONS")}>I haven’t published the page yet</button>
      </div>
    {:else}
      <div class="actions">
        <button type="button" class="link" on:click={() => send("CODE")}>Just give me the code</button>
        {#if !needsDiscussion && !unavailable}{@render choose()}{/if}
      </div>
    {/if}
  {:else if screen === "success"}
    <div class="outcome" class:problem aria-live="polite">
      {#if ready}<CheckmarkFilled size={38} />{/if}
      <h2 tabindex="-1">{problem ? "The comment box is there. There’s still a problem to check."
        : checkingSetup ? "Checking your setup…"
        : installing ? "Congratulations!" : "Your comment box is already there."}</h2>
      {#if problem}
        {#if access === "unlisted"}
          <p>This website isn’t on your allowed list</p>
          <button type="button" on:click={() => send("ACCESS")}>Check website access</button>
        {/if}
        {#if needsDiscussion || unavailable}{@render restriction()}{@render choose()}{/if}
        <div class="row">
          <button type="button" class="link" on:click={() => send("ERROR")}>I see an error message.</button>
          <button type="button" class="link" on:click={() => send("REPORT")}>Get help on GitHub</button>
        </div>
      {:else if ready}
        {#if installing}<p><strong>You’ve added Simple Comment to your website.</strong></p>{/if}
        <p>Go ahead and tell everyone! You might even leave the first comment yourself, inviting your readers to join the conversation.</p>
        <p>When you’re ready, you can learn more about <a href="https://github.com/rendall/simple-comment/blob/master/docs/MODERATION.md" target="_blank" rel="noreferrer">moderating comments</a>.</p>
        <details>
          <summary>How do I add comments to other pages?</summary>
          {#if override}
            <p>Every page with the <bdi>{selected?.title || override}</bdi> selection will share that discussion. For separate discussions, use the standard code without the last selection script.</p>
          {:else}
            <p>You can use the same standard widget code on as many pages as you like. Each different page path opens its own discussion by default.</p>
            <p>If your website uses a common template for your articles, you may only need to add the code once.</p>
          {/if}
          {#if disabled}<p>First visits can’t start discussions. Prepare each discussion before publishing.</p>{/if}
        </details>
      {/if}
    </div>
    <div class="actions">
      {@render home()}
      <button type="button" class="link" on:click={() => send("COMPARE")}>Check which discussion this page uses</button>
      <button type="button" class="link" on:click={() => send("OBSERVE")}>Change my answer</button>
    </div>
  {:else if screen === "error" || screen === "missing" || screen === "other"}
    <ConnectionHelp {screen} {stillMissing} {checkedFooter} {send} />
  {:else if screen === "report" || screen === "message"}
    <ConnectionReport {symptom} assistant={screen === "message"} {send} bind:drafts />
  {:else if screen === "choose"}
    {@render options()}
    <h2>Choose or prepare a discussion</h2>
    {#if needsDiscussion || unavailable}
      {@render restriction()}
    {:else}
      <p>The standard code uses your page’s path. When first visits are allowed, you don’t need to create anything in advance.</p>
    {/if}
    {#if selected && !unavailable}
      <p class="confirmation"><CheckmarkFilled size={19} /> Discussion selected</p>
      {@render conversation(selected)}
    {/if}
    {#if matched && matched.discussionId !== selected?.discussionId}
      {@render conversation(matched)}
    {:else if page && !selected && !matched}
      <div class="panel saved">
        <strong dir="auto">{page.title}</strong>
        <bdi>{page.defaultDiscussionId}</bdi>
      </div>
    {/if}
    {#if result === "checking"}
      <p role="status">Looking for a discussion on your service…</p>
    {:else if result === "unknown"}
      <p role="status">We couldn’t check the discussion. It may still be there.</p>
      <button type="button" on:click={retryFromButton}>Try again</button>
    {/if}
    <div class="choices">
      <button type="button" aria-expanded={editor === "browse"} disabled={pending}
        on:click={() => editor = editor === "browse" ? undefined : "browse"}>Browse discussions</button>
      {#if editor === "browse"}
        <p>Choose an existing conversation to use on this page.</p>
        <DiscussionPicker {known} {selected} {matched} onSelect={select} {isCurrent} onAccessLost={accessLost} />
      {/if}
      <button type="button" aria-expanded={editor === "prepare"} disabled={pending}
        on:click={() => editor = editor === "prepare" ? undefined : "prepare"}>Prepare discussion now</button>
      {#if editor === "prepare"}
        <p>Check the suggested title and identifier before creating the discussion.</p>
        <CreateDiscussion initialTitle={page?.title ?? ""} initialDiscussionId={page?.defaultDiscussionId}
          {known} onUse={select} onConflict={id => lookup(id, true)} onOpen={created} {isCurrent} onAccessLost={accessLost} bind:pending />
      {/if}
    </div>
    <button type="button" class="link" disabled={pending} on:click={() => select()}>
      {page ? "Use the page address instead" : "Use standard embed"}
    </button>
    <p class="hint">Your webpage changes only when you update its code and publish it.</p>
    {#if page}
      <details>
        <summary>I moved this page</summary>
        <p>Choose the original discussion to keep its comments here. To use the standard code at the new address,
          change the original discussion’s identifier in <a href="#discussions" target="_blank" rel="noopener noreferrer">Discussions</a>.
          The old address will no longer open it automatically.</p>
      </details>
    {/if}
    <button type="button" class="link" disabled={pending} on:click={() => send("BACK")}>Cancel</button>
  {:else if screen === "compare"}
    <button type="button" class="link" on:click={() => send("OBSERVE")}>Back to the page check</button>
    <div aria-live="polite">
      <h2 tabindex="-1">{result === "checking" ? "Checking for your discussion…"
        : result === "found" ? "We found a discussion" : "Let’s find your discussion"}</h2>
      {#if result === "found" && (selected || matched)}
        <p>Open it to compare the comments with the ones on your webpage.</p>
        {@render conversation(selected ?? matched!)}
        <details>
          <summary>This isn’t the right discussion</summary>
          <p>Check the address after the page opens and the service in your widget code. Your page may select another discussion by name.</p>
          {@render choose()}
        </details>
        <details>
          <summary>Try it as a visitor</summary>
          <p>If posting is allowed, open your webpage in a private window. Leave a comment you’re happy to make public and reload. If it’s held for review, look in <a href="#review" target="_blank" rel="noreferrer">Review comments</a> in Service Home.</p>
        </details>
      {:else if result !== "checking"}
        {#if result === "missing"}
          <p>We couldn’t find a discussion for this page on this service. It may use another name or another service.</p>
        {:else}
          <p>We couldn’t check the discussion. It may still be there.</p>
        {/if}
        <p><bdi>{targetId}</bdi></p>
        <div class="row">
          <button type="button" on:click={() => send("BROWSE")}>Browse discussions</button>
          <button type="button" on:click={() => send("CODE")}>Check the code</button>
          <button type="button" on:click={retryFromButton}>Try again</button>
        </div>
      {/if}
    </div>
    <div class="actions">
      {@render home()}
      <button type="button" class="link" on:click={() => send("REPORT")}>Get help on GitHub</button>
    </div>
  {/if}
</div>

<style>
  .connect { overflow-wrap: anywhere; scroll-margin-top: 1.5rem; }
  .connect :global(h2), .connect :global(h3), .connect :global(h4) {
    color: #173c60;
    letter-spacing: -0.02em;
    line-height: 1.3;
    margin: 1.2rem 0 0.6rem;
  }
  .connect :global(h2) { font-size: clamp(1.25rem, 3.2vw, 1.52rem); }
  .connect :global(h3) { font-size: 1.19rem; }
  .connect :global(p) { margin: 0.6rem 0 0.85rem; }
  .connect :global(.hint), small { color: #44617b; font-size: 0.95rem; }
  .connect :global(:where(.panel)) {
    background: #f0f7ff;
    border-radius: 0.9rem;
    padding: clamp(1rem, 4vw, 1.45rem);
    margin-block: 1rem;
    min-width: 0;
  }
  .connect :global(.row), .connect :global(.actions), .intro, .confirmation {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem 1rem;
  }
  .connect :global(.row) { margin-block: 0.5rem; }
  .connect :global(.actions) { font-size: 0.98rem; margin-top: 1.2rem; padding-top: 0.85rem; border-top: 1px solid #d5e5f4; }
  .connect :global(a) { color: #125fae; text-underline-offset: 0.2em; }
  .connect :global(details) { border-top: 1px solid #dae7f4; }
  .connect :global(details[open]) { padding-bottom: 0.8rem; }
  .connect :global(summary) { color: #125fae; font-weight: 580; padding: 0.75rem 0; cursor: pointer; }
  .connect :global(summary:hover) { text-decoration: underline; }
  .connect :global(:where(button:not(.choices form button, .result, .existing button))), .connect .visit {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.65rem 0.9rem;
    font: inherit;
    line-height: 1.35;
    cursor: pointer;
    background: white;
    color: #125fae;
    text-align: left;
    border: 1px solid #9abfde;
    border-radius: 0.55rem;
  }
  .connect :global(button:disabled) { opacity: 0.65; cursor: not-allowed; }
  .connect :global(button:hover) { background: #eef7ff; }
  .connect :global(button.primary), .connect .visit { background: #136ac2; border-color: #136ac2; color: white; text-decoration: none; }
  .connect :global(button.primary:hover), .connect .visit:hover { background: #0e559f; }
  .connect :global(button.link) { padding: 0.55rem 0; background: transparent; border: 0; font-size: 0.98rem; }
  .connect :global(button.link:hover) { text-decoration: underline; }
  .connect :global(button svg), .intro :global(svg) { flex-shrink: 0; }
  .connect :global(.answers) { display: grid; gap: 0.6rem; margin: 0.9rem 0; }
  .connect :global(.answers button) {
    justify-content: space-between;
    font-weight: 580;
    gap: 0.8rem;
    padding: 0.85rem 1rem;
    border-color: #bed6ec;
  }
  .connect :global(.answers button:hover) { border-color: #136ac2; }
  .answers span { flex: 1; }
  .intro { flex-wrap: nowrap; justify-content: space-between; }
  .intro h2, .outcome h2 { margin-top: 0; }
  label, strong { font-weight: 650; }
  label { display: block; margin-bottom: 0.35rem; }
  #webpage {
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    line-height: 1.4;
    padding: 0.75rem;
    background: white;
    border: 1px solid #9abfde;
    border-radius: 0.5rem;
    color: inherit;
  }
  .choices > button { display: flex; width: 100%; margin-top: 0.75rem; }
  .choices > button::before { content: ""; width: 0.42rem; height: 0.42rem; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(-45deg); margin-right: 0.3rem; }
  .choices > button[aria-expanded=true]::before { transform: rotate(45deg); }
  .saved strong { display: block; font-size: 1.1rem; }
  .saved .row { font-size: 0.98rem; justify-content: space-between; }
  .saved :global(svg) { vertical-align: middle; }
  .confirmation, .outcome > :global(svg) { color: #116451; }
  .confirmation { font-weight: 650; }
  .outcome { background: #effaf6; border-radius: 0.8rem; padding: 1.3rem; }
  .outcome.problem { background: #fff7e6; }
  .outcome :global(details) { border-color: #c6e7dc; }
  .connect :global([role="alert"]) { color: #983d2c; }
  @media(max-width: 35rem) {
    .intro :global(svg[width="142"]) { display:none; }
    .connect :global(.actions) { flex-direction: column; align-items: flex-start; gap: 0.2rem; }
  }
</style>
