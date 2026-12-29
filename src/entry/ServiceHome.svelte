<script lang="ts">
  import { onMount, tick } from "svelte"
  import { updateUser } from "../apiClient"
  import { apiRouteHint, getPublicErrorMessage, readServerError } from "../lib/public-error"
  import { validateDisplayName } from "../lib/shared-utilities"
  import { createAuthService } from "../lib/auth-service"
  import { Privilege } from "../lib/simple-comment-types"
  import DiscussionDisplay from "../components/DiscussionDisplay.svelte"
  import InputField from "../components/low-level/InputField.svelte"
  import PasswordInput from "../components/low-level/PasswordInput.svelte"
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"

  import ListChecked from "carbon-icons-svelte/lib/ListChecked.svelte"
  import Forum from "carbon-icons-svelte/lib/Forum.svelte"
  import Breadcrumbs from "./Breadcrumbs.svelte"
  import ReviewComments from "./ReviewComments.svelte"
  import Discussions from "./Discussions.svelte"
  import ReleaseUpdates from "./ReleaseUpdates.svelte"
  import Chat from "carbon-icons-svelte/lib/Chat.svelte"
  import Code from "carbon-icons-svelte/lib/Code.svelte"
  import Help from "carbon-icons-svelte/lib/Help.svelte"
  import ArrowRight from "carbon-icons-svelte/lib/ArrowRight.svelte"

  import {
    normalizeOrigin,
    trustedProjectSlug,
  } from "../deployment-pages/installation-assistant/settings.js"

  const standalone = import.meta.env.VITE_STANDALONE === "true"
  const docs = "https://github.com/rendall/simple-comment/blob/master/docs"
  const configuration = docs + "/CONFIGURATION.md"
  const installation = docs + "/INSTALLATION.md"
  const troubleshooting = docs + "/TROUBLESHOOTING.md"

  const embedFor = (api = "") => {
    const suffix = "/.netlify/functions"
    const automatic = api.startsWith("*/")
    if (!automatic && !api.endsWith(suffix)) return ""
    // The standalone server accepts only its configured public authority,
    // including loopback and private network hosts.
    const server = standalone ? location.origin : normalizeOrigin(
      automatic ? location.origin : api.slice(0, -suffix.length)
    )
    if (!server) return ""
    const host = new URL(server).hostname.replace(/\.$/, "")
    if (!standalone && (!host.includes(".") || /(^|\.)localhost\.?$|^127\./.test(host)))
      return ""
    if (!standalone && host.endsWith(".netlify.app") && !trustedProjectSlug(host)) return ""
    return `<link rel="stylesheet" href="${server}/css/simple-comment-style.css">

<div id="simple-comment"></div>

<script type="module" src="${server}/js/simple-comment.js">\x3c/script>`
  }
  const embed = embedFor(process.env.SIMPLE_COMMENT_API_URL)

  let embedField: HTMLTextAreaElement
  let copyStatus = ""
  const copyEmbed = async () => {
    const field = embedField
    try {
      await navigator.clipboard.writeText(embed)
      if (field === embedField) copyStatus = "Embed HTML copied."
    } catch {
      if (field !== embedField) return
      field.focus()
      field.select()
      copyStatus = "Use your browser’s Copy command to copy the selected HTML."
    }
  }

  const moderation = [
    { hash: "#review", title: "Review comments", icon: ListChecked, description: "Approve or publish comments, or read them in context." },
    { hash: "#discussions", title: "Discussions", icon: Forum, description: "Find a discussion and moderate its replies." },
  ]
  const administration = [
    { hash: "#test", title: "Test your installation", icon: Chat, description: "Try a real comment and check that it saves." },
    { hash: "#connect", title: "Connect your website", icon: Code, description: "Get the embed and check website settings." },
    { hash: "#help", title: "Help and documentation", icon: Help, description: "Find guides for running your service." },
  ]
  const destination = (route: string) =>
    moderation.find(item => route === item.hash || route.startsWith(item.hash + "/")) ??
    administration.find(item => item.hash === route)
  let hash = location.hash
  let panel: HTMLElement
  const navigate = async () => {
    copyStatus = ""
    const previous = destination(hash)
    hash = location.hash
    await tick()
    // Leave nested focus intact. Direct links have no saved row on return.
    if (previous && previous === destination(hash) && document.activeElement !== document.body) return
    panel.querySelector("h1")?.focus()
  }

  let username = ""
  let password = ""
  let logoutFailed = false
  const signOut = async () => {
    logoutFailed = false
    username = ""
    password = ""
    await auth.logout()
    logoutFailed = $sessionState === "error"
  }

  let signingIn = false
  let loginError = false

  const signIn = async () => {
    if (signingIn) return
    signingIn = true
    loginError = false
    await auth.login({ userId: username.trim(), password })
    password = ""
    loginError = $sessionState === "error"
    signingIn = false
  }

  let expiresAt = 0
  let viewerRevision = 0
  const getViewerRevision = () => viewerRevision
  let pendingCheck = false
  const auth = createAuthService({
    onSessionExpiry: value => (expiresAt = value),
  })
  const { currentUser, sessionState, authRuntimeSnapshot } = auth
  $: established = $sessionState === "loggedIn" ||
    ($sessionState === "verifying" && !!$currentUser && expiresAt > 0)
  $: networkHint = apiRouteHint($authRuntimeSnapshot.error)
  $: administrator =
    $currentUser?.isAdmin === true &&
    ($currentUser.privilege === Privilege.Admin ||
      $currentUser.privilege === Privilege.Owner) &&
    expiresAt > Date.now()

  $: authorized = administrator || (
    $currentUser?.privilege === Privilege.Moderator &&
    $currentUser.isModerator === true &&
    expiresAt > Date.now()
  )
  $: owner = administrator && $currentUser?.privilege === Privilege.Owner &&
    $currentUser.isOwner === true
  $: role = $currentUser?.privilege === Privilege.Owner
    ? "Owner" : administrator ? "Administrator" : "Moderator"
  $: destinations = administrator ? [...moderation, ...administration] : moderation
  $: requested = destination(hash)
  $: page = destinations.find(item => item === requested)
  $: workspace = page === moderation[0] || page === moderation[1]

  // A routine check keeps the verified viewer until expiry or a new result.
  const recheck = async () => {
    if (logoutFailed || $sessionState === "loggingOut") return
    loginError = false
    pendingCheck = false
    const result = await auth.reverify()
    if (result === "busy") pendingCheck = true
  }

  $: if (pendingCheck && !["loggingIn", "verifying"].includes($sessionState))
    void recheck()

  let editButton: HTMLButtonElement
  let nameInput: HTMLInputElement
  let nameEdit: { value: string; error: string; saving: boolean } | undefined
  $: if (!established || !owner) nameEdit = undefined

  const editName = async () => {
    if (!$currentUser || !owner) return
    nameEdit = { value: $currentUser.name, error: "", saving: false }
    await tick()
    nameInput?.focus()
  }

  // Disabling or removing the focused control can leave focus on the body.
  const mayRestoreNameFocus = () =>
    document.activeElement === document.body || nameInput?.form?.contains(document.activeElement)

  const closeNameEditor = async () => {
    nameEdit = undefined
    await tick()
    if (mayRestoreNameFocus()) editButton?.focus()
  }

  const saveName = async () => {
    if (!nameEdit || nameEdit.saving || !owner || !$currentUser || $sessionState !== "loggedIn") return
    const name = nameEdit.value.trim()
    const validation = validateDisplayName(name)
    if (!validation.isValid) {
      nameEdit.error = validation.reason
      nameInput.focus()
      return
    }
    const attempt = nameEdit
    nameEdit.error = ""
    nameEdit.saving = true
    try {
      const response = await updateUser({ id: $currentUser.id, name })
      if (nameEdit !== attempt) return
      if (response.status !== 204) throw response
      // The update has no profile body. Only display the verified name.
      await recheck()
      if (nameEdit === attempt) await closeNameEditor()
    } catch (failure) {
      if (nameEdit !== attempt) return
      const { status } = readServerError(failure)
      if (status === 401 || status === 403) await recheck()
      if (nameEdit !== attempt) return
      nameEdit.error = getPublicErrorMessage(failure, "auth")
      nameEdit.saving = false
      await tick()
      if (nameEdit === attempt && mayRestoreNameFocus()) nameInput?.focus()
    }
  }

  onMount(() => {
    let identity = ""
    let timer: ReturnType<typeof setTimeout>
    const watchExpiry = () => {
      const remaining = expiresAt - Date.now()
      // Long sessions exceed the browser's maximum timeout.
      if (remaining > 0)
        timer = setTimeout(watchExpiry, Math.min(remaining, 2147483647))
      else {
        expiresAt = 0
        viewerRevision++
        void recheck()
      }
    }
    const unsubscribe = currentUser.subscribe(user => {
      const next = user ? [user.id, user.privilege, user.isAdmin, user.isModerator].join(":") : ""
      if (identity !== next) {
        viewerRevision++
        nameEdit = undefined
        copyStatus = ""
        identity = next
        password = ""
      }
      clearTimeout(timer)
      if (user) watchExpiry()
    })
    let hidden = false
    const hide = () => {
      hidden = true
    }
    const restore = () => {
      if (!hidden) return
      hidden = false
      // An inactive tab can suspend the expiry timer.
      if (expiresAt && expiresAt <= Date.now()) {
        clearTimeout(timer)
        watchExpiry()
      } else void recheck()
    }
    const visibility = () => (document.hidden ? hide() : restore())
    document.addEventListener("visibilitychange", visibility)
    window.addEventListener("pagehide", hide)
    window.addEventListener("pageshow", restore)
    void auth.init()
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", visibility)
      window.removeEventListener("pagehide", hide)
      window.removeEventListener("pageshow", restore)
      unsubscribe()
      nameEdit = undefined
      auth.destroy()
    }
  })
