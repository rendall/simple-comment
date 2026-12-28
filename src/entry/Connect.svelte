<script lang="ts">
  import { onDestroy, tick } from "svelte"
  import { useMachine } from "@xstate/svelte"
  import { connectionGuide } from "./connection-guide"
  import ConnectionHelp from "./ConnectionHelp.svelte"
  import ArrowRight from "carbon-icons-svelte/lib/ArrowRight.svelte"
  import CheckmarkFilled from "carbon-icons-svelte/lib/CheckmarkFilled.svelte"
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"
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
  const isCurrent = () => active && location.hash === "#connect" && viewerRevision === getViewerRevision()
  let active = true
  let address = ""
  let invalid = false
  let field: HTMLInputElement
  let heading: HTMLHeadingElement
  let page: Webpage | undefined
  const { state, send } = useMachine(connectionGuide)
  $: screen = $state.value
  let pathStatus: "checking" | "found" | "missing" | "unknown" | "manual" = "manual"
  // Never substitute a page match for an explicit choice that stopped resolving.
  let unresolved: string | undefined
  let editor: "choose" | "prepare" | undefined
  let pending = false
  let check: AbortController | undefined
  let websiteCheck: AbortController | undefined
  let access: WebsiteStatus = "unknown"
  let summary: HTMLDivElement
  let matched: Choice | undefined
  let selected: Choice | undefined
  let conflict: Choice | undefined

  $: targetId = unresolved ?? selected?.discussionId ?? page?.defaultDiscussionId
  $: chosen = unresolved ? undefined : selected ?? matched
  $: known = [selected, matched, conflict].filter((item): item is Choice => !!item)
    .filter((item, index, list) => list.findIndex(other => other.discussionId === item.discussionId) === index)
  $: override = selected && selected.discussionId !== page?.defaultDiscussionId ? selected.discussionId : undefined
  const disabled = installation.automatic && !canFirstVisitCreateTopic
  $: needsDiscussion = disabled && !chosen && pathStatus !== "unknown"

  const cancelChecks = () => {
    check?.abort()
    websiteCheck?.abort()
    check = websiteCheck = undefined
    access = "unknown"
  }

  onDestroy(() => {
    active = false
    cancelChecks()
  })

  const focusHeading = async () => {
    await tick()
    heading?.focus()
  }

  const advance = (event: string) => {
    send(event)
    void focusHeading()
  }

  const changePage = async () => {
    if (pending) return
    cancelChecks()
    send("CHANGE")
    pathStatus = "manual"
    unresolved = undefined
    // Keep a manually chosen conversation when adding its first address.
    if (page) selected = undefined
    matched = conflict = page = editor = undefined
    invalid = false
    await tick()
    field?.focus()
  }

  const accessLost = () => {
    cancelChecks()
    matched = selected = conflict = editor = undefined
    pending = false
    pathStatus = page ? "unknown" : "manual"
    unresolved = undefined
    send("ACCESS_LOST")
    onAccessLost()
  }

  const checkAccess = async () => {
    if (!page || !installation.canCheckAccess || !isCurrent() || access === "checking") return
    const controller = new AbortController()
    websiteCheck = controller
    access = "checking"
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const result = await checkWebsiteAccess(page.origin, controller.signal)
      if (isCurrent() && controller === websiteCheck) access = result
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

  const lookup = async (id: string, purpose: "path" | "verify" | "conflict" = "conflict") => {
    check?.abort()
    const controller = new AbortController()
    check = controller
    const timeout = setTimeout(() => controller.abort(), 12000)
    let result: Choice | null | undefined
    try {
      result = await checkDiscussion(id, controller.signal)
    } catch (error) {
      if (!isCurrent() || check !== controller) return
      const { status } = readServerError(error)
      if (status === 401 || status === 403) return accessLost()
    } finally {
      clearTimeout(timeout)
    }
    if (!isCurrent() || check !== controller) return
    check = undefined

    // A confirmed miss and an unavailable check lead to different advice.
    if (id === page?.defaultDiscussionId) {
      matched = result ?? undefined
      if (selected?.discussionId === id) selected = matched
      pathStatus = result === undefined ? "unknown" : result ? "found" : "missing"
    } else if (purpose === "conflict") conflict = result ?? undefined

    if (purpose === "verify") {
      if (id !== page?.defaultDiscussionId) {
        unresolved = result ? undefined : id
        selected = result ?? undefined
      }
      const focusResult = document.activeElement === heading || document.activeElement === document.body
      send(result === undefined ? "UNAVAILABLE" : result ? "FOUND" : "ABSENT")
      if (focusResult) void focusHeading()
    }
  }

  const checkPath = () => {
    if (!page || !isCurrent()) return
    pathStatus = "checking"
    void lookup(page.defaultDiscussionId, "path")
  }

  const verify = () => {
    if (!page || !targetId || !isCurrent() || !$state.can("VISIBLE")) return
    if (pathStatus === "checking" && targetId !== page.defaultDiscussionId)
      pathStatus = "unknown"
    advance("VISIBLE")
    void lookup(targetId, "verify")
  }

  const begin = (target?: Webpage) => {
    if (pending || !isCurrent()) return
    page = target
    if (!target) {
      address = ""
      advance("MANUAL")
      return
    }
    send("CONTINUE")
    void tick().then(() => summary?.focus())
    checkPath()
    void checkAccess()
  }

  const submit = () => {
    const target = parsePage(address)
    if (target) {
      begin(target)
      return
    }
    invalid = true
    field.focus()
  }

  const select = (choice?: Choice) => {
    if (!isCurrent()) return
    if (choice && choice.discussionId === page?.defaultDiscussionId) {
      matched = choice
      pathStatus = "found"
    }
    selected = choice
    unresolved = conflict = undefined
    editor = undefined
    if ($state.can("CODE")) send("CODE")
    void focusHeading()
  }
  const created = (discussionId: string, title: string) => select({ discussionId, title, commentCount: 0 })
</script>

{#snippet visit()}
  {#if page}
    <a class="visit" href={page.href} target="_blank" rel="noreferrer noopener">Visit webpage <Launch size={18} /></a>
  {/if}
{/snippet}

{#snippet conversation(discussion: Choice)}
  <div class="saved">
    <strong dir="auto">{discussion.title || "Untitled discussion"}</strong>
    <bdi>{discussion.discussionId}</bdi>
    <div class="row">
      <small>{discussion.commentCount} published {discussion.commentCount === 1 ? "comment" : "comments"}</small>
      <a href={"#discussions/" + encodeURIComponent(discussion.discussionId)} target="_blank" rel="noopener noreferrer">Open discussion <Launch size={16} /></a>
    </div>
  </div>
{/snippet}

<div class="connect">
  {#if screen === "address"}
    <form on:submit|preventDefault={submit} autocomplete="off" novalidate>
      <div class="intro">
        <div>
          <h2>Which webpage would you like to add comments to?</h2>
          <p>Paste the address from your browser. A page you’re still planning works too.</p>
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
      </div>
      {#if selected}
        <p>We’ll check for <strong dir="auto">{selected.title || selected.discussionId}</strong> on this page.</p>
        <button type="button" class="link" on:click={() => selected = undefined}>Use the page address instead</button>
      {/if}
      <label for="webpage">Webpage address</label>
      <div class="row">
        <input bind:this={field} bind:value={address} id="webpage" type="url" inputmode="url"
          placeholder="https://example.org/news/" spellcheck="false"
          autocomplete="off" autocapitalize="off" aria-invalid={invalid} aria-describedby="privacy"
          on:input={() => invalid = false} />
        <button class="primary" type="submit">Continue <ArrowRight size={20} /></button>
      </div>
      {#if invalid}
        <p role="alert">Enter a full webpage address starting with https:// or http://, without a username or password.</p>
      {/if}
      <p class="hint" id="privacy">Your comment service checks the website address and looks up the page path. We won’t visit the page or save its address.</p>
      <button type="button" class="link" on:click={() => begin()}>{selected ? "Back to the code" : "I don’t have an address yet"}</button>
    </form>
    {#if !selected}
      <div class="shortcut">
        <h2>Just need the standard code?</h2>
        <p>Add it once to a template. Each page path selects its own conversation.
          {#if disabled}Automatic creation is off. Prepare a discussion for each path.
          {:else}When first visits are allowed, there’s no need to register individual pages.{/if}</p>
        <EmbedCode {installation} shortcut />
        <button class="link" type="button" on:click={() => begin()}>Show installation steps</button>
      </div>
    {/if}
  {:else}
    <div class="page" class:allowed={access === "allowed"} class:unlisted={access === "unlisted"}>
      <div class="address" tabindex="-1" bind:this={summary}>
        <strong>{page?.origin ?? "No webpage address yet"}</strong>
        {#if page}<bdi>{page.defaultDiscussionId}</bdi>{/if}
      </div>
      <button class="link" type="button" disabled={pending} on:click={changePage}>
        {page ? "Change webpage" : "Enter an address"}
      </button>
      <WebsiteAccess {installation} origin={page?.origin} {access} {checkAccess} {pending} />
    </div>

    <section>
      {#key editor ?? screen}
        <h2 tabindex="-1" bind:this={heading}>
          {#if editor === "prepare"}Start a new discussion
          {:else if editor === "choose"}Find a discussion
          {:else if screen === "observe"}Do you see Simple Comment on your webpage?
          {:else if screen === "added"}Have you already added the Simple Comment code?
          {:else if screen === "inspect"}Check your page or template
          {:else if screen === "help"}What do you see where the comments should be?
          {:else if screen === "checking"}Checking for your discussion…
          {:else if screen === "compare"}We found a discussion
          {:else if screen === "unknown"}We couldn’t check the discussion
          {:else if screen === "missing" || screen === "find"}Let’s find your discussion
          {:else if screen === "update"}Check the code on your webpage
          {:else}Add Simple Comment to your webpage{/if}
        </h2>
      {/key}
      {#if editor}
        {#if editor === "prepare"}
          <CreateDiscussion initialTitle={page?.title ?? ""} initialDiscussionId={page?.defaultDiscussionId}
            {known} onUse={select} onConflict={lookup} onOpen={created} {isCurrent} onAccessLost={accessLost} bind:pending />
        {:else}
          <DiscussionPicker {known} {selected} {matched} onSelect={select} {isCurrent} onAccessLost={accessLost} />
        {/if}
        <button type="button" class="link" disabled={pending} on:click={() => { editor = undefined; void focusHeading() }}>Cancel</button>
      {:else if screen === "observe"}
        <p>Look for a comment section, even if nobody has commented yet.</p>
        {#if unresolved || override}
          <p class="hint">We’ll look for your chosen discussion, <bdi>{selected?.title || targetId}</bdi>.</p>
        {/if}
        {@render visit()}
        <div class="answers">
          <button type="button" on:click={verify}>Yes, I see it <ArrowRight size={19} /></button>
          <button type="button" on:click={() => advance("MISSING")}>No, I don’t <ArrowRight size={19} /></button>
          <button type="button" on:click={() => advance("PLANNED")}>I haven’t published the page yet <ArrowRight size={19} /></button>
        </div>
        <details>
          <summary>What should I look for?</summary>
          <p>Look for a place to write a comment or sign in, usually below the article. Its appearance can vary.</p>
          <div class="example" aria-hidden="true">
            <small>Example of an empty comment section</small>
            <div>Your comment</div>
            <span>Add comment</span>
          </div>
          <p>If you see a loading message or an error, choose <strong>No, I don’t</strong> for help.</p>
          <button type="button" class="link" on:click={() => advance("PLANNED")}>I can’t open the page yet</button>
        </details>
      {:else if screen === "added" || screen === "inspect"}
        {#if screen === "added"}
          <p>This includes code in a template that you use for several pages.</p>
          <div class="answers">
            <button type="button" on:click={() => advance("YES")}>Yes, I’ve added it <ArrowRight size={19} /></button>
            <button type="button" on:click={() => advance("NO")}>No, I need the code <ArrowRight size={19} /></button>
            <button type="button" on:click={() => advance("UNSURE")}>I’m not sure <ArrowRight size={19} /></button>
          </div>
        {:else}
          <p>Open your website editor and look for <code>simple-comment.js</code> in the page or its template.
            If you find it, keep that copy while we work out why it isn’t showing.</p>
          <div class="answers">
            <button type="button" on:click={() => advance("YES")}>I found the code <ArrowRight size={19} /></button>
            <button type="button" on:click={() => advance("NO")}>There’s no code yet <ArrowRight size={19} /></button>
          </div>
        {/if}
        <button class="link" type="button" on:click={() => advance("BACK")}>Back</button>
      {:else if screen === "help"}
        <ConnectionHelp troubleshooting assets={installation.assets} />
        <div class="row choices">
          <button type="button" on:click={() => advance("CODE")}>Check the code</button>
          <button type="button" class="link" on:click={() => advance("BACK")}>Back</button>
        </div>
        <div class="row verify">
          {@render visit()}
          <button type="button" on:click={verify}>I see Simple Comment now</button>
        </div>
      {:else if screen === "checking"}
        <p role="status">Looking for the conversation on your comment service…</p>
      {:else if screen === "compare" && chosen}
        <p>Open it to compare the comments with the ones on your webpage. You can manage this conversation in <strong>Discussions</strong>.</p>
        {@render conversation(chosen)}
        <button type="button" class="link" on:click={() => advance("DIFFERENT")}>This isn’t the right discussion</button>
        <div class="verify">
          <h3>Try it as a visitor</h3>
          {#if access === "unlisted"}
            <p>Give your website access above before testing a visitor comment.</p>
          {:else}
            <p>If the conversation matches, open your webpage in a private window. If posting is allowed,
              leave a test comment and reload the page to make sure it’s still there.</p>
            <p>If it’s held for review, look in <a href="#review" target="_blank" rel="noopener noreferrer">Review comments</a>.</p>
          {/if}
          <WebsiteSettings {installation} origin={page?.origin} automatic={false} />
          <div class="row">
            {@render visit()}
            <a href="#home" class="done">Done</a>
            <button type="button" class="link" on:click={() => advance("START_OVER")}>Change my answer</button>
          </div>
        </div>
      {:else if screen === "missing" || screen === "find" || screen === "unknown"}
        {#if screen === "unknown"}
          <p role="alert">Your service didn’t give us a clear answer. Your discussion may still be there.</p>
        {:else if screen === "missing"}
          <p>We couldn’t find a discussion for <bdi>{targetId}</bdi> on this service.
            Your page might use another name or a different comment service.</p>
        {:else}
          <p>Find the conversation you expected. You can compare it with your page before changing any code.</p>
        {/if}
        <div class="row choices">
          <button type="button" class="primary" on:click={() => editor = "choose"}>Browse discussions</button>
          {#if screen !== "find"}
            <button type="button" on:click={verify}>Try again</button>
          {/if}
        </div>
        <ConnectionHelp troubleshooting={false} assets={installation.assets} />
        <div class="row choices">
          {#if unresolved}
            <button type="button" on:click={() => select()}>Use the page address instead</button>
          {:else}
            <button type="button" on:click={() => advance("CODE")}>Check the code</button>
          {/if}
          <button class="link" type="button" on:click={() => advance("START_OVER")}>Change my answer</button>
        </div>
      {:else if screen === "install" || screen === "update"}
        {#if screen === "update" && !unresolved}
          <p>Compare this with your page or template. Replace only the parts that need changing.
            Keep one copy of each element.</p>
        {/if}
        {#if unresolved}
          <p role="alert">We couldn’t confirm your choice of <bdi>{unresolved}</bdi>. Check again or choose which conversation the code should open.</p>
          <div class="row choices">
            <button type="button" on:click={verify}>Try again</button>
            <button type="button" on:click={() => editor = "choose"}>Browse discussions</button>
            <button type="button" class="link" on:click={() => select()}>Use the page address instead</button>
          </div>
        {:else if pathStatus === "checking"}
          <p role="status">Looking for a discussion on your service…</p>
        {:else}
          {#if chosen}
            {#if selected}
              <p class="confirmation"><CheckmarkFilled size={19} /> Discussion selected</p>
              <p>This code will open the conversation below. Your webpage only changes when you update it.</p>
            {:else}
              <p>The standard code will open this discussion. Other pages with the same path on this service share it.</p>
            {/if}
            {@render conversation(chosen)}
          {:else if pathStatus === "unknown"}
            <p role="alert">We couldn’t check this path. A discussion may already exist. You can still use the standard code.</p>
            <button type="button" on:click={checkPath}>Try again</button>
          {:else if disabled}
            <p>Automatic creation is off. Prepare a discussion or choose an existing one before publishing.</p>
          {:else}
            <p>{#if screen === "install"}Include this HTML when you publish your page.{/if}
              {#if installation.automatic}
                {#if access === "unlisted"}Once the website has access, the first visit can start a discussion if your settings allow it.
                {:else}The first visit can start a discussion automatically if your settings allow it.{/if}
              {:else}Check your service’s first-visit settings or prepare a discussion now.{/if}
            </p>
          {/if}
          {#if page?.extras}
            <p class="hint">The part after <code>?</code> or <code>#</code> doesn’t select a separate discussion.</p>
          {/if}
          {#if needsDiscussion}
            {@render choices()}
          {/if}
          <EmbedCode {installation} selection={override} updating={screen === "update"} />
          {#if !needsDiscussion}
            {#if page && !selected && screen === "install" && pathStatus !== "unknown"}
              <details>
                <summary>{matched ? "I want a different discussion" : "Choose or prepare a discussion"}</summary>
                {#if !matched}<p>You can start a discussion before publishing or share one with another page.</p>{/if}
                {@render choices()}
              </details>
            {:else}
              {@render choices()}
            {/if}
          {/if}
          <WebsiteSettings {installation} origin={page?.origin} automatic={!chosen && !disabled} />
          {#if page}
            <div class="verify">
              <h3>Check your published page</h3>
              <p>If it’s private or still a draft, come back to this tab when you can open it.</p>
              {@render visit()}
              <div class="row choices">
                <button type="button" on:click={verify}>I see Simple Comment now</button>
                <button type="button" on:click={() => advance("MISSING")}>It’s missing</button>
              </div>
            </div>
          {:else}
            <p>When you have a webpage address, enter it above to check your website and test the comment section.</p>
          {/if}
        {/if}
        {#if page}
          <button type="button" class="link" on:click={() => advance("START_OVER")}>Change my answer</button>
        {/if}
      {/if}
    </section>
  {/if}
  {#if screen === "address" || screen === "install" || screen === "update"}
    <aside>
      <a href="https://github.com/rendall/simple-comment/blob/master/docs/create-discussion.md" target="_blank" rel="noreferrer">How are comments connected to my pages?</a>
    </aside>
  {/if}

  {#snippet choices()}
    <div class="row choices">
      {#if pathStatus !== "unknown" || chosen}
        <button type="button" class:primary={!chosen && disabled} on:click={() => editor = "prepare"}>
          {chosen ? "Create a new discussion" : "Prepare discussion now"}
        </button>
      {/if}
      <button type="button" on:click={() => editor = "choose"}>
        {selected ? "Change discussion" : matched ? "Browse discussions" : "Use an existing discussion"}
      </button>
      {#if override}
        <button type="button" class="link" on:click={() => select()}>Use standard embed</button>
      {/if}
    </div>
    {#if page && !selected}
      <details>
        <summary>I moved this page</summary>
        <p>Choose the original discussion to keep its comments here. To use the standard code at the new address,
          change the original discussion’s identifier in <a href="#discussions" target="_blank" rel="noopener noreferrer">Discussions</a>.
          The old address will no longer open it automatically.</p>
      </details>
    {/if}
  {/snippet}
</div>

<style>
  .connect { overflow-wrap: anywhere; }
  form, .page {
    background: #f0f7ff;
    border-radius: 0.9rem;
    padding: clamp(1rem, 4vw, 1.65rem);
    margin-top: 1.25rem;
  }
  .intro, .page, .row, aside, h2, button, .visit { display: flex; align-items: center; gap: 0.7rem; }
  .intro { gap: 1.3rem; margin-bottom: 1.2rem; }
  .intro :global(svg) { flex-shrink: 0; }
  h2 { font-size: 1.23rem; margin: 0; letter-spacing: -0.02em; line-height: 1.3; }
  .intro h2 { font-size: clamp(1.35rem, 3.2vw, 1.58rem); color: #173c60; }
  .intro p { margin: 0.55rem 0 0; }
  p { margin: 0.6rem 0; }
  .row, aside, .page { flex-wrap: wrap; }
  label, strong { font-weight: 650; }
  label { display: block; font-size: 0.98rem; margin-bottom: 0.35rem; }
  input, button, .visit {
    font: inherit;
    line-height: 1.4;
    border: 1px solid #9abfde;
    border-radius: 0.55rem;
    color: #125fae;
    background: white;
    padding: 0.6rem 0.9rem;
  }
  input { flex: 1 1 17rem; min-width: 0; color: inherit; }
  button, .visit { cursor: pointer; justify-content: center; gap: 0.45rem; }
  button:hover, .visit:hover { background: #eef7ff; }
  a { color: #125fae; text-underline-offset: 0.2em; }
  button.primary, .visit { color: white; background: #136ac2; border-color: #136ac2; width: fit-content; text-decoration: none; }
  button.primary:hover, .visit:hover { background: #0e559f; }
  .link { font-size: 0.98rem; padding: 0.5rem 0; border: 0; background: transparent; text-align: left; }
  .link:hover { background: transparent; text-decoration: underline; }
  .hint, small, aside { color: #44617b; font-size: 0.94rem; }
  .shortcut { margin: 1.8rem 0 0.6rem; }
  .shortcut .link { margin-top: 0.55rem; }
  .page { justify-content: space-between; padding-block: 0.95rem; row-gap: 0.4rem; }
  .page.allowed { background: #effaf6; }
  .page.unlisted { background: #fff7e6; }
  .address { min-width: 0; flex: 1 1 13rem; }
  .address bdi, .saved bdi { display: block; font-size: 0.98rem; }
  section { padding-top: 1.4rem; }
  section h2 { margin-bottom: 0.85rem; font-size: clamp(1.3rem, 3.2vw, 1.55rem); color: #173c60; }
  section .visit { margin: 0.9rem 0; box-sizing: border-box; }
  .answers { display: grid; gap: 0.6rem; margin: 0.85rem 0; }
  .answers button {
    justify-content: space-between;
    text-align: left;
    font-weight: 580;
    gap: 1rem;
    padding: 0.9rem 1rem;
    border-color: #bed6ec;
  }
  .answers button:hover { border-color: #136ac2; }
  .answers :global(svg) { flex-shrink: 0; }
  .saved, .example { background: #f0f7ff; padding: 1rem; border-radius: 0.65rem; margin: 0.8rem 0 0.35rem; }
  .example { max-width: 22rem; }
  .example div { padding: 0.6rem; min-height: 3.2rem; background: white; border-radius: 0.4rem; border: 1px solid #9abfde; margin: 0.65rem 0; color: #526880; }
  .example span { padding: 0.4rem 0.7rem; display: inline-block; color: white; background: #295e90; border-radius: 0.4rem; font-size: 0.94rem; }
  summary { cursor: pointer; color: #125fae; padding: 0.55rem 0; }
  .verify { border-top: 1px solid #dae7f4; margin-top: 1rem; padding-top: 1.15rem; }
  h3 { margin: 0; font-size: 1.15rem; }
  .done { padding: 0.7rem; }
  .confirmation { display: flex; align-items: center; gap: 0.4rem; font-weight: 650; color: #116451; }
  .saved strong { display: block; font-size: 1.15rem; }
  .saved .row { margin-top: 0.35rem; justify-content: space-between; font-size: 0.98rem; }
  .choices { margin: 0.85rem 0; font-size: 0.98rem; }
  [role="alert"] { color: #983d2c; }
  aside { gap: 0.6rem 1.2rem; padding-top: 1.1rem; margin-top: 0.65rem; border-top: 1px solid #dae7f4; }
  @media(max-width: 35rem) {
    .intro :global(svg) { display:none; }
    form button.primary { width: 100%; }
    .choices button, .verify button, .verify .visit { width: 100%; }
  }
</style>
