# Install Simple Comment

Add a comment section to your own website, with comments and user accounts stored in a database you control.

You can try the [live demo](https://simple-comment.netlify.app/) before installing anything. Your own installation will be independent of that demo.

## Before you begin

You don't need to be a software developer to install Simple Comment. You can complete the installation in your web browser without installing any development tools.

We recommend three online services:

| Service                                        | Purpose                                |
| ---------------------------------------------- | -------------------------------------- |
| [GitHub](https://github.com/)                  | Keep your own copy of Simple Comment.  |
| [Netlify](https://www.netlify.com/)            | Run your comment service.              |
| [MongoDB Atlas](https://www.mongodb.com/atlas) | Store your comments and user accounts. |

All three offer free plans suitable for getting started. You can create accounts as you go or use accounts you already have.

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

### Create your database

Follow MongoDB's [guide to deploying a free Atlas cluster](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).

We suggest using these names to keep everything recognizable:

| Atlas resource | Suggested name           |
| -------------- | ------------------------ |
| Project        | `Simple Comment`         |
| Cluster        | `simple-comment-cluster` |
| Database       | `simple-comment-db`      |
| Database user  | `simple-comment-app`     |

The cluster is where your database will live. Simple Comment will create its database and prepare it when you deploy.

### Give Simple Comment access

Simple Comment needs permission to read and write its own database.

Follow Atlas's instructions for:

- [Creating a database user](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/).
- [Configuring network access](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

Give your database user the `readWrite` privilege for your chosen database. There is no need to grant access to other databases or administrative privileges.

Netlify's standard hosting uses changing outbound IP addresses. With this arrangement, you may need to allow connections from anywhere (`0.0.0.0/0`) in Atlas.

This allows anyone to attempt a connection to your database, but valid database credentials are still required. Use a strong, unique database password and restrict network access where your hosting arrangement permits.

For additional Simple Comment-specific guidance, see our [MongoDB Atlas setup guide](MONGODB_ATLAS.md).

### Get your connection string

In Atlas, open your cluster's **Connect** options and choose **Drivers**. Follow the [Atlas driver connection instructions](https://www.mongodb.com/docs/atlas/driver-connection/).

Copy the connection string and fill in any remaining credential placeholders.

It should look something like this:

```text
mongodb+srv://simple-comment-app:<password>@cluster.example.invalid/?retryWrites=true&w=majority
```

Your actual connection string will contain your own cluster address and database credentials.

**Keep the entire connection string private.** It contains the credentials needed to access your database.

### Return to your Installation Assistant

You should now have two things:

- Your database name.
- Your completed connection string.

Enter both in the **Database** step of your Installation Assistant.

You do not need to create collections, indexes or database records yourself. Simple Comment prepares the database and verifies its required indexes during deployment.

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

Select **Login** and enter the owner username and password you chose during configuration.

Your owner account is already configured. You do not need to sign up.

Try posting your first comment.

### Add comments to your website

Paste the HTML snippet supplied by the Installation Assistant into the page or template where you want your comment section to appear.

The snippet contains three elements:

- A link to your server site's stylesheet.
- A place for the discussion to appear.
- A link to the Simple Comment JavaScript module.

Your server site supplies everything the widget needs. You do not need to download or upload any additional Simple Comment files.

Publish the updated page and open it in your browser. Try signing in and posting a comment on your website. Reload the page to confirm that your comment was saved.

If you use cross-site sessions, test the browsers your visitors are likely to use. See the [configuration reference](CONFIGURATION.md#partitioned-sessions) for further information about cross-site authentication.

## You're ready!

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
