# Install Simple Comment

Add a comment section to your website and keep the comments and accounts in a database you control. You can set up the service in your browser. To put the discussion on a page, you’ll need permission to add HTML and scripts to that website.

[Try the demo](https://simplecomment.org/) · [Deploy](#1-deploy) · [Configure](#2-configure) · [Database](#3-database) · [Connect](#4-connect)

## Before you begin

You can create your accounts as you go. Have a password manager handy and decide which website should display comments. You can try the service on its own first.

| Service                                        | What you’ll use it for                               |
| ---------------------------------------------- | ---------------------------------------------------- |
| [GitHub](https://github.com/)                  | Keep your own copy of Simple Comment, called a fork. |
| [Netlify](https://app.netlify.com/)            | Run your comment service at a permanent web address. |
| [MongoDB Atlas](https://www.mongodb.com/atlas) | Store discussions, comments and user accounts.       |

Simple Comment is free and open source. These services offer free plans with [Netlify usage allowances](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [Atlas limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/). You can start on those plans. If Atlas asks for payment, [check for a free cluster](MONGODB_ATLAS.md#only-paid-plans-or-a-payment-request) before continuing.

**You’ll publish twice.** The first deployment puts the Installation Assistant at your service address. After you save its settings in Netlify, the second deployment replaces the Assistant with your running comment service.

Already have a working service? Go straight to [adding comments to a website](#add-comments-to-your-website). To change an existing installation, [edit just the settings you need](CONFIGURATION.md#on-netlify). Keep your existing credentials and data.

## 1. Deploy

### Fork Simple Comment

1. Sign in to GitHub and open [rendall/simple-comment](https://github.com/rendall/simple-comment).
2. Select **Fork** near the top of the page. Choose your account as the **Owner**.
3. Keep the suggested repository name. Copying just the default branch is enough.
4. Select **Create fork**. Check that the name above the files starts with your account name.

If you already have your own fork, open it. Your fork can be public. Never put passwords or private settings in it. [GitHub’s forking guide](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo)

### Deploy on Netlify

1. Open your [Netlify dashboard](https://app.netlify.com/). Select **Add new project → Import a Git repository**.
2. Choose **GitHub** and give Netlify access to your fork. If it’s missing from the list, check the selected GitHub account and which repositories Netlify can access.
3. Select **your account’s** copy of `simple-comment`. Choose a project name you’ll recognize. Keep the default branch and the build settings supplied by the repository.
4. **Leave environment variables empty for this first deployment.** The Assistant opens when no Simple Comment settings have been supplied.
5. Select **Publish**. Wait for the production deployment to show **Published**.
6. Open the permanent HTTPS address shown on the project overview, for example `https://my-comments.netlify.app`. Save this address. You’ll come back here to manage comments.

Use the main project address throughout setup. A deploy preview, an individual deployment link and the Netlify dashboard have different addresses. [Netlify’s deployment guide](https://docs.netlify.com/start/quickstarts/deploy-from-repository/)

### Meet your Installation Assistant

You should see **Welcome to Simple Comment!** with **Deploy** complete and **Configure** open. If you’re looking at the Deploy panel, select **Continue to Configure**.

**Keep this tab open.** Settings stay in this page while you switch steps. Refreshing or closing it clears your entries. Open Netlify and Atlas in separate tabs.

If the Assistant doesn’t appear, [check your first deployment](TROUBLESHOOTING.md#netlify-deployment-fails). For manual setup, see [Prepare a new configuration](CONFIGURATION.md#prepare-a-new-configuration).

## 2. Configure

### Your owner account

1. Keep `site-owner` or choose an **Owner username** you’ll recognize. Use 5–36 lowercase letters, digits, dashes or underscores.
2. Generate a strong, unique **Owner password**. Save it with your username and service address. These are the credentials you’ll use to moderate discussions.
3. Enter a **Contact email** you check regularly. You can set up email notifications later.

### Your websites

| Field            | What to enter                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Server site**  | The permanent address of your new comment service. Check the suggested address or enter your own, such as `https://my-comments.netlify.app`.                         |
| **Client sites** | Each website you control where you’ll display comments, such as `https://www.example.org`. Enter one address per row. Leave this blank to try the server site alone. |

Use the HTTPS address up to the end of the site name. For `https://www.example.org/news/article`, enter `https://www.example.org`. Include `www` if visitors see it. If visitors use both versions, add both. The server site is already allowed.

![Assistant showing the server address, a client website and the recommended session mode](images/installation/assistant-sites.jpg)

Keep the **Sign-in sessions** recommendation. Websites that share a main domain can generally share sign-in sessions. Unrelated sites, including two separate `netlify.app` sites, need **Cross-site sessions**. Visitors may need to sign in separately on each site. Browser support varies.

Leave **Advanced service settings** as supplied. The Assistant has generated a private sign-in key for you.

Select **Continue to Database**. If the page stays on Configure, correct the highlighted field.

## 3. Database

Keep the suggested **Database name** of `simple-comment-db`. You will use this name when giving Simple Comment permission to store data in Atlas.

**[Open the MongoDB Atlas setup guide](MONGODB_ATLAS.md)** in a new tab. It shows you how to find or create one Free cluster, set up a restricted user and allow connections from Netlify. You can skip creating the database or loading sample data. Simple Comment will prepare its database during the second deployment.

When you come back, leave **Help me complete my Atlas connection string** selected.

| Field                            | What to enter                                                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Database name**                | The exact database name you granted access to in Atlas, usually `simple-comment-db`.                |
| **Database username**            | Your dedicated Atlas database user, usually `simple-comment-user`.                                  |
| **Database password**            | The original password saved for that user. Paste it exactly, including any punctuation.             |
| **Connection string from Atlas** | The address copied from **Connect → Drivers**. Leave placeholders such as `<db_password>` in place. |

![Guided Database step with the suggested names, separate password and Atlas address fields, and a complete-string alternative](images/installation/assistant-database.jpg)

The Assistant fills in your database credentials and handles special characters in your browser. If you’ve already prepared a complete private address, select **I have a complete connection string** and paste it unchanged.

Select **Continue to Connect**. The Assistant checks the format. The production deployment will check whether Simple Comment can reach and use the database.

## 4. Connect

### Save your settings and deploy

You’ll move two different things out of the Assistant. **Copy settings** contains secrets for Netlify. **Copy embed snippet** contains public HTML for your website. Keep them separate.

Keep `SIMPLE_COMMENT_API_URL=*/.netlify/functions` for a standard installation. The `*` lets the widget find the API on the service that supplies its script. If you host the API separately, [choose a different address](CONFIGURATION.md#choose-an-api-address).

![Settings preview with the owner password, signing key and completed database address masked](images/installation/assistant-preview.jpg)

#### Save a private copy

1. In a private place, select **Show secrets** in **Settings preview**. Save the settings securely in your password manager, including the generated sign-in key and completed database address.
2. Select **Hide secrets**, then **Copy settings**. The copy contains the real values even while they’re hidden. If copying is unavailable, use **Select settings for manual copy** and your browser’s Copy command.

#### Import the settings once

1. In the Netlify project that runs your comment service, open **Project configuration → Environment variables**.
2. Select **Add a variable → Import from a .env file**. Paste into **Contents of .env file**. You don’t need to create a file.
3. Leave **Contains secret values** unchecked for this bulk import. You’ll protect the three private values individually below. Marking public configuration as secret can cause the build to fail.
4. For a new project that runs only your trusted production code, use **All scopes** and **All deploy contexts** where offered. If you run previews or branch builds, [keep production credentials separate](CONFIGURATION.md#scopes-and-deploy-contexts). The database settings must be available to both **Builds** and **Functions** in production.
5. Select **Import variables**. If the Assistant lists a setting for individual entry, use **Add a variable** to enter its original value separately. You should have nine Simple Comment settings altogether.

If Netlify reports conflicting settings, check that you’re in the right project before replacing anything. [Netlify import instructions](https://docs.netlify.com/build/environment-variables/get-started/#import-variables-with-the-netlify-ui)

#### Protect the three secrets

For each of the following settings, expand it, select **Options → Edit**, check **Contains secret values**, then select **Save variable**.

| Setting                             | What it protects                |
| ----------------------------------- | ------------------------------- |
| `DB_CONNECTION_STRING`              | Access to your database         |
| `JWT_SECRET`                        | The key used to verify sign-ins |
| `SIMPLE_COMMENT_MODERATOR_PASSWORD` | Your owner password             |

Check for closed padlocks on those three settings. Once protected, Netlify hides the full saved production values. Keep your own private copies. [How Netlify handles secrets](https://docs.netlify.com/build/environment-variables/secrets-controller/#configure-environment-variable-secrets)

#### Publish the configured service

1. Open **Deploys → Trigger deploy → Deploy project** in Netlify.
2. Wait until the new production deployment shows **Published**. Simple Comment checks the settings, connects to MongoDB and prepares the database and required indexes.
3. Open your permanent service address in a new tab. You should see **Your comment service** and a sign-in form.

If the deployment fails, open its **Deploy log** and [check the first error](TROUBLESHOOTING.md#netlify-deployment-fails). Your earlier Assistant may still be the published page. Keep the original tab open while you correct the settings.

### Try your comment service

Enter the **owner username and password from Configure** and select **Sign in**. You can sign in immediately without registering.

![Your comment service showing the owner sign-in form after the second deployment](images/installation/service-sign-in.jpg)

On **Service home**, choose **Test your installation**.

![Service home showing Test your installation and Connect your website](images/installation/service-home.jpg)

1. Post a short message such as “Hello, world!” This is a real discussion. By default anyone can read it, and posts may trigger notifications. Keep private information out of it.
2. Reload the page. Look for your comment under **Simple Comment Moderator**, the default display name for the owner. If it’s still there, your service can save and retrieve comments.

![The owner’s Hello, world! comment still visible after reloading the test discussion](images/installation/service-test.jpg)

### Add comments to your website

Open **Service home → Connect your website**. If you may already have the widget, start with **Help me check my page**. Otherwise, choose how you’d like to add a comment box.

- **Give me instructions for my AI assistant** prepares a message to copy. You can describe a page that doesn’t have an address yet. Review the message and remove private information before sharing it.
- **Show me how to do it myself** shows exactly where to paste the code, with an example and help for website builders.
- **Just give me the code** lets you copy the widget without entering an address.

Use **Back to all options** to change your mind. Connect keeps your address and discussion choice while you switch routes. Returning to Service Home clears these details.

### Check your webpage

Select **Help me check my page**. Paste your page’s address and select **Continue**. You can use a planned address. Your comment service checks website access and looks up the discussion. It won’t visit or edit your website. If the address ends in `/kev%C3%A4t/`, the standard code uses `/kevät/` just as it would if you typed the Finnish letters yourself.

**Domain recognized** means your comment service trusts this website. You still need to check what appears on the page. If the website isn’t on your allowed list, visitors can’t comment there yet. Only allow websites where you control the site and its code. You can try an example without changing any settings.

For your own website, open **I manage this site. Show steps**. Copy the address as shown, including `https://` for an HTTPS website. For example, the entry for `https://example.org/kevät/` is `https://example.org`. Open the linked Netlify environment variables for your comment service and find `ALLOW_ORIGIN`. If it already contains addresses, add a comma after the last one before pasting yours.

Save and redeploy your comment service, then select **Check again**. If you’re testing a preview, only change a separate preview value and check the updated preview after redeploying it. Leave production and shared values unchanged. If the check is unavailable, you can [check access manually](CONFIGURATION.md#allowed-origins-and-new-discussions) and keep preparing your page.

Select **Visit webpage**. Scroll past the footer and look for **Your comment** or **Add comment**. A visit can start the discussion automatically. Return to the same Service home tab and tell Connect what you see.

- **I see the comment box!** finishes the check if there’s no known setup problem. To compare conversations, select **Check which discussion this page uses** and **Open discussion**.
- **I see an error message.** Choose this even if you also see the box. Keep the code in place. You can get help on GitHub immediately. Edit the report before copying it. GitHub issues are public.
- **I don’t see the comment box.** If you’re unsure whether you added the code, look for `simple-comment.js` in your page or template. Keep just one copy.
- **Something else is wrong.** Choose the closest description, including if you see comments from another page.

If the page isn’t live yet, **I haven’t published the page yet** returns you to the installation choices. You can check again after publishing.

If the wrong conversation appears, check the page address after any redirect and the comment service your page uses. You can browse discussions, check the code or retry an unavailable check. A failed check doesn’t mean the discussion is missing.

### Add or update the code

Choose **Show me how to do it myself**. Back up your HTML file. Select **Copy widget code** and paste the block on a new line immediately above `</body>`. Leave that tag in place. Save and publish the page. If you prefer the comments above your footer, paste the block before the footer instead. For a blog, you can add the standard block once to your article template. Each path selects its own conversation.

If first visits can start discussions, you can publish the page without preparing one. To start one yourself, open **Choose or prepare a discussion** and select **Prepare discussion now**. If automatic creation is off, prepare a discussion or choose one that already exists before publishing.

[How are comments connected to my pages?](create-discussion.md#connect-the-webpage) · [More examples planned for the connection manual](https://github.com/rendall/simple-comment/issues/566)

<details>
<summary>If you still have the Installation Assistant open</summary>

Its **Copy embed snippet** button also gives you the public HTML. **Copy settings** includes private passwords. Never paste those settings on a website.

![The public embed snippet contains a stylesheet link, a place for comments and the script](images/installation/assistant-embed.jpg)

</details>

If your editor requires separate pieces, select **Just give me the code → Copy one piece at a time**. Use a location that accepts custom HTML and scripts. Include each element once per page.

1. Put the stylesheet link in `<head>`.
2. Place the `<div>` where you want the discussion.
3. Put the module script after the `<div>`, near the end of `<body>`.

If Connect supplied a second script, keep it immediately after the first one. It selects a particular discussion. If you already have the embed, replace the previous selection and keep just one copy of each element.

Here is how the standard pieces fit together. Replace `https://comments.example.org` in both places with the service address from your copied snippet.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>My first article</title>
    <link
      rel="stylesheet"
      href="https://comments.example.org/css/simple-comment-style.css"
    />
  </head>
  <body>
    <h1>My first article</h1>
    <p>Welcome to my website!</p>
    <div id="simple-comment"></div>
    <script
      type="module"
      src="https://comments.example.org/js/simple-comment.js"
    ></script>
  </body>
</html>
```

Your comment service supplies the scripts, styles and fonts. If you skipped **Client sites** earlier, [add the website to your allowed addresses](CONFIGURATION.md#allowed-origins-and-new-discussions), check the [session mode](CONFIGURATION.md#partitioned-sessions) and redeploy the service.

### Check what visitors see

After publishing your changes, use **Help me check my page** in Connect. [Check your webpage](#check-your-webpage) and compare the conversation if you’re unsure which one you’re seeing.

Before launching a public discussion, check that visitors can reach the comment service. Some Netlify teams start new projects privately. When you’re ready for public access, use **Make public** for the production service if needed. You can keep previews private. [Netlify project visibility](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/)

1. Publish your website page and open it in a browser where you’re signed out of Netlify.
2. Look for the comment section on the page. Check that you see the intended conversation. A fresh path with the standard embed starts empty when first visits are allowed.
3. Sign in or post as a guest if allowed. Reload the page and check that the new comment is still there.

![An example visitor’s saved comment under My first article on a separate website](images/installation/website-discussion.jpg)

Check the browsers your visitors use, especially for unrelated sites. If the test discussion works but your page doesn’t, [check the website integration](TROUBLESHOOTING.md#the-service-works-but-your-website-does-not).

## You're ready

You can reuse the same snippet on other pages to give each one its own discussion. Bookmark your service address for managing discussions and reviewing comments.

## Make Simple Comment your own

- [Moderation](MODERATION.md) and [participation policy](POLICY.md) — manage comments and decide who can post.
- [Styling](STYLING.md) and [email notifications](NOTIFICATIONS.md) — tailor the experience to your website.
- [Installation security](INSTALLATION_SECURITY.md) and [maintenance](MAINTENANCE.md) — protect accounts, back up your data and update the service.
- [Configuration](CONFIGURATION.md), [local installation](INSTALLATION_LOCAL.md) and [development](DEVELOPMENT.md) — change settings or work on your own computer.

If something goes wrong, [start with the last step that worked](TROUBLESHOOTING.md). When [asking for help](TROUBLESHOOTING.md#ask-for-help), leave out passwords, connection strings and private settings.
