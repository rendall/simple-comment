# Prepare a discussion before publication

Sign in to Service Home as an administrator or owner. Choose **View discussions** and select **Create discussion**. Enter a **Discussion title** and press Enter or select **Create discussion** to save.

Simple Comment assigns an identifier based on the title. For example, **Spring Festival 2027** becomes `spring-festival-2027`. Two discussions can share a title. If the identifier is taken, Simple Comment tries up to two alternatives with a short suffix. The original discussion stays unchanged. A title that produces an empty or very long identifier gets a short one such as `discussion-k7m2`.

The new discussion opens with **Copy identifier** and **Use on website**. You can also find these controls later in the discussion’s management menu in **Discussions**. If creation could not be confirmed, check **Discussions** before trying again. The server may have saved the discussion even if the response did not arrive.

## Connect the webpage

A prepared discussion already exists. Opening the page won’t trigger a new connection message in Service Home. Check that the intended discussion appears on your published page.

Paste the standard embed from **Connect your website** into your HTML. Immediately after its module script, add the module from **Use on website**. Use the exact identifier shown for the saved discussion. For example, a second discussion named **Spring Festival 2027** might use this module.

```html
<script type="module">
  window.setSimpleCommentDiscussion("spring-festival-2027-k7m2")
</script>
```

Keep these modules in order in the original HTML and leave off `async`. The second module sets the discussion before the widget starts. If your website requires external scripts, move the call into a permitted JavaScript file and use that file as the second module. Without this configuration the widget normally chooses an identifier from the webpage address, which can select a different discussion.

Load the page and check that it opens the prepared discussion. Repeat the check as a visitor before publishing. See [website connections](CONFIGURATION.md#allowed-origins-and-new-discussions) for origin and page restrictions.

## Permissions

Service Home sends an intentional creation request to [the topic API](API.md#topic) with `manual=true`. The server verifies the active administrator or owner. Moderators can review discussions without receiving creation privileges.

If [first-visit topic creation](POLICY.md#first-visits) is disabled, an administrator or owner can still prepare a discussion. Reading, registration and commenting follow their own policies. Preparing a discussion does not associate it with a webpage or change who can comment.
