# Set up MongoDB Atlas

MongoDB Atlas stores your discussions, comments and user accounts. You can do this in your browser. **Keep the [Installation Assistant’s Database step](INSTALLATION.md#3-database) open in another tab.** Refreshing it clears your entries.

You need one free **cluster** to host your data. Simple Comment will create its **database** inside that cluster when you publish your configured service. You can skip **Add data** and **Create Database**.

| If you already have… | Continue here |
| --- | --- |
| A cluster or a screen asking for payment | [Check your project](#check-for-an-existing-cluster) |
| An active Free cluster for Simple Comment | [Create a database user](#create-a-database-user) |
| A restricted database user | [Allow Netlify to connect](#allow-netlify-to-connect) |
| A user and network access | [Get your connection string](#get-your-connection-string) |
| An Atlas connection string and the database credentials | [Return to Simple Comment](#return-to-simple-comment) |

## Sign in to Atlas

1. [Create a free Atlas account](https://www.mongodb.com/cloud/atlas/register) or [sign in](https://account.mongodb.com/account/login).
2. Verify your email address and set up multi-factor authentication if prompted. Save any recovery codes privately.
3. Complete any welcome questions or skip optional prompts. Atlas may open **Project Overview** or take you straight to **Deploy your cluster**.

An Atlas **project** groups clusters and their security settings. A new account may already have a project called **Project 0**. You can use it for Simple Comment.

## Check for an existing cluster

**Look for a cluster before pressing Create.** In **Project Overview**, look for a cluster name such as `Cluster0`, a status and a tier. The **Create cluster** button can still appear when your cluster is ready.

![An active cluster with Tier FREE, Connect and a separate Create cluster button](images/installation/atlas-existing.jpg)

- **FREE and ACTIVE** — If this cluster is for Simple Comment, keep its name and [create the database user](#create-a-database-user).
- **Being created** — Wait for **ACTIVE**. Closing an unfinished connection wizard can leave the cluster running.
- **No cluster yet** — Select **+ Create** under **Create a cluster**. If the deployment choices are already open, [choose Free](#create-a-free-cluster).
- **This project contains other applications** — [Use a separate project](#use-a-separate-project) so their network access stays unchanged.

### Only paid plans or a payment request

**Stop before entering payment details or submitting a paid plan.** Atlas normally permits [one Free cluster per project](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/). If the only choices are M30, M10 and Flex, you may already have a Free cluster.

![Second deployment in a project that already has a Free cluster, offering only M30, M10 and Flex](images/installation/atlas-second-templates.jpg)

1. Select **I'll do this later** if offered, or leave the form without submitting.
2. Return to **Project Overview** and check the project name. You can also look under **Database → Clusters**.
3. Reuse the Free cluster if you prepared it for this installation. **Never delete a cluster to get past a payment prompt.** Deleting one can destroy the data it contains.
4. If the project is empty, check that your chosen provider and region support Free. If you still see only paid plans, stop and check the [Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) before proceeding.

### Use a separate project

Skip this if you have a project for Simple Comment. If you manage other applications or need different access rules, open **Project → View all Projects → New Project**. Enter `Simple Comment`, choose **Next**, leave optional invitations empty and select **Create Project**. If you lack permission, ask the organization owner to create the project. [Atlas project instructions](https://www.mongodb.com/docs/atlas/tutorial/manage-projects/)

## Create a free cluster

Only follow this section if you need a cluster.

1. On **Deploy your cluster**, select **Free** (also called **M0**). A paid option such as M10 can be selected when you first arrive.

   ![Initial deployment choices with paid M10 selected and Free on the right](images/installation/atlas-initial-templates.jpg)

2. Keep the suggested **Name** or enter `simple-comment-cluster`. This name identifies the host. You’ll enter the database name later.
3. Keep the suggested **Provider** if you have no preference. Choose an available Free **Region** suitable for your hosting and where you want your data stored.
4. Under **Quick setup**, clear **Automate security setup** and **Preload sample dataset** if offered. The first can add your computer’s address. We’ll configure Netlify access ourselves. Sample data uses space you can keep for comments.

   ![Free selected at $0 per hour. Both Quick setup boxes are still checked in this initial view.](images/installation/atlas-free-defaults.jpg)

   **Before continuing, clear both boxes shown checked above.** Look for **Free** and **$0/hour**. If the price is higher, [leave the paid setup](#only-paid-plans-or-a-payment-request).

5. Select **Create Deployment** once. Atlas may call the button **Create**.
6. If **Connect to…** opens, select **Close** or the **×**. The first user offered here can have `atlasAdmin` permissions. Simple Comment only needs access to its own database.

   ![Connection wizard offering to add the current IP address and create an administrator](images/installation/atlas-first-user.jpg)

7. Return to **Project Overview**. Wait for **ACTIVE** and confirm the tier is **FREE**. Closing the wizard leaves your cluster in place.

If you already loaded samples, leave them alone. Simple Comment uses its own database. You do not need to start over.

## Create a database user

You sign in to Atlas to manage the service. Your Simple Comment owner account lets you moderate comments. **This third login is for Simple Comment itself.** Give it its own password.

### Create or edit the dedicated user

1. Open **Security → Database & Network Access → Database Users**.
2. Select **Add New Database User**. If you already made a user exclusively for this installation in the wizard, choose **Edit** beside that user instead. Leave unrelated users alone.
3. Choose **Password** for authentication. Use `simple-comment-user` for the username or keep the dedicated username you chose earlier.
4. Generate a strong, unique password with Atlas or a password manager. **Save the original password and username privately before continuing.** If you lost the password for a new installation, set a new one here. Changing a live credential also requires updating the service.

### Give access to just one database

In **Database User Privileges**, leave **Built-in Role** and **Custom Roles** empty. If you’re editing the dedicated user, remove any broad roles such as `atlasAdmin`. Permissions add together.

1. Expand **Specific Privileges** and select **Add Specific Privilege**.
2. Under **Select Role**, choose **readWrite**.
3. In **Database**, enter `simple-comment-db`, or the exact **Database name** from your Assistant. You can type this name before the database exists.
4. Leave **Collection** blank, even if the field shows an asterisk. This gives access to all collections inside this one database.

![Zero built-in roles and one specific privilege, readWrite on simple-comment-db with Collection empty](images/installation/atlas-privileges.jpg)

5. Enable **Restrict Access to Specific Clusters** if offered. Select only your Simple Comment cluster. Leave **Temporary User** off so the login continues to work.
6. Select **Add User** or save your edits. Look for your username, **SCRAM** (password sign-in) and `readWrite@simple-comment-db` in the user list.

![Saved simple-comment-user with readWrite on simple-comment-db and access to one cluster](images/installation/atlas-user-created.jpg)

You may still see no database in Data Explorer. That’s expected. You just gave the service permission to prepare it.

## Allow Netlify to connect

Atlas checks where connections come from as well as who is signing in. **Add Your Current IP Address** covers the computer you’re using. The computers that build and run Simple Comment are at Netlify.

**This setting affects every cluster in the Atlas project.** Check the project name before changing anything. Use a [separate project](#use-a-separate-project) if you would otherwise expose unrelated databases.

Open **Security → Database & Network Access → IP Access List**. If the required entries are already active and permanent, [continue to Connect](#get-your-connection-string).

### If your host supplies fixed outgoing addresses

Select **Add IP Address** and enter each address or range provided for both builds and running functions. Confirm each entry. With those addresses allowed, skip the next section.

### If you use standard Netlify hosting

[Netlify’s outgoing addresses can change](https://docs.netlify.com/manage/security/private-connectivity/). On a dedicated Simple Comment project, the standard setup allows connections from any IPv4 address.

> **Decide before you confirm.** Anyone on IPv4 can then attempt to connect to every cluster in this project. They still need valid database credentials. Check that the dedicated user has a strong password and only the permissions above. If you need a restricted network, stop here and arrange hosting with fixed outgoing addresses.

If you accept that exposure for this project, add a permanent entry.

1. Select **Add IP Address**.
2. Enter `0.0.0.0/0` in **Access List Entry**. **Allow Access from Anywhere** fills in the same value if offered.
3. Optionally enter `Simple Comment on Netlify` as a comment. Leave temporary access off for a lasting installation.
4. Review the warning, select **Confirm** and wait for the entry to become active.

## Get your connection string

A connection string tells Simple Comment how to reach your cluster. You can copy it without installing anything.

1. In **Project Overview** or **Database → Clusters**, select **Connect** beside the cluster you prepared.
2. Select **Choose a connection method** if prompted. If Atlas says **Set up your firewall access below**, return to the [IP access list](#allow-netlify-to-connect). A green check beside the database user means you already completed that part.

   ![Atlas recognizes the database user but still needs a firewall entry](images/installation/atlas-firewall-check.jpg)

3. Select **Drivers**, then **Node.js**. Choose the version range that includes [5.9.2](../yarn.lock#L9680-L9681), the MongoDB driver included with this version of Simple Comment. Skip any package installation or sample program.
4. Under **Use this connection string in your application**, keep the standard SRV option. Copy just the address starting with `mongodb+srv://` and ending with any options Atlas supplies. Leave out quotes and surrounding code.
5. Keep placeholders such as `<db_username>` or `<db_password>` intact for the guided Assistant. You don’t need to insert the database name into this address.

**Keep the address private.** Once completed, it includes the database password. Never paste it into GitHub, a support request, a chat or an online encoding tool.

## Return to Simple Comment

In the Assistant’s **Database** step, keep **Help me complete my Atlas connection string** selected.

| Field | What belongs here |
| --- | --- |
| **Database name** | `simple-comment-db` or the name under **Specific Privileges** |
| **Database username** | `simple-comment-user` or your dedicated user’s name |
| **Database password** | The original password for that database user, exactly as saved |
| **Connection string from Atlas** | The unchanged address from **Connect → Drivers** |

Your browser fills in the username and password from these fields, replacing any credentials in the copied address. It handles special characters, leaves the cluster address and options intact and keeps the database name separate.

If you already have a completed private string, select **I have a complete connection string**. This option also supports other MongoDB connection formats. It uses what you paste unchanged.

Select **Continue to Connect** and return to [saving your settings in Netlify](INSTALLATION.md#4-connect). The Assistant checks format. The configured production build checks access and creates missing collections and indexes.

**If you get stuck**, [check the problem by symptom](TROUBLESHOOTING.md#database-setup-fails). Keep your cluster and saved settings.

## Without the Installation Assistant

### Complete the string by hand

Use the original address from Atlas. Replace any username and password placeholders, including their angle brackets, with the dedicated user’s credentials. Encode reserved characters **only in the credentials**, once. For example, an `@` in the password becomes `%40`. Keep the `@` separating credentials from the host, the slash and all connection options unchanged. [MongoDB’s character list and examples](https://www.mongodb.com/docs/atlas/troubleshoot-connection/#special-characters-in-connection-string-password)

### Configuring Netlify directly

For a new manual installation, [prepare all required settings](CONFIGURATION.md#prepare-a-new-configuration). Set `DATABASE_NAME` to the name used in **Specific Privileges** and `DB_CONNECTION_STRING` to the completed private address. Both need **Builds** and **Functions** access in production. Mark the connection string as secret. [Save and redeploy](CONFIGURATION.md#on-netlify).

For a working installation, [back up your data](MAINTENANCE.md#back-up-your-data) before replacing a database. Changing these settings does not move existing comments or accounts. Preserve unrelated settings.

### Running Simple Comment locally

Use a separate development database. Allow your computer’s IP, keep the completed settings in a private `.env` file and follow the [local database preparation steps](INSTALLATION_LOCAL.md#4-prepare-the-database).

## Atlas reference

[Free clusters](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/) · [Database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/) · [IP access](https://www.mongodb.com/docs/atlas/security/ip-access-list/) · [Drivers](https://www.mongodb.com/docs/atlas/driver-connection/) · [Connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
