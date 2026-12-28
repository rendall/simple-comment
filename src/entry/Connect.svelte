<script lang="ts">
  import { onDestroy, tick } from "svelte"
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
  let stage: "start" | "checking" | "found" | "missing" | "unknown" | "manual" = "start"
  let editor: "choose" | "prepare" | undefined
  let pending = false
  let check: AbortController | undefined
  let websiteCheck: AbortController | undefined
  let access: WebsiteStatus = "unknown"
  let summary: HTMLDivElement
  let matched: Choice | undefined
  let selected: Choice | undefined
  let conflict: Choice | undefined

  $: chosen = selected ?? matched
  $: known = [selected, matched, conflict].filter((item): item is Choice => !!item)
    .filter((item, index, list) => list.findIndex(other => other.discussionId === item.discussionId) === index)
  $: override = chosen && chosen.discussionId !== page?.defaultDiscussionId ? chosen.discussionId : undefined
  const disabled = installation.automatic && !canFirstVisitCreateTopic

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

  const changePage = async () => {
    if (pending) return
    cancelChecks()
    stage = "start"
    selected = matched = conflict = page = editor = undefined
    invalid = false
    await tick()
    field?.focus()
  }

  const accessLost = () => {
    cancelChecks()
    matched = selected = conflict = editor = undefined
    pending = false
    stage = page ? "unknown" : "manual"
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

  const lookup = async (id: string) => {
    check?.abort()
    const controller = new AbortController()
    check = controller
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const match = await checkDiscussion(id, controller.signal)
      if (!isCurrent() || check !== controller) return
      if (id === page?.defaultDiscussionId) {
        matched = match ?? undefined
        stage = match ? "found" : "missing"
      } else conflict = match ?? undefined
    } catch (error) {
      if (!isCurrent() || check !== controller) return
      if (id === page?.defaultDiscussionId) stage = "unknown"
      const {status} = readServerError(error)
      if (status === 401 || status === 403) accessLost()
    } finally {
      clearTimeout(timeout)
      if (check === controller) check = undefined
    }
  }

  const begin = (target?: Webpage) => {
    if (pending || !isCurrent()) return
    page = target
    selected = matched = conflict = editor = undefined
    stage = target ? "checking" : "manual"
    if (!target) {
      address = ""
      void focusHeading()
      return
    }
    void tick().then(() => summary?.focus())
    void lookup(target.defaultDiscussionId)
  }

  const submit = () => {
    const target = parsePage(address)
    if (target) {
      begin(target)
      void checkAccess()
      return
    }
    invalid = true
    field.focus()
  }

  const select = (choice?: Choice) => {
    if (!isCurrent()) return
    if (choice && choice.discussionId === page?.defaultDiscussionId) {
      matched = choice
      stage = "found"
    }
    selected = choice
    conflict = undefined
    editor = undefined
    void focusHeading()
  }
  const created = (discussionId: string, title: string) => select({ discussionId, title, commentCount: 0 })
</script>

