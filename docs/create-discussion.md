# Prepare a discussion before publication

Sign in to Service Home as an administrator or owner. Open **Discussions** and expand **Create discussion**. Enter a title and choose an identifier such as `spring-festival`. Use lowercase letters, digits and hyphens. The identifier selects the conversation. You can reuse the same title for different conversations.

Select **Create discussion** once. The saved conversation opens with a **Copy identifier** button. If that identifier already exists, you can open the existing discussion or choose another identifier. A duplicate request leaves the original discussion unchanged.

## Connect the webpage

Paste the standard embed from **Connect your website** into your HTML. Immediately after its module script, add the following module with the identifier you chose.

```html
<script type="module">
  window.setSimpleCommentDiscussion("spring-festival")
</script>
```

Keep these modules in order in the original HTML and leave off `async`. The second module sets the discussion before the widget starts. If your website requires external scripts, move the call into a permitted JavaScript file and use that file as the second module. Without this configuration the widget normally chooses an identifier from the webpage address, which can select a different discussion.

Load the page and check that it opens the prepared discussion. Repeat the check as a visitor before publishing. See [website connections](CONFIGURATION.md#allowed-origins-and-new-discussions) for origin and page restrictions.

## Permissions

Service Home sends an intentional creation request to [the topic API](API.md#topic) with `manual=true`. The server verifies the active administrator or owner. Moderators can review discussions without receiving creation privileges.

If [first-visit topic creation](POLICY.md#first-visits) is disabled, an administrator or owner can still prepare a discussion. Reading, registration and commenting follow their own policies. Preparing a discussion does not associate it with a webpage or change who can comment.
