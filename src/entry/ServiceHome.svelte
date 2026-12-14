<script lang="ts">
  import Launch from "carbon-icons-svelte/lib/Launch.svelte"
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
    <p role="status">Checking your session…</p>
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
  footer {
    flex-wrap: wrap;
    margin-block: 1.5rem 3rem;
    font-size: .9375rem;
    gap: 1.5rem;
  }
  footer a { gap: .25rem; }
</style>