</script>

<svelte:window on:hashchange={navigate} />

<header>
  <a class="brand" href="/">
    <img alt="" src="/img/simple-comment-logo.svg" width="40" height="40" />
    Simple Comment
  </a>
</header>

<main class:wide={authorized && !!page} class:workspace={authorized && workspace}>
  {#if established && !logoutFailed && !loginError && !signingIn}
    <section class="account" aria-label="Your account">
      {#if authorized && $currentUser}
        <span>Username <strong>@{$currentUser.id}</strong></span>
        <span>Role <strong>{role}</strong></span>
      {/if}
      <button class="sign-out" disabled={$sessionState === "verifying"} on:click={signOut}>Sign out</button>
      {#if authorized && $currentUser}
        <div class="public-name">
          {#if owner && nameEdit}
            <form on:submit|preventDefault={saveName}>
              <label for="owner-display-name">Public display name</label>
              <input
                id="owner-display-name"
                class="input-element"
                dir="auto"
                bind:this={nameInput}
                bind:value={nameEdit.value}
                disabled={nameEdit.saving}
                aria-invalid={!!nameEdit.error}
                aria-describedby={nameEdit.error ? "display-name-error" : undefined}
                on:input={() => nameEdit.error = ""}
              />
              {#if nameEdit.error}
                <p id="display-name-error" role="alert">{nameEdit.error}</p>
              {/if}
              <button class="action" disabled={nameEdit.saving || $sessionState === "verifying"} type="submit">
                {nameEdit.saving ? "Saving…" : "Save"}
              </button>
              <button type="button" disabled={nameEdit.saving} on:click={closeNameEditor}>Cancel</button>
            </form>
          {:else}
            <span>Public display name <strong dir="auto">{$currentUser.name}</strong></span>
            {#if owner}
              <button bind:this={editButton} disabled={$sessionState === "verifying"} on:click={editName}>Edit display name</button>
            {/if}
          {/if}
        </div>
      {/if}
    </section>
  {/if}
  <section class="panel" bind:this={panel}>
    {#if !(established && authorized && workspace)}
      {#if authorized && page}<Breadcrumbs />{/if}
      <h1 tabindex="-1">{authorized && page ? page.title : "Your comment service"}</h1>
    {/if}
    {#if $sessionState === "loggedOut" || loginError || signingIn}
      <p>Sign in as a moderator, administrator or owner.</p>
      <form class="simple-comment" on:submit|preventDefault={signIn}>
        <InputField
          id="username"
          labelText="Username"
          bind:value={username}
          required
        />
        <PasswordInput
          id="password"
          labelText="Password"
          bind:value={password}
          required
        />
        {#if loginError}
          <p role="alert">
            {networkHint || "We couldn’t sign you in. Check your username and password and try again."}
          </p>
        {/if}
        <button class="action" disabled={signingIn} type="submit">
          {signingIn ? "Signing in…" : "Sign in"}
        </button>
      </form>
    {:else if logoutFailed}
      <p role="alert">Sign-out failed. Your session may still be active. {networkHint}</p>
      <button class="action" on:click={signOut}>Retry sign out</button>
    {:else if $sessionState === "loggingOut"}
      <p role="status">Signing out…</p>
    {:else if $sessionState === "error"}
      <p role="alert">{networkHint || "We couldn’t verify your session. Please try again."}</p>
      <button class="action" on:click={recheck}>Try again</button>
    {:else if established}
      <div>
        {#if authorized}
          {#if !page}
            {#if requested}
              <p role="alert">You need an administrator or owner account to access this page.</p>
            {/if}
            <nav aria-label="Service home">
              {#each destinations as item}
                <a href={item.hash} aria-label={item.title}>
                  <span><svelte:component this={item.icon} size={24} /></span>
                  <span class="destination">
                    <strong>{item.title}</strong>
                    <small>{administrator && item.hash === "#discussions"
                      ? "Find, create and moderate discussions." : item.description}</small>
                  </span>
                  <ArrowRight size={20} />
                </a>
              {/each}
            </nav>
          {:else if workspace && $currentUser}
            {#key viewerRevision}
              <svelte:component
                this={page.hash === "#review" ? ReviewComments : Discussions}
                authService={auth}
                currentUser={$currentUser}
                {viewerRevision}
                {getViewerRevision}
                {hash}
                onAccessLost={recheck}
              />
            {/key}
          {:else if page.hash === "#test"}
            <p class="notice">
              This is a regular Simple Comment discussion. By default, anyone
              can read it, and posts may trigger email notifications. Try
              posting “Hello, world!” Please don't include sensitive
              information.
            </p>
            <details class="examples">
              <summary>What to try</summary>
              <ol>
                <li>Write <code>**bold text**</code> or start a line with <code>&gt; </code> to quote someone. Use <code>- </code> for a list.</li>
                <li>Post, reply, then edit your comment. Reload to check the saved text. Delete your own test comments when you’re done.</li>
              </ol>
              <p>To <a href={standalone ? "#help" : docs + "/MODERATION.md#try-it-yourself"}>check automatic holds</a>, post a link such as <code>https://example.org</code>. The checks apply to everyone, including you. When your comment shows <strong>Awaiting moderation</strong>, choose <strong>Moderate</strong>, then <strong>Approve</strong> to publish it.</p>
              <p>To check a visitor’s experience, <a href={standalone ? "#connect" : installation + "#add-comments-to-your-website"}>try a guest session on your website</a>.</p>
            </details>
            <div class="simple-comment">
              {#key viewerRevision}
                <DiscussionDisplay
                  discussionId="simple-comment-installation-test"
                  title={page.title}
                  authService={auth}
                  currentUser={$currentUser}
                  {viewerRevision}
                  {getViewerRevision}
                />
              {/key}
            </div>
          {:else if page.hash === "#connect"}
            {#if embed}
              <p>
                Add these three elements to each page where you want comments.
              </p>
              <ol>
                <li>
                  Put the stylesheet link in the page’s <code>&lt;head&gt;</code
                  >.
                </li>
                <li>
                  Place the <code>&lt;div&gt;</code> where you want comments to appear.
                </li>
                <li>Put the script after the <code>&lt;div&gt;</code>.</li>
              </ol>
              <textarea
                bind:this={embedField}
                aria-label="Embed HTML"
                readonly
                rows="7"
                value={embed}
              ></textarea>
              <button type="button" class="action copy" on:click={copyEmbed}
                >Copy embed HTML</button
              >
              <p role="status">{copyStatus}</p>
            {:else}
              <p>
                Open Connect on the permanent HTTPS service address to copy
                an embed with automatic routing. For separate asset and API
                hosts, use the public asset URLs in the embed and set
                <code>SIMPLE_COMMENT_API_URL</code> to the full API address
                before rebuilding.
              </p>
              <p><a href={configuration}>Check your API address</a></p>
            {/if}
            {#if standalone}
              <p>In <code>.env</code>, add your website’s exact origin to <code>ALLOW_ORIGIN</code>. Check the <a href="#help">session settings</a> and apply changes with <code>docker compose up -d --no-deps --force-recreate --wait app</code> or restart your native service.</p>
            {:else}
              <p>
                Before posting, check the <a
                  href={configuration + "#allowed-origins-and-new-discussions"}
                  >allowed origins and page addresses</a
                >
                and
                <a href={configuration + "#partitioned-sessions"}
                  >session settings</a
                > for your website.
              </p>
            {/if}
          {:else if page.hash === "#help" && standalone}
            <p>For installation, backups and recovery, open <code>docs/INSTALLATION_SELF_HOSTED.md</code> in your copy of Simple Comment. Automatic version checks are off.</p>
            <h2>Connect a website</h2>
            <p>Use <a href="#connect">Connect your website</a> for the embed. List trusted sites in <code>ALLOW_ORIGIN</code>, separated by commas. Include the scheme and any non-default port. Omit paths and trailing slashes.</p>
            <p>For a separate site on another domain, use HTTPS and set <code>PARTITIONED_COOKIES=true</code>. Each site has its own sign-in. Browser support varies.</p>
            <h2>Review comments</h2>
            <p>Links and private terms hold comments for review, including your own. Use <a href="#review">Review comments</a> to approve them. See <code>docs/MODERATION.md</code> for the moderation controls.</p>
            <p>After changing configuration or private terms in Compose, run <code>docker compose up -d --no-deps --force-recreate --wait app</code>.</p>
          {:else if page.hash === "#help"}
            <p>Find instructions for your Simple Comment service on GitHub.</p>
            <h2>Manage discussions</h2>
            <ul class="guides">
              <li><a href={docs + "/MODERATION.md"}>Review and moderate comments</a></li>
              <li><a href={docs + "/NOTIFICATIONS.md"}>Set up email notifications</a></li>
              <li><a href={docs + "/POLICY.md"}>Choose who can read and comment</a></li>
              <li><a href={docs + "/STYLING.md"}>Adapt the widget’s appearance</a></li>
              <li><a href={docs + "/FORMATTING.md"}>Format comments with Markdown</a></li>
            </ul>
            <h2>Run your installation</h2>
            <ul class="guides">
              <li><a href={installation}>Install Simple Comment</a></li>
              <li><a href={configuration}>Configure your service</a></li>
              <li>
                <a href={troubleshooting}>Troubleshoot your installation</a>
              </li>
              <li>
                <a href={docs + "/MAINTENANCE.md"}
                  >Back up, update and recover your service</a
                >
              </li>
            </ul>
          {/if}
        {:else}
          <p role="alert">
            You need a moderator, administrator or owner account to use Service Home.
          </p>
        {/if}
      </div>
    {:else}
      <p role="status">Checking your session…</p>
    {/if}
  </section>
</main>

<footer>
  {#if standalone}
    <span>Self-hosted Simple Comment</span>
    {#if administrator && established}<a href="#help">Installation and help</a>{/if}
  {:else}
    <a href={installation}>Installation guide</a>
    <a href={troubleshooting}>Troubleshooting</a>
    <a href="https://simplecomment.org/"
      >Simple Comment website <Launch size={16} /></a
    >
  {/if}
  <ReleaseUpdates
    canCheck={!standalone && administrator && established && !logoutFailed}
    section={page?.hash ?? ""}
  />
</footer>

<style>
  @font-face {
    font-family: Comfortaa;
    font-weight: 500;
    font-display: swap;
    src: url(/font/subset-Comfortaa-Medium.woff2) format("woff2");
  }

  :global(body) {
    margin: 0;
    background: #f8fcff;
    color: #233d56;
    font:
      1.0625rem/1.55 "SimpleComment interface",
      system-ui,
      sans-serif;
  }

  header,
  main,
  footer {
    width: min(100% - 2rem, 32rem);
    margin-inline: auto;
  }

  header,
  footer,
  .brand,
  footer a {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
  }

  header {
    margin-block: clamp(2rem, 11vh, 7rem) 2rem;
  }
  .brand {
    color: #2073ca;
    font:
      500 clamp(1.45rem, 6vw, 1.9rem) Comfortaa,
      sans-serif;
    letter-spacing: -0.05em;
    text-decoration: none;
  }

  .panel {
    background: white;
    padding: clamp(1.25rem, 5vw, 2.25rem);
    border: 1px solid #d5e5f4;
    border-radius: 1rem;
    box-shadow: 0 6px 24px #18467c09;
  }

  .panel :global(h1) {
    margin: 0 0 0.75rem;
    line-height: 1.25;
    font-size: clamp(1.45rem, 5vw, 1.8rem);
    letter-spacing: -0.025em;
  }
  p {
    margin: 0.75rem 0;
  }
  a {
    color: #125fae;
    text-underline-offset: 0.2em;
  }
  :global(#service-home :focus-visible) {
    outline: 3px solid #2676cb;
    outline-offset: 3px;
  }
  form.simple-comment {
    background: transparent;
    width: 100%;
    margin-top: 1.5rem;
  }
  form :global(.input-label) {
    display: block;
    margin-bottom: 0.35rem;
  }
  form :global(.input-field) {
    margin-bottom: 1rem;
  }
  form :global(input.input-element) {
    border: 1px solid #9db8d3;
    border-radius: 0.45rem;
    box-shadow: none;
    padding: 0.65rem;
    font: inherit;
    min-height: 3rem;
  }
  form :global(button.icon) {
    background: transparent;
    cursor: pointer;
  }
  form.simple-comment .action {
    height: auto;
    min-height: 3rem;
    width: 100%;
    margin-top: 0.5rem;
  }
  form .action:disabled {
    opacity: 0.7;
  }
  [role="alert"] {
    color: #983d2c;
  }
  .action {
    font: inherit;
    border: 0;
    border-radius: 0.5rem;
    color: white;
    background: #136ac2;
    padding: 0.65rem 1rem;
    cursor: pointer;
  }
  code {
    overflow-wrap: anywhere;
  }
  li {
    margin-block: 0.4rem;
  }
  textarea {
    field-sizing: content;
    min-height: 10rem;
    max-height: 24rem;
    box-sizing: border-box;
    display: block;
    width: 100%;
    padding: 0.875rem;
    color: #233d56;
    background: #f5faff;
    border: 1px solid #b2cde7;
    border-radius: 0.5rem;
    font:
      0.9375rem/1.5 "SimpleComment input",
      monospace;
    resize: vertical;
  }
  .copy {
    margin-top: 1rem;
  }
  .notice {
    padding: 0.875rem 1rem;
    margin-bottom: 1.5rem;
    background: #edf6ff;
    border-radius: 0.5rem;
    font-size: 1rem;
  }
  .wide {
    width: min(100% - 2rem, 43rem);
  }
  nav {
    display: grid;
    gap: 0.75rem;
    margin-block: 1.5rem 1rem;
  }
  nav a {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 0.75rem;
    color: #184a80;
    border-radius: 0.75rem;
    border: 1px solid #d5e5f4;
    padding: 0.875rem;
    text-decoration: none;
    line-height: 1.3;
  }
  nav a:hover {
    background: #f3f9ff;
    border-color: #3287e6;
  }
  nav a > span:first-child {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    background: #e5f2ff;
    border-radius: 0.625rem;
    color: #156bc4;
  }
  .destination {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .destination small {
    display: block;
    margin-top: 0.22rem;
    color: #486580;
    font-size: 0.925rem;
    line-height: 1.4;
  }
  .account,
  .public-name {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    column-gap: 1rem;
  }
  .account {
    margin-bottom: 1rem;
    color: #486580;
    font-size: 0.9375rem;
    overflow-wrap: anywhere;
  }
  .account strong {
    color: #233d56;
  }
  .public-name,
  .public-name form {
    width: 100%;
  }
  .public-name input {
    display: block;
    box-sizing: border-box;
    width: 100%;
    margin: 0.3rem 0 0.6rem;
    color: #233d56;
  }
  .public-name .action {
    margin-right: 1rem;
  }
  .workspace {
    width: min(100% - 2rem, 62rem);
  }
  .workspace .panel {
    overflow-wrap: anywhere;
  }
  .examples {
    margin-bottom: 1rem;
    font-size: 1rem;
  }
  .examples summary {
    color: #125fae;
    cursor: pointer;
    padding-block: 0.6rem;
  }
  .examples code {
    white-space: pre-wrap;
  }
  h2 {
    margin: 1.4rem 0 0;
    font-size: 1.125rem;
  }
  .guides {
    list-style: none;
    padding: 0;
    margin-top: 0.5rem;
  }
  .guides li {
    margin: 0;
    border-bottom: 1px solid #e3edf6;
  }
  .guides a {
    display: block;
    padding-block: 0.55rem;
  }
  @media (max-width: 32rem) {
    header {
      margin-block: 1.25rem;
    }
    .workspace {
      width: calc(100% - 1rem);
    }
    .panel {
      padding: 1rem;
    }
    nav a {
      gap: 0.65rem;
      padding: 0.75rem;
    }
  }
  .sign-out,
  .public-name > button {
    margin-left: auto;
  }
  .account button:not(.action) {
    color: #125fae;
    background: none;
    border: 0;
    padding: 0.5rem 0;
    font: inherit;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .action:hover {
    background: #0e559f;
  }
  footer {
    flex-wrap: wrap;
    margin-block: 1.5rem 3rem;
    font-size: 0.9375rem;
    gap: 0.75rem 1.5rem;
  }
  footer a {
    gap: 0.25rem;
  }
</style>
