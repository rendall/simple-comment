# Set up MongoDB Atlas

**Your goal:** Obtain a connection string that Simple Comment can use to connect to your database.

MongoDB Atlas is where your comments and user accounts will be stored. By the end of this guide, you will have a database name and a completed private connection string to configure Simple Comment.

If you are installing Simple Comment for the first time, this guide accompanies [step 3 — Database](INSTALLATION.md#3-database). Keep your Installation Assistant open in another browser tab. You can also use this guide to set up a database for an existing installation.

You can do everything here through the Atlas website. You do not need to install MongoDB or any command-line tools on your computer.

## Create an Atlas account

[Create a free MongoDB Atlas account](https://www.mongodb.com/cloud/atlas/register), or [sign in](https://account.mongodb.com/account/login) if you already have one.

Atlas offers a **Free** cluster (also called M0), which is suitable for getting started with Simple Comment. No payment card is required. See the [Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) for details.

## Create your project and cluster

Follow MongoDB's instructions for [deploying a free cluster using the Atlas website](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/#log-in-to-atlas). Select the **Atlas UI** tab if necessary, not the CLI or Administration API tabs.

As you follow their instructions, we suggest these names:

| Resource      | Suggested name           |
| ------------- | ------------------------ |
| Project       | `Simple Comment`         |
| Cluster       | `simple-comment-cluster` |
| Database      | `simple-comment-db`      |
| Database user | `simple-comment-app`     |

These are suggestions, not requirements. The cluster hosts your database. Choose the database name now so you can use it when assigning permissions and configuring Simple Comment. You do not need to create the database or load sample data yourself.

Choose the **Free** tier and an available region appropriate for your Netlify service and your data residency needs.

MongoDB's walkthrough also asks you to create a database user and add an IP address. Use the guidance in the next two sections when you reach those steps.

## Give Simple Comment a database user

Your Atlas account is for managing the database service. Simple Comment needs its own database username and password to connect to it. These credentials are separate from your Simple Comment owner login.

Follow [MongoDB's database user instructions](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) using the Atlas UI and password authentication.

- Use your chosen database username, such as `simple-comment-app`, and generate a strong, unique password. Save it in your password manager.
- In the database user's permissions, use **Specific Privileges** to grant the `readWrite` role for your chosen database (for example, `simple-comment-db`). Leave the collection unspecified. Remove broader roles if the quickstart assigned them.

If you have already created the user through the cluster setup wizard, edit that user rather than creating another. Simple Comment needs access only to its own database, not administrative access to the project or other databases.

## Allow network access from Netlify

Atlas uses an IP access list to control which computers can attempt to connect to your database. Follow [MongoDB's instructions for configuring IP access](https://www.mongodb.com/docs/atlas/security/ip-access-list/) using the Atlas UI.

The cluster walkthrough suggests adding your current IP address. That is not enough for Simple Comment: it will connect from Netlify, not from your computer.

Netlify's [standard outbound IP addresses change](https://docs.netlify.com/manage/security/private-connectivity/). For the ordinary free-tier installation, add an IP access list entry of `0.0.0.0/0` to allow connections from any IPv4 address. If your hosting arrangement provides fixed outbound addresses, restrict access to those instead.

**Important:** Allowing connections from anywhere means anyone can attempt to connect, although valid database credentials are still required. Use the dedicated database user and strong password described above. If you are not comfortable with this exposure, use a hosting arrangement that supports restricted database network access.

## Get your connection string

Your cluster is now ready for Simple Comment to connect to it.

Follow MongoDB's [instructions for connecting an application to your cluster](https://www.mongodb.com/docs/atlas/driver-connection/). In Atlas, open your cluster's **Connect** dialog and select **Drivers**. Choose **Node.js** and the driver version corresponding to the MongoDB dependency in [package.json](../package.json).

Copy the connection string Atlas supplies and replace any username or password placeholders with your database user's credentials. If your password contains reserved URL characters, follow [MongoDB's password-encoding guidance](https://www.mongodb.com/docs/atlas/troubleshoot-connection/#special-characters-in-connection-string-password).

Your connection string should look something like this:

```text
mongodb+srv://simple-comment-app:<password>@cluster.example.invalid/?retryWrites=true&w=majority
```

Use the actual connection string from your cluster, with its hostname and connection options intact. You do not need to insert your database name into it; Simple Comment receives that separately.

**Keep the entire completed connection string private.** It contains the credentials needed to access your database.

## Connect your database to Simple Comment

You now have everything you need from Atlas:

- Your database name, such as `simple-comment-db`.
- Your completed private connection string.

### Using the Installation Assistant

Return to the **Database** step of your Installation Assistant and enter both values. Then continue to **Connect**.

### Configuring Netlify directly

If you are not using the Installation Assistant, open your Simple Comment project in Netlify and go to **Project configuration → Environment variables**.

Add or edit these two settings:

- `DATABASE_NAME` — your chosen database name.
- `DB_CONNECTION_STRING` — your completed private connection string.

Keep the connection string marked as secret. Both settings must be available to Builds and Functions for your production deployment. Leave unrelated settings and credentials unchanged. See [Configuration — On Netlify](CONFIGURATION.md#on-netlify) for further instructions.

If you are replacing a database containing existing comments or accounts, first follow the [backup and recovery guidance](MAINTENANCE.md#back-up-your-data). Changing the connection settings does not transfer your existing data to the new database.

Once the intended database is ready, save your settings and redeploy. Simple Comment will prepare its database and verify the required indexes during the configured production build.

### Running Simple Comment locally

If you are using Atlas instead of a local MongoDB server, enter the database name and connection string in your private `.env` file. Make sure Atlas permits connections from your computer, and use a database separate from your live installation. Follow the [local installation guide](INSTALLATION_LOCAL.md#4-prepare-the-database) to prepare the database before running the application.

If you have trouble connecting, see [Troubleshooting](TROUBLESHOOTING.md) and [MongoDB's connection troubleshooting guide](https://www.mongodb.com/docs/atlas/troubleshoot-connection/).
