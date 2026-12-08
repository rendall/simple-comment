# MongoDB Atlas

MongoDB Atlas hosts the database where Simple Comment stores comments and user accounts. Netlify runs the application that connects to this database; you do not need to run MongoDB on your computer.

This guide accompanies [step 2 of the installation guide](INSTALLATION.md#2-create-your-database). You will create a hosted database deployment (a _cluster_), give Simple Comment its own database user, arrange network access, and obtain a private connection string.

## Create your project and cluster

1. [Sign in to Atlas or create an account](https://account.mongodb.com/account/login). Protect your Atlas account with a strong, unique password or another secure sign-in method and enable multifactor authentication.
2. Create a project for your installation, for example `Simple Comment`. Keep it separate from unrelated applications and grant project access only to people who need it.
3. Follow the [Atlas instructions for deploying a Free cluster](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/), using the Atlas UI. Choose the **Free** tier (also called M0) if it fits your needs. You can choose a paid tier if you need more capacity or features; check the cost before creating it. You do not need sample data.
4. Choose an available provider and region close to the region that runs your Netlify Functions. [Netlify's current default for new projects](https://docs.netlify.com/build/functions/configuration/#region) is US East (Ohio, `cmh`). If you will reuse an existing Netlify project or choose another region, check its actual Functions region first. Also consider where you need your data to reside. Atlas may not offer every tier in every region.
5. Give the cluster a name, such as `simple-comment`, and create it. Continue with the connection-security steps below when Atlas prompts you for a database user or an IP address.

A Free cluster has [storage, usage and feature limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/), and [can pause after inactivity](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/). It is a useful starting point for a small installation, not a guarantee of free production capacity or automatic backups.

**Checkpoint:** You should see your intended cluster in the Atlas project, with the selected tier and region. Choose a database name for Simple Comment, for example `simple-comment-db`. This name identifies the database inside the cluster; you do not need to create collections or sample records by hand.

## Create a database user

The account you used to sign into Atlas manages the database service. Simple Comment needs different credentials: a database username and password. These are also different from the Simple Comment owner username and password you will use later.

Follow [Atlas's database user instructions](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) to create a password-authenticated user for Simple Comment. You can configure it in **Database & Network Access** rather than accepting a broadly privileged administrator from the cluster's quickstart.

- Choose a database username, such as `simple-comment-app`, and generate a strong, unique password. Keep it private.
- Under **Specific Privileges**, select the `readWrite` role for just the database you named above (for example `simple-comment-db`). Leave the collection unspecified so it covers the database. Remove any default broader roles. Restrict access to your intended cluster if offered.
- Simple Comment needs to read and write its comments and account collections. Its database setup command also needs to list collections and indexes, inspect existing records, explain a query, and create indexes. The [documented readWrite privileges](https://www.mongodb.com/docs/manual/reference/built-in-roles/?deployment-type=self) cover those operations on the selected database. This is the straightforward database-scoped starting role for setup and runtime; verify it with the setup/check commands and hosted smoke test. Do not assign project-wide database administration or access to unrelated databases just to resolve a permission error.

You can separate a maintenance user with index-creation access from a more narrowly privileged runtime user if you manage custom roles. In that case, keep the maintenance credential out of Netlify and verify both sets of permissions separately. If the quickstart created an unused database administrator, remove it once you have confirmed the intended user works and no other application depends on it.

## Allow network access

Atlas has an IP access list: it decides which network addresses can attempt to connect to the database. Follow the [Atlas IP access list instructions](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/).

- For the setup command on your computer, add your current public IP address. This is enough for the local setup stage, but not for Netlify's hosted functions.
- Before deploying, arrange access for your Netlify Functions. [Netlify documents that the default outbound IP addresses change](https://docs.netlify.com/manage/security/private-connectivity/). If your hosting arrangement provides fixed outbound addresses or compatible private connectivity, restrict database access to those addresses or networks. Fixed-IP Private Connectivity is not included in the ordinary free deployment.
- With the ordinary Netlify/Atlas combination, you may need to allow connections from any IPv4 address (`0.0.0.0/0`). This is a security trade-off, not a harmless default: anyone on the internet can attempt to connect, although valid database credentials are still required. Use a dedicated project and database-scoped user, a strong unique password, and keep the URI private. If that exposure is not acceptable, choose hosting with a restricted network-access arrangement before deploying.

When you have more restrictive access available, add and verify the intended addresses before removing the broad entry. Remove temporary or unused access entries when they are no longer needed. Do not weaken other security settings or give the database user broader privileges to fix a connectivity failure.

**Checkpoint:** Your intended cluster has a dedicated database user, and you have arranged access for your setup command and eventual hosted service. Keep the password in your password manager or another private location.

## Get your connection string

The connection string is the address and credentials Simple Comment uses to connect to the database. Treat the entire string as a password.

1. Open your cluster in Atlas, choose **Connect**, and follow the [Drivers connection instructions](https://www.mongodb.com/docs/atlas/driver-connection/). Select Node.js and the driver version corresponding to the MongoDB dependency in [package.json](../package.json) (currently 5.x).
2. Copy the connection string Atlas supplies. Use the database user you created above, not your Atlas sign-in details. The string usually begins with `mongodb+srv://` and contains the cluster hostname and connection options.
3. Fill in any remaining username or password placeholders. If the username or password contains reserved URI characters, [percent-encode them as Atlas explains](https://www.mongodb.com/docs/atlas/troubleshoot-connection/#special-characters-in-connection-string-password). Do not paste credentials into an online encoding tool. Retain the supplied cluster hostname and options.

For illustration only, a connection string might look like this:

```text
mongodb+srv://simple-comment-app:<password>@cluster.example.invalid/?retryWrites=true&w=majority
```

Use the actual string from your Atlas cluster, not this example. Simple Comment selects its application database using the separate `DATABASE_NAME` setting. Do not replace the authentication database or other Atlas-supplied options with the application database name.

Keep the completed string private. You will use it as `DB_CONNECTION_STRING` in your local `.env` file for database setup, and as the runtime database credential in Netlify. If you have separate maintenance and runtime users, keep the corresponding strings separate. No separate `DATABASE_ADMIN_PASSWORD` setting is needed.

**Checkpoint:** You should now have the completed private connection string and the database name you chose earlier. The cluster being ready in Atlas does not yet prove that Simple Comment can connect.

## Simple Comment database setup

If you started on **Connect your database**, follow [Prepare your computer](INSTALLATION.md#prepare-your-computer) to install the tools and make a local copy of your fork if needed. Then follow the [database setup instructions](INSTALLATION.md#database-setup) to enter your settings, run the setup command on your computer, and verify the required indexes. For an existing installation with data, follow the [upgrade procedure](MAINTENANCE.md#upgrading-an-existing-installation) instead.

If the setup command cannot connect, check the selected project, database user, IP access list and connection string. See [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/). Wait for the index check to succeed before adding your database settings to Netlify.

**Checkpoint:** The database setup check reports all three required indexes as `compatible`. If you came from **Connect your database**, return to that same setup page with your database name and completed runtime connection string. The demo will let you verify that Netlify can connect after you redeploy.

If something in this guide is confusing or outdated, please [report it](https://github.com/rendall/simple-comment/issues) without including private credentials.
