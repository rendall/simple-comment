# Install Simple Comment

Add a comment section to your own website, with comments and user accounts stored in a database you control. You can try the [live demo](https://simple-comment.netlify.app/) before installing anything. Your own installation will be independent of that demo.

![An illustrated Simple Comment discussion with nested replies](images/discussion.svg)

This guide walks you through setting up your own comment service, adding it to one page of your website, and checking that it works. You do not need to move your website to a new host, provided your existing host supports the integration described below.

## How the parts fit together

Simple Comment brings several services together. In the recommended installation, you create or use your own accounts with these providers, then configure the services to work together.

| Service                                                            | What you use it for                                                               |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| [GitHub](https://github.com/)                                      | Keep your own copy of the Simple Comment software.                                |
| [Netlify](https://www.netlify.com/)                                | Build that copy, publish the widget files, and run the comment service (the API). |
| [MongoDB Atlas](https://www.mongodb.com/atlas)                     | Store your visitors' comments and accounts in your own hosted database.           |
| [Resend](https://resend.com/) or [SendGrid](https://sendgrid.com/) | Optional: send you email when comments are posted or edited. Choose at most one.  |
| Your website                                                       | Display the comments on the pages you choose.                                     |

GitHub, Netlify and Atlas are needed for the installation described here. You can leave email notifications off. If you already have accounts with these providers, you can reuse them, with a separate project or database for this installation.

```mermaid
flowchart TD
    Code["GitHub"] -->|Source code| Service["Netlify"]
    Widget["Your website"] <-->|Comments| Service
    Service <-->|Data| Database["MongoDB Atlas"]
    Service -.->|Alerts| Email["Optional email"]
```

GitHub is involved when you deploy a new version. When someone opens a page on your website, the comment section asks your Simple Comment service on Netlify to retrieve the comments from your database. When someone posts a comment, the service saves it in the database and sends a response back to the page.

This communication takes place through what is called an **API** (application programming interface). Think of it as the way your website's comment section asks the service to do things on its behalf. The service handles access to the database, so the widget never needs your database password.

You don't need to know how to program an API to install Simple Comment. If you're interested in the technical details, see the [API reference](API.md).

The steps below include links to the providers' own instructions. We explain what to choose for Simple Comment and what you should have when you return. If a link or instruction becomes confusing or outdated, please [report it](https://github.com/rendall/simple-comment/issues/new), without including passwords or other private information.

## Before you install

You don't need to write an application from scratch. You do need to be comfortable following terminal commands, managing accounts with online services, editing a small HTML file and uploading files to your website.

Make sure you have:

- Access to a computer where you can install Git, Node.js and Yarn (we explain these tools below).
- An existing website served over HTTPS. You must be able to add HTML containing a JavaScript module and stylesheet, publish the accompanying files, and allow connections to your comment service. Some website builders restrict these features.
- The ability to create or use the GitHub, Netlify and Atlas accounts above. You do not need to have created them yet. Use a strong, distinct password or another secure sign-in method for each service, and enable two-factor authentication where available.

**Costs.** Simple Comment is free, open-source software. Small installations may fit within the providers' free plans. Check the [Netlify plan allowances](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [Atlas Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) before starting. Hosting credits can run out and [projects can be paused](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/); an unused Atlas Free cluster can also [pause](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/). Storage, traffic, backups and optional email may have costs or limits. There is no guaranteed number of comments or visitors that can be served for free.

**Your responsibilities.** You control the service accounts, the comments and account data, and who can participate. You are responsible for moderation, keeping credentials private, choosing where data is hosted, monitoring usage, backups and software updates. The providers still operate the infrastructure that processes your data. If you want a service that someone else runs and maintains for you, see the [alternatives survey](ALTERNATIVES.md).

There are three main milestones: prepare your software and database, deploy the comment service, then add a widget to a test page and check it. You can work through the stages separately. A database or a successful build alone is not a finished installation.

### Decide where the comment service will run

You can set up Simple Comment in a separate Netlify project just for your comments, while keeping your website exactly where it is. This is the most straightforward arrangement if you don't control how your existing website is hosted.

If your website is already hosted on Netlify, or you have more control over your web hosting, consider running the comment service alongside your website instead. There is a reason to do this: browsers can restrict the cookies that keep visitors signed in when the comment service runs on a different site.

For example, suppose your blog is at `https://blog.example.com`. There are three possible arrangements:

- **Separate sites:** Your blog stays where it is, and the comment service runs at your own Netlify address, such as `https://your-comment-project.netlify.app`. Some browsers may prevent sign-in or posting because the service's cookies are third-party cookies.
- **Two addresses on your own domain:** Your blog stays at `https://blog.example.com`, and the comment service runs at `https://comments.example.com`. This requires control of your domain and some additional hosting configuration, but the two addresses belong to the same site.
- **One address:** Both the blog and the comment service are served from `https://blog.example.com`. This is preferred for sign-in reliability, where your hosting supports it. You need to make the comment API available under the blog's address.

The last arrangement is called **same-origin**. An origin consists of the scheme (such as HTTPS), hostname and port. The first two arrangements have different origins and require cross-origin configuration, even if both addresses belong to the same site. Having two separate projects on Netlify does not by itself make them same-origin.

Netlify will publish the comment service and a demonstration page together. To use the one-address arrangement on your own website, your website must actually serve the API or forward requests to it. How to arrange this depends on your host.

Whichever arrangement you choose, test sign-in and posting on one page of your website before adding comments throughout the site. A visible comment section is not proof that authentication works. See [third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies) for background. Do not require visitors to disable their privacy protections.

## Setup

Follow these steps for a new installation. If you already have a Simple Comment database with accounts or comments, use the [existing-installation upgrade instructions](#upgrading-an-existing-installation) instead of treating it as a new database.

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

Open a terminal (an application for running text commands) after installing Git and Node. Check that they are available:

```sh
git --version
node --version
npm --version
```

If you do not have Yarn Classic, install it using:

```sh
npm install --global yarn@1
```

Check that `yarn --version` reports a version starting with `1.`. Resolve any missing-command or version problems before continuing. These commands are intended for a Unix-like terminal such as macOS, Linux or Windows Subsystem for Linux (WSL). The project does not establish a native Windows installation path here.

Now [clone your fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo#cloning-your-forked-repository). For example, copy the HTTPS repository address from the **Code** menu on your fork and run the following in a folder where you want to keep Simple Comment, replacing `YOUR-USERNAME` with your GitHub username:

```sh
git clone https://github.com/YOUR-USERNAME/simple-comment.git
cd simple-comment
yarn install --frozen-lockfile
```

If you chose a different repository name, adjust the address and folder name. The last command downloads the dependencies specified by the project. Run it in the main project folder, where `package.json`, `yarn.lock` and `example.env` are located.

**Checkpoint:** The clone and dependency installation should finish without errors. Keep the terminal in this folder for the next steps. You do not need to install or run MongoDB on your computer, because you will use Atlas. You also do not need to run the application locally for this installation.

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

In the main project folder, create a plain-text file named `.env` (including the leading dot, with no `.txt` extension). Add these lines:

```dotenv
DB_CONNECTION_STRING=YOUR_PRIVATE_MONGODB_CONNECTION_STRING
DATABASE_NAME=simple-comment-db
```

Replace `YOUR_PRIVATE_MONGODB_CONNECTION_STRING` by pasting the connection string you copied from the **Connect → Drivers** instructions in Atlas. You do not need to construct the address yourself. Fill in any remaining username or password placeholders as directed by Atlas, including [encoding special characters](https://www.mongodb.com/docs/atlas/troubleshoot-connection/#special-characters-in-connection-string-password) if necessary. Replace `simple-comment-db` with your chosen database name if you used a different one.

Each line assigns a setting a value. The setup command reads this local file; it does not configure Netlify. If either setting is already defined in your terminal's environment, that value takes precedence. Confirm that both point to the intended new database.

Keep `.env` private. Git normally ignores it, but never commit it, upload it to your website, or include it in an issue report. These two settings are sufficient for database setup.

The database user used for setup needs permission to list collections and indexes, read records for validation, explain a query, and create indexes in the target database. If you have separate maintenance and runtime credentials, use the maintenance credentials only for setup.

Run these commands separately, stopping if the first fails:

```sh
yarn setup:database
yarn setup:database --check
```

The first command creates missing required indexes and verifies them. It is safe to repeat on a compatible database and reuses compatible indexes under their existing names. The second command checks the result without making changes.

**Checkpoint:** Both commands must succeed, with all three required indexes verified: `comments.parentId`, `comments.id` and the unique `users.id` index. A check that reports missing, incompatible or unverified indexes exits with a nonzero status (an unsuccessful result). Do not enable public account writes until setup verifies the unique account index. If a build is still in progress or its outcome is unknown, check again before retrying. If setup reports a conflict, review the named definition before applying again; do not delete records or indexes to get past an error.

If the command cannot connect, check the selected cluster and database, connection string, password encoding, database permissions and Atlas network access. Successful local setup does not establish that Netlify can reach the same database.

### 3. Deploy your comment service on Netlify

You now have your software and a prepared database. Netlify will build your copy of Simple Comment, publish the widget files and run the API that connects the widget to Atlas. You do not need to operate a traditional application server.

#### Create a project

Follow [Netlify's guide to deploying from a repository](https://docs.netlify.com/start/quickstarts/deploy-from-repository/). If you are new to Netlify, create an account first.

In the import process:

- Choose GitHub and authorize access to your own fork of Simple Comment. Select your fork, not the original repository.
- Select your fork's intended production branch (normally `master` for an unchanged fork).
- Use the build settings supplied in [`netlify.toml`](../netlify.toml): the publish directory is `dist` and the functions directory is `functions`. The repository supplies the build command, Node version and other build settings. Do not use manual drag-and-drop deployment, which does not establish this Git-connected build.
- Choose or note the project's Netlify hostname, for example `your-comment-project.netlify.app`. Replace this illustrative name with your actual project name throughout the guide.

Netlify may start a deployment during project creation. If configuration is not complete, that is only a preliminary deploy; do not treat it as a working installation. Keep access restricted until setup and configuration are complete. If the project is initially private, leave it private while preparing it; arrange public access only when you are ready to test the widget. Database setup must already have succeeded before account endpoints become publicly accessible.

#### Enter your settings

In Netlify, [create environment variables for your project](https://docs.netlify.com/build/environment-variables/get-started/). Environment variables are named settings that the build or the running API reads. Values in the local `.env` file are not automatically sent to Netlify.

You can enter the settings one at a time, or save yourself some typing by importing several at once. In Netlify, open **Project configuration → Environment variables → Add a variable → Import from a .env file**. Paste your settings as `NAME=value` pairs, one per line. See [Netlify's instructions for importing a .env file](https://docs.netlify.com/build/environment-variables/get-started/#import-variables-with-the-netlify-ui).

Before importing, check that the settings are for your hosted installation, not just your local setup. In particular, use the runtime database credentials, not separate maintenance credentials or sample values from `example.env`. If your plan supports custom scopes, import settings in groups that need the same scopes, or enter them individually. Review the deploy contexts and any existing values before confirming the import.

Whether you import or enter settings individually, keep your secrets private. Never commit a populated `.env` file to Git, publish it on your website, or place credentials in `netlify.toml`.

For the first installation, leave optional email-provider settings unset. Enter the following:

| Name                                     | What to enter                                                                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB_CONNECTION_STRING`                   | Your private MongoDB connection string for the runtime database user. If you used separate maintenance credentials for setup, use the runtime credentials here. |
| `DATABASE_NAME`                          | The name you used when preparing the database, such as `simple-comment-db`.                                                                                     |
| `JWT_SECRET`                             | A new, private random signing key for login sessions. Generate it locally as explained below.                                                                   |
| `SIMPLE_COMMENT_MODERATOR_ID`            | The username you want to use as the installation owner, for example `site-owner`.                                                                               |
| `SIMPLE_COMMENT_MODERATOR_PASSWORD`      | A new, strong, unique password for your Simple Comment owner account.                                                                                           |
| `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` | Your contact email address, required even if email notifications are off.                                                                                       |
| `ALLOW_ORIGIN`                           | The trusted website origin and, when needed, the page patterns for creating discussions. See [Configure the frontend API URL](#configure-the-frontend-api-url). |
| `IS_CROSS_SITE`                          | `true` for direct requests from a different origin; `false` or unset for same-origin requests.                                                                  |
| `VITE_SIMPLE_COMMENT_API_URL`            | The public address of your comment API, configured as described in the next section.                                                                            |

Create the signing key using Node in your local terminal:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value privately into `JWT_SECRET`. The server uses this key to sign and verify login tokens; it is not your owner password and is never needed by the widget. Keep it unchanged across routine deployments. If you change it, previous login tokens become invalid and users must sign in again.

The owner username must contain 5–36 lowercase ASCII letters, numbers, hyphens or underscores; email addresses and reserved guest-shaped IDs such as `guest-ab123-abc12` are not valid. Choose it before first sign-in and keep it consistent.

On plans that offer custom environment-variable scopes, give the backend settings access to **Functions**, the public API URL access to **Builds**, and the owner ID access to both **Builds** and **Functions** (the build validates it). On plans without custom scopes, use the default availability. Avoid sharing production credentials and data with untrusted builds or unrelated deploy contexts. See [Netlify's environment variable overview](https://docs.netlify.com/build/environment-variables/overview/) and [Functions environment variables](https://docs.netlify.com/build/functions/environment-variables/).

Mark sensitive settings as secret where the provider offers that option, and never put them in a variable whose name starts with `VITE_` or in public frontend files. Read the [environment contract](#environment-contract-backendfunctions-runtime) for additional details.

#### Configure the frontend API URL

The widget needs to know where its API is. Choose the settings for the hosting arrangement you decided on earlier.

- **Same origin:** Set `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions` and leave `IS_CROSS_SITE` unset or set it to `false`. This requires the website to serve the API at that path.
- **Different origins:** Set `VITE_SIMPLE_COMMENT_API_URL` to the complete API address, such as `https://your-comment-project.netlify.app/.netlify/functions`, and set `IS_CROSS_SITE=true`. If you are using a custom subdomain such as `comments.example.com`, follow [Netlify's domain setup instructions](https://docs.netlify.com/manage/domains/get-started-with-domains/) and verify its HTTPS address before using it as the API hostname.

Do not include a trailing slash in the API URL. The widget adds endpoint paths such as `/topic`. This is public configuration, embedded in the frontend when it is built. The older setting `SIMPLE_COMMENT_API_URL` is also supported, but `VITE_SIMPLE_COMMENT_API_URL` takes precedence. If you change the API URL, you must rebuild the frontend and publish the resulting widget files again.

Set `ALLOW_ORIGIN` to the exact origin of your website, for example `https://blog.example.com` (include the scheme and any non-default port, but no page path or trailing slash). It is required even for a same-origin installation. This setting serves two purposes:

- It identifies trusted origins for cross-origin requests and cookie-authenticated writes. For these requests, use exact origins, not wildcards.
- It also determines which referring pages are allowed to create new discussions. When the browser sends a full page address as its referrer, an exact origin alone may not match the page's path. For example, an entry such as `blog.example.com/**` can match paths beneath that host; add it alongside the exact origin, separated by a comma, if needed. These patterns do not grant permission for cross-origin cookie-authenticated writes.

Do not use `*` to make the installation work. The browser's [referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) affects what address, if any, is sent to the API. A page that suppresses the referrer can fail to create a new discussion. Test a new nested page, not just an existing discussion.

#### Deploy and check the result

Once your settings are ready, [trigger a new production deploy from your fork](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#retry-deploy-from-latest-branch-commit). Netlify uses the values available at deployment time. If you change them later, deploy again.

**Checkpoint:** In Netlify, you should see a successful published deploy and its HTTPS address. If the build fails, check the deploy log for the first reported error. A successful build does not verify the database connection, login or posting. You will test those from your actual website.

If your project is private, consult [Netlify's project visibility guide](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/) when you are ready to test the widget: visitors must be able to reach the API without signing in to Netlify. If making the project public changes its hostname, update the API URL (and allowed origins if applicable) and deploy again before copying the widget. Confirm that your database setup succeeded first.

You may also open the demonstration page on your own deployment to inspect it. It may not be configured as an allowed origin when your real website is hosted elsewhere; do not broaden access merely to make the demonstration page work.

### 4. Add comments to your website

Now add Simple Comment to one page of your website, rather than all of your pages at once.

#### Embed the widget

##### Get the widget files

The widget consists of a JavaScript module, a stylesheet and their supporting files. If your website is served from the same Simple Comment deployment, these files are already available at the paths used below.

For a separate website, use the public widget files from the same version of your own deployment, not from the project's public demo. Netlify provides a [download-a-deploy option](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#download-a-deploy) for successful deploys. If you use it, extract the ZIP and check that all the files described below are present. If the archive is unavailable or incomplete, use the local build method.

To build the files locally, open your local project folder and make sure your checkout matches the version you deployed and that you have installed its dependencies. Add the same public API URL you set on Netlify to your local `.env` file:

```dotenv
VITE_SIMPLE_COMMENT_API_URL=https://your-comment-project.netlify.app/.netlify/functions
```

Replace the example with your actual API URL, or use `/.netlify/functions` for a same-origin installation. Check that your terminal does not override this value. Then run:

```sh
yarn build:frontend
```

The generated frontend files are in the `dist/` folder. This step does not require the deployment's owner password or JWT secret on your computer.

From the same build, publish the generated `js/` and `css/` directories, any generated `assets/` directory, and any other supporting public assets they reference on your website. Preserve the relative directory structure. The entry module can import other generated modules, so copying only `simple-comment.js` is not sufficient. Do not copy backend packages, your source checkout, `.env`, or private moderation files. You do not need to replace your website's HTML pages with the demonstration pages.

**Checkpoint:** The JavaScript entry point, stylesheet and supporting files should be available on your website. Do not mix files from different builds.

##### Make a test page

Here is a complete example of a small HTML page. You can use it as a new test page, for example at `https://blog.example.com/articles/comment-test.html`, or adapt the three widget elements to an existing page.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>My first discussion</title>
    <link rel="stylesheet" href="/css/simple-comment-style.css" />
  </head>
  <body>
    <h1>My first discussion</h1>
    <p>Let's try the new comment section.</p>
    <div id="simple-comment"></div>
    <script type="module" src="/js/simple-comment.js"></script>
  </body>
</html>
```

The stylesheet controls the appearance. The `div` is the place where the discussion appears. The script loads the widget as a JavaScript module. The paths beginning with `/` are relative to the root of your website. If you uploaded the files to a subfolder, change both paths accordingly.

By default, the widget derives a discussion identifier from the current page URL and uses the page title. Different articles normally have separate discussions. Changing page addresses or using different URL variants can change which discussion appears, so use consistent page addresses.

**Checkpoint:** Open the test page over HTTPS. You should see a styled discussion area with the option to participate. If it is blank or cannot load a discussion, check that the files and any imported modules load, that the API URL and trusted origins are correct, and that your site's Content Security Policy permits the API connection. See [Troubleshooting](#troubleshooting).

### 5. Check your installation

Before adding the widget to the rest of your website, try it as both an ordinary reader and as the installation owner. These checks exercise the running API and database, not just the published files.

1. Open a new discussion page while signed out. The widget should load and let you participate. With the default settings, visitors can read discussions, post as guests or register for an account.
2. As a guest or ordinary registered user, post a short, harmless text comment and a reply. Reload the page. Both should still be there.
3. As that ordinary user, post a comment containing a harmless example link such as `https://example.com/`. With the default moderation behavior, it should be held for review rather than immediately published to other readers. Check from a separate signed-out browser session that the held text is not public.
4. Sign out, or open a separate browser session, and select **Login** in the widget. Enter the user handle and password you set in `SIMPLE_COMMENT_MODERATOR_ID` and `SIMPLE_COMMENT_MODERATOR_PASSWORD`. Do not register a new account for the configured owner. The widget initializes the owner account when it loads the owner profile after first sign-in, if that account does not yet exist.
5. In the discussion, confirm you can review the held comment and approve it using its action menu. Sign out and confirm that the approved comment is visible to an ordinary reader. A comment posted by the owner would not be a valid test of an automatic hold, because moderators bypass automatic holds.
6. Try a second, previously unused page on your website. It should have its own discussion. Make sure a reader can post and sign in there as well.

Repeat the basic read, post and sign-in checks in the browsers and privacy settings your visitors are likely to use. This matters particularly if your API runs on a different site. If you can read but cannot post, or a login does not persist, check your origin configuration and browser cookie restrictions; do not ask readers to disable their privacy protections. See [Troubleshooting](#troubleshooting) if any check fails.

If these checks pass for your intended hosting arrangement, you have a working installation. You can now add the same widget elements to the other pages of your site.

### Look after your comment section

By default, visitors can participate and new discussions are created when permitted pages are visited. The [participation policy](POLICY.md) describes these settings. The owner can review comments held because of links, hide comments and approve or remove them; read the [moderation guide](MODERATION.md) before inviting your community to participate. Custom filtering terms are optional.

Keep your owner password private. To change it, update `SIMPLE_COMMENT_MODERATOR_PASSWORD` in Netlify and deploy again. New owner sign-ins use the new password; already issued sessions are not revoked by that password change alone. Changing the separate JWT signing key invalidates previously signed login tokens.

You can also customize the appearance or enable email notifications after your installation works. Neither is needed to start a discussion. Keep a recoverable backup of your data, review changes before updating your fork, and consult the [existing-installation instructions](#existing-installations) before upgrading.

### Customize the appearance

The supplied stylesheet is a starting point. Add your own CSS after it to customize the widget to match your website. Most of the supplied styles are scoped to the `.simple-comment` class.

The source of the default stylesheet is [`src/scss/simple-comment-style.scss`](../src/scss/simple-comment-style.scss). If you prefer to customize that source instead of overriding its CSS, rebuild the frontend and publish the resulting stylesheet.

For more detail, see the [styling guide](STYLING.md).

### Environment Contract (Backend/Functions Runtime)

Required variables:

- `DB_CONNECTION_STRING`
- `DATABASE_NAME`
- `JWT_SECRET`
- `ALLOW_ORIGIN`
- `SIMPLE_COMMENT_MODERATOR_ID`
- `SIMPLE_COMMENT_MODERATOR_PASSWORD`
- `SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL`

`SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL` remains required when notifications are disabled. For notification delivery, the service splits comma-separated addresses, trims surrounding whitespace, and ignores empty entries. At least one recipient must remain when notifications are enabled. Recipients come from this configuration; they are not discovered from users with administrator privileges.

Optional variables:

- `IS_CROSS_SITE` (parsed as `true` only when the value is exactly `"true"`; all other values are treated as `false`)
- `RESEND_API_KEY` and `RESEND_FROM` for Resend notifications
- `SENDGRID_API_KEY` and `SENDGRID_VERIFIED_SENDER` for SendGrid notifications

Writes authenticated by a session cookie must come from the API's origin or, with `IS_CROSS_SITE=true`, an origin explicitly listed in `ALLOW_ORIGIN`. Use full origins with scheme, host, and any non-default port for trusted embeds. Wildcards and referer patterns grant no write access. A cookie-authenticated write without trusted origin evidence returns `403`. Bearer-only clients continue to use the existing token authorization.

Configure only one email provider. Leave all provider settings unset to keep notifications off. An incomplete configuration, empty values, or settings for both providers produce an error. See the [notification guide](NOTIFICATIONS.md) for examples and configuration rules.

### Email notifications

Simple Comment can email your moderators when someone posts a comment or reply or changes its text. Notifications are **off until you configure an email provider**.

We recommend Resend for getting started, and SendGrid is also supported. Existing SendGrid installations can keep their provider, API key, and verified sender, including its display name.

See the [notification guide](NOTIFICATIONS.md) for setup instructions, switching providers, turning notifications off, and troubleshooting.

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

### Troubleshooting

- Error: `Refused to connect to 'api/auth' because it violates the following Content Security Policy directive: connect-src 'self'`
  - Add `https://<your-comment-app>.netlify.app` to your Content Security Policy header next to `connect-src` (q.v.
    <https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/connect-src>)
- Error:
  `Access to fetch at 'https://<your-comment-app>.netlify.app/.netlify/functions/' from origin '<your-website>' has been blocked by CORS policy...`
  - Add `<your-website>` to the `ALLOW_ORIGIN` key in `.env` and as a Netlify environmental variable
