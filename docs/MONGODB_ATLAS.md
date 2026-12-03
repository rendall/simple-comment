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

* Click the *connect* button
* Under *Add a connection IP address* click *Allow Access from Anywhere*
  * This can be changed when you have more information
  * The form adds `0.0.0.0/0` and click *Add IP Address* to add it
* Under *Create a Database User*
  * Enter a database admin name
  * Enter a password
    * Create your own, or better:
    * Click *Autogenerate Secure Password*
    * Click *Show*
    * Copy the password from the field
  * Add the password as the value in the `DATABASE_ADMIN_PASSWORD` field in `.env`
    * That line would look something like this
      * `DATABASE_ADMIN_PASSWORD=K2216xwxkYUjdib`
  * Click *Create Database User*
* Click *Choose a connection method*
  * Click *Connect your application*
    * Under *Select your driver and version* select *Node.js* and *3.6 or later*
    * It will look something like this:
      * `mongodb+srv://hangtheadmin:<password>@cluster0.ypopp.mongodb.net/<dbname>?retryWrites=true`
    * Click *Copy* next to the connection string
    * Paste that string as the value in the `DB_CONNECTION_STRING` in `.env`
    * Replace the `<password>` part with your `DATABASE_ADMIN_PASSWORD`
    * Replace the `<dbname>` part with your `DATABASE_NAME`
      * Example: `DB_CONNECTION_STRING=mongodb+srv://hangtheadmin:K2216xwxkYUjdib@cluster0.ypopp.mongodb.net/simple-comment-db?retryWrites=true`
* Congratulations! You have your own cloud database cluster!
  * You can log out and close all windows

## Simple Comment database setup

After configuring the connection and database name, run the [database setup command](INSTALLATION.md#database-setup) from your Simple Comment checkout. For an existing cluster, follow the [upgrade procedure](INSTALLATION.md#upgrading-an-existing-installation).
