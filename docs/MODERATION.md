# Moderating your community

Moderation is how you establish and maintain the standards of your community.

As the owner of your Simple Comment installation, you’re also its moderator. You decide what’s appropriate for your community and how you want people to treat one another.

Simple Comment provides two ways to moderate comments.

- **Manual moderation** lets you take a published comment out of public view. You can give the author a chance to revise it or remove it permanently.
- **Automatic moderation** gives you a chance to review certain comments before other people see them. Simple Comment automatically holds comments containing links. You can also specify words and phrases that warrant a closer look.

You can start moderating as soon as you install Simple Comment. You don’t need to configure anything first.

[Set up your private terms list](#configure-the-private-terms-list) · [Test your terms](#test-your-terms-on-your-website) · [Troubleshooting](#troubleshooting)

## Try it yourself

Post a link and approve it yourself. Automatic checks apply to everyone, including you.

- **On your website**, choose a discussion where a short test is welcome and [sign in as the owner](#on-your-website).
- **If you haven’t connected your website yet**, [sign in to your comment service](INSTALLATION.md#try-your-comment-service) and choose **Test your installation** in Service Home. Follow steps 1, 3 and 5 here. Once your website is connected, repeat the whole exercise in a discussion there to see what your visitors see.

**Even the installation test is a real discussion.** By default anyone can read published comments. Posting can trigger [email notifications](NOTIFICATIONS.md), even while a comment is held. Use only harmless text.

1. Enter `https://example.com` on its own and select **Add comment**. Look for **Awaiting moderation** and the **Reason** “This comment contains a link and requires review.”

   <img src="images/moderation/awaiting.png" width="352" alt="Your link appears under Awaiting moderation. The reason says the link requires review.">

   _Your link is saved. You can read it while it waits for approval._

2. On your website, open the same page in a separate browser or private window where you’re signed out. You should see the discussion without your link. Leave that window open.
3. As the owner, select **Moderate → Approve** beneath your comment. **Awaiting moderation** disappears.
4. Reload the signed-out page. You should now see the link.
5. To delete your test post permanently, return to your owner account and select **Moderate → Delete → Delete comment**. Reload the page to check that the link is gone.

## Find a comment

### On your website

If you’re already reading a comment, you can act on it right there. Select **Moderate** underneath it to open the menu. On a published comment it’s beside **Reply**.

<img src="images/moderation/moderate.png" width="352" alt="The Moderate menu beside Reply is open under Sam’s offer of a lift. It shows Remove and Unpublish.">

_Use **Unpublish** to give Sam a chance to revise the offer. **Remove** would erase it permanently._

Your website may ask you to sign in separately, even if you’ve signed in to Service Home. In the comment form, leave the comment field empty, choose **Login**, enter your [owner username and password](INSTALLATION.md#your-owner-account) and select **Log in**. You don’t need to register again.

### In Service Home

To look across all your discussions, open the address of your [Simple Comment service](INSTALLATION.md#try-your-comment-service) and sign in as the owner.

- **Find a published comment.** Open **Discussions**, search for part of the discussion’s title or identifier and open the result. Select **Moderate** under the comment, just as on your website.
- **See what needs review.** Open **Review comments** and set **Show** to **Awaiting moderation**. Read the author’s text, including any Markdown, and the reason for the hold. If you’re ready to make it public, select **Approve** right there.
- **Revisit a comment you took down.** In **Review comments**, set **Show** to **Unpublished**. Read the latest text alongside your reason. Select **Publish** if you’re ready to restore it.

<img src="images/moderation/review.png" width="390" alt="Review comments with Show set to Both states and Order set to Oldest posted. Each comment has Open in context and either Publish or Approve.">

_Wait for Sam to take out the number before choosing **Publish**. Check the festival timetable link before choosing **Approve**._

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

Sam has offered to give two people a lift to the festival but has included a neighbour’s phone number in the comment. You’d like to keep the offer. If it’s safe to retain the text while the author corrects it, take the comment out of public view.

1. Select **Moderate → Unpublish**.
2. In **Reason for unpublishing (required)**, ask for a specific change. Leave the phone number out of your explanation.

   > Please take your neighbour’s phone number out of the comment. Once you’ve done that, I can put your offer of a lift back on the page.

   <img src="images/moderation/unpublish.png" width="352" alt="The reason asks Sam to take out the phone number. Unpublish comment and Cancel appear below the completed field.">

   _Sam will see this explanation. It says what to change without repeating the number._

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

**What Sam sees.** The offer is still there, along with your reason. Sam can select **…** to edit it.

<img src="images/moderation/author.png" width="352" alt="Sam’s view shows Unpublished, the request to remove the phone number, the original offer and Lee’s reply about meeting at the library.">

**What a signed-out reader sees.** Only **Unpublished** remains in place of Sam’s offer. Lee’s reply is still public.

<img src="images/moderation/reader.png" width="352" alt="A reader sees an Unpublished placeholder above Lee’s reply. Neither Sam’s words nor your reason appear.">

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

For Compose and native Node.js, follow [private moderation terms](INSTALLATION_SELF_HOSTED.md#private-moderation-terms).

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

<img src="images/moderation/netlify-project.jpg" width="444" alt="Deploys for simple-comment-install-rehearsal shows the service address, simple-comment-install-rehearsal.netlify.app, below the project name.">

_In **Deploys**, match the address below the project name to your comment service._

<img src="images/moderation/netlify-published.jpg" width="522" alt="The production deploy for the same project is marked Published and shows a start time of 6:54 PM.">

_This deploy started at 6:54 PM. **Published** tells you it went live. The [deploy log](#check-the-deploy-log) tells you whether it found the file._

A build can succeed without a list. [Test the phrase on your website](#test-your-terms-on-your-website) to see whether the new list is working.

### Change or turn off the list

To change your list, edit your private copy, validate it, check the project and upload the whole file again. When replacing a file, allow [a minute for the change to reach Netlify’s servers](https://docs.netlify.com/build/data-and-storage/netlify-blobs/#consistency) before rebuilding. Publish and test with a new comment.

To stop checking terms, keep a private backup. Validate an empty `moderation-terms.txt` and expect **No active terms found**. Upload and rebuild as above, then check that the harmless test phrase now publishes. Links still need review. Existing holds stay in place until you or the author take action.

Before returning to local development, run `yarn netlify unlink` to disconnect this folder from the hosted project. You can link it again for the next upload. If the command fails, see [local access problems](#local-development-reports-unauthorized-after-uploading).

## Test your terms on your website

Choose a harmless test phrase you’re willing to publish. **Leave links out of this test.** A link would cause a hold even if the service never received your file.

Sign in as the owner. Post these as two separate comments in the same discussion. If you chose a different test phrase, substitute it for `violet teacup`.

| Enter this text              | What to expect with the sample list                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| `I brought a blue mug.`      | The comment appears immediately.                                                                       |
| `I brought a violet teacup.` | **Awaiting moderation** with the reason “This comment contains a word or phrase that requires review.” |

In a signed-out window, reload the page. Only the blue mug comment should be visible. As owner, find the teacup comment in **Service Home → Review comments** and select **Approve**. Reload the signed-out window. Both should now appear. Delete your test posts when you’re done.

If the phrase went straight through, [check which service and list are active](#my-test-comment-went-straight-through).

### Verify a deployment

This longer check is for a new installation or upgrade. **You can skip it for everyday moderation.**

Use an isolated installation, a separate database and a test page that signed-out visitors can read. Use only harmless data and test email recipients. Start with `violet teacup` as your only term.

Open the same discussion in three separate browsers or browser profiles. Ordinary tabs can share a sign-in.

- **Owner** — Sign in on the website and in Service Home.
- **Author** — Use an ordinary account or, if allowed, choose **Guest** and keep that session open.
- **Reader** — Stay signed out.

To check the editing window too, pause for more than two hours after the first three posts. Otherwise finish in one sitting.

#### Check two reasons for a hold

1. **Author** — Post the two [sample sentences](#test-your-terms-on-your-website) above and a third comment containing only `https://example.com`. Check that the teacup comment is held for a word or phrase and the address for a link.
2. **Reader** — Reload. Of the three comments, only the blue mug should appear.
3. **Owner** — In **Review comments**, check both reasons. Select **Approve** on the link alone.
4. **Author** — Reload. On the teacup comment, choose **… → Edit**. Replace the whole sentence with `I brought a white cup.` and select **Save changes**. The hold should disappear.
5. **Reader** — Reload. You should see the blue mug, the link and the white cup.

#### Check a revision that still needs your decision

1. **Owner** — Reload the website. On the link, choose **Moderate → Unpublish**, enter `Please replace the link with the festival opening time.` and select **Unpublish comment**. Open **Review comments**, set **Show** to **Unpublished** and leave this version open.
2. **Reader** — Reload. Check for **Unpublished** without the link or the reason, even though there are no replies yet.
3. **Author** — Reload. Read the owner’s reason, then use **… → Edit** to replace the link with `The festival opens at noon.` Select **Save changes**. Reload and check that **Unpublished** and the reason remain.
4. **Reader** — Reload. The revised text and the reason should still be private.
5. **Owner** — If the list still shows the old link, select **Publish** on that test entry. Simple Comment should ask you to review the changed text. Read the new sentence and select **Publish** on the revision.
6. **Reader** — Reload. You should now see the opening time in place of **Unpublished**.

If you paused, reload as the author. Check that **Edit** was available on both kinds of hold after two hours and disappeared when the comments became public.

#### Check removal and replies

1. **Owner** — Reload the website. Choose **Reply** beneath the opening time, enter `Thanks for checking the time.` and select **Reply**. On the author’s comment above your reply, select **Moderate → Remove**, enter `End of the festival test.` and select **Remove comment**.
2. **Author** — Reload. You should see the removal reason and the reply. The original text should be gone.
3. **Reader** — Reload. You should see the reply beneath **Comment unavailable since** and a date. Neither the opening time nor the reason should appear.
4. **Owner** — Reload and check that you can see the removal reason. Choose **Log out** on the website and reload. Check that the reason and **Moderate** controls are gone. Sign in again and delete your reply with **Moderate → Delete → Delete comment**.
5. **Author** — Delete both remaining test comments with **… → Delete → Delete comment**.
6. **Reader** — Reload. The test comments and the placeholder should be gone.

Finally, [check the public files](#how-the-private-file-reaches-the-service) for accidental copies of your list.

## Troubleshooting

### I can’t find the moderation controls

1. Look for **Moderate** beside **Reply** on a published comment. If a form is open, copy your draft before selecting **Cancel**. From the review list, choose **Open in context**.
2. Check the username after `@` against the [owner username](INSTALLATION.md#your-owner-account) for this service. A matching display name gives no special access. If you’re using a different account, [sign in as owner](#on-your-website) in another browser.
3. Open the same discussion in **Service Home → Discussions**. If **Moderate** works only there, check [website sign-in](TROUBLESHOOTING.md#signing-in-does-not-work-or-does-not-persist) and the [service connection](#is-my-website-using-the-right-service).

### I can’t find a comment in Review comments

1. Set **Show** to **Both states** and select **Refresh**. Use **Next page** if available. A recent edit can be far down the list because the original posting date determines its position.
2. Look in **Discussions**. Published, removed and deleted comments leave the review list. An author’s edit may have cleared an automatic hold.
3. If the list says **Discussion unavailable**, you can still read the held text there. **Open in context** needs an available discussion.

### Approve or Publish didn’t work

1. If the comment changed, your earlier decision didn’t publish the revision. Read the updated text and decide again.
2. If you’re unsure what happened, select **Refresh** in **Review comments** and reload the discussion. If the comment is public, you’re done. If it’s still held, read it again before retrying.
3. If you’ve lost access, [check your sign-in](TROUBLESHOOTING.md#signing-in-does-not-work-or-does-not-persist). If other actions fail too, [check whether the website can post](TROUBLESHOOTING.md#the-widget-cannot-load-a-discussion-or-cannot-post).

### My test comment went straight through

1. **Check as a reader.** Your own text remains visible to you. If you see **Awaiting moderation** and the signed-out reader can’t see the text after reloading, the hold worked.
2. **Try the [link test](#try-it-yourself) separately.** If the link is held and the phrase is public, check the exact spelling and spaces in your test phrase, then [check the published build](#check-the-deploy-log). If both appear immediately, [check the service](#is-my-website-using-the-right-service).
3. **Compare accounts.** If the same link is held for an ordinary author but appears immediately for you, check the running version. Earlier versions could exempt moderators. [Review the upgrade guidance](#upgrading-an-existing-installation) before changing your list.

### Is my website using the right service?

1. Open the permanent address of the service you updated. Try the same harmless comment under **Test your installation** and on your website, signed in as owner in both places. If the same test phrase gets through in both places, [check the deploy log](#check-the-deploy-log). If only the service holds it, check the website connection.
2. For the standard installation, compare the [embed code](INSTALLATION.md#add-comments-to-your-website) on your page with **Connect your website** in Service Home. Look for a previous project or preview address.
3. To confirm the destination, [check the website’s requests](TROUBLESHOOTING.md#the-widget-cannot-load-a-discussion-or-cannot-post) against your [configured API address](CONFIGURATION.md#choose-an-api-address). Correct any mismatch, update the page or service as needed and try a fresh comment. Delete the test comments in both places.

### Check the deploy log

1. In Netlify, open your comment service project and choose **Deploys**. Match the project name and production address to the service you’re testing.
2. Check when the deploy marked **Published** started. If it predates your upload or settings change, the old build is still live. Look for a later [failed](TROUBLESHOOTING.md#netlify-deployment-fails) or [skipped](#publish-the-change) attempt. If there’s none, [rebuild the service](#publish-the-change).
3. Open the relevant deploy’s **Deploy log**. Search for `moderation-terms` to find the validator command and read the lines below it. Also search for `Moderation terms` with a space to find the success message.

| Log message                                                  | What it tells you and what to do next                                                                                                    |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ✔ Moderation terms validated successfully.                   | The build read at least one term. If a [fresh test](#test-your-terms-on-your-website) fails, check for an older or different list below. |
| No active terms found in moderation-terms.txt.               | The file contained no terms. If you expected a list, add a term, validate and upload the complete file again.                            |
| Optional moderation-terms.txt file not found.                | Netlify can publish without this file. Check the project, upload and settings below.                                                     |
| The moderation terms file must be readable UTF-8 plain text. | The previous build stayed live. Save the file as UTF-8 plain text, validate and upload it again.                                         |

<img src="images/moderation/netlify-no-list.jpg" width="450" alt="The validator reports “Optional moderation-terms.txt file not found.”">

_This build went live without a list because the file is optional. Links still need review._

<img src="images/moderation/netlify-validated.jpg" width="450" alt="The validator now reports “✔ Moderation terms validated successfully.”">

_After the upload, the next build found at least one active term. [Post a fresh comment](#test-your-terms-on-your-website) to check that your phrase works._

If there’s no validation message, check the first build error. A missing token or failed download can stop the build before validation. Check the settings below if the log mentions fetching or updating the private file.

### Check the uploaded file and settings

1. In the Simple Comment folder, run `yarn netlify status`. If **Current project** differs from the service project or your folder is unlinked, [connect to the right project](#3-upload-the-file-to-netlify) first.
2. Run `yarn netlify blobs:list moderation` to see filenames without printing the terms. If `moderation-terms.txt` is missing, [validate](#2-check-the-file-in-your-terminal) and upload your file. If it’s present, check for a later replacement. Previews and production share this store.
3. In **Project configuration → Environment variables**, check that `SIMPLE_COMMENT_FETCH_MODERATION_TERMS` is exactly `true`. Otherwise the build skips the download. Check that `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN` is set and still valid. [Check both settings](#give-the-build-access-to-the-file) in the context that built this deploy. Values set only for previews won’t reach production.
4. After correcting the problem, [publish a new build](#publish-the-change) and test with a **new comment**. Existing comments keep their previous status.

### An innocent comment or name was flagged

**Held comment.** Read the full comment and all the reasons for the hold. A web address can trigger a hold even without `https://`. For a word or phrase, look inside longer words and check the [formatted text](#formatting-and-automatic-holds). Choose **Approve** if you’re comfortable publishing the whole comment.

**Rejected display name.** The person sees “Please choose another display name.” There’s no entry in **Review comments** and no **Reason** to inspect. Check whether a short term appears within the name.

If a term catches too much, [replace it with a more specific phrase](#change-or-turn-off-the-list). Review existing holds individually. A person whose name was rejected can try again once the new list is live.

### Local development reports Unauthorized after uploading

To return to local development, clear any project override in your terminal and disconnect the folder from Netlify.

```sh
unset NETLIFY_SITE_ID
yarn netlify unlink
```

If unlinking also reports `Unauthorized`, open the local `.netlify/state.json` in your text editor. Remove just the `siteId` entry. If it’s the only entry, replace the contents with `{}`. This leaves your Netlify login in place.

Run `yarn run start` again. If your Netlify login has expired or you signed in to the wrong account, run `unset NETLIFY_AUTH_TOKEN`, then `yarn netlify logout`. Repeat the [login and linking steps](#3-upload-the-file-to-netlify) before your next upload.

## Technical reference

### How the private file reaches the service

With `SIMPLE_COMMENT_FETCH_MODERATION_TERMS=true`, the [Netlify build](../scripts/build-netlify.mjs) uses Netlify’s `SITE_ID` and your token to [fetch the file](../scripts/fetch-moderation-terms.mjs) before validation. A missing key removes any local copy and allows the build to continue. A failed read stops the build. With fetching disabled, the build leaves any local file in place.

An unreadable or invalid file fails build validation. The [function configuration](../netlify.toml) bundles the file privately with `comment`, `user` and `gauth`. If a function can’t read a packaged file at runtime, it logs a generic error and uses an empty list. Link checks still apply.

On an isolated test deployment, open `/moderation-terms.txt` at the service address as a signed-out visitor. The response must never contain the file. Check the public build (`dist/`) and the JavaScript files served to browsers for both the file and your harmless test phrase. Use only a synthetic list for these checks.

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
