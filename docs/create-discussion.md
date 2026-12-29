# Prepare a discussion before publication

Sign in to Service Home as an administrator or owner. Open **Discussions** and select **Create discussion**.

1. Enter a **Discussion title**. Two discussions can share a title.
2. Check the **Discussion identifier**. This tells a webpage which conversation to open. You can keep the suggestion, choose a name or enter the page path, including its final slash. For example, use `/blog/kevät/`.
3. Select **Create discussion** to save.

Suggestions keep international letters. **Kevät juhla** becomes `kevät-juhla`, and **京都** stays `京都`. A title that produces an empty or very long suggestion gets a short one such as `discussion-k7m2`. When an untouched suggestion is taken, Simple Comment tries up to two alternatives with a short suffix. Check the final identifier before using it.

You can edit the identifier before saving. Use lowercase letters, digits and hyphens for a name. Once you enter your own identifier, changing the title leaves your choice alone. Service Home removes spaces at the beginning and end. If your choice or a proposed page path is already taken, you can inspect the existing conversation in a new tab or enter another identifier. The existing discussion stays unchanged.

The new discussion opens with **Copy identifier** and **Use on website**. You can also find these controls later in the discussion’s management menu in **Discussions**. If creation could not be confirmed, check **Discussions** before trying again. The server may have saved the discussion even if the response did not arrive.

## Connect the webpage

In **Connect your website**, select **Help me check my page** to enter a webpage address. If you’re preparing the page, choose **I haven’t published the page yet**. For a published page, follow the questions about what you see. If the right conversation already appears, leave the code in place.

The standard embed uses the page path to choose a discussion. Page paths start with `/` and exclude the query and fragment. Pages on different sites with the same path can open the same discussion on this service. Whether the address ends in `/blog/kevät/` or `/blog/kev%C3%A4t/`, Connect suggests `/blog/kevät/`. Typing `/blog/kev%C3%A4t/` directly into **Discussion identifier** chooses a different discussion.

On the opening screen, select **Choose or prepare a discussion**. You can do this even if you don’t have an address yet. **Browse discussions** lets you choose an existing conversation. **Prepare discussion now** lets you check the title and identifier before saving. If the identifier is taken, Connect keeps your draft. Select **Use this discussion** to keep the existing comments or enter a different identifier to start a separate conversation.

**Discussion selected** shows which conversation the code will open. Choosing a discussion changes the instructions in Connect. You still need to put the code on your page. If Connect can’t confirm your selection later, retry the check or choose another discussion. **Use the page address instead** returns to the standard behavior.

For a name or a different path, the code includes a second module script. If you already have the standard embed, copy this module from **Use on website** and place it immediately after the standard module script. Replace any previous selection. For example, this opens `kevät-juhla` on any page using the same service.

```html
<script type="module">
  window.setSimpleCommentDiscussion("kevät-juhla")
</script>
```

Keep these modules in order in the original HTML and leave off `async`. The second module sets the discussion before the widget starts. If your website requires external scripts, move the call into a permitted JavaScript file and use that file as the second module. Without this configuration the widget normally chooses an identifier from the webpage address, which can select a different discussion.

Load the page and check that it opens the prepared discussion. Repeat the check as a visitor before publishing. See [website connections](CONFIGURATION.md#allowed-origins-and-new-discussions) for origin and page restrictions.

## Permissions

Service Home sends an intentional creation request to [the topic API](API.md#topic) with `manual=true`. The server verifies the active administrator or owner. Moderators can review discussions without receiving creation privileges.

If [first-visit topic creation](POLICY.md#first-visits) is disabled, an administrator or owner can still prepare a discussion. Reading, registration and commenting follow their own policies. Preparing a discussion does not associate it with a webpage or change who can comment.
