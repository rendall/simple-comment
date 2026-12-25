# Moderating your community

As the owner of your Simple Comment installation, you’re also its moderator. You decide what’s appropriate for your community and what appears on your website.

**Authors own their words.** You can take a comment out of public view, explain why and suggest a change that would let you publish it again. Only the author can make that change.

There are two ways to moderate comments.

- **Manual moderation.** You read a published comment and decide to unpublish it or remove it permanently.
- **Automatic moderation.** Simple Comment holds comments containing links for your review. You can also choose words and phrases that warrant a closer look. Simple Comment saves the comment while keeping its text out of public view.

You can start moderating as soon as you install Simple Comment. You don’t need to make a list first.

> Already know how to moderate? Go straight to [creating your moderation terms list](#configure-the-private-terms-list) or [testing it on your website](#test-your-terms-on-your-website). If something went wrong, see [Troubleshooting](#troubleshooting).

## How to moderate a comment

### On your website

Select **Moderate** beneath the comment. On a published comment, you’ll find it beside **Reply**.

Signing in to Service Home doesn’t always sign you in on your website. If you’re signed out, select **Login** in the comment form. Leave the comment field empty, enter your [owner username and password](INSTALLATION.md#your-owner-account) and select **Log in**. You don’t need to register a separate account.

The choices depend on whose comment you’re reading and whether it’s public.

| To do this                                                    | Choose        |
| ------------------------------------------------------------- | ------------- |
| Accept a comment held by automatic moderation                 | **Approve**   |
| Take a published comment out of public view and keep its text | **Unpublish** |
| Restore a comment you unpublished                             | **Publish**   |
| Permanently remove somebody else’s comment                    | **Remove**    |
| Permanently delete your own comment                           | **Delete**    |

### In Service Home

Open the address of your **Simple Comment service** and [sign in as the owner](INSTALLATION.md#try-your-comment-service). Where you go next depends on what you’re looking for.

- **Review comments** brings together the comments held across all your discussions. You can read the original text, including Markdown, see the reason and select **Approve** or **Publish** right there.
- **Discussions** lets you find a particular conversation by title or identifier. Open it and select **Moderate** under a comment, just as you would on your website. This is where to look for a comment that’s already public.

In **Review comments**, **Show** starts at **Both states**. Choose **Awaiting moderation** to see automatic holds or **Unpublished** to revisit comments you took down. Each page shows up to 25 comments. Change **Order** from **Oldest posted** to **Newest posted** to see recent posts first.

Sometimes you need to know what someone was replying to. Select **Open in context** to see the comment highlighted in the discussion, together with the surrounding conversation and the full **Moderate** menu. **Next review item** takes you to the next comment in your chosen order, even in another discussion. **Back to Review comments** returns you to your page and filters.

## Try it yourself

Make your first moderation decision on a comment of your own. Choose a discussion on your website where a short test is welcome. If you haven’t connected a website yet, use **Service Home → Test your installation** and save the signed-out checks for later.

These are real comments. They can trigger [email notifications](NOTIFICATIONS.md), and other people can read them once you approve them.

1. Sign in on your website as the owner. Enter `https://example.com` and select **Add comment**.
2. Look for **Awaiting moderation** and a **Reason** mentioning a link. Your comment is saved.
3. Open the same page in a separate browser or private window where you’re signed out. Check that you can’t see the text. Leave that window open.
4. Back in your owner session, open **Service Home → Review comments**. Find your comment, read it and select **Approve**.
5. Reload the page in the signed-out window. You should now see the comment.

Your own comments go through the same checks as everyone else’s, and you can approve them yourself. To clean up, return to your owner session and choose **Moderate → Delete → Delete comment** on your test post.

## Unpublishing and removing comments

### Give the author a chance to revise

Suppose someone posts a helpful offer to drive neighbours to a festival, but includes another person’s private phone number. You’d like to keep the offer on the page.

1. Choose **Moderate → Unpublish**.
2. In **Reason for unpublishing (required)**, tell the author what needs to change. Avoid repeating the private information.

   > Please take your neighbour’s phone number out of the comment. Once you’ve done that, I can put your offer of a lift back on the page.

3. Select **Unpublish comment**.

The author can read your reason when they return to the discussion. They can open the **…** menu on their comment, select **Edit**, revise the text and choose **Save changes**. If you’re editing your own comment as the owner, you’ll find **Edit** under **Moderate**.

The comment stays **Unpublished**, with your reason intact, until you decide to publish it.

To find it again, open **Review comments**, set **Show** to **Unpublished** and read the revised text. If you’re happy with it, select **Publish**. This clears the reason and returns the comment to its place in the discussion.

If the author changes the text while you’re reviewing it, read the new version before trying again. If you don’t see a confirmation, select **Refresh** in the review list to check what happened.

### Remove a comment permanently

**Choose Unpublish if you might want the comment back.** Neither of the following actions can be undone.

- For someone else’s comment, choose **Moderate → Remove**, explain your decision in **Reason for removal (required)** and select **Remove comment**.
- For your own comment, choose **Moderate → Delete** and confirm with **Delete comment**. You don’t need to give a reason.

Simple Comment clears the text from the database, along with any earlier hold and its reason. It keeps a record of the comment’s place in the discussion and, if you removed someone else’s comment, your reason for removing it. Published replies stay where they were.

## What can other people see?

| Comment             | You and the original author                                           | Other readers                                                                                 |
| ------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Published           | The comment                                                           | The comment                                                                                   |
| Awaiting moderation | The text and the automatic reason                                     | Nothing unless a visible reply needs a placeholder                                            |
| Unpublished         | The text and your reason                                              | **Unpublished**, even when there are no replies                                               |
| Removed or deleted  | No original text. You can both see a removal reason if one was given. | Nothing unless a visible reply needs a placeholder. It doesn’t say who took the comment down. |

A placeholder keeps a reply connected to the rest of the conversation without showing the original text. For a removed or deleted comment, it reads **Comment unavailable since** followed by the date.

In the discussion, only the author and people with moderation access can see private reasons. The author needs to be signed in to the same account. For a guest, using the same display name alone won’t restore access.

People can still reply to a published reply beneath a missing comment. They can’t reply directly to a held or deleted comment. Someone who already has the page open may need to reload it to see a change.

**Email is separate.** If you enable [notifications](NOTIFICATIONS.md), the recipients you configure can receive the full text and hold reason when someone posts or changes a comment. Moderation actions don’t send an email to the author. Removing a comment can’t recall email already sent.

## How automatic moderation works

Simple Comment checks new comments, replies and changes to their text. It saves a matching comment as **Awaiting moderation**. A match asks for your judgment. You can approve a useful link or a harmless use of a flagged word.

### What happens when the author edits?

- **Awaiting moderation.** If the author removes everything that triggered the hold, the revised comment can appear immediately. If it still matches, the reason reflects the revised text.
- **Unpublished.** An edit never lifts your decision to unpublish. You must select **Publish**.
- **Published.** An edit can put the comment back into review, for example if the author adds a link.

The author can use **Edit** for as long as a comment is awaiting moderation or unpublished, even days later. On a published comment, **Edit** is available for two hours from the original posting time. Approving or publishing doesn’t restart that clock.

### Formatting and automatic holds

Simple Comment checks both the text the author typed and the words readers would see after [formatting](FORMATTING.md). For example, if your list includes `teacup`, typing `tea**cup**` can still trigger a hold. Simple Comment recognizes clickable links and many ordinary web addresses even without `https://`.

A comment can have both a link reason and a word or phrase reason. The reason doesn’t quote the matching term. Changing your list doesn’t change existing comments. The next time an author changes the text, Simple Comment checks it again.

### Display names

The same private terms apply when someone signs up, joins as a new guest or changes their display name. A matching name gets the message “Please choose another display name.” There’s no name to approve in **Review comments**. An unsuccessful change leaves the previous name in place. Returning guests can still use their saved names.

## Configure the private terms list

Choose words and phrases you’d like to review in your community. Simple Comment doesn’t supply a default list. You can start with one harmless phrase, check that it works and add your own terms later.

**Keep your list private.** Anyone can read a file in a public GitHub repository. Deleting it later can leave a copy in the history. Keep the real list out of Git, the public `dist/` folder, screenshots and logs.

You can moderate entirely in your browser. To set up a private list on Netlify, you’ll also need a computer with a text editor and a terminal. You’ll create the file on your computer, upload it directly to Netlify and publish a new build of your comment service. You won’t need to run a database on your computer.

### Create the file on your computer

1. Follow [Get the software](INSTALLATION_LOCAL.md#1-get-the-software) through the command that installs the project dependencies, then come back here. This gives you Git, the project’s version of Node.js, Yarn Classic and a copy of Simple Comment with the Netlify command-line tools. The commands below assume macOS, Linux or Windows Subsystem for Linux.
2. Open the Simple Comment folder containing `package.json`. In that folder, create a plain text file named `moderation-terms.txt`. Save it as UTF-8. The project already tells Git to ignore this file in this location.
3. Put one word or phrase on each line. Include an unusual, harmless phrase you’re happy for anyone to see if the test goes wrong. For example, try the [sample file](../moderation-terms.example.txt) or start with just these lines.

```text
# A harmless phrase for testing
violet teacup
```

Blank lines and lines beginning with `#` are ignored. Spaces at the beginning and end of each line are trimmed. Matching ignores case and looks for the literal text anywhere in a word or sentence. For example, `ant` also matches “plant” and “Anthony”. A short term can affect both comments and people’s names. There are no wildcard or regular expression rules.

### Check the file on your computer

Run this command in a terminal in the same folder as `package.json`.

```sh
yarn run validate:moderation-terms
```

| Message                                                      | What to do                                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| ✔ Moderation terms validated successfully.                   | The file is readable and contains at least one active term. Continue to the upload. |
| No active terms found in moderation-terms.txt.               | Add a phrase unless you intend to turn off term screening.                          |
| Optional moderation-terms.txt file not found.                | Check the folder and filename, including the extension.                             |
| The moderation terms file must be readable UTF-8 plain text. | Check file permissions and save it again as plain UTF-8 text.                       |

**This checks only the file on your computer.** Yarn can finish successfully even if the optional file is missing or empty. Look for the message above the final “Done”.

If you run Simple Comment **only on your computer**, leave the file here and [restart the local service](INSTALLATION_LOCAL.md#5-run-simple-comment) with `yarn start`. Skip to [testing your terms](#test-your-terms-on-your-website).

### Upload the file to Netlify

Use the Netlify project that runs your **comment service**. If your website is a separate project, uploading the file there won’t affect your comments.

In the same terminal, [sign in to Netlify](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/), link the folder to your existing project and check the project name. If the folder is already linked, skip the link command and check the name with `yarn netlify status`.

```sh
yarn netlify login
yarn netlify link
yarn netlify status
```

**Check the destination before you upload.** The next command replaces any existing list in the project’s `moderation` store. This [Netlify Blobs store](https://docs.netlify.com/build/data-and-storage/netlify-blobs/#getstore) is shared across the project’s deploy contexts. That includes previews. Use a separate project and database for a rehearsal.

```sh
yarn netlify blobs:set moderation moderation-terms.txt --input ./moderation-terms.txt
```

The [upload command](https://cli.netlify.com/commands/blobs/) stores the file on Netlify. Your running service still uses the list from its last build.

### Let the build read your list

These steps take place in your browser. You only need to set up access once, unless you change projects or replace the access token.

1. In Netlify, open [Applications → Personal access tokens](https://app.netlify.com/user/applications) and create a token with access to the project. Keep it private. The build needs its own access even though you signed in from your terminal.
2. Open your comment service project and go to **Project configuration → Environment variables**. Add the two settings below. You can also replace `YOUR-PROJECT` in `https://app.netlify.com/projects/YOUR-PROJECT/configuration/env#SIMPLE_COMMENT_FETCH_MODERATION_TERMS` with your Netlify project name to jump to the setting once it exists.
3. Make both values available to **Builds** in the trusted deploy context where you want them, usually **Production**. If your plan doesn’t offer scope selection, use the default scope. Only run trusted code in builds that can access your credentials. See [Netlify configuration and scopes](CONFIGURATION.md#on-netlify).

| Setting                                 | Value                                                                |
| --------------------------------------- | -------------------------------------------------------------------- |
| `SIMPLE_COMMENT_FETCH_MODERATION_TERMS` | `true`                                                               |
| `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN` | Your Netlify personal access token. Mark **Contains secret values**. |

### Publish the change

In the Netlify project, select **Deploys → Trigger deploy → Deploy project**. Wait for the new deployment to show **Published**. Check the deployment’s address before testing. A successful upload or a previous published build can’t tell you whether the new list is active.

To **change your list**, edit and validate the file, check the linked project, upload the replacement under the same name and deploy again. Keep a private copy of the complete list. Each upload replaces the previous file.

To **stop checking terms**, upload an empty file under the same name and deploy again. Link checks continue. Comments that are already held stay in **Review comments** until you or the author take action.

## Test your terms on your website

Use two new comments in the same discussion. **Leave links out of both.** A link would trigger its own hold even if the service never received your file.

| Post this as the owner     | Expected result with the sample list                               |
| -------------------------- | ------------------------------------------------------------------ |
| I brought a blue mug.      | The comment appears immediately.                                   |
| I brought a violet teacup. | **Awaiting moderation** with a reason mentioning a word or phrase. |

If you chose your own test phrase, substitute it in the second comment. Check the discussion in a signed-out window. Only the first comment’s text should be visible. In your owner session, approve the second comment and reload the signed-out window. You should now see both. Delete your test posts when you’re finished.

### Verify a deployment

To check the whole experience, use an isolated installation, harmless test data and three separate browser sessions. Keep one signed in as the owner, one as an ordinary author and one signed out as a reader. A guest works as the author if your site allows guests. Keep that session open so the guest can return to the same comment.

1. **As the author**, post the two samples above and a third comment containing only `https://example.com`. Check that the last two are held for different reasons. **As the reader**, reload. Only the plain comment should be visible.
2. **As the owner**, find both holds in **Review comments**. Approve the link. **As the author**, edit the other held comment to remove the test phrase and save it. **As the reader**, reload and check that all three are now public.
3. **As the owner**, unpublish the plain comment and ask the author to change “blue” to “green”. **As the reader**, check for **Unpublished** without the text or reason, even though there are no replies.
4. **As the author**, read the reason, make the change and save it. **As the reader**, check that the revision is still private. **As the owner**, read the new text and select **Publish**. Reload as the reader and check for the revised wording.
5. **As the owner**, post a plain reply to the approved link. Then remove the author’s link comment and give a harmless reason. **As the author**, check that you can see the reason. **As the reader**, check that the reply remains, with a neutral placeholder above it and no private reason.
6. Sign out of the owner session and reload. Check that the removal reason and **Moderate** controls are gone. Clean up the remaining test comments from their respective accounts.

## Troubleshooting

### I can’t find the moderation controls

Check that you signed in with the owner username for this installation. Your display name doesn’t grant access. If a reply box is open, close it to see the comment’s controls again. If Service Home works but the website doesn’t recognize you, [sign in on the website](#on-your-website) and check [sign-in sessions](TROUBLESHOOTING.md#signing-in-does-not-work-or-does-not-persist). In the review list, use **Open in context** to reach **Moderate**.

### I can’t find a comment in Review comments

Choose **Both states**, select **Refresh** and check the other pages. A recently edited comment can be far down the list because the original posting date determines its position. A comment that’s now public is in **Discussions**. If you see **Discussion unavailable**, you can still read the held text in the list.

### My test comment went straight through

- Check in a signed-out window. Seeing your own text alongside **Awaiting moderation** means the hold worked.
- Try the [link test](#try-it-yourself) separately. If the link is held but your phrase is published, check the exact phrase, the validation message, the linked project, the uploaded filename, both build settings and the latest published deploy. Confirm that your website uses the service you just updated.
- If only the owner bypasses the check, compare with an ordinary account. Earlier versions exempted moderators. Check which version is running before changing your terms.
- Check the [deploy log](TROUBLESHOOTING.md#netlify-deployment-fails) for a failed build or a missing file. A missing file is optional, so a build can succeed without it. After correcting the problem, deploy again and use a **new** comment.

### An innocent comment or name was flagged

Check for a web address, a term inside a longer word or a match in the formatted text. Try a more specific phrase. After updating the list, review existing holds individually. For a rejected display name, the person can try again after the new list is live.

### Local development reports Unauthorized after uploading

In the terminal you use for local development, clear any project override and unlink the folder. This leaves your CLI login in place.

```sh
unset NETLIFY_SITE_ID
yarn netlify unlink
```

If unlinking also reports `Unauthorized`, remove the `siteId` entry from the local `.netlify/state.json` file. If it’s the only entry, replace the contents with `{}`. To sign out of the Netlify CLI as well, run `unset NETLIFY_AUTH_TOKEN` followed by `yarn netlify logout`. Run `yarn start` again. You’ll need to link the project again before the next upload.

## Technical reference

### How the private file reaches the service

With `SIMPLE_COMMENT_FETCH_MODERATION_TERMS=true`, the [Netlify build](../scripts/build-netlify.mjs) uses Netlify’s `SITE_ID` and your token to [fetch the file](../scripts/fetch-moderation-terms.mjs) before validation. A missing key removes any local copy and allows the build to continue. A failed read stops the build. With fetching disabled, the build leaves any local file in place.

An unreadable or invalid file fails build validation. The [function configuration](../netlify.toml) bundles the file privately with `comment`, `user` and `gauth`. If a function can’t read a packaged file at runtime, it logs a generic error and uses an empty list. Link checks still apply.

On a test deployment, check that neither the file nor your unique test phrase appears in the public build or client bundles. Requesting `/moderation-terms.txt` at the service address must never return the file. Don’t use a private term for this check.

### Roles and authorization

The [owner settings](CONFIGURATION.md#database-and-owner) are `SIMPLE_COMMENT_MODERATOR_ID`, `SIMPLE_COMMENT_MODERATOR_PASSWORD` and `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`. The contact address is required even with email turned off. Simple Comment creates the owner profile at first sign-in if needed.

The server checks the active account on each request. The stored privilege levels are 0 for an ordinary account, 1 for a moderator and 2 for an administrator. The configured owner ID confers effective privilege 3. Missing privileges on other accounts default to 0. Invalid stored privileges are rejected.

- Level 1 and above can moderate comments by any author, including a higher-privilege account. Only the author can edit the text. The two-hour limit on published comments applies to the **Edit** control. The API checks authorship without imposing that time limit.
- Changing or deleting another account requires administrator access and a strictly lower-privilege target. The owner account can’t be deleted through the API. The [account API](API.md#user) rejects writes to `privilege`, `isModerator`, `isAdmin` and `isOwner`.
- There’s no interface for appointing moderators in this release. [Email recipients](NOTIFICATIONS.md#configuration-reference) are configured separately. Adding an email address doesn’t grant moderation rights.

### Comment records and API clients

See the [comment API](API.md#comment), [held comments query](held-comments.md) and [OpenAPI contract](../src/schema/simple-comment-openapi3.json).

- A successful post returns HTTP 201 and a successful edit returns HTTP 200, even for held text. Use the saved comment’s `isApproved` and, when present, `heldReason` to determine the outcome. A manual hold takes precedence over automatic checks.
- Terms are normalized to Unicode NFC and lowercased. The server extracts the visible text for this check alone and keeps the original source until it’s edited or removed. If Markdown analysis fails, it logs a generic diagnostic and retains the raw checks and any completed positive results.
- Approval compares the exact reviewed text with the current text. A mismatch on a held comment returns HTTP 409. Fetch it again and review the new text. The comparison uses text, so identical text can match again. Approval clears the active hold and reason. Approving an already published comment has no effect. Approval can’t restore deleted text.
- Removal sets the stored text to `null`. The record retains the author ID, thread position, deletion time, acting account and any removal reason. Repeating the request preserves the first deletion record. A reply that already passed the parent check can finish.
- Comment and discussion reads are private and non-cacheable. On sign-out or an account change, the widget clears private details, refreshes the discussion and ignores late responses for the previous viewer.

### Upgrading an existing installation

Follow the [maintenance guide](MAINTENANCE.md#update-your-installation) and [verify the deployment](#verify-a-deployment) after upgrading.

- Existing valid privileges are preserved. Live comments without an approval flag are treated as published. Neither needs a migration.
- A legacy `isAdmin: true` flag alone no longer grants access. Before upgrading, check the MongoDB `users` collection for non-owner accounts with that flag and no `privilege` field. If they should retain access, the owner must explicitly assign 1 for moderation or 2 for administration. There’s no automatic migration. The configured owner retains access.
- Older versions could exempt moderators from automatic checks. Expect your own links and matching terms to need review after upgrading. Update custom clients that expect HTTP 204 on edits to handle HTTP 200 and the saved comment.

**Take care when rolling back.** Versions that predate moderation can expose comments you’ve kept out of public view.

### Sources for moderation terms

Start with the languages and expectations of your community. If you use an existing collection, review the entries and check its licence before copying them. Choose terms individually and convert them to one plain word or phrase per line.

- [cuss](https://github.com/words/cuss) and [profanity-list](https://github.com/dsojevic/profanity-list) help you consider both how often a word is offensive and how strongly people may react to it.
- [Shutterstock’s multilingual collection](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) includes Finnish. [LDNOOBW V2](https://github.com/LDNOOBWV2/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words_V2) provides additional lists.
- [profanities](https://github.com/words/profanities), [wordfilter](https://github.com/dariusk/wordfilter) and the [IFTAS collection](https://about.iftas.org/library/reserved-words-resources/) offer other starting points.

Simple Comment reads literal terms. It won’t apply a dataset’s severity scores, exceptions or categories. Keep your resulting list private even when its sources are public.
