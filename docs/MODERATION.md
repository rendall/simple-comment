# Moderating your community

Moderating means deciding which comments to publish and which to take down. As the owner of your Simple Comment installation, you can do both.

- **Manual moderation** lets you take a published comment out of public view. You can give the author a chance to revise it or remove it permanently.
- **Automatic moderation** gives you a chance to read a comment before other people see it. Simple Comment saves comments containing links and holds them for review. You can also ask it to hold comments containing particular words or phrases.

[Set up your private terms list](#configure-the-private-terms-list) · [Test your terms](#test-your-terms-on-your-website) · [Troubleshooting](#troubleshooting)

## Try it yourself

Post a link and approve it yourself. Automatic checks apply to everyone, including you.

- **On your website**, choose a discussion where a short test is welcome and [sign in as the owner](#on-your-website).
- **If you haven’t connected your website yet**, [sign in to your comment service](INSTALLATION.md#try-your-comment-service) and choose **Test your installation** in Service Home. Skip steps 2 and 4 until you can check as a visitor on your website.

**Even the installation test is a real discussion.** By default anyone can read published comments. Posting can trigger [email notifications](NOTIFICATIONS.md), even while a comment is held. Use only harmless text.

1. Enter `https://example.com` on its own and select **Add comment**. Look for **Awaiting moderation** and the **Reason** “This comment contains a link and requires review.”
2. On your website, open the same page in a separate browser or private window where you’re signed out. You should see the discussion without your link. Leave that window open.
3. As the owner, select **Moderate → Approve** beneath your comment. **Awaiting moderation** disappears.
4. Reload the signed-out page. You should now see the link.
5. To delete your test post permanently, return to your owner account and select **Moderate → Delete → Delete comment**. Reload the page to check that the link is gone.

## Find a comment

### On your website

If you’re already reading a comment, you can act on it right there. Select **Moderate** underneath it to open the menu. On a published comment it’s beside **Reply**.

Your website may ask you to sign in separately, even if you’ve signed in to Service Home. In the comment form, leave the comment field empty, choose **Login**, enter your [owner username and password](INSTALLATION.md#your-owner-account) and select **Log in**. You don’t need to register again.

### In Service Home

To look across all your discussions, open the address of your [Simple Comment service](INSTALLATION.md#try-your-comment-service) and sign in as the owner.

- **Find a published comment.** Open **Discussions**, search for part of the discussion’s title or identifier and open the result. Select **Moderate** under the comment, just as on your website.
- **See what needs review.** Open **Review comments** and set **Show** to **Awaiting moderation**. Read the author’s text, including any Markdown, and the reason for the hold. If you’re ready to make it public, select **Approve** right there.
- **Revisit a comment you took down.** In **Review comments**, set **Show** to **Unpublished**. Read the latest text alongside your reason. Select **Publish** if you’re ready to restore it.

To see what the author was replying to, choose **Open in context**. The discussion opens with the comment highlighted and the full **Moderate** menu available. **Next review item** takes you to the next comment in your chosen order, even in another discussion. **Back to Review comments** returns you to your page and filters.

The list starts at **Both states**, with up to 25 comments per page. To see the latest posts first, change **Order** from **Oldest posted** to **Newest posted**. Editing a comment doesn’t change its place in that order.

## Choose an action

The buttons under **Moderate** depend on whether the comment is public, why it’s held and who wrote it.

| Button        | What it does                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------------------- |
| **Approve**   | Publishes a comment marked **Awaiting moderation** and clears the automatic reason.                       |
| **Unpublish** | Takes a published comment out of public view. You give a reason and keep the text available for revision. |
| **Publish**   | Restores an **Unpublished** comment to public view and clears your reason.                                |
| **Remove**    | Permanently clears someone else’s comment text. You must give a reason.                                   |
| **Delete**    | Permanently clears your own comment text. No reason is needed.                                            |

## Unpublishing and removing comments

If you might want the comment back, choose **Unpublish**. It keeps the text in your database while you and the author decide what to do.

Sometimes keeping the text is itself a problem. If someone posts a home address without permission and you need to erase it, **Remove** clears the text permanently.

### Give the author a chance to revise

You decide what you’re willing to publish. The author decides what they’re willing to say. That’s why only the author has an **Edit** button for their comment. You can explain what would make it possible to publish their words again.

Suppose someone offers to drive neighbours to a festival but includes another person’s phone number. You’d like to keep the offer. If it’s safe to retain the text while the author corrects it, take the comment out of public view.

1. Select **Moderate → Unpublish**.
2. In **Reason for unpublishing (required)**, ask for a specific change. Leave the phone number out of your explanation.

   > Please take your neighbour’s phone number out of the comment. Once you’ve done that, I can put your offer of a lift back on the page.

3. Select **Unpublish comment**. Look for **Unpublished** and your reason.

When the author returns to the discussion, they can read your reason, choose **… → Edit**, revise the text and select **Save changes**. To revise one of your own comments as owner, use **Moderate → Edit**.

The comment stays **Unpublished** with your reason intact. In **Review comments**, set **Show** to **Unpublished** and select **Refresh** to read the latest version. You can **Publish** the revision, leave it unpublished or choose **Open in context → Moderate → Remove** to remove it permanently.

If the author changes the comment while you’re deciding, read the new text before trying to publish it again.

### Remove a comment permanently

**You can’t undo either of these actions.** If you’re unsure, choose **Cancel** at the confirmation step.

- For someone else’s comment, select **Moderate → Remove**. Fill in **Reason for removal (required)** and select **Remove comment**.
- For your own comment, select **Moderate → Delete**, then **Delete comment**.

Simple Comment clears the text along with any earlier hold and its reason. It keeps the comment’s place in the discussion and, if you removed someone else’s comment, your reason for removing it. Published replies stay in place. Check them separately if someone may have quoted the original text.

## What can other people see?

| Comment             | You and the author                                                    | Other readers                                                               |
| ------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Published           | The text                                                              | The text                                                                    |
| Awaiting moderation | The text and automatic reason                                         | Nothing unless a visible reply needs an **Awaiting moderation** placeholder |
| Unpublished         | The text and your reason                                              | **Unpublished**, even without replies                                       |
| Removed or deleted  | No original text. You can both see a removal reason if one was given. | Nothing unless a visible reply needs a placeholder                          |

A placeholder shows where a reply belongs. For a removed or deleted comment, it says **Comment unavailable since** followed by the date. It doesn’t say who took the comment down. Readers can reply to a published reply, even several replies down the thread. They can’t reply directly to a held, removed or deleted comment. Anyone with the page open may need to reload it to see a change.

**Treat reasons as sensitive.** Explaining why you took a comment down could reveal the very information you want to protect. In the discussion, only the author and people with moderation access can see the reason. The author needs the same account. A guest who starts a new session with the same display name doesn’t regain access that way.

**Email is separate.** If you enable [notifications](NOTIFICATIONS.md), the recipients you choose can receive the full text, author details and any hold reason when someone posts or edits a comment. Moderating a comment doesn’t send the author an email. Removing the comment can’t recall email already sent.

## How automatic moderation works

Simple Comment checks each new comment, reply and change to the text. A link or a match on your private list is enough to hold it for review. For example, someone might reply to the offer of a lift with a link to the festival timetable. You can read the reply and **Approve** it if it’s useful.

### What happens when the author edits?

An edit can clear an automatic hold or cause a new one. It can’t reverse your decision to unpublish.

- **Awaiting moderation.** If the author replaces the timetable link with “The first bus leaves at nine” and nothing else triggers a hold, the reply becomes public immediately. If it still matches, the reason reflects the revised text.
- **Unpublished.** Even if the author removes the phone number from the offer of a lift, the comment stays private until you select **Publish**.
- **Published.** Adding a link to a public comment can put it into **Awaiting moderation**. Other readers can no longer see its text.

Authors can edit a comment as long as it’s awaiting moderation or unpublished, even days later. On a published comment, **Edit** is available for two hours from the original posting time. Approving or publishing never restarts that clock. If an older comment becomes public while the author is editing, they can copy their draft before selecting **Cancel**.

### Formatting and automatic holds

Simple Comment checks both the text the author typed and the words readers would see after [formatting](FORMATTING.md). If your list includes `teacup`, typing `tea**cup**` can still trigger a hold. Simple Comment recognizes clickable links and many ordinary web addresses even without `https://`.

A comment can have both a link reason and a word or phrase reason. The reason doesn’t quote the matching term. Changing your list leaves existing comments alone. Simple Comment checks them again when the author changes the text.

### Display names

The same private terms apply when someone signs up, joins as a new guest or changes their display name. A matching name gets the message “Please choose another display name.” There’s no name to approve in **Review comments**. An unsuccessful change leaves the previous name in place. Returning guests can still use their saved names.

## Configure the private terms list

If a phrase often signals trouble in your discussions, you can have Simple Comment hold those comments for review. There’s no default list. You choose [which terms to include](#sources-for-moderation-terms).

Here’s how to set up a list for a service hosted on Netlify.

1. **Create** a plain text file on your computer.
2. **Validate** the file to check that Simple Comment can read it.
3. **Upload** it to Netlify Blobs, a place for files in your comment service project.
4. **Rebuild** the service so it uses the new list.

Netlify combines the software from GitHub with your private file when it builds your service. The server checks comments against the list without sending it to visitors’ browsers.

```mermaid
flowchart TD
    G["Public software on GitHub"] --> B["Netlify builds your service"]
    F["Private file on your computer"] -->|Upload| S["Netlify Blobs"]
    S --> B
    B --> C["Your comment service checks new text"]
```

**Keep your list private.** Anyone can read a public GitHub repository. Deleting a file later can leave a copy in its history. Never commit your list to Git or put it in the public `dist/` folder. Keep it out of screenshots, logs and support requests too.

### Before you start

You can moderate in your browser. To set up the private list, you’ll also need a computer with a plain text editor for the file and a terminal for the commands. These instructions use macOS, Linux or Windows Subsystem for Linux.

Follow [Get the software](INSTALLATION_LOCAL.md#1-get-the-software). Git copies Simple Comment from GitHub to your computer. Node.js runs the tools and Yarn Classic installs them, including Netlify’s command-line tool. Use the [project’s Node.js version](../.nvmrc) and Yarn Classic 1.22.22.

**Stop after `yarn install --frozen-lockfile --production=false`.** Leave the terminal open in the Simple Comment folder containing `package.json` and `yarn.lock`. Run all the commands below there. You don’t need a local database for a service hosted on Netlify.

### 1. Create the file on your computer

In your text editor, put one word or phrase on each line. Include an unusual, harmless test phrase you wouldn’t mind seeing published. Start with the [sample file](../moderation-terms.example.txt) or just these two lines.

```text
# A harmless phrase for testing
violet teacup
```

Save it beside `package.json` as `moderation-terms.txt`. Choose plain text and UTF-8 encoding. Check that your editor hasn’t added a second `.txt`. The project tells Git to ignore the file with this exact name in this folder.

Simple Comment trims spaces at the ends of each line and skips blank lines and lines beginning with `#`. It treats upper and lower case alike and looks for the exact sequence of characters anywhere in the text. A short entry like `ant` can hold a comment about a plant and prevent someone from choosing the display name Anthony. If that’s too broad, choose a longer phrase. There are no whole-word, wildcard or regular expression options.

### 2. Check the file in your terminal

```sh
yarn run validate:moderation-terms
```

Read the message above Yarn’s final line. This file is optional, so Yarn can finish successfully even if there is nothing to check.

| Message                                                      | What to do                                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| ✔ Moderation terms validated successfully.                   | The file is readable and contains at least one active term. Continue to the upload.              |
| No active terms found in moderation-terms.txt.               | Add a phrase unless you intend to turn off term screening. Blank lines and comments don’t count. |
| Optional moderation-terms.txt file not found.                | Check that the file is beside `package.json` and has the exact name above.                       |
| The moderation terms file must be readable UTF-8 plain text. | Check that you can open the file and save it again as UTF-8 plain text.                          |

After a correction, run the check again. Success here tells you about the file on your computer. The service on Netlify hasn’t changed.

**Running Simple Comment only on your computer?** Stop here. Leave the file beside `package.json`, [restart the local service](INSTALLATION_LOCAL.md#5-run-simple-comment) with `yarn run start` and [test the phrase](#test-your-terms-on-your-website) in your local discussion. Skip the Netlify steps.

### 3. Upload the file to Netlify

In your browser, open the Netlify project that runs your **comment service**. Note the project name and address. Uploading the file to a separate project for your website won’t affect your comments.

In your terminal, [sign in to Netlify](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/). Authorize the command-line tool in your browser if prompted.

```sh
yarn netlify login
```

Link this folder to your existing project. Choose **Search by full or partial project name** and select the comment service. Skip the link command if the folder is already linked.

```sh
yarn netlify link
```

Check the destination before every upload.

```sh
yarn netlify status
```

Compare **Current project** and **Project URL** with the details in your browser. If they’re wrong, stop. Run `yarn netlify unlink`, link the right project and check again.

**This upload replaces the entire list.** Keep a private backup. The [Netlify Blobs store](https://docs.netlify.com/build/data-and-storage/netlify-blobs/#getstore) is shared across the project, including previews. A preview of the same project won’t isolate your list. Use a separate project and database for a rehearsal.

Run the [upload command](https://cli.netlify.com/commands/blobs/). Confirm a replacement only if you expect one.

```sh
yarn netlify blobs:set moderation moderation-terms.txt --input ./moderation-terms.txt
```

Look for `Success: Blob moderation-terms.txt set in store moderation`. Netlify now has your file under the key `moderation-terms.txt` in the `moderation` store. Your running service still uses the list from its last build.

### 4. Rebuild the service in Netlify

#### Give the build access to the file

Your terminal login let you upload the file. Netlify needs its own permission to read it each time it builds. Set this up in your browser the first time you use a list.

1. Open [Applications → Personal access tokens](https://app.netlify.com/user/applications) in the Netlify account that has access to the project. Choose **New access token**, give it a recognizable name and set an expiry date. Select **Generate token** and save the token in a password manager before leaving the page. A token lets software act on your behalf. Keep it private.
2. In your comment service project, open **Project configuration → Environment variables**. Use **Add a variable** for each setting below. To change one that’s already there, choose **Options → Edit**.
3. Choose where these settings apply. Set both to the same [deploy context](CONFIGURATION.md#scopes-and-deploy-contexts), usually **Production** for the live service. Select **Builds** if you can choose a scope. Otherwise leave the default. Keep production credentials out of previews. Only run trusted code in a project that can access your list.

| Setting                                 | Value                                                          |
| --------------------------------------- | -------------------------------------------------------------- |
| `SIMPLE_COMMENT_FETCH_MODERATION_TERMS` | `true`                                                         |
| `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN` | Your personal access token. Select **Contains secret values**. |

To go straight to these settings next time, replace `YOUR-PROJECT` in `https://app.netlify.com/projects/YOUR-PROJECT/configuration/env` with the project name from **Current project**.

Replace the [token](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/#obtain-a-token-in-the-netlify-ui) before it expires and update the secret in Netlify.

#### Publish the change

<details>
<summary>If you enabled optional Git build filtering</summary>

Changes to your list or settings happen outside Git. If you set `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS=1` (off by default), the filter can miss them. Follow the [private build hook procedure](DEPLOYMENT.md#optional-git-build-filtering) for your production branch instead of triggering a normal deploy. Keep the hook address secret. If you’re unsure the hook bypasses the filter, unset the option before rebuilding.

</details>

In the usual setup, open the comment service project and choose **Deploys → Trigger deploy → Deploy project**. Open the new production deploy. Check that it started after your upload and settings changes, then wait for **Published**. Confirm that this is the deploy serving your usual service address.

A build can succeed without a list. [Test the phrase on your website](#test-your-terms-on-your-website) to see whether the new list is working.

### Change or turn off the list

To change your list, edit your private copy, validate it, check the project and upload the whole file again. When replacing a file, allow [a minute for the change to reach Netlify’s servers](https://docs.netlify.com/build/data-and-storage/netlify-blobs/#consistency) before rebuilding. Publish and test with a new comment.

To stop checking terms, keep a private backup. Validate an empty `moderation-terms.txt` and expect **No active terms found**. Upload and rebuild as above, then check that the harmless test phrase now publishes. Links still need review. Existing holds stay in place until you or the author take action.

Before returning to local development, run `yarn netlify unlink` to disconnect this folder from the hosted project. You can link it again for the next upload. If the command fails, see [local access problems](#local-development-reports-unauthorized-after-uploading).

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
