# Manual installation and database preparation

This guide is a working draft for developers and operators who prefer to prepare their own settings or run the database setup command manually. For the recommended browser-based installation, use the [installation guide](INSTALLATION.md). For local development, see [Development](DEVELOPMENT.md).

The instructions below preserve the existing local database preparation procedure while the installation documentation is being reorganized. They are not additional steps required by the Installation Assistant.

## Prepare a local checkout

Fork the [Simple Comment repository](https://github.com/rendall/simple-comment) to your own GitHub account.

### Prepare your computer

You need three tools to make the local copy and run the database setup:

- [Git](https://git-scm.com/downloads/), which downloads and tracks the repository.
- [Node.js 24](https://nodejs.org/en/download/), which runs the setup program. Use the exact release recorded in [`.nvmrc`](../.nvmrc) in your fork. Select that release in the download archive or use a Node version manager.
- [Yarn Classic 1.22.22](https://classic.yarnpkg.com/en/docs/install), which installs the project's dependencies and runs its commands. Node includes npm, which can install Yarn.

Open a terminal (an application for running text commands) after installing Git and Node. Run each line below separately to check that the tools are available:

```sh
git --version
node --version
npm --version
```

If you do not have Yarn Classic, install it using:

```sh
npm install --global yarn@1.22.22
```

Run `yarn --version` and check that it reports `1.22.22`. Compare `node --version` with `.nvmrc`. The commands in this guide are intended for a macOS, Linux or Windows Subsystem for Linux (WSL) terminal. A native Windows installation has not been verified.

Now [clone your fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo#cloning-your-forked-repository). For example, copy the HTTPS repository address from the **Code** menu on your fork and run the following in a folder where you want to keep Simple Comment, replacing `YOUR-USERNAME` with your GitHub username. Run one line at a time, stopping if there is an error:

```sh
git clone https://github.com/YOUR-USERNAME/simple-comment.git
cd simple-comment
yarn install --frozen-lockfile --production=false
```

If you chose a different repository name, adjust the address and folder name. The last command downloads the libraries and tools Simple Comment needs. Run it in the main project folder, where `package.json`, `yarn.lock` and `example.env` are located.

**Checkpoint:** The clone and dependency installation should finish without errors. Keep the terminal in this folder for the next steps. You do not need to install or run MongoDB on your computer, because you will use Atlas. You also do not need to run the application locally for this installation.

## Protect your settings

Keep real secrets out of Git. Use a private local `.env` file, not the tracked `example.env` template. For details on the settings, signing-key generation and safe credential handling, see [Configuration](CONFIGURATION.md) and [Installation security](INSTALLATION_SECURITY.md).

## Prepare the database manually

Obtain your Atlas database name and private connection string using the [MongoDB Atlas setup guide](MONGODB_ATLAS.md). Use a database dedicated to this installation.

Prepare your new database before deploying. The setup command creates indexes: structures that help MongoDB find comments and accounts efficiently and ensure that account IDs are unique. There is no need to enter database records by hand.

### Enter your database settings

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

## Configure and deploy the service

Use the repository's normal deployment settings and the [configuration reference](CONFIGURATION.md) to prepare the required environment variables for your hosting arrangement. For the recommended Netlify deployment, use the [installation guide](INSTALLATION.md), or enter the settings manually in the Netlify environment-variable interface. Keep credentials private and deploy again after changing settings.

If your site uses an absolute API address, build the widget with that address before embedding it. The [installation guide](INSTALLATION.md#4-connect) describes the standard remote embed. For developers who need to distribute the widget files themselves, the following procedure preserves the matching assets.

### Build and distribute widget files manually

The widget consists of a JavaScript module, a stylesheet and their supporting files. If the widget is already available on your server site, you can instead use the standard remote embed.

For a separate website, use the public widget files from the same version of your own deployment, not from the project's public demo. Netlify provides a [download-a-deploy option](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#download-a-deploy) for successful deploys. If you use it, extract the ZIP and check that all the files described below are present. If the archive is unavailable or incomplete, use the local build method.

To build the files locally, open your local project folder and make sure your checkout matches the version you deployed and that you have installed its dependencies. Add the public API URL from your server configuration to your local `.env` file:

```dotenv
SIMPLE_COMMENT_API_URL=https://comments.example.com/.netlify/functions
```

Replace the example with your actual API URL. Check that your terminal does not override this value. Then run:

```sh
yarn build:frontend
```

The generated frontend files are in the `dist/` folder. This step does not require the deployment's owner password or JWT secret on your computer.

From the same build, publish the generated `js/` and `css/` directories, any generated `assets/` directory, and any other supporting public assets they reference on your website. Preserve the relative directory structure. To use the default fonts, publish the generated `font/` directory at your website's root. The entry module can import other generated modules, so copying only `simple-comment.js` is not sufficient. Do not copy backend packages, your source checkout, `.env`, or private moderation files. You do not need to replace your website's HTML pages with the demonstration pages.

**Checkpoint:** The JavaScript entry point, stylesheet and supporting files should be available on your website. Do not mix files from different builds.

See [Development](DEVELOPMENT.md) for custom builds and [Maintenance](MAINTENANCE.md) for operating or upgrading an installation with existing data.
