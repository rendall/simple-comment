<script lang="ts">
  import { issueForm, newDraft, type Drafts, type Symptom } from "./connection-report"
  import CopyField from "./CopyField.svelte"

  export let symptom: Symptom
  export let assistant: boolean
  export let drafts: Drafts
  export let send: (event: string) => void

  $: draft = drafts[symptom] ?? newDraft(symptom)
  $: report = draft.title + "\n\n" + draft.description
  const edit = (field: keyof typeof draft, value: string) => {
    drafts[symptom] = { ...draft, [field]: value }
  }
</script>

<button type="button" class="link" on:click={() => send("BACK")}>Back</button>
{#if assistant}
  <h2 tabindex="-1">Get help with this page</h2>
  <p>Review this message before sharing it with your AI assistant or the person who maintains your website.</p>
{:else}
  <h2 tabindex="-1">Let’s see if we can help</h2>
  <p>We’ll do our best to help you get comments working. Review the message below and fill in anything you’d like us to know.</p>
{/if}
<p class="hint">
  {#if !assistant}GitHub requires an account. Issues are public.{/if} Leave out passwords, private links, email addresses and unpublished comments.
  <a href="https://github.com/rendall/simple-comment/blob/master/SECURITY.md" target="_blank" rel="noopener noreferrer">Report suspected vulnerabilities privately.</a>
</p>

{#if assistant}
  <label for="help-message">Message</label>
  <textarea id="help-message" autocomplete="off" rows="7"
    value={draft.message} on:input={event => edit("message", event.currentTarget.value)}></textarea>
  <CopyField label="Message" value={draft.message} />
  <p class="hint">Paste the message into your conversation. Nothing is sent automatically.</p>
{:else}
  <label for="issue-title">Issue title</label>
  <input id="issue-title" type="text" autocomplete="off"
    value={draft.title} on:input={event => edit("title", event.currentTarget.value)} />
  <label for="issue-description">Description</label>
  <textarea id="issue-description" autocomplete="off" rows={symptom === "error" ? 9 : 7}
    value={draft.description} on:input={event => edit("description", event.currentTarget.value)}></textarea>
  <div class="row">
    <CopyField label="Report" value={report} />
    <a href={issueForm} target="_blank" rel="noopener noreferrer">Open GitHub issue form</a>
  </div>
  <p class="hint">Paste the report into the description. Move the first line to the title. You decide whether to submit it.</p>
{/if}

<div class="actions">
  {#if assistant}
    <button type="button" on:click={() => send("REPORT")}>Get help on GitHub</button>
  {:else}
    <button type="button" on:click={() => send("MESSAGE")}>Prepare a message for my AI assistant</button>
  {/if}
  <button type="button" class="link" on:click={() => send("RETRY_PAGE")}>Check my page again</button>
</div>

<style>
  label { display: block; font-weight: 650; margin: 1rem 0 0.4rem; }
  input, textarea {
    box-sizing: border-box;
    display: block;
    width: 100%;
    font: inherit;
    color: inherit;
    border: 1px solid #9abfde;
    border-radius: 0.55rem;
    padding: 0.7rem 0.8rem;
  }
  textarea {
    field-sizing: content;
    resize: vertical;
    min-height: 9rem;
    max-height: 26rem;
    overflow-wrap: anywhere;
  }
</style>
