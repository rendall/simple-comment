<script lang="ts">
  import { onMount } from "svelte"
  import { createAuthService } from "../lib/auth-service"
  import { Privilege } from "../lib/simple-comment-types"
  import InputField from "../components/low-level/InputField.svelte"
  import PasswordInput from "../components/low-level/PasswordInput.svelte"
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"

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
  let hidden = false
  let rechecking = false
  let pendingCheck = false
  const auth = createAuthService({
    onSessionExpiry: value => (expiresAt = value),
  })
  const { currentUser, sessionState } = auth
  $: authorized = $currentUser?.isAdmin === true &&
    ($currentUser.privilege === Privilege.Admin || $currentUser.privilege === Privilege.Owner) &&
    expiresAt > Date.now()

  // Keep the same viewer’s draft mounted but hidden during a background check.
  const recheck = async () => {
    if (logoutFailed || $sessionState === "loggingOut") return
    loginError = false
    rechecking = true
    pendingCheck = false
    const result = await auth.reverify()
    if (result === "busy") {
      pendingCheck = true
      return
    }
    rechecking = false
  }

  $: if (pendingCheck && !["loggingIn", "verifying"].includes($sessionState))
    void recheck()

  onMount(() => {
    let identity = ""
    let timer: ReturnType<typeof setTimeout>
    const watchExpiry = () => {
      const remaining = expiresAt - Date.now()
      // Long sessions exceed the browser's maximum timeout.
      if (remaining > 0) timer = setTimeout(watchExpiry, Math.min(remaining, 2147483647))
      else {
        expiresAt = 0
        viewerRevision++
        void recheck()
      }
    }
    const unsubscribe = currentUser.subscribe(user => {
      const next = user ? user.id + ":" + user.privilege : ""
      if (identity !== next) {
        viewerRevision++
        identity = next
        password = ""
      }
      clearTimeout(timer)
      if (user) watchExpiry()
    })
    const hide = () => { hidden = true }
    const restore = () => {
      if (!hidden) return
      hidden = false
      void recheck()
    }
    const visibility = () => document.hidden ? hide() : restore()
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
      auth.destroy()
    }
  })
</script>

<header>
  <a class="brand" href="/">
    <img alt="" src="/img/simple-comment-logo.svg" width="40" height="40" />
    Simple Comment
  </a>
</header>

<main>
  <section class="panel">
    <h1>Your comment service</h1>
    {#if rechecking && !$currentUser}
      <p role="status">Checking your session…</p>
    {:else if $sessionState === "loggedOut" || loginError || signingIn}
      <p>Sign in with your administrator or owner account.</p>
      <form class="simple-comment" on:submit|preventDefault={signIn}>
        <InputField id="username" labelText="Username" bind:value={username} required />
        <PasswordInput id="password" labelText="Password" bind:value={password} required />
        {#if loginError}
          <p role="alert">We couldn’t sign you in. Check your username and password and try again.</p>
        {/if}
        <button class="action" disabled={signingIn} type="submit">
          {signingIn ? "Signing in…" : "Sign in"}
        </button>
      </form>
    {:else if logoutFailed}
      <p role="alert">Sign-out failed. Your session may still be active.</p>
      <button class="action" on:click={signOut}>Retry sign out</button>
    {:else if $sessionState === "loggingOut"}
      <p role="status">Signing out…</p>
    {:else if $sessionState === "error"}
      <p role="alert">We couldn’t verify your session. Please try again.</p>
      <button class="action" on:click={recheck}>Try again</button>
    {:else if $sessionState === "loggedIn" || (rechecking && $currentUser)}
      {#if rechecking}<p role="status">Checking your session…</p>{/if}
      <div hidden={hidden || rechecking}>
      {#if authorized}
        <p>Signed in as <strong>@{$currentUser?.id}</strong></p>
      {:else}
        <p role="alert">You need an administrator or owner account to access this page.</p>
      {/if}
      <button class="sign-out" on:click={signOut}>Sign out</button>
      </div>
    {:else}
      <p role="status">Checking your session…</p>
    {/if}
  </section>
</main>

<footer>
  <a href="https://simplecomment.org/">Simple Comment website <Launch size={16} /></a>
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
    font: 1.0625rem/1.55 "SimpleComment interface", system-ui, sans-serif;
  }

  header, main, footer {
    width: min(100% - 2rem, 32rem);
    margin-inline: auto;
  }

  header, footer, .brand, footer a {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .55rem;
  }

  header { margin-block: clamp(2rem, 11vh, 7rem) 2rem; }
  .brand {
    color: #2073ca;
    font: 500 clamp(1.45rem, 6vw, 1.9rem) Comfortaa, sans-serif;
    letter-spacing: -.05em;
    text-decoration: none;
  }

  .panel {
    background: white;
    padding: clamp(1.25rem, 5vw, 2.25rem);
    border: 1px solid #d5e5f4;
    border-radius: 1rem;
    box-shadow: 0 6px 24px #18467c09;
  }

  h1 {
    margin: 0 0 .75rem;
    line-height: 1.25;
    font-size: clamp(1.45rem, 5vw, 1.8rem);
    letter-spacing: -.025em;
  }
  p { margin: .75rem 0; }
  a { color: #125fae; text-underline-offset: .2em; }
  :global(#service-home :focus-visible) {
    outline: 3px solid #2676cb;
    outline-offset: 3px;
  }
  form.simple-comment { width: 100%; margin-top: 1.5rem; }
  form :global(.input-label) { display: block; margin-bottom: .35rem; }
  form :global(.input-field) { margin-bottom: 1rem; }
  form :global(input.input-element) {
    border: 1px solid #9db8d3;
    border-radius: .45rem;
    box-shadow: none;
    padding: .65rem;
    font: inherit;
    min-height: 3rem;
  }
  form :global(button.icon) { background: transparent; cursor: pointer; }
  form .action { width: 100%; margin-top: .5rem; }
  form .action:disabled { opacity: .7; }
  [role="alert"] { color: #983d2c; }
  .action {
    font: inherit;
    border: 0;
    border-radius: .5rem;
    color: white;
    background: #136ac2;
    padding: .65rem 1rem;
    cursor: pointer;
  }
  .sign-out {
    color: #125fae;
    background: none;
    border: 0;
    padding: .5rem 0;
    font: inherit;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: .2em;
  }
  .action:hover { background: #0e559f; }
  footer {
    flex-wrap: wrap;
    margin-block: 1.5rem 3rem;
    font-size: .9375rem;
    gap: 1.5rem;
  }
  footer a { gap: .25rem; }
</style>
