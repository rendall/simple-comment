# Run Simple Comment locally

Use this guide to run a working copy of Simple Comment on your own computer, for experimentation or development.

For a public website, choose the [guided Netlify installation](INSTALLATION.md) or [independent production hosting](INSTALLATION_SELF_HOSTED.md). You do not need a local installation to deploy Simple Comment on Netlify.

## 1. Get the software

Install [Git](https://git-scm.com/downloads/), [Node.js](https://nodejs.org/en/download/) and Yarn Classic. The commands below assume a macOS, Linux or Windows Subsystem for Linux (WSL) terminal. Native Windows has not been verified.

If you want to keep your own changes, [fork Simple Comment](https://github.com/rendall/simple-comment) on GitHub and clone your fork. Otherwise, you can clone the original repository directly:

```sh
git clone https://github.com/rendall/simple-comment.git
cd simple-comment
```

Use the exact Node.js version specified in [`.nvmrc`](../.nvmrc). If you use [nvm](https://github.com/nvm-sh/nvm), run:

```sh
nvm install
nvm use
```

Install Yarn Classic 1.22.22 and the project dependencies:

```sh
npm install --global yarn@1.22.22
yarn install --frozen-lockfile --production=false
```

Run the remaining commands from this project directory.

## 2. Start a local database

Install [MongoDB Community Edition](https://www.mongodb.com/docs/manual/administration/install-community/) and start it using the instructions for your operating system.

For example, on a Linux system where MongoDB is installed as a systemd service:

```sh
sudo systemctl start mongod
```

The example below assumes MongoDB is listening on localhost at its usual port, 27017. Keep an unauthenticated local database bound to the loopback interface; do not expose it to other computers or the internet.

You can also use a separate hosted MongoDB database for local experimentation, but do not use your live comment service's database or credentials.

## 3. Configure your local installation

Copy the supplied [`example.env`](../example.env) to a file named `.env` in the project directory (beside `package.json`):

```sh
cp example.env .env
```

Open `.env` in a text editor. Its active settings are:

```dotenv
DB_CONNECTION_STRING=mongodb://localhost:27017/
DATABASE_NAME=simple-comment-local
JWT_SECRET=YOUR_GENERATED_SIGNING_KEY
SIMPLE_COMMENT_MODERATOR_ID=site-owner
SIMPLE_COMMENT_MODERATOR_PASSWORD=YOUR_NEW_OWNER_PASSWORD
SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL=owner@example.com
ALLOW_ORIGIN=http://localhost:5000
SIMPLE_COMMENT_API_URL=/.netlify/functions
PARTITIONED_COOKIES=false
```

Generate your private signing key by running this command in your terminal:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the output and paste it into `.env` as the value of `JWT_SECRET`, replacing `YOUR_GENERATED_SIGNING_KEY`. Replace the owner password placeholder with your own strong password and enter your chosen contact email address. If your MongoDB server requires authentication, use its actual private connection string.

Keep the relative API address and same-site session mode for this local setup. The frontend and API are available together through the local development proxy.

Keep `.env` private and out of Git. Never run the service with the unchanged signing-key or password placeholders, and never put your real secrets in `example.env`. Leave email notifications unconfigured for now. Settings already defined in your terminal may override those in the file; make sure they point to your local installation.

See the [configuration reference](CONFIGURATION.md) for other settings and dotenv syntax.

## 4. Prepare the database

Run these commands in order:

```sh
yarn setup:database
yarn setup:database --check
```

The first command prepares the required database indexes. The second verifies them without making changes.

All four requirements (`comments.parentId`, `comments.id`, `comments.isApproved` and `users.id`) should report `compatible`. If either command fails, resolve the reported problem before starting Simple Comment. Do not delete records or indexes to get past an error.

## 5. Run Simple Comment

Check the local environment and build the application:

```sh
yarn test:environment
yarn run build
```

Once both commands have completed successfully, start Simple Comment:

```sh
yarn run start
```

This starts the frontend and backend servers. The frontend is often ready before the backend. Wait until both servers are running and ready, even if the frontend address has already appeared in the terminal.

Keep the terminal open and open [http://localhost:5000/](http://localhost:5000/) in your browser. You should see your local Simple Comment page.

Select **Sign in** and enter the owner username and password from your `.env` file. Open **Test your installation**, post “Hello, world!” and reload the page to see your comment again. This discussion follows the usual access and notification settings. Use a message that is safe to share.

To stop Simple Comment, press Ctrl+C in the terminal. Your database and its comments remain on disk.

This local server is intended for experimentation and development, not as a public hosting service. The default development tooling can listen on network interfaces other than loopback; use it on a trusted network and do not expose its ports publicly.

## Further development

For live-reloading development, tests, frontend customization and the contributor workflow, see [Development](DEVELOPMENT.md).

For help with connection or configuration problems, see [Troubleshooting](TROUBLESHOOTING.md).