<div class="connect">
  {#if stage === "start"}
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
      <button type="button" class="link" on:click={() => begin()}>I don’t have an address yet</button>
    </form>
    <div class="shortcut">
      <h2>Just need the standard code?</h2>
      <p>Add it once to a template. Each page path selects its own conversation.
        {#if disabled}Automatic creation is off. Prepare a discussion for each path.
        {:else}When first visits are allowed, there’s no need to register individual pages.{/if}</p>
      <EmbedCode {installation} shortcut />
      <button class="link" type="button" on:click={() => begin()}>Show installation steps</button>
    </div>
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
      <h2 tabindex="-1" bind:this={heading}><span>1</span> Choose the conversation</h2>
      {#if stage === "checking"}
        <p role="status">Looking for a discussion on your service…</p>
      {:else if editor}
        {#if editor === "prepare"}
          <CreateDiscussion initialTitle={page?.title ?? ""} initialDiscussionId={page?.defaultDiscussionId}
            {known} onUse={select} onConflict={lookup} onOpen={created} {isCurrent} onAccessLost={accessLost} bind:pending />
        {:else}
          <DiscussionPicker {known} {selected} {matched} onSelect={select} {isCurrent} onAccessLost={accessLost} />
        {/if}
        <button type="button" class="link" disabled={pending} on:click={() => { editor = undefined; void focusHeading() }}>Cancel</button>
      {:else}
        {#if chosen}
          <div class="saved" class:confirmed={selected}>
            <div role="status">
              {#if selected}
                <div class="confirmation"><CheckmarkFilled size={19} /> Discussion selected</div>
              {:else}
                <div class="match">Discussion found for this path</div>
              {/if}
              <strong dir="auto">{chosen.title || "Untitled discussion"}</strong>
              <bdi>{chosen.discussionId}</bdi>
            </div>
            <div class="row">
              <small>{chosen.commentCount} published {chosen.commentCount === 1 ? "comment" : "comments"}</small>
              <a href={"#discussions/" + encodeURIComponent(chosen.discussionId)} target="_blank" rel="noopener noreferrer">Open discussion <Launch size={16} /></a>
            </div>
            {#if selected}
              <p>Add the code in step 2 to show this conversation on your page.</p>
            {:else}
              <p>The standard code opens this conversation on any page with the same path.</p>
              <button type="button" class="primary" on:click={() => select(chosen)}>Use this discussion</button>
            {/if}
          </div>
        {:else if stage === "unknown"}
          <p role="alert">We couldn’t check this path. A discussion may already exist. You can still use the standard code.</p>
          <button type="button" on:click={() => begin(page)}>Try again</button>
        {:else if stage === "missing"}
          <p role="status">There’s no discussion for this path yet.
            {#if installation.automatic && !disabled}
              The standard code can start one on the first visit if your settings allow it.
            {:else if disabled}
              Automatic creation is off. Prepare a discussion or choose an existing one.
            {:else}
              Check your service’s first-visit settings or prepare a discussion now.
            {/if}
          </p>
        {:else}
          <p>The standard code uses each page’s path.
            {#if disabled}Automatic creation is off. Prepare a discussion for each path or choose one to share.
            {:else}You can also prepare a discussion before publishing or choose one to share across pages.{/if}</p>
        {/if}
        {#if page?.extras}
          <p class="hint">The part after <code>?</code> or <code>#</code> doesn’t select a separate discussion.</p>
        {/if}
        <div class="row choices">
          <button type="button" on:click={() => editor = "choose"}>
            {selected ? "Change discussion" : matched ? "Browse discussions" : "Use an existing discussion"}
          </button>
          {#if stage !== "unknown" || chosen}
            <button type="button" class:primary={!chosen && disabled} on:click={() => editor = "prepare"}>
              {chosen ? "Create a new discussion" : "Prepare discussion now"}
            </button>
          {/if}
          {#if override && !matched}
            <button type="button" class="link" on:click={() => select()}>Use standard embed</button>
          {/if}
        </div>
        {#if page && !selected}
          <p class="hint">Moved a page? Open the original conversation in
            <a href="#discussions" target="_blank" rel="noopener noreferrer">Discussions</a> to change its identifier.</p>
        {/if}
      {/if}
    </section>
    {#if !editor && stage !== "checking"}
      <section>
        <h2><span>2</span> Add the code to your website</h2>
        <EmbedCode {installation} selection={override} />
        <WebsiteSettings {installation} origin={page?.origin} automatic={!chosen && !disabled} />
      </section>
      <section>
        <h2><span>3</span> Check what visitors see</h2>
        <p>Open the published page and look for the intended conversation.
          If it’s private or still a draft, check it when you have access.</p>
        <p>In a separate browser profile, post a test comment as a visitor if allowed.
          Reload and look for your comment. If it’s held for review, check <a href="#review" target="_blank" rel="noopener noreferrer">Review comments</a>.</p>
        {#if page}
          <a class="visit" href={page.href} target="_blank" rel="noreferrer noopener">Visit webpage <Launch size={18} /></a>
        {/if}
      </section>
    {/if}
  {/if}
  <aside>
    <a href="https://github.com/rendall/simple-comment/blob/master/docs/create-discussion.md" target="_blank" rel="noreferrer">How are comments connected to my pages?</a>
  </aside>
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
  bdi { display: block; font-size: 0.98rem; }
  section { padding-block: 1.4rem; border-bottom: 1px solid #dae7f4; }
  section h2 { margin-bottom: 0.85rem; }
  h2 span {
    display: grid;
    place-items: center;
    font-size: 1rem;
    height: 1.9rem;
    flex: 0 0 1.9rem;
    border-radius: 50%;
    color: #125fae;
    background: #e4f2ff;
  }
  .saved { background: #f0f7ff; padding: 1rem; border-radius: 0.65rem; }
  .confirmed { background: #effaf6; border: 1px solid #a2dac9; }
  .confirmation, .match { display: flex; align-items: center; gap: 0.4rem; margin-bottom: 0.55rem; font-size: 0.96rem; font-weight: 650; color: #245981; }
  .confirmation { color: #116451; }
  .saved strong { display: block; font-size: 1.15rem; }
  .saved p { border-top: 1px solid #cedee6; margin: 0.75rem 0 0; padding-top: 0.7rem; }
  .saved button { margin-top: 0.8rem; }
  .saved .row { margin-top: 0.35rem; justify-content: space-between; font-size: 0.98rem; }
  .choices { margin: 1rem 0 0.7rem; font-size: 0.98rem; }
  [role="alert"] { color: #983d2c; }
  aside { gap: 0.6rem 1.2rem; padding-top: 1.1rem; }
  @media(max-width: 35rem) {
    .intro :global(svg) { display:none; }
    form button.primary, .saved button.primary { width: 100%; }
    .choices button { width: 100%; }
  }
</style>
