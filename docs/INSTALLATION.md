# Install Simple Comment

Add a comment section to your own website, with comments and user accounts stored in a database you control.

Complete the installation in your web browser. No programming experience or development tools required.

You can try the [live demo](https://simplecomment.org/) before installing anything. Your own installation will be independent of that demo.

## Before you begin

The recommended installation uses three online services, each of which offers a free plan:

| Service                                        | Purpose                                |
| ---------------------------------------------- | -------------------------------------- |
| [GitHub](https://github.com/)                  | Keep your own copy of Simple Comment.  |
| [Netlify](https://www.netlify.com/)            | Run your comment service.              |
| [MongoDB Atlas](https://www.mongodb.com/atlas) | Store your comments and user accounts. |

You can create your accounts now or as you work through this guide. If you already have accounts with these services, you can use them.

Simple Comment itself is free and open source. Hosting and database usage are subject to the providers' respective [Netlify allowances](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [Atlas limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/).

## 1. Deploy

**Your goal:** Get your own copy of Simple Comment running on Netlify.

### Fork Simple Comment

Sign in to GitHub and open the [Simple Comment repository](https://github.com/rendall/simple-comment).

Select **Fork** to create your own copy of the project. You can keep the suggested repository name.

If you need help, follow [GitHub's guide to forking a repository](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo).

### Deploy on Netlify

Sign in to Netlify and import your newly created GitHub repository.

Follow [Netlify's guide to deploying from a repository](https://docs.netlify.com/start/quickstarts/deploy-from-repository/).

When setting up your project:

- Select your own fork of Simple Comment, not the original repository.
- Keep the supplied build and deployment settings.
- Do not add any environment variables yet.

Publish your project.

Once Netlify has successfully deployed Simple Comment, open your project's website address. It will normally look something like:

`https://my-comment-service.netlify.app`

You should see a welcome page congratulating you on deploying your own copy of Simple Comment.

### Meet your Installation Assistant

Your newly deployed website is now your Installation Assistant. It will guide you through the rest of the installation.

The assistant has four steps:

1. **Deploy** — You've already completed this!
2. **Configure** — Set up your owner account and website details.
3. **Database** — Give your comments and user accounts a place to live.
4. **Connect** — Apply your settings and get your comment service working.

The following sections accompany the Installation Assistant. Keep your assistant open in a separate browser tab and return to it as you complete each step.

## 2. Configure

**Your goal:** Decide how you will manage Simple Comment and where your comments will appear.

Open the **Configure** step in your Installation Assistant and follow its instructions.

### Your owner account

Choose the username, password and contact email address for your owner account.

Save your password somewhere private, preferably in a password manager.

### Your websites

Simple Comment distinguishes between two kinds of website:

- **Server site:** Your Simple Comment installation. It handles discussions, accounts and access to your database.
- **Client sites:** The websites where you want your comment sections to appear.

The assistant normally fills in your server site's address automatically. Enter the addresses of any client sites you want to connect.

Your server site can also have its own comment sections. You can leave the client site fields empty if you haven't decided where else to use Simple Comment yet.

The assistant will recommend a sign-in session configuration based on your website addresses. It is usually best to follow that recommendation.

You can leave the advanced settings at their suggested values.

**When you're ready:** Continue to **Database** in your Installation Assistant.

## 3. Database

**Your goal:** Have a database for Simple Comment and obtain the connection string it needs to access it.

Open the **Database** step in your Installation Assistant.

We recommend MongoDB Atlas. Its **Free** tier is suitable for getting started and does not require a payment card.

Follow our [MongoDB Atlas setup guide](MONGODB_ATLAS.md). It takes you through MongoDB's own website instructions and explains which settings to choose for Simple Comment. You do not need to install anything on your computer.

When you have finished, return to your Installation Assistant with your database name and completed private connection string. The connection string will look something like this:

```text
mongodb+srv://simple-comment-app:<password>@cluster.example.invalid/?retryWrites=true&w=majority
```

Use the actual string from your Atlas cluster and keep it private.

Enter both values in the **Database** step. Simple Comment will prepare its database and verify the required indexes when you deploy.

**When you're ready:** Continue to **Connect** in your Installation Assistant.

## 4. Connect

**Your goal:** Get your comment service working and add a comment section to your website.

Open the **Connect** step in your Installation Assistant.

All the settings you have entered so far have been brought together here.

### Save your settings and deploy

Follow the assistant's instructions to:

1. Copy your settings and import them into Netlify.
2. Protect your private settings.
3. Deploy your comment service.

Save your private settings somewhere safe before marking them as secrets in Netlify. Never publish them in your GitHub repository.

If you intend to add comments to another website, also save the HTML embed snippet supplied by the assistant. You will need it after deployment.

If anything goes wrong, consult our [troubleshooting guide](TROUBLESHOOTING.md).

### Try your comment service

Once Netlify has successfully published your configured service, open your server site.

Select **Sign in** and enter the owner username and password you chose during configuration.

Your owner account is already configured. You do not need to sign up.

Open **Test your installation**. This is a regular discussion. By default, anyone can read it, and posts may trigger email notifications. Keep sensitive information out of your comment.

Post a message like “Hello, world!” and reload the page to see it again.

### Add comments to your website

Return to **Service home** and select **Connect your website**. Copy the embed HTML. These are the same three elements the Installation Assistant provided.

Add them to your website's HTML as follows:

1. Place the stylesheet link inside the `<head>` section.
2. Place the `<div id="simple-comment"></div>` wherever you want the discussion to appear inside the `<body>`.
3. Place the script element near the end of the page, just before `</body>`.

Here is a complete example of a simple web page with a comment section:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>My website</title>

    <link
      rel="stylesheet"
      href="https://comments.example.com/css/simple-comment-style.css"
    />
  </head>

  <body>
    <h1>My first article</h1>
    <p>Welcome to my website!</p>

    <!-- Your discussion appears here -->
    <div id="simple-comment"></div>

    <script
      type="module"
      src="https://comments.example.com/js/simple-comment.js"
    ></script>
  </body>
</html>
```

If you are not using the Installation Assistant, you can use the three elements from this example. Replace `https://comments.example.com` in both resource URLs with the HTTPS address of your own Simple Comment server site. Make sure your client site is authorized in your [configuration](CONFIGURATION.md#website-and-api).

You do not need to download or upload any additional JavaScript, stylesheets or fonts. Your server site supplies everything the comment section needs.

Publish the updated page and open it in your browser. Try signing in and posting a comment on your website. Reload the page to confirm that your comment was saved.

If you use cross-site sessions, test the browsers your visitors are likely to use. See the [configuration reference](CONFIGURATION.md#partitioned-sessions) for further information about cross-site authentication.

## You're ready

You now have your own independent comment service, connected to a database you control.

You can add the same HTML snippet to other pages on your website to give them their own discussions.

## Make Simple Comment your own

Now that your installation is working, you can explore its other capabilities.

- [Moderation](MODERATION.md) — Manage discussions and decide what is published.
- [Participation policy](POLICY.md) — Decide who can read and contribute.
- [Styling](STYLING.md) — Customize the appearance of your comment sections.
- [Email notifications](NOTIFICATIONS.md) — Receive notifications about new comments.
- [Installation security](INSTALLATION_SECURITY.md) — Protect your service and its credentials.
- [Maintenance](MAINTENANCE.md) — Update Simple Comment and look after your data.
- [Configuration](CONFIGURATION.md) — Explore advanced settings.
- [Development](DEVELOPMENT.md) — Build, customize and extend Simple Comment.

If you want to experiment with Simple Comment on your own computer, see [Run Simple Comment locally](INSTALLATION_LOCAL.md). A local installation is not required for the hosted installation described here.

If you encounter a problem or find something in these instructions confusing, please [let us know](https://github.com/rendall/simple-comment/issues). Never include passwords, connection strings or other private credentials in an issue report.

## Optional Git build filtering

Automatic filtering is off by default. On a Git-connected site, first verify the [rollout and hosted checks](plans/netlify-markdown-build-filter-checklist.md) on an isolated site. Netlify must start the ignore command to make this decision. A quota refusal before startup still blocks a build.

Set `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS` for **Builds** in **Production only**. Leave other contexts unset. Branch deploys and Deploy Previews always continue through the filter. Select deployment branches and disable automatic previews separately, after removing any corresponding required PR checks.

1. With `observe`, publish normally. Compare `/.well-known/simple-comment-release.json` against the active production deploy and verify no-store headers. The public marker contains the site name, branch, context and Git SHA. Leave the feature off for private identifiers.
2. With `1`, compare production against the live marker. Only verified repository Markdown changes across the entire range can skip. Shipped copy, earlier unpublished code or inconclusive evidence require a build. Suspend filtering during manual publish changes or uncertain cache behavior.
3. For an environment change, private terms or other external inputs, use an authorized private [Netlify build hook](https://docs.netlify.com/build/configure-builds/build-hooks/) bound to the intended branch. Confirm the branch, trigger it once through the operator's secret manager and check the new published deploy ID and effective change. Verify the hook bypass on an isolated site first. If uncertain, unset the option before rebuilding. Keep hook URLs, credentials and terms out of logs and tickets.
4. To roll back, unset the production option. Normal builds resume. A previously published marker can remain public until replaced.

## Promote a staging candidate

Use this procedure only after staging is authorized and configured. The project keeps production on `master`. Reserve `staging` for one acceptance activity. Provision `staging-2` only for concurrent work. Check branch origins, cookie policy, nonproduction credentials and data isolation before the first promotion. Never develop, resolve conflicts or make commits on these pointers. Never merge from them into any branch. Release from the reviewed PR.

1. **Reserve.** The tech lead maintains one shared assignment record per slot in the project tracker. Check the owner, active PR and current tip. An active or unknown assignment blocks reassignment. Obtain the owner's explicit release or handoff, even for a correction. If occupied, wait or use a separately approved slot. Serialize reservations through the tech lead. A Git lease detects a changed ref. It cannot tell whether a reviewer is using an unchanged one.
2. **Record.** Reserve the slot for the new activity before pushing. Record the slot, owner, PR, walkthrough, release or handoff link, previous full SHA (or confirmed absence), reviewed candidate SHA, source tree, engineering run and time. Confirm `origin` is the intended repository. Use a trusted checkout of [the helper](../scripts/promote-staging.sh) with the reviewed commit available locally. Check `git rev-parse "$candidate^{tree}"` against the record.
3. **Check for skips.** Inspect the full commit message and any relevant PR title and squash text for historical skip directives. The helper refuses marked tips including `[skip netlify]` and `[skip ci]`. Use an already reviewed unmarked equivalent if available, reconciling its tree and inputs. Otherwise stop for a maintainer decision. Never rewrite a reviewed commit or manufacture a change to trigger a build.
4. **Promote once.** Supply the numeric PR and full SHA from the record. Use `new` only when the remote ref is absent. Otherwise use `released:` with the exact previous SHA from the owner's handoff. Run just the applicable command.

```bash
# New slot
bash scripts/promote-staging.sh staging "$pr" "$candidate" new

# Reassign a released slot, including across divergent histories
bash scripts/promote-staging.sh staging "$pr" "$candidate" "released:$previous"
```

The helper uses `--force-with-lease` for that exact ref and expected value. It moves only the staging pointer and prints the candidate tree. On a mismatch, error or no-op, stop and reconcile with the owner. Never copy a newly observed tip into the lease to retry. For an intentional rebuild of an already assigned revision, follow the private hook procedure above after approval.

**Verify and hand back.** Save the promotion output with the reservation. Confirm the actual deploy matches the candidate SHA and tree, then record the Netlify deploy ID, immutable deploy URL, relevant configuration differences, checks and decision. Verify origin-sensitive behavior on the branch URL. Missing, suppressed or failed deployments can leave the old site visible. Hold acceptance until the new deployment is verified. Record owner release before any subsequent handoff.
