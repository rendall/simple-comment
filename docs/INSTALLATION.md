# Install Simple Comment

Add a comment section to your own website, with comments and user accounts stored in a database you control. You can try the [live demo](https://simple-comment.netlify.app/) before installing anything. Your own installation will be independent of that demo.

![An illustrated Simple Comment discussion with nested replies](images/discussion.svg)

This guide walks you through setting up your own comment service, adding a comment section (called a _widget_) to one page of your website, and checking that it works. You can keep your website with its existing host, provided it supports the integration described below.

## How Simple Comment works

Simple Comment is a client-server application. It has two parts:

- **The client:** A small piece of code that you add to your website. When someone opens a page, the code runs in their browser and adds a comment section to the page.
- **The server:** A service that the comment section communicates with. It retrieves comments from the database, saves new ones and handles things like signing in and moderation.

When someone posts a comment, the client sends it to the server. The server checks whether the comment can be posted, saves it in the database if accepted, and sends a response back to the client.

The client and server communicate through an **API** (application programming interface). You don't need to know how to program an API to install Simple Comment. If you're interested in the technical details, see the [API reference](API.md).

## How the parts fit together

Simple Comment brings several services together to run these two parts. In the recommended installation, you create or use your own accounts with these providers, then configure the services to work together.

| Service                                                            | What you use it for                           |
| ------------------------------------------------------------------ | --------------------------------------------- |
| [GitHub](https://github.com/)                                      | Keep your own copy of Simple Comment.         |
| [Netlify](https://www.netlify.com/)                                | Build and host your comment service.          |
| [MongoDB Atlas](https://www.mongodb.com/atlas)                     | Store comments and user accounts.             |
| [Resend](https://resend.com/) or [SendGrid](https://sendgrid.com/) | Send email notifications (optional).          |
| Your website                                                       | Display the comments on the pages you choose. |

GitHub, Netlify and Atlas are needed for the installation described here. You can leave email notifications off. If you already have accounts with these providers, you can reuse them, with a separate project or database for this installation.

```mermaid
flowchart TD
    Code["GitHub"] -->|Source code| Service["Netlify"]
    Widget["Your website"] <-->|Comments| Service
    Service <-->|Data| Database["MongoDB Atlas"]
    Service -.->|Alerts| Email["Optional email"]
```

GitHub holds the source code, and Netlify builds it and hosts your running comment service. The client runs on each visitor's device and communicates with that service. The server handles access to MongoDB Atlas, so the client never needs your database password.

The steps below include links to the providers' own instructions. We explain what to choose for Simple Comment and what you should have when you return. If a link or instruction becomes confusing or outdated, please [report it](https://github.com/rendall/simple-comment/issues/new), without including passwords or other private information.

## Before you install

You don't need to write an application from scratch. You do need to be comfortable following terminal commands, managing accounts with online services, editing a small HTML file and uploading files to your website.

Make sure you have:

- Access to a computer where you can install Git, Node.js and Yarn (we explain these tools below).
- A website served over HTTPS, or one you are preparing to publish. You must be able to add HTML containing a JavaScript module and stylesheet and publish the accompanying files.
- Either control of your website's domain, so you can give Simple Comment its own subdomain, or the ability to host your website and Simple Comment together in a single Netlify project. Check the hosting requirement below before starting.
- The ability to create or use the GitHub, Netlify and Atlas accounts above. You do not need to have created them yet. Use a strong, distinct password or another secure sign-in method for each service, and enable two-factor authentication where available.

**Costs.** Simple Comment is free, open-source software. Small installations may fit within the providers' free plans. Check the [Netlify plan allowances](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [Atlas Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) before starting. Hosting credits can run out and [projects can be paused](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/); an unused Atlas Free cluster can also [pause](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/). Storage, traffic, backups and optional email may have costs or limits. There is no guaranteed number of comments or visitors that can be served for free.

**Your responsibilities.** You control the service accounts, the comments and account data, and who can participate. You are responsible for moderation, keeping credentials private, choosing where data is hosted, monitoring usage, backups and software updates. The providers still operate the infrastructure that processes your data. If you want a service that someone else runs and maintains for you, see the [alternatives survey](ALTERNATIVES.md).

You can work through the installation in stages and come back to it later. The goal is to have a working comment section on one test page before adding it to the rest of your website.

### Decide where the comment service will run

For the installation described here, your website and comment service need to belong to the same site. This avoids relying on third-party cookies to keep visitors signed in.

- **Use your own domain.** Keep your website with its existing host. If your website is at `https://blog.example.com`, you can host Simple Comment at `https://comments.example.com`. You need control of your domain's DNS settings so you can create that subdomain.
- **Host both together on Netlify.** Publish your website and Simple Comment from the same Netlify project, at one address such as `https://my-website.netlify.app`. You don't need a custom domain, but your website's files must be part of that project's published output.

Two separate `netlify.app` project addresses do not count as the same site. Netlify [isolates these addresses for security](https://docs.netlify.com/resources/checklists/security-checklist/#sensible-limitations-and-defaults).

**Before proceeding:** If neither arrangement is possible, we recommend waiting or changing your hosting arrangement before installing Simple Comment. Authentication between unrelated sites is [under investigation](https://github.com/rendall/simple-comment/issues/388) and is not part of this recommended installation.

Decide which arrangement you will use. You do not need to configure it yet. The initial Netlify installation is the same either way; [step 4](#4-add-comments-to-your-website) explains how to connect your website.

## Setup

Follow these five steps for a new installation:

1. [Prepare your own copy of Simple Comment](#1-prepare-your-own-copy-of-simple-comment).
2. [Create your database](#2-create-your-database).
3. [Deploy your comment service on Netlify](#3-deploy-your-comment-service-on-netlify).
4. [Add comments to your website](#4-add-comments-to-your-website).
5. [Check your installation](#5-check-your-installation).

If you already have a Simple Comment database with accounts or comments, follow the [existing-installation upgrade instructions](#upgrading-an-existing-installation) instead of treating it as a new database.

### 1. Prepare your own copy of Simple Comment

Start with GitHub. Netlify will use your copy of the Simple Comment software to build and deploy your own comment service.

1. If you don't have an account, follow [GitHub's account creation guide](https://docs.github.com/en/account-and-profile/how-tos/account-management/creating-an-account-on-github).
2. Sign in, open the [Simple Comment repository](https://github.com/rendall/simple-comment), and [fork it](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo) to your own GitHub account. A fork is your own copy of the repository (the project's files and revision history). You can leave its name as `simple-comment`. You do not need to contribute anything back to the original project to install the software.

**Checkpoint:** You should be able to open your own repository on GitHub, at an address such as `https://github.com/YOUR-USERNAME/simple-comment`, and see files including `package.json` and `example.env`. Keep that repository address handy for Netlify.

Next, you will make a local copy of your fork (a _clone_) to prepare the database from your computer. The local clone is separate from the online fork.

#### Prepare your computer

You need three tools to make the local copy and run the database setup:

- [Git](https://git-scm.com/downloads/), which downloads and tracks the repository.
- [Node.js](https://nodejs.org/en/download/), which runs the setup program. Use the version recorded in [`.nvmrc`](../.nvmrc) in your fork, currently 22.22.0. Select that version in the download archive or use a Node version manager.
- [Yarn Classic (1.x)](https://classic.yarnpkg.com/en/docs/install), which installs the project's dependencies and runs its commands. Node includes the package manager npm, which you can use to install Yarn if needed.

Open a terminal (an application for running text commands) after installing Git and Node. Run each line below separately to check that the tools are available:

```sh
git --version
node --version
npm --version
```

If you do not have Yarn Classic, install it using:

```sh
npm install --global yarn@1
```

Run `yarn --version` and check that the version starts with `1.`. If a command isn't found, or the version is wrong, resolve that before continuing. The commands in this guide are intended for a macOS, Linux or Windows Subsystem for Linux (WSL) terminal. A native Windows installation has not been verified.

Now [clone your fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo#cloning-your-forked-repository). For example, copy the HTTPS repository address from the **Code** menu on your fork and run the following in a folder where you want to keep Simple Comment, replacing `YOUR-USERNAME` with your GitHub username. Run one line at a time, stopping if there is an error:

```sh
git clone https://github.com/YOUR-USERNAME/simple-comment.git
cd simple-comment
yarn install --frozen-lockfile --production=false
```

If you chose a different repository name, adjust the address and folder name. The last command downloads the libraries and tools Simple Comment needs. Run it in the main project folder, where `package.json`, `yarn.lock` and `example.env` are located.

**Checkpoint:** The clone and dependency installation should finish without errors. Keep the terminal in this folder for the next steps. You do not need to install or run MongoDB on your computer, because you will use Atlas. You also do not need to run the application locally for this installation.

#### Secrets

A stolen password could allow someone to take over your comment section. With the right database credentials, they could even read, alter or erase your data.

Passwords, private signing keys and API keys are examples of what we call **secrets**. They are the keys to your installation. Keep them out of your GitHub repository and anything else that is publicly accessible.

Simple Comment needs secrets to connect to your database, authenticate you as the owner, and keep track of valid login sessions. If you enable email notifications, it also needs a private key to send email through your chosen provider.

Simple Comment is open source: anyone can read its source code. But they should never be able to read your secrets. The code can be public because it contains instructions for using these secrets, not your actual secret values. Your running comment service receives those values separately, and the widget on your website does not need them.

We accomplish this using **environment variables**: named settings that the software reads when it is built or runs. For example, the source code refers to a setting named `DB_CONNECTION_STRING`, but you supply your own database connection string privately. Some settings, such as a database name or a web address, aren't secrets and can be public.

On your computer, you can supply these settings in a plain-text file. There are two filenames to be aware of:

- [`example.env`](../example.env) is the example file included with Simple Comment on GitHub. It shows what the settings look like. Never put your real secrets in this file or use its sample secrets for your installation.
- `.env` is your own local configuration file, containing your actual settings. You'll create it in the next step. Each line contains a setting name, an equals sign and its value. The project's [`.gitignore`](../.gitignore) tells Git to leave this file out of commits as long as it hasn't already been added to Git. This is a safeguard, not encryption.

Your private settings belong on your computer or in your hosting provider's environment-variable settings, not in the software you share on GitHub. Never commit a populated `.env` file, publish it on your website, or share its secrets in issue reports, screenshots or logs.

**What if a secret gets out?** Treat it as compromised. Revoke or replace the exposed password or key, update the affected configuration and redeploy as needed. Simply deleting it from GitHub is not enough: older versions or copies may still contain it. See [GitHub's guidance on exposed secrets](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

### 2. Create your database

Comments and user information need a place to be stored so they are still there when someone comes back to your website. That is the database. MongoDB Atlas hosts it for you.

You will create a hosted database deployment (called a cluster), a database user and credentials that allow Simple Comment to connect to it. Your Atlas account signs you into the management dashboard; the database credentials are different from your Atlas login and from the owner password you will choose for Simple Comment.

Use the [MongoDB Atlas setup guide](MONGODB_ATLAS.md) to create the account and cluster, and obtain the connection string. Select an appropriate plan and region, and make sure the database user has access only to the data and operations it needs. Review the network-access choices carefully: allowing connections from anywhere exposes the database to connection attempts from the internet, even though credentials are still required. Use strong, unique credentials and restrict access where your deployment permits.

**Checkpoint:** Before returning here, you should have:

- Your own Atlas project and cluster, with network access arranged for setup and your eventual hosted API.
- A MongoDB connection string copied from Atlas, with any credential placeholders filled in. It contains the database address and access credentials. Keep the entire string private.
- A name for the database that belongs to this installation, for example `simple-comment-db`.

Keep the database name consistent in all the following steps. If you already use Atlas for other applications, do not point Simple Comment at their database.

#### Database setup

Prepare your new database before deploying. The setup command creates indexes: structures that help MongoDB find comments and accounts efficiently and ensure that account IDs are unique. There is no need to enter database records by hand.

##### Enter your database settings

In the main project folder, create a plain-text file named `.env` (including the leading dot, with no `.txt` extension). You only need the following two settings for database setup:

```dotenv
DB_CONNECTION_STRING=YOUR_PRIVATE_MONGODB_CONNECTION_STRING
DATABASE_NAME=simple-comment-db
```

Replace `YOUR_PRIVATE_MONGODB_CONNECTION_STRING` by pasting the connection string you copied from the **Connect → Drivers** instructions in Atlas. You do not need to construct the address yourself. Fill in any remaining username or password placeholders as directed by Atlas, including [encoding special characters](https://www.mongodb.com/docs/atlas/troubleshoot-connection/#special-characters-in-connection-string-password) if necessary. Replace `simple-comment-db` with your chosen database name if you used a different one.

The setup command reads this local file. If either setting is already defined in your terminal's environment, that value takes precedence. Confirm that both point to the intended new database.

The database user used for setup needs permission to list collections and indexes, read records for validation, explain a query, and create indexes in the target database. If you have separate maintenance and runtime credentials, use the maintenance credentials only for setup.

Run these commands separately, stopping if the first fails:

```sh
yarn setup:database
yarn setup:database --check
```

The first command creates missing required indexes and verifies them. It is safe to repeat on a compatible database and reuses compatible indexes under their existing names. The second command checks the result without making changes.

**Checkpoint:** Look for the word `compatible` next to all three entries in the result of the check: `comments.parentId`, `comments.id` and `users.id`. Both commands must finish successfully before you deploy. In particular, do not make the account service public until the unique `users.id` index is verified.

If the check reports `missing`, `conflict` or `unknown`, stop here. If an index build is still in progress or its outcome is unknown, check again before retrying. If setup reports a conflict, review the named definition before applying again. Do not delete records or indexes to get past an error.

If the command cannot connect, check the selected cluster and database, connection string, password encoding, database permissions and Atlas network access. Successful local setup does not establish that Netlify can reach the same database.

### 3. Deploy your comment service on Netlify

You now have your software and a prepared database. Netlify will build your copy of Simple Comment and run your comment service. It will also publish a demonstration page where you can try your installation.

For this first deployment, everything runs together on Netlify. You do not need to change your existing website yet.

#### Create a project

Follow [Netlify's guide to deploying from a repository](https://docs.netlify.com/start/quickstarts/deploy-from-repository/). If you are new to Netlify, create an account first.

In the import process:

- Choose GitHub and authorize access to your own fork of Simple Comment. Select your fork, not the original repository.
- Select your fork's intended production branch (normally `master` for an unchanged fork).
- Use the build settings supplied in [`netlify.toml`](../netlify.toml): the publish directory is `dist` and the functions directory is `functions`. The repository supplies the build command, Node version and other build settings. Do not use manual drag-and-drop deployment, which does not establish this Git-connected build.
- Choose or note the project's Netlify hostname, for example `your-comment-project.netlify.app`. Replace this illustrative name with your actual project name throughout the guide.

Netlify may start a deployment during project creation, before you have supplied the settings below. Don't worry if this first build fails because a required setting is missing. You will configure the project and deploy again. Keep the project private while preparing it if Netlify offers that option; your database must be initialized and your settings complete before opening the service to visitors.

#### Prepare your settings

Earlier, you supplied environment variables to the database setup program on your computer using a `.env` file. Now you need to supply settings to Simple Comment on Netlify. Your local file does not configure Netlify automatically; the hosting provider needs its own copy of the appropriate settings.

Some settings are needed when Netlify builds the software, while others are needed when your comment service is running. For example, the widget needs to know the public address of your comment service, but only the service itself needs the database password.

Here is a template for your first deployment. You can paste it into Netlify's import form in the next step, or enter each setting individually.

```dotenv
DB_CONNECTION_STRING=YOUR_PRIVATE_MONGODB_CONNECTION_STRING
DATABASE_NAME=simple-comment-db
JWT_SECRET=YOUR_RANDOM_SIGNING_KEY
SIMPLE_COMMENT_MODERATOR_ID=site-owner
SIMPLE_COMMENT_MODERATOR_PASSWORD=YOUR_NEW_OWNER_PASSWORD
SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL=YOUR_EMAIL_ADDRESS
ALLOW_ORIGIN=https://your-comment-project.netlify.app
IS_CROSS_SITE=false
VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions
```

Fill in the template using the instructions below. Leave optional email-provider settings out for now.

- **Database:** Use the connection string from Atlas and the database name you used in step 2. If you created separate credentials for database setup, use the runtime connection string in Netlify instead.
- **Your owner account:** You can use `site-owner` as your username. Choose a different one if you prefer. It is not a secret, but your password is: generate a strong, unique password and store it somewhere safe, ideally in a password manager. Enter an email address you control, even if you don't plan to receive comment notifications.
- **Signing key:** The service needs its own private random key, called `JWT_SECRET`, to recognize valid login sessions. Generate one by running the following command in your terminal:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the value printed by the command into the `JWT_SECRET` setting. Keep it private and unchanged across routine deployments. Changing it invalidates existing login tokens, so users will need to sign in again.

- **Your Netlify address:** In `ALLOW_ORIGIN`, replace `https://your-comment-project.netlify.app` with your own Netlify project's HTTPS address, without a trailing slash. Leave the last two settings as shown. They let the demonstration page communicate with your comment service.

**Checkpoint:** Your configuration is ready! Check your prepared settings (or your private `.env` file, if you are using one) before moving on:

- Every `YOUR_...` placeholder has been replaced with a real value.
- The database name matches the database you prepared in step 2.
- `ALLOW_ORIGIN` contains your own Netlify address, and the last two settings match the template.
- Your password and signing key are set, and optional email-provider settings are left out.

Once these are in place, you have everything you need to configure your Netlify project.

#### Save your settings in Netlify

You can add the settings one by one in your Netlify project's environment-variable settings, or [import them all from .env-style text](https://docs.netlify.com/build/environment-variables/get-started/#import-variables-with-the-netlify-ui).

To import, open **Project configuration → Environment variables → Add a variable → Import from a .env file**. Paste the prepared settings, one `NAME=value` pair per line, into the form. You do not need to save a second local file containing your deployment secrets.

Check the values before confirming the import. If a password contains special characters that could be interpreted as part of the file format, you can enter that setting separately in Netlify's name and value fields instead.

Use these settings for your **Production** deployment (your live service). Avoid sharing production credentials with preview deployments. On the Free plan, use the default scope. If your plan lets you choose scopes, follow the [scope guidance in the configuration reference](#environment-contract-backendfunctions-runtime) and import settings in groups with matching scopes, or enter them individually.

Mark sensitive values as secrets where Netlify offers that option. Never put them in a variable whose name starts with `VITE_`, in `netlify.toml`, in your GitHub repository, or in your public website files.

**Checkpoint:** In Netlify, you should now see all the settings from the template, with your own values. Check that no placeholders remain, that the database is the one you prepared, and that your Netlify address is correct.

#### Deploy and check the result

Once your settings are ready, [trigger a new production deploy from your fork](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#retry-deploy-from-latest-branch-commit). Netlify uses the values available at deployment time. If you change them later, deploy again.

**Checkpoint:** In Netlify, you should see a successful published deploy and its HTTPS address. If the build fails, check the deploy log for the first reported error. A successful build does not yet mean your comment service is working. You can check that next.

If your Netlify project is private, sign in to Netlify to open its published page. You can leave the project private while you test your installation.

#### Try your own demonstration page

Your Netlify deployment comes with a demonstration page, just like the live demo you saw earlier. This is your own installation, connected to your own database. You can try it without making any changes to your website.

1. Open your Netlify project's published HTTPS address in your browser. Find the **Try Simple Comment** section.
2. Select **Login** in the comment section. Leave the comment field empty and enter your owner username (such as `site-owner`) and the password you set earlier. Select **Log in**.
3. You should see your owner profile. Write a short test comment, select **Add comment**, and reload the page. Your comment should still be there.

**Checkpoint:** If you can sign in and your test comment is saved, your new comment service is working! You are ready to try it on your website.

If any of these checks fail, stop here. Check your Netlify address in `ALLOW_ORIGIN`, confirm that the last two settings match the first-deployment template, and check that the correct database settings and owner credentials are in Netlify. See [Troubleshooting](#troubleshooting), including how to find the service's function logs. Redeploy after correcting settings and try again.

A working demonstration page confirms that the comment service can read and write data and that owner sign-in works there. Your own website may have additional browser or hosting restrictions, so you still need to test the widget on that website.

### 4. Add comments to your website

Your demonstration page is working. Now it's time to connect Simple Comment to your website. Start with one page rather than all of your pages at once.

Earlier, you [decided where your comment service would run](#decide-where-the-comment-service-will-run). This is where that decision makes a difference.

- If you control your own domain and will give the comment service its own subdomain, follow [4.1 — Use your own domain](#41-use-your-own-domain).
- If you will host your website and Simple Comment together in one Netlify project, follow [4.2 — Host both together on Netlify](#42-host-both-together-on-netlify).

Follow just one of these paths, then continue to [Apply your settings](#apply-your-settings).

#### 4.1 Use your own domain

Suppose your website is at `https://blog.example.com`. Give your Simple Comment service its own address, such as `https://comments.example.com`. Your website stays with its current host.

Follow [Netlify's custom domain setup instructions](https://docs.netlify.com/manage/domains/get-started-with-domains/) to add your chosen subdomain to your Simple Comment project. If you manage your DNS elsewhere, [add the DNS record Netlify specifies for that subdomain](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/#configure-a-subdomain). You do not need to change the DNS records for your existing website. Wait until Netlify has verified the subdomain and it is available over HTTPS.

Change these three environment variables in Netlify:

```dotenv
ALLOW_ORIGIN=https://blog.example.com,https://comments.example.com
IS_CROSS_SITE=true
VITE_SIMPLE_COMMENT_API_URL=https://comments.example.com/.netlify/functions
```

Replace the example addresses with your own website and comment service addresses.

These addresses belong to the same site but have different **origins** (an origin consists of the scheme, hostname and port). Simple Comment's `IS_CROSS_SITE` setting also enables requests between different origins on the same site, so set it to `true` for this arrangement.

If your site sends the full referring page address, a matching page pattern in `ALLOW_ORIGIN` may also be needed. See the [configuration reference](#environment-contract-backendfunctions-runtime).

#### 4.2 Host both together on Netlify

Publish your website from the same Netlify project that you set up in step 3. The website, widget files and comment API must all be available at the same HTTPS address. Do not create a second Netlify project for your website.

Use these settings in that project:

```dotenv
ALLOW_ORIGIN=https://your-comment-project.netlify.app,your-comment-project.netlify.app/**
IS_CROSS_SITE=false
VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions
```

Replace both occurrences of the example hostname with your actual hostname. The path pattern in `ALLOW_ORIGIN` lets new discussions be created on pages beneath that hostname when the browser sends the full page address.

The Simple Comment build publishes the contents of `src/static/` as part of the website. For a simple static website, you can start by adding the test HTML page shown below to that directory in your fork, for example as `src/static/articles/comment-test.html`. Avoid overwriting the demonstration page or Simple Comment's generated widget files. Do not commit any private files or secrets.

If your website uses a separate build process, you will need to combine its public output with Simple Comment's public files in the same Netlify deployment, while retaining the API functions. This is specific to your website's build and is not an automatic migration. Check that you can do this before choosing this arrangement.

#### Apply your settings

Use exact origins, including the scheme and any non-default port, for trusted cross-origin requests. Do not use a blanket wildcard (`*`) to resolve access errors.

The API URL must not end with a slash. It is included in the widget when Netlify builds it. This is why you need to deploy again before obtaining the widget files for your website.

If your Netlify project is private, consult [Netlify's project visibility guide](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/): your visitors must be able to reach the comment service without signing in to Netlify.

**Checkpoint:** Save the updated settings and trigger a new deploy. Confirm that your demonstration page still works. If you chose a subdomain, test the demonstration page at that new HTTPS address, not at the original Netlify address. Use the files from this new, successful deploy in the next step, not the files from your initial deployment.

#### Embed the widget

##### Get the widget files

The widget consists of a JavaScript module, a stylesheet and their supporting files. If you chose step 4.2, the files are already available on your combined Netlify deployment. Skip to [Make a test page](#make-a-test-page).

For a separate website, use the public widget files from the same version of your own deployment, not from the project's public demo. Netlify provides a [download-a-deploy option](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#download-a-deploy) for successful deploys. If you use it, extract the ZIP and check that all the files described below are present. If the archive is unavailable or incomplete, use the local build method.

To build the files locally, open your local project folder and make sure your checkout matches the version you deployed and that you have installed its dependencies. Add the public API URL from your updated Netlify settings to your local `.env` file:

```dotenv
VITE_SIMPLE_COMMENT_API_URL=https://comments.example.com/.netlify/functions
```

Replace the example with your actual API URL. Check that your terminal does not override this value. Then run:

```sh
yarn build:frontend
```

The generated frontend files are in the `dist/` folder. This step does not require the deployment's owner password or JWT secret on your computer.

From the same build, publish the generated `js/` and `css/` directories, any generated `assets/` directory, and any other supporting public assets they reference on your website. Preserve the relative directory structure. The entry module can import other generated modules, so copying only `simple-comment.js` is not sufficient. Do not copy backend packages, your source checkout, `.env`, or private moderation files. You do not need to replace your website's HTML pages with the demonstration pages.

**Checkpoint:** The JavaScript entry point, stylesheet and supporting files should be available on your website. Do not mix files from different builds.

##### Make a test page

Here is a complete example of a small HTML page. You can use it as a new test page, for example at `https://blog.example.com/articles/comment-test.html`, or adapt the three widget elements to an existing page. The example uses full URLs for the widget files you published on your website.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>My first discussion</title>
    <link rel="stylesheet" href="https://blog.example.com/css/simple-comment-style.css" />
  </head>
  <body>
    <h1>My first discussion</h1>
    <p>Let's try the new comment section.</p>
    <div id="simple-comment"></div>
    <script type="module" src="https://blog.example.com/js/simple-comment.js"></script>
  </body>
</html>
```

The stylesheet controls the appearance. The `div` is the place where the discussion appears. The script loads the widget as a JavaScript module. Replace both example URLs with the actual addresses of the files you published on your website, including any subfolder you used. If you chose step 4.2, use the address of your combined Netlify project and add your HTML page under `src/static/` as described above, then deploy again. These URLs are the addresses of the widget files, not the API address you configured in step 4.1 or 4.2. Loading modules directly from a different host also requires that host to allow such requests, so use the files from the installation steps above.

By default, the widget derives a discussion identifier from the current page URL and uses the page title. Different articles normally have separate discussions. Changing page addresses or using different URL variants can change which discussion appears, so use consistent page addresses.

**Checkpoint:** Open the test page over HTTPS. You should see a styled discussion area with the option to participate. If it is blank or cannot load a discussion, check that the files and any imported modules load, that the API URL and trusted origins are correct, and that your site's Content Security Policy permits the API connection. See [Troubleshooting](#troubleshooting).

### 5. Check your installation

You have already tested the comment service on its demonstration page. Now check that it works from your website, both as an ordinary reader and as the installation owner. This is especially important when the two sites have different addresses.

1. Open a new discussion page while signed out. The widget should load and let you participate. With the default settings, visitors can read discussions, post as guests or register for an account.
2. Enter a short test comment, select **Guest**, fill in a display name and an email address you control, and select **Add comment**. Post a reply, then reload the page. Both comments should still be there.
3. As that ordinary user, post a comment containing a harmless example link such as `https://example.com/`. With the default moderation behavior, it should be held for review rather than immediately published to other readers. Check from a separate signed-out browser session that the held text is not public.
4. Sign out, or open a separate browser session, and select **Login** in the widget. Leave the comment field empty, enter your owner username (such as `site-owner`) and the password you set earlier, then select **Log in**. Simple Comment sets up your owner account on the first sign-in; there is no need to sign up for it separately.
5. Confirm you can see your owner profile and review the held comment. Approve the comment using its action menu. Sign out and confirm that the approved comment is visible to an ordinary reader. A comment posted by the owner would not be a valid test of an automatic hold, because moderators bypass automatic holds.
6. Try a second, previously unused page on your website. It should have its own discussion. Make sure a reader can post and sign in there as well.

Repeat the basic read, post and sign-in checks in the browsers and privacy settings your visitors are likely to use. If you can read but cannot post, or a login does not persist, check that the website and API belong to the same site and that your origin settings are correct. See [Troubleshooting](#troubleshooting) if any check fails. Do not ask readers to disable their privacy protections.

If these checks pass for your intended hosting arrangement, you have a working installation. You can now add the same widget elements to the other pages of your site.

### Look after your comment section

By default, visitors can participate and new discussions are created when permitted pages are visited. The [participation policy](POLICY.md) describes these settings. The owner can review comments held because of links, hide comments and approve or remove them; read the [moderation guide](MODERATION.md) before inviting your community to participate. Custom filtering terms are optional.

Keep your owner password private. To change it, update `SIMPLE_COMMENT_MODERATOR_PASSWORD` in Netlify and deploy again. New owner sign-ins use the new password; already issued sessions are not revoked by that password change alone. Changing the separate JWT signing key invalidates previously signed login tokens.

You can also customize the appearance or enable email notifications after your installation works. Neither is needed to start a discussion. Keep a recoverable backup of your data, review changes before updating your fork, and consult the [existing-installation instructions](#existing-installations) before upgrading.

## Optional next steps

### Customize the appearance

The supplied stylesheet is a starting point. Add your own CSS after it to customize the widget to match your website. Most of the supplied styles are scoped to the `.simple-comment` class.

The source of the default stylesheet is [`src/scss/simple-comment-style.scss`](../src/scss/simple-comment-style.scss). If you prefer to customize that source instead of overriding its CSS, rebuild the frontend and publish the resulting stylesheet.

For more detail, see the [styling guide](STYLING.md).

### Email notifications

Simple Comment can email your moderators when someone posts a comment or reply or changes its text. Notifications are **off until you configure an email provider**.

We recommend Resend for getting started, and SendGrid is also supported. Existing SendGrid installations can keep their provider, API key, and verified sender, including its display name.

See the [notification guide](NOTIFICATIONS.md) for setup instructions, switching providers, turning notifications off, and troubleshooting.

## Configuration reference

### Environment Contract (Backend/Functions Runtime)

Required variables:

- `DB_CONNECTION_STRING`
- `DATABASE_NAME`
- `JWT_SECRET`
- `ALLOW_ORIGIN`
- `SIMPLE_COMMENT_MODERATOR_ID`
- `SIMPLE_COMMENT_MODERATOR_PASSWORD`
- `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`

The owner username (`SIMPLE_COMMENT_MODERATOR_ID`) is required, but you can use the suggested value `site-owner`. If you choose another name, use 5–36 lowercase English letters, digits, hyphens or underscores, not an email address. Netlify's build checks this value. Keep your owner username consistent after the first sign-in.

Netlify's environment-variable scopes determine where a setting is available. **Builds** means when Netlify prepares the application; **Functions** means when the comment service is running. On plans with a scope selector, use Functions for the required backend variables listed above and `IS_CROSS_SITE`, both Builds and Functions for `SIMPLE_COMMENT_MODERATOR_ID` (the build validates it), and Builds for `VITE_SIMPLE_COMMENT_API_URL`. When email notifications are enabled, give their settings and recipient address access to both Builds and Functions. On plans without scope selection, use the default availability. See [Netlify's environment variable guidance](https://docs.netlify.com/build/environment-variables/overview/).

The older API URL setting `SIMPLE_COMMENT_API_URL` is supported for existing installations; `VITE_SIMPLE_COMMENT_API_URL` takes precedence when both are set.

`ALLOW_ORIGIN` also controls which referring pages are allowed to create new discussions. When a browser sends a full page address, a hostname-and-path pattern such as `blog.example.com/**` can match pages beneath that host; add it alongside the exact origin, separated by a comma. These patterns do not grant permission for cross-origin cookie-authenticated writes. The browser's [referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) determines which address, if any, is sent. A missing referrer can prevent automatic creation of new discussions.

`SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` remains required when notifications are disabled. For notification delivery, the service splits comma-separated addresses, trims surrounding whitespace, and ignores empty entries. At least one recipient must remain when notifications are enabled. Recipients come from this configuration; they are not discovered from users with administrator privileges.

Optional variables:

- `IS_CROSS_SITE` (parsed as `true` only when the value is exactly `"true"`; all other values are treated as `false`)
- `RESEND_API_KEY` and `RESEND_FROM` for Resend notifications
- `SENDGRID_API_KEY` and `SENDGRID_VERIFIED_SENDER` for SendGrid notifications

Writes authenticated by a session cookie must come from the API's origin or, with `IS_CROSS_SITE=true`, an origin explicitly listed in `ALLOW_ORIGIN`. Use full origins with scheme, host, and any non-default port for trusted embeds. Wildcards and referer patterns grant no write access. A cookie-authenticated write without trusted origin evidence returns `403`. Bearer-only clients continue to use the existing token authorization.

Configure only one email provider. Leave all provider settings unset to keep notifications off. An incomplete configuration, empty values, or settings for both providers produce an error. See the [notification guide](NOTIFICATIONS.md) for examples and configuration rules.

## Existing installations

The following procedures are for installations that already have a database and data. Skip them for a fresh installation.

### Upgrading an existing installation

Verify the target and confirm backup and restore readiness. Use the command from the release checkout. Check the existing indexes, rehearse on a copy, and choose a change window based on build cost and available resources. For a selective rollout of the comment parent index, run these steps in order. Review the first result before applying and run the final check to confirm the new state. [Staging and rollout procedure](plans/database-index-setup.md#staging-and-rollout)

```sh
yarn setup:database --check --only=comments.parentId
yarn setup:database --only=comments.parentId
yarn setup:database --check --only=comments.parentId
```

After the parent index is in place, use the same sequence for the comment and topic ID index. [Comment ID rollout procedure](plans/comment-id-index.md#staging-and-rollout)

```sh
yarn setup:database --check --only=comments.id
yarn setup:database --only=comments.id
yarn setup:database --check --only=comments.id
```

Before a new ID index is built, the command checks for missing or non-string IDs, including arrays, and duplicate IDs under the collection's default collation. If it reports an ID conflict, keep the existing indexes and records in place and review the data on a staging copy before retrying.

For a comment index rollback, use Atlas or your MongoDB administrative tool to remove only the index whose creation you can attribute to this rollout. Preserve reused indexes. A compatible definition reported after a concurrent or interrupted build does not establish who created it. Record any rolled-back index in your rollout notes. Use `--check` for inspection and targeted `--only=collection.field` applies for other requirements until the index is approved again. An unscoped apply would recreate it.

### Upgrading the user ID index

Before the approved maintenance window, confirm the target and backup, rehearse on a copy, and inspect with `yarn setup:database --check --only=users.id`. A missing index gives a nonzero result and can be built if the target has no conflict. Setup validates the stored IDs of active accounts and deleted-account reservations even when it finds a compatible unique index. Resolve reported conflicts through a separate reviewed procedure that preserves account and reservation data during setup. [Account index rollout procedure](plans/unique-user-id-index.md#account-write-gate-and-rollback)

Use the deployment's controls to suspend the account endpoint, including its direct routes, and drain work already in flight. Cover ordinary and guest registration, account updates, deletion into a reservation, and authenticated owner GETs that can create the owner or initialize a missing privilege. Pause other writers that target the accounts collection too. If the account endpoint cannot be isolated, use a short API maintenance window.

```sh
yarn setup:database --only=users.id
yarn setup:database --check --only=users.id
```

Keep account writes paused while setup reports a conflict or an unverified index. Review the report and run check again before retrying. After verification, deploy or confirm the compatible application release and pass a controlled account smoke check before reopening public account writes.

Retain the unique `users.id` index during ordinary application rollback. Keep account writes paused if the restored release cannot handle a duplicate-key conflict correctly. Resume after restoring a compatible release or completing an approved recovery.

## Troubleshooting

If you cannot load comments or sign in, check the browser's developer console for errors. In Netlify, you can also check your deployment log and [function logs](https://docs.netlify.com/build/functions/logs/). Do not include passwords, connection strings or private user information when sharing error details.

- A **Content Security Policy** error may mean your website does not allow connections to the comment service. If you manage that policy, allow your actual comment-service origin in its `connect-src` directive. See [MDN's explanation of connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/connect-src).
- A **CORS** error may mean the service has not been configured to accept requests from your website. Check the API URL and the exact origin of your website in `ALLOW_ORIGIN` in Netlify. Redeploy after changing the settings. Editing only your local `.env` file will not change the hosted service.
- If an existing discussion works but a new page cannot start its own discussion, check the referrer and page-pattern requirements in the [configuration reference](#environment-contract-backendfunctions-runtime). Do not use a blanket wildcard or disable browser protections to make it work.
- If the discussion loads but signing in does not persist, check that the widget uses your configured API address, not the old Netlify address from your first deployment. Verify that the website and API belong to the same site, that you have set the correct `IS_CROSS_SITE` and exact `ALLOW_ORIGIN` values, and that you redeployed and published the updated widget. See [step 4](#4-add-comments-to-your-website).
