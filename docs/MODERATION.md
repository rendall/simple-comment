# Comment moderation

Simple Comment supports automatic holds, a review list in Service Home and moderation within discussions. A held comment is saved immediately and stays out of public view while it is held.

## Set up owner access

1. Set `SIMPLE_COMMENT_MODERATOR_ID`, `SIMPLE_COMMENT_MODERATOR_PASSWORD` and `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` in your deployment, as described in the [installation guide](INSTALLATION.md#your-owner-account) and [configuration reference](CONFIGURATION.md#database-and-owner). The contact address is required even if email notifications are disabled.
2. Sign in to [Service Home](INSTALLATION.md#try-your-comment-service) and select **Review comments**, or open a discussion on your website. On your website, select **Login**, leave the comment field empty, enter your owner handle (for example `site-owner`) and configured password, and select **Log in**. On the first sign-in, Simple Comment creates your owner profile if needed; do not register it separately. The owner can open the action menu on another account's held comment to approve or remove it. Use the [moderation checks](#verify-a-deployment) to verify owner access and signed-out visibility.
3. For optional email alerts and guidance on protecting private notices, see [Notifications](NOTIFICATIONS.md).

## Roles and authorization

The server derives a viewer’s permissions from their active account. Stored privileges are 0 (ordinary user), 1 (moderator), and 2 (administrator). The configured owner has effective privilege 3, derived from the deployment’s owner ID. A missing privilege on a non-owner account defaults to 0. An invalid stored privilege is rejected when determining a non-owner’s role.

- Effective privilege 1 or higher allows hiding, approving, and removing comments across authors, including comments from higher-privilege accounts. Moderators can approve their own held comments.
- Only the original author can edit a comment, regardless of privilege. Authors can also remove their own comments. Removing someone else’s comment requires moderator access and a non-blank reason.
- Updating or deleting someone else’s account requires administrator privilege and a strictly lower-privilege target. The configured owner account cannot be deleted through the API. Owner credentials are managed through [deployment configuration](CONFIGURATION.md#database-and-owner).
- The account API rejects attempts to write `privilege`, `isModerator`, `isAdmin`, or `isOwner`. These response fields describe server-derived permissions. Showing or hiding a widget control does not grant authorization.

## Upgrading an existing installation

- Existing valid stored privileges are preserved. Ordinary accounts without a stored privilege default to 0; existing live comments without an approval flag are treated as published. Neither requires a migration.
- A legacy `isAdmin: true` flag alone no longer grants authority. A non-owner account with that flag and no stored privilege becomes an ordinary user. The configured owner retains full authority without a migration.
- Before upgrading, check the MongoDB `users` collection for non-owner accounts with `isAdmin: true` and no `privilege` field. If an affected account should retain access, the installation owner must explicitly assign stored privilege 1 for comment moderation or 2 for administration as well. There is no automatic migration or role-management interface in this release.
- API integrations must account for successful comment edits returning HTTP 200 instead of 204, with the authoritative saved comment object including its publication state.

**Rollback warning:** Rolling back to a version predating moderation is not recommended. Older versions do not respect moderation holds and may expose hidden or unpublished comments.

## Configure the private terms list

Create a UTF-8 text file named `moderation-terms.txt`. Put one literal word or phrase on each line. Blank lines and lines starting with `#` are ignored. Matching is case-insensitive and can match inside a longer word. Start with the [harmless example](../moderation-terms.example.txt) for a test deployment.

### Local setup

Place the file in the project root and run `yarn run validate:moderation-terms`. Start or restart the local backend to load the updated list. Keep the real file out of Git, the public `dist/` directory, and build logs.

### Netlify setup and updates

These steps send the moderation terms file from your computer straight to Netlify so your live site can use it. The file stays out of GitHub, keeping the offensive words and phrases it may contain out of the repository and its history.

1. Validate the local file with `yarn run validate:moderation-terms`. For a verification deployment, use an isolated Netlify project and database with a harmless fixture.
2. Sign in to Netlify CLI and link your checkout to the intended project. Confirm the project before uploading. A site-wide Blob is available to all deploy contexts of that project.
3. Upload the file to the `moderation` store:

   ```sh
   netlify blobs:set moderation moderation-terms.txt --input ./moderation-terms.txt
   ```

4. In Netlify, set `SIMPLE_COMMENT_FETCH_MODERATION_TERMS=true` and set `SIMPLE_COMMENT_MODERATION_BLOBS_TOKEN` to a Netlify personal access token with access to this site. If your Netlify plan offers scope selection, scope both variables to Builds in the trusted deploy contexts where the list should apply; otherwise use the default scope. See [configuration scopes](CONFIGURATION.md#on-netlify). Netlify supplies the build's `SITE_ID`.
5. Trigger a Netlify deploy. When enabled, the build reads the Blob before validation. If the key exists, the build writes it to the project root and Netlify bundles it privately with the `comment`, `user` and `gauth` functions via `included_files`. If the key is missing, the build removes any local copy and continues. A failed read stops the build. With fetching disabled, the build leaves any local list in place.
6. To update the list, validate and upload the replacement to the same store and key, then deploy again. To disable term screening, upload an empty list and deploy again. The site-wide Blob persists across deploys, including clean rebuilds of the functions directory.

Linking this checkout to a Netlify project can cause `yarn start` to fail with `Unauthorized` when the local backend contacts Netlify. Follow the cleanup steps below after uploading the terms if you use this checkout for local development.

#### Return to local development

After uploading, open a terminal in the project folder and run these steps in order.

1. Clear any project ID set in this terminal, then unlink this checkout. Your CLI login stays available for other projects.

   ```sh
   unset NETLIFY_SITE_ID
   yarn netlify unlink
   ```

   If `unlink` returns `Unauthorized`, open `.netlify/state.json` in your editor, delete the `siteId` entry, and save the file. If `siteId` is the only entry, replace the file contents with `{}`.

2. If you also want to sign out of the Netlify CLI, clear any token set in this terminal and run the logout command. The command is hidden from the CLI's top-level help.

   ```sh
   unset NETLIFY_AUTH_TOKEN
   yarn netlify logout
   ```

3. Start local development again in the same terminal.

   ```sh
   yarn start
   ```

A missing or empty list leaves link filtering active and adds no term restrictions. An unreadable or invalid file supplied to the build fails validation. If a packaged file is unreadable or invalid at runtime, the function logs a generic configuration error and uses an empty list. See [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/#getstore) and the [CLI reference](https://cli.netlify.com/commands/blobs/).

## Display names

The private list applies to registered and guest signup and intentional display-name changes. A case-insensitive substring match returns “Please choose another display name.” even when the term appears inside a legitimate name. Existing names stay saved until an accepted rename. Returning guests can sign in with their saved names and update their email through the usual flow. [API response](API.md#user)

## Automatic publication policy

Simple Comment checks new comments, replies and edits from everyone, including owners, administrators and moderators. A link or a match on your private list puts the comment in **Awaiting moderation** unless a moderator has already unpublished it. Moderators, administrators and owners can select **Approve** on their own comments awaiting moderation.

Only the author can edit a comment. If the author edits an automatically held comment to remove all links and matching terms, it publishes and the reason clears. A manual hold and its reason stay in place until a moderator selects **Publish**. The usual validation and reply rules still apply.

Changing the terms list or the detection rules does not reclassify saved comments. Existing comments are evaluated again when their text changes.

For each comment subject to automatic moderation, the server checks the original text and the text readers would see after [formatting](FORMATTING.md#formatting-comments). A literal term match in either form triggers the existing review process, even when formatting divides the word into several pieces.

A link triggers a hold when the raw URL detector finds it or the Markdown parser recognizes it as clickable. The raw detector also recognizes common URLs without a scheme. Each rule contributes at most one reason. The term reason describes the category without quoting the matched term.

The server extracts visible text only for the current moderation check. The comment record, API, editor, and existing notices continue to use the original source. The extracted text stays in memory for the check and the private terms list stays server-side.

If Markdown analysis fails, the server logs a generic diagnostic and uses the existing raw checks and any positive Markdown checks that already completed. Existing manual holds still apply, and an otherwise eligible comment follows the normal publication policy. Later submissions still receive Markdown-aware checks.

## Review comments in Service Home

Sign in to Service Home as a moderator, administrator or owner and select **Review comments**. **Show** defaults to **Both states**. Choose **Awaiting moderation** to see only automatic holds or **Unpublished** to see only comments a moderator unpublished. The list starts with **Oldest posted**. Sorting uses the posting date, so an older comment can appear after a recent edit. Each page shows up to 25 comments.

Read the full text and reason before selecting **Approve** for a comment awaiting moderation or **Publish** for an unpublished comment. The list shows the original text, including Markdown. If the author edits it before publication, review the refreshed text before deciding again. A failed operation does not confirm publication. Use **Refresh** to check the latest state.

Select **Open in context** to see a highlighted comment with its parents and replies. The discussion menu offers the same moderation actions as the widget. After acting, stay in the discussion or select **Next review item** to move to the next comment in the chosen order, even in a different discussion. **Back to review comments** returns to the original page and filters. When the discussion is unavailable, you can still review the held text in the list.

## Hide, review, and remove comments

- **Hide a published comment.** In the action menu, select **Hide**, enter a non-blank reason, and select **Hide comment**. The comment’s text and place in the thread are preserved. Hiding an already held comment leaves the existing hold and reason intact. A manual hold survives author edits, including edits by a moderator.
- **Approve a held comment.** Review the text and select **Approve**. Approval compares the exact reviewed text with the current text and clears the hold and its reason in the same write. If the comment is still held and the text differs, the API returns `409 Conflict`. Refresh and review the current text before retrying. Approval of a live, already published comment succeeds without changing it. Approval cannot restore a deleted comment. The comparison is by text, so an earlier review can still approve a later hold on identical text.
- **Remove a comment.** Select **Delete** and enter a reason if you are removing someone else’s comment. The text is removed and active hold details are cleared. The record preserves the thread position and original author internally. Repeated deletion requests leave the first deletion record intact.

### Visibility and replies

Direct comment reads and discussion reads enforce the same access to private content. Only moderators and the original author, authenticated as the same active account, can see held text and private reasons. This includes a returning guest whose original account is recognized. Deleted text is unavailable to everyone. Deletion reasons are visible only to the original author and moderators. Public placeholders omit private text, reasons, and the moderation actor’s identity.

A manually held comment appears publicly as **Hidden pending moderation**, even when it has no replies. An automatic hold is omitted from public discussion views unless a visible descendant needs it as a placeholder. Visible replies remain in place beneath held or deleted parents. The server rejects new direct replies to held or deleted comments. Replies to eligible descendants are still allowed, and a reply that already passed the parent check can finish.

The API marks comment and discussion reads as private and non-cacheable. On logout or account switch, the widget removes private details, refreshes the discussion for the new viewer, and ignores late responses from the previous viewer. Other open sessions see moderation changes on a subsequent fetch or refresh.

Successful creates and changed-text edits are the only comment events that send [notifications](NOTIFICATIONS.md), when enabled. Hiding, approving, and deleting do not send email.

## Verify a deployment

Use an ordinary author account, a second ordinary account, and the owner account on the isolated deployment. Record observed results using harmless fixture text. Outstanding project release verification, including the hosted terms smoke test and documentation review, is tracked in [#400](https://github.com/rendall/simple-comment/issues/400).

| Check                                                                                 | Expected result                                                                                                               |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Post plain text, a link, and a fixture term as the author.                            | Plain text publishes. The link and term submissions are held with their respective reasons.                                   |
| Open the discussion as the second ordinary user and while signed out.                 | Published text is visible. Held text, hold reasons, and moderation controls for another author's comments are absent.         |
| Sign in as the owner and approve the link comment.                                    | The owner can review both holds. The approved link becomes visible to an ordinary reader.                                     |
| Edit the term comment as its author to remove all hold triggers.                      | The edited comment publishes and the hold reason clears.                                                                      |
| Hide the published plain-text comment as the owner.                                  | An unrelated reader sees the public placeholder. The author and owner see the held text and reason.                             |
| Revise the hidden comment as its author, then approve the current text as the owner.  | The edit preserves the manual hold and reason. Approval publishes the revised text and clears the reason.                        |
| Reply to the published link as an ordinary user, then remove the parent as the owner. | A reason is required. The reply remains visible. An unrelated reader sees the deleted placeholder without the private reason. |
| Log out after viewing held content as the owner.                                      | The discussion refreshes and private content and moderation controls disappear.                                               |
| Inspect published assets and request `/moderation-terms.txt`.                         | The terms file and fixture phrase are absent from public assets and client bundles. The URL does not serve the file.          |

A successful create returns `201` and a successful edit returns `200`, whether the comment is published or held. Both return the authoritative saved comment, including `isApproved` and the active `heldReason` when applicable. Clients can use that response to display the saved state immediately. See the [OpenAPI contract](../src/schema/simple-comment-openapi3.json).

## Deferred features

Owner-appointed moderator roles and account-based notification recipients are deferred to [iteration three (#285)](https://github.com/rendall/simple-comment/issues/285). The current release uses effective account privileges for moderation and the deployment-configured recipient list for email. New administrator appointments and the general settings dashboard remain separate work.

## Sources for moderation terms

Simple Comment does not distribute a default list of objectionable terms. Installation owners determine which words and phrases warrant moderation according to the language, audience, and policies of their community.

Several publicly available datasets can serve as starting points:

| Project | Contents | License |
| --- | --- | --- |
| [List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) | Shutterstock's multilingual list, including Finnish. | CC BY 4.0 |
| [cuss](https://github.com/words/cuss) | English terms rated by likelihood of offensive usage. | MIT |
| [profanity-list](https://github.com/dsojevic/profanity-list) | Categorized terms with severity ratings, spelling variants, and exceptions. | MIT |
| [profanities](https://github.com/words/profanities) | Flat lists of offensive terms, also available as an npm package. | MIT |
| [wordfilter](https://github.com/dariusk/wordfilter) | A curated list emphasizing discriminatory and derogatory language rather than ordinary profanity. | MIT |
| [LDNOOBW V2](https://github.com/LDNOOBWV2/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words_V2) | An expanded multilingual collection of offensive terms. | Check individual source licenses. |

The [IFTAS Reserved Words Resources](https://about.iftas.org/library/reserved-words-resources/) collection provides additional moderation datasets and research, including resources from Bluesky and Ofcom.

### Selecting terms

The `cuss` and `profanity-list` projects are particularly useful for constructing a selective moderation list. They distinguish between two different considerations: how likely a term is to be offensive in ordinary usage, and how offensive it is when used in that sense.

Consider the following when preparing your list:

- Remember that Simple Comment uses case-insensitive substring matching. Short terms may unintentionally match parts of otherwise harmless words.
- Convert selected entries to the plain-text format described above. Simple Comment does not interpret severity ratings, categories, exceptions, or regular expressions.

A term match holds a comment for human review; it does not automatically reject or remove the comment. The list is a moderation aid, not a substitute for moderator judgment.

We recommend keeping the resulting terms file private and out of version control, regardless of whether its source datasets are publicly available.
