# The Simple Comment Installation Experience

**Your community. Your website. Your data.**

**Status:** Approved product direction — December 10, 2026  
**Scope:** Installation, onboarding, website integration, presentation and interactive documentation  
**Target:** Simple Comment 1.0 and subsequent development

---

## 1. Vision

Simple Comment is a free, open-source commenting platform that allows website owners to establish and operate their own independent commenting service without surrendering their community, their data or their autonomy to a proprietary commenting platform.

Its serverless architecture allows website owners to enjoy many of the benefits of self-hosting without the burden of maintaining a traditional application server.

However, independence and ownership should not come at the expense of approachability.

Someone who can maintain a website, configure an online service and follow a few straightforward instructions should be able to install Simple Comment. They should not necessarily need to be a software engineer.

**Installation is not merely an engineering or documentation problem. It is a product experience and a marketing opportunity.**

The installation experience should itself communicate the values of Simple Comment: simplicity, transparency, independence, ownership and respect for the user.

We are not trying to conceal the architecture. We are trying to avoid making the architecture the installer's problem.

### 1.1 Purpose of this document

This document establishes the cohesive product direction for the Simple Comment installation experience.

It is not an implementation plan, an executable checklist or a guide to installing the currently released software.

The respective sources of authority are:

- This document establishes product intent.
- GitHub issues establish individual deliverables, work scope and current priorities.
- Approved implementation plans establish implementation intent.
- Approved checklists establish executable implementation and verification requirements.
- [INSTALLATION.md](INSTALLATION.md) describes how to install the currently supported software.
- [RELEASE_READINESS.md](RELEASE_READINESS.md) establishes the current release priorities.

Relevant issues and implementation plans should explicitly reference this document and its applicable sections.

Approval of this product direction does not, by itself, authorize implementation. Implementation remains subject to [AGENTS.md](../AGENTS.md) and the repository's [planning](norms/plan.md), [checklist](norms/checklist.md) and [implementation](norms/implementation.md) norms.

---

## 2. Design principles

### 2.1 Design an installation experience, not merely installation instructions

The installer should be guided through installation by Simple Comment itself.

Documentation remains important, particularly when the installer must interact with external services such as GitHub, Netlify and MongoDB Atlas.

However, documentation should increasingly support the installation experience rather than constitute the entire experience.

Where practical, Simple Comment should explain what the installer needs to do, provide the means to prepare the necessary settings, and guide them to the appropriate place to apply those settings.

### 2.2 Perceived complexity matters

A wall of configuration fields can make a straightforward process appear intimidating.

Installation should be divided into a small number of conceptually distinct tasks, each with a comprehensible purpose and a clear outcome.

This conceptual separation does not necessarily require separate infrastructure, separate deployments or separate applications.

We should communicate progress rather than manufacture unnecessary work to demonstrate it.

### 2.3 Establish an early accomplishment

The installer should successfully deploy their own copy of Simple Comment as early as possible.

From that moment onward, their own website becomes their installation assistant.

The first page they encounter should communicate that they have already accomplished something meaningful. They have deployed their own independent copy of the software.

This should build confidence and establish a sense of ownership before they encounter configuration details.

### 2.4 Be transparent without being overwhelming

Simple Comment should make configuration comprehensible rather than mysterious.

The installer should be able to see the settings being prepared, understand what they represent, inspect their values and know where they are being saved.

Advanced details should remain accessible without dominating the normal installation path.

Sensible defaults should remove unnecessary decisions. They should not prevent an informed installer from making different choices.

### 2.5 Explain concepts when they become relevant

The installer does not need to understand MongoDB indexes, JWTs, CORS, cookie attributes, environment-variable syntax or build pipelines before beginning installation.

Explain the purpose of each concept when the installer encounters it.

In particular, the installer should understand:

- What they own.
- Where their data is stored.
- What their credentials protect.
- Which services they are configuring.
- What responsibilities they assume as the operator of their installation.

### 2.6 Distinguish preparation from success

The installation assistant must not claim to have performed actions that it has merely prepared or recommended.

Throughout the experience, distinguish between:

| Term | Meaning |
| --- | --- |
| Prepared | The necessary information has been supplied and the settings assembled. |
| Copied | The prepared settings have been copied to the clipboard. |
| Saved | The installer has imported or entered the settings in Netlify. |
| Deployed | Netlify has successfully published the application. |
| Working | The application has demonstrated its ability to perform the intended operation. |
| Connected | Simple Comment works on the installer's actual website. |

A valid-looking connection string does not prove that the database is reachable.

A successful build does not prove that every aspect of the running service works.

A working demonstration does not prove that authentication and commenting work on an unrelated website.

The interface should communicate what has actually been established.

### 2.7 Preserve the working installation

A failed configuration change should not unnecessarily replace a previously functioning installation.

The installation architecture must account for established installations as well as first-time adopters.

Recovery should help an operator understand and correct a problem without encouraging them to replace unrelated settings, regenerate secrets, change their identity or alter their existing data.

Preserving the last successfully published application is not the same as guaranteeing that its external dependencies or database remain unchanged.

### 2.8 Keep the solution proportionate

The installation assistant should remain a small, independent application built using straightforward web technologies.

Do not introduce a backend, a framework, an authentication mechanism, a new build pipeline or an external service merely to support an interaction that can be handled in the browser.

The installation experience must not impose additional overhead on websites embedding Simple Comment.

### 2.9 Optimize the fresh-installation experience

A fresh installation and the maintenance of an established installation are distinct tasks.

A fresh installer should be able to prepare a complete configuration using sensible defaults and a single configuration handoff.

An established operator should be able to make deliberate, focused changes without disturbing unrelated configuration, existing credentials, data or user sessions.

Do not burden the normal first-time installation path with every possible maintenance scenario.

Conversely, do not apply first-time configuration defaults indiscriminately to an established installation.

---

## 3. The four-step installation narrative

The installation experience is organized around four steps:

| Step | Purpose | What the installer gains |
| --- | --- | --- |
| **Deploy** | Deploy an independent copy of Simple Comment. | Your own copy. |
| **Configure** | Establish the owner identity and basic service configuration. | Your identity. |
| **Store** | Provide a database for comments and user accounts. | Your data. |
| **Connect** | Add Simple Comment to the intended website. | Your website. |

These steps represent meaningful conceptual milestones.

They are not necessarily separate deployments.

The four steps should be communicated consistently through the installation assistant, documentation, service home and subsequent website-connection experience where appropriate.

### 3.1 Visual progress indicator

A compact four-step progress indicator should provide visual orientation throughout the installation experience.

Each step should have a recognizable icon from the [Lucide](https://lucide.dev/) icon library:

| Step | Icon | Visual reference |
| --- | --- | --- |
| Deploy | `cloud-upload` | [Cloud Upload](https://lucide.dev/icons/cloud-upload) |
| Configure | `settings` | [Settings](https://lucide.dev/icons/settings) |
| Store | `database` | [Database](https://lucide.dev/icons/database) |
| Connect | `globe` | [Globe](https://lucide.dev/icons/globe) |

The icons are an intentional part of the visual hierarchy, not merely decoration. They communicate the purpose of each step without requiring additional explanatory text.

Use locally available or embedded icon assets. The installation experience should not depend on a remote icon service or require an entire icon library merely to display these four icons.

The indicator should distinguish completed, current and upcoming steps through text, symbols and visual styling. Colour alone is insufficient.

### 3.2 Navigation

The steps should also function as navigation.

The installer should be able to revisit an earlier step or inspect a later step without losing information already entered.

Within the static installation assistant, selecting a step should expose the relevant content and hide the unrelated content.

The precise navigation mechanism is an implementation-design decision. Ordinary browser navigation and fragment-based navigation should be considered before introducing anything more elaborate.

The navigation must be accessible by keyboard and provide appropriate focus and current-step information.

Navigation and completion are separate concepts. Merely viewing a step must not mark it complete.

If the installer changes a previously completed configuration to an invalid state, the progress indicator should reflect that change.

Do not represent database preparation or website integration as successful merely because the corresponding form has been completed.

### 3.3 The first visit

On the first visit to the welcome page:

- Deploy is complete.
- Configure is the current step.
- Store is upcoming.
- Connect is upcoming.

Selecting Deploy should present a short explanation of what the installer has accomplished and allow them to return to configuration.

The installer begins with an accomplishment already behind them.

---

## 4. Visual identity and presentation

The installation assistant is the first page of the user's own Simple Comment installation. It is effectively the product's first-run experience.

It should be attractive, welcoming, restrained and visually consistent with the [Simple Comment demonstration page](https://simplecomment.org/).

The design should inherit the established visual identity of the demonstration page, including:

- Logo and branding.
- Typography.
- Colour palette.
- Button and input styling.
- Corner radii.
- Spacing and proportions.
- Iconography.
- General tone and personality.

The interface should establish a clear visual hierarchy. The current task and its primary action should be immediately apparent.

Technical variable names, explanatory material and advanced settings should remain available without competing with the primary task.

Avoid unnecessary panels, repeated headings, lengthy introductory text and excessive warnings.

Prefer short explanations presented where they are useful.

The experience should work comfortably on desktop and mobile devices.

Visual alignment does not require the installation assistant to depend on the commenting widget, Svelte or the generated application stylesheet.

The pages must remain independently usable before the commenting application has been built.

The visual design should be inspected and approved directly before being integrated into the deployment machinery.

The designer should use the existing demonstration page as a visual reference rather than inventing an unrelated visual identity for the installation experience.

---

## 5. Deploy — your own copy

The initial installation path begins with the installer obtaining their own copy of Simple Comment on GitHub and importing that repository into Netlify.

With no recognized core Simple Comment environment variables visible to the build, Netlify should successfully publish a lightweight static welcome experience.

The first deployment should not require:

- A configured database.
- An owner account.
- Operational commenting Functions.
- A diagnostic API endpoint.
- A build of the commenting application.

The welcome build should remain fast and uncomplicated.

The welcome page should communicate that deployment has succeeded, while making clear that the commenting service has not yet been configured.

The installer begins at Configure, with Deploy already marked complete.

The normal installation path should not require the installer to return to GitHub or make changes to source code at this stage.

### 5.1 Suggested tone

The welcome experience should communicate an accomplishment without exaggeration.

For example:

> Welcome to Simple Comment!
>
> You've deployed your own copy of Simple Comment.
> Now let's get your comments working.

This wording is illustrative. Final page copy is part of the visual and interaction design.

### 5.2 The Deploy navigation panel

Although Deploy is already complete when the welcome page is reached, it remains a meaningful part of the installation narrative.

Selecting Deploy should explain what has happened:

- The installer has their own copy of the software.
- Netlify has successfully published it.
- Configuration is the next step.
- The commenting service is not operational yet.

The panel should provide a straightforward action to return to Configure.

---

## 6. Configure — your identity

The Configure step establishes the installer's identity as the owner of their Simple Comment service and prepares its basic configuration.

The primary fields are:

- Owner username.
- Owner password.
- Contact email.

These should be explained in ordinary language.

The owner username and password are the credentials the installer will subsequently use to sign in to their own comment section.

The contact email remains distinct from optional email-notification configuration.

### 6.1 Owner username

Provide a sensible editable default, such as `site-owner`.

Explain the applicable username rules and validate the field against the actual owner identity contract.

The installer should receive specific inline guidance if the chosen username is invalid or uses a reserved format.

### 6.2 Owner password

The password should be entered using a standard password input.

Provide an accessible Show/Hide password control, using familiar eye iconography:

- [Eye](https://lucide.dev/icons/eye)
- [Eye Off](https://lucide.dev/icons/eye-off)

The installer is creating a password rather than merely entering an existing one. They should be able to inspect it and confirm that it is correct.

Support ordinary browser and password-manager behavior.

Encourage the use of a strong, unique password.

Do not prefill a known or shared example password.

### 6.3 Sign-in key

Simple Comment requires a private signing key, represented by `JWT_SECRET`, to protect login sessions.

The installation assistant should generate a cryptographically secure random key automatically.

The installer should not be required to understand JWTs or invent a signing key.

Nevertheless, the value should be inspectable and editable, preferably under advanced settings.

Provide:

- An input containing the generated key.
- A Generate button.
- A Show/Hide control.
- A concise explanation of its purpose.

A suitable icon for the Generate action is [Refresh CW](https://lucide.dev/icons/refresh-cw).

Use browser cryptographic randomness to generate the documented 32-byte random key, represented as 64 hexadecimal characters.

If the installer chooses to provide their own value, validate it according to the agreed configuration contract and discourage weak or predictable keys.

The generated key must remain stable throughout the installation session.

Navigating between steps, correcting unrelated fields or copying the configuration again must not regenerate it.

Changing the signing key of an established installation is a separate, deliberate operation. It invalidates existing login sessions and must not occur as an incidental consequence of using a configuration helper.

### 6.4 Basic service settings

The installation assistant should derive or supply sensible defaults for the basic service configuration, including:

- The installation's public address.
- Its trusted origin configuration.
- Its API address.

The canonical deployment address must be distinguished from temporary deploy-preview addresses.

Advanced settings should be available where appropriate but should not burden the normal first-time installation path.

The canonical frontend API URL setting is `SIMPLE_COMMENT_API_URL`.

Website-specific configuration will be handled principally during Connect.

### 6.5 Validation and progression

Validate the editable fields as the installer interacts with them.

Provide specific, actionable inline feedback.

The primary action should remain understandable even when some settings are invalid or missing. An installer who attempts to proceed should be told what needs attention rather than encountering an unexplained disabled control.

Once the required configuration is valid, the installer can continue to Store.

The interface should mark the Configure form as complete and introduce the next task.

No redeployment is required.

The settings already supplied remain available as the installer progresses.

---

## 7. Store — your data

The Store step helps the installer provide a database for their comments and user accounts.

The full page heading may be **Connect your database**, while the progress indicator uses the shorter label **Store**.

This step should reinforce a central benefit of Simple Comment: the installer owns and controls the database containing their community's data.

### 7.1 Obtain a database

At this point, the installer may not yet have created a MongoDB Atlas account or database.

The page should therefore provide a clear starting point:

> **Need a database?** Follow the MongoDB Atlas setup guide,
> then return here with your database name and connection string.

Place this guidance before the database form.

The first actionable field should follow without unnecessary explanatory material, including on mobile layouts.

The external instructions should open separately so the installer can return without losing the information already entered.

The database provisioning instructions should explain:

- The purpose of the database.
- The appropriate account and cluster.
- Database-specific user credentials.
- Appropriate access permissions.
- Network access.
- Credential handling.
- Relevant service limitations and potential costs.

The installation assistant itself does not provision Atlas resources.

### 7.2 Database configuration

The primary fields are:

- Database name (`DATABASE_NAME`).
- Connection string (`DB_CONNECTION_STRING`).

Provide a sensible database-name default, such as `simple-comment-db`, while allowing the installer to supply a different valid name.

Explain that the database name identifies where Simple Comment stores comments and accounts.

Explain that the connection string tells Simple Comment where to find MongoDB and how to authenticate.

The connection string should use a password-style input with a Show/Hide control.

The assistant should recognize common format errors, including unfinished credential placeholders and malformed connection strings, and provide actionable inline guidance.

The original value must be preserved when producing the configuration.

Valid percent-encoded credentials must not be unintentionally decoded or otherwise altered.

### 7.3 Validation is not a connection test

Browser-side validation establishes whether the supplied information appears structurally suitable.

It does not establish that:

- The database exists.
- The credentials are correct.
- Netlify can reach the database.
- The database user has sufficient permissions.
- The required indexes are present.

The interface must not imply that these conditions have been verified.

Database connectivity and preparation will be checked during the configured production deployment.

A suitable explanation might be:

> Your database settings are ready to copy.
> Netlify will check the connection when you deploy.

### 7.4 Carry configuration forward

The Store step retains the settings supplied during Configure.

The installer should be able to see the cumulative configuration taking shape as they provide the database details.

They are preparing one complete set of settings, not two unrelated configurations.

Returning to Configure must preserve the database information already entered.

### 7.5 Complete the initial configuration

Store culminates in the preparation of the complete initial configuration.

The installer should be able to review the configuration and copy it to Netlify.

There is no intermediate deployment between Configure and Store.

The interface should distinguish between having prepared the database configuration and having successfully connected to a working database.

---

## 8. The environment-variable preview

The installation assistant should display the actual configuration that it is preparing for Netlify.

This is both a practical feature and an educational opportunity.

Environment variables cease to be an abstract technical concept when the installer can see how the form corresponds to the configuration.

The preview should be presented in familiar `.env` format.

For illustration:

    SIMPLE_COMMENT_MODERATOR_ID=site-owner
    SIMPLE_COMMENT_MODERATOR_PASSWORD=••••••••••
    SIMPLE_COMMENT_MODERATOR_CONTACT_EMAIL=owner@example.com
    JWT_SECRET=••••••••••
    ALLOW_ORIGIN=https://my-comments.netlify.app
    SIMPLE_COMMENT_API_URL=/.netlify/functions

    DATABASE_NAME=simple-comment-db
    DB_CONNECTION_STRING=••••••••••

During Configure, the preview shows the relevant core settings.

During Store, the database settings are added to the existing preview.

The form and preview should have a clear visual relationship. The installer should be able to understand that the preview is derived from the form.

### 8.1 Secret visibility

Secret values should be masked by default.

Provide a conspicuous Show secrets / Hide secrets control that allows the installer to inspect the complete configuration.

Explain that masking is purely presentational:

> Secrets are hidden for your privacy.
> Copying the configuration includes their actual values.

The masked characters must never become part of the copied configuration.

The installer should not have to reveal secrets merely to copy the configuration.

### 8.2 Read-only preview

For 1.0, the form is the editable source of configuration and the `.env` preview is read-only.

Changes to the form immediately update the preview.

Bidirectional editing of the form and raw configuration is deferred.

It introduces complications involving:

- Quotation and escaping.
- Duplicate keys.
- Unknown variables.
- Incomplete or invalid lines.
- Comments and whitespace.
- Masked secrets.
- Synchronization between two editable representations.

A future Import existing configuration action may provide much of the practical value of raw editing without requiring two continuously synchronized editable representations.

### 8.3 Accurate serialization

The copied configuration must preserve the installer's intended values.

Account for dotenv quoting, punctuation, special characters and values that cannot safely be represented in the bulk import format.

Where necessary, provide clear instructions for entering a particular setting separately rather than silently modifying its value.

If a setting must be entered separately, the interface must make clear that it is not included in the copied configuration.

The revealed preview should accurately represent the configuration that will be copied.

The normal path should be one complete import, with separately entered values treated as exceptions.

### 8.4 Secret handling

Configuration fields and previews should remain local to the browser.

Do not transmit entered secrets to an API, analytics service or other external destination.

Do not persist them in local storage or session storage.

Do not place them in URLs or diagnostic output.

Retain the information in page memory while the installer navigates between steps.

Explain that the installer should keep the setup tab open until they have saved their settings.

Encourage the installer to retain their credentials in a password manager or another suitable private location.

---

## 9. Save configuration and deploy

Configure and Store are separate conceptual steps, but they culminate in one configuration handoff.

There is no intermediate deployment between them.

Once the required information is prepared, the installer should be guided through the following actions:

1. Copy the complete configuration.
2. Open the appropriate Netlify environment-variable settings.
3. Import the settings into the appropriate production context.
4. Save the settings and apply the relevant secret protections.
5. Trigger a new deployment.
6. Return to their Simple Comment installation.

Provide direct links to the relevant Netlify project pages where the project can be identified reliably.

Where it cannot be identified, provide concise manual navigation instructions.

The assistant should distinguish copying settings from saving settings.

It must not imply that it has changed Netlify's configuration.

The recommended path should use one verified configuration recipe. The installer should not be required to independently reason about build scopes, Functions scopes and deployment contexts.

### 9.1 Configuration availability

Netlify separates build-time and runtime configuration.

The configured production build requires access to the settings needed to validate and prepare the installation.

The running Functions require access to the settings needed to operate it.

The recommended configuration and scope arrangement must be verified on the intended hosting plans.

Where settings are required in both environments, the installer should use consistent values.

The one-import experience is intended principally for a fresh installation.

The technical implementation must account for how Netlify applies scopes and deployment contexts during bulk imports, including the treatment of existing keys.

Do not assume that successfully importing a value also changes the scope of an existing variable.

### 9.2 Existing installations and scope changes

Existing installations may have been configured according to earlier instructions that assigned some required variables only to Functions.

In particular, a database connection string may be available to the running application but unavailable to the production build.

When the configuration contract changes, provide an explicit, reviewed migration procedure.

Existing operators may need to edit the scopes of particular variables directly rather than repeat the fresh-installation import procedure.

The procedure must explain how to preserve:

- Existing owner credentials.
- The existing signing key.
- Database identity and connection details.
- Existing website connections.
- Optional configuration.
- Other unrelated settings.

Do not require an established operator to reconstruct their complete configuration unnecessarily.

### 9.3 Build-time access to secrets

Secrets made available to the build are accessible to trusted build code and dependencies.

This security implication must remain explicit in engineering decisions and operator documentation.

The exact configuration scope contract requires technical review.

Do not make additional secrets available to the build merely for convenience without considering the security implications and the need for the proposed validation.

No secret value may enter generated public HTML, frontend bundles or diagnostic output.

### 9.4 Automatic database preparation

The configured production build should invoke the existing database preparation mechanism.

It should check connectivity, prepare the required indexes and verify their compatibility before publishing the working commenting service.

Reuse the existing database preparation work rather than introducing a new mechanism.

The preparation operation must be idempotent and preserve existing data.

Database preparation is not the responsibility of the welcome page, the commenting widget or a publicly accessible API endpoint.

Automatic production database preparation must not inadvertently execute against production data from preview builds.

The manual database setup and maintenance paths remain available for operators using other deployment arrangements.

### 9.5 Fresh databases and existing databases

Preparing a fresh database is not necessarily equivalent to upgrading an existing database.

Existing installations may require maintenance procedures before a new index can be created safely. Preserve the upgrade safeguards in [MAINTENANCE.md](MAINTENANCE.md), particularly those for the unique user ID index, including verified backups and an account-write pause where required.

The database index implementation issues [#294](https://github.com/rendall/simple-comment/issues/294) and [#362](https://github.com/rendall/simple-comment/issues/362) are completed. This is not a request to implement those indexes again. Carry their operational safeguards into automatic database preparation under [#386](https://github.com/rendall/simple-comment/issues/386).

A failed database connection check must not proceed to index work. However, if database preparation succeeds and a later build step fails, changes to the database may remain in place while the previously published application continues to serve traffic.

**Application publication is not an atomic transaction with database preparation. Application rollback is not data rollback.**

Rehearse a candidate deployment that fails after successful database preparation, examining the resulting database state and the behavior of the previously published application. Do not introduce automatic database rollback. Do not bypass the existing maintenance requirements for established databases.

### 9.6 Successful deployment

A successful configured deployment replaces the Installation Assistant at the server’s main address with a simple sign-in page. The official demonstration lives at [simplecomment.org](https://simplecomment.org/) and uses the same widget as other client websites.

The installation and help resources remain available at their own stable addresses.

The transition should feel like a meaningful accomplishment.

The installer now has a running copy of Simple Comment and can sign in as its owner.

---

## 10. Try Simple Comment

The installer selects **Sign in**, enters the owner credentials from setup and opens **Test your installation**. The service home also offers **Connect your website**, **Help and documentation** and **Sign out**.

Administrators and the owner can return to Test after an upgrade. It uses the ordinary discussion components and the stable topic `simple-comment-installation-test`. The usual API policies apply, including public reads by default. Explain visibility and possible email notifications before inviting someone to post a harmless comment and reload.

If the application cannot save the comment, it should communicate that failure clearly and preserve the user's input where appropriate.

The current implementation acknowledges a successful database insertion before returning a successful comment-creation response. However, the visibility and usefulness of posting-error messages require verification.

For engineering verification, confirm the same comment and reply return after reload and redeployment. Exercise session persistence and failure handling separately.

The installer can return to the service home to copy the embed under **Connect your website**.

---

## 11. Connect — your website

Connecting Simple Comment to the intended website is a distinct guided task.

Test confirms commenting on the server site. Verify posting and sign-in on the intended client website separately.

The Installation Assistant asks for client sites during setup. Further guided connection work in #448 should start with the question below.

**Where should comments appear?**

The installer supplies the actual HTTPS address of their intended website.

The assistant should help determine the applicable hosting arrangement:

- The website and comment service share an origin.
- They use different origins within the same site.
- They are on unrelated sites.

The installer should not need to understand the technical distinction before beginning.

The assistant must use a reliable understanding of browser site boundaries. It must not assume that unrelated projects hosted under a common provider domain are necessarily part of the same site.

### 11.1 Prepare website configuration

Generate or explain the appropriate configuration changes, including:

- The public API address.
- Trusted website origins.
- Relevant discussion-creation patterns.
- The appropriate authentication and cookie configuration.

Avoid blanket authorization rules.

Preserve unrelated configuration and existing website connections.

If the helper does not know the existing allowlist or other relevant settings, it must obtain the necessary information from the operator or provide instructions for making the change safely.

It must not claim to preserve settings it cannot see.

Connecting a website to an already configured service is a focused configuration change, not a fresh installation. Provide instructions for editing relevant existing values and scopes directly when necessary. Do not regenerate the owner's credentials or signing key as part of routine website connection.

### 11.2 Cross-site operation

Support for unrelated websites is strategically important.

However, the interactive helper must not present unverified authentication arrangements as supported functionality.

Complete hosted cross-site verification before enabling the corresponding normal installation path.

Explain relevant browser limitations in ordinary language. Do not instruct users to disable their privacy protections.

Changing cookie mode on an established installation has session-management consequences. Under the current contract, the change requires a new signing key and users will need to sign in again.

Such a change must be deliberate rather than an incidental effect of preparing website configuration.

Where the installer already knows that an unrelated website will be used, investigate whether the appropriate verified cookie configuration can be established before the first operational deployment, avoiding unnecessary session migration.

### 11.3 Embed Simple Comment

The preferred experience is to provide a short, copyable HTML snippet pointing to the installer's own deployment.

The installer should not need to build, download and upload an asset tree if the existing architecture can support a simpler dependable approach.

Verify the actual behavior of remotely loaded assets, stylesheets, deferred modules and API communication before presenting a simplified snippet as sufficient.

Keep [#385](https://github.com/rendall/simple-comment/issues/385) as a prioritized investigation. Do not commit to a substantial architectural change before its findings are known.

The release requirement is a dependable, comprehensible way to connect Simple Comment to a supported website. A verified manual asset-placement procedure satisfies that requirement if a simpler embedding mechanism needs more work.

### 11.4 Verify the connection

Encourage the installer to test Simple Comment on a page of their actual website before adding it everywhere.

The installer should be able to load the widget, sign in and post a comment.

Engineering verification should additionally cover fresh discussion creation, replies, reloads, authentication persistence, logout and the applicable browser privacy settings.

Generating configuration or copying an embed snippet does not by itself complete Connect.

---

## 12. Incomplete and incorrect configuration

The deployment architecture should distinguish an unconfigured installation from an unsuccessfully configured installation.

### 12.1 Zero core settings

When no recognized core Simple Comment environment variables are visible to the build, publish the static welcome experience.

Unrelated platform variables and optional notification or moderation settings should not by themselves select the configured application build.

Removing all core configuration should return the installation to the welcome experience.

This is an intentional and useful property, particularly for disposable installation rehearsals.

Returning to the welcome experience must not delete or alter the database.

The build can only evaluate the settings visible to it. It cannot necessarily distinguish an intentionally unconfigured installation from one whose settings have all become invisible because of scope or context changes.

Consequently, making all core settings invisible to the build can publish the welcome page over a previously working deployment. The partial-configuration check cannot catch this case.

This limitation is accepted rather than introducing additional installation-history infrastructure.

Document accidental scope or context changes as a possible cause of an unexpected welcome page. Verify the behavior after a successful configured deployment on disposable infrastructure, confirm that the database remains unchanged, and verify that restoring the configuration returns the installation to normal operation.

### 12.2 Partial or malformed configuration

When recognized core settings are present but required configuration is incomplete or invalid, reject the candidate deployment with focused, actionable guidance.

An empty required value should not be treated as evidence that the installation is entirely unconfigured.

Do not publish a partially configured operational commenting service.

Do not silently substitute sample credentials, insecure defaults or unrelated configuration.

### 12.3 Database preparation failure

When the database connection or required preparation cannot be verified, reject the candidate deployment.

Report the condition accurately.

Do not claim to know that credentials are incorrect when the actual evidence only establishes that a connection could not be made.

Preserve existing data and index definitions, respecting the existing upgrade safeguards. As described in section 9.5, successfully completed index changes may remain even if a later deployment step fails.

### 12.4 Preserve the last successful deployment

A failed candidate deployment should leave the last successfully published deployment available.

For a new installation, that previous deployment will normally be the welcome page.

For an established installation, it will normally be the working commenting service.

Automatically publishing a troubleshooting page instead of rejecting an invalid configured deployment is not the chosen approach.

Doing so could turn a configuration mistake into an outage.

Preservation of the published deployment does not guarantee continued operation if its external database or other dependencies have changed. The accepted zero-visible-settings behavior is a separate successful welcome deployment, not a rejected candidate.

---

## 13. Recovery and diagnostics

Recovery is part of the installation experience.

An installer should know what to do when something goes wrong, without needing to understand the application's internal architecture.

### 13.1 Deployment failures

A failed candidate deployment is not published.

Consequently, a static welcome page cannot automatically receive information about the failed build or the settings supplied to that candidate deployment.

The relevant error is available in Netlify's deployment log.

The installation assistant should explain:

- Where to find the deployment result.
- How to open the failed deployment's log.
- What recognizable Simple Comment error to look for.
- What corrective action to take.

Provide a direct link to the project's deployment history where possible.

Build errors should identify the condition, explain the likely corrective action and direct the operator to appropriate help.

Errors must not disclose secrets, connection strings or unnecessary internal exception details.

### 13.2 Stable diagnostic identifiers

Where useful, recognizable error identifiers should accompany deployment errors.

Illustrative examples include:

- `SC_CONFIG_MISSING`
- `SC_CONFIG_INVALID`
- `SC_DB_CONNECTION`
- `SC_DB_AUTHENTICATION`
- `SC_DB_PERMISSIONS`
- `SC_DB_INDEX_CONFLICT`

These are illustrative rather than an approved error-code contract.

Stable identifiers make diagnostic messages recognizable and provide a foundation for future automated interpretation.

### 13.3 Failure guidance for the candidate version

The live help pages belong to the last successfully published deployment. They may describe an older version of the installation experience than the candidate that failed.

**The build error must be useful in its own right. Documentation links supplement the explanation rather than substitute for it.**

Put the immediate remedy in the build log and, where available, link to documentation corresponding to the candidate revision. Do not assume that the current live help page describes the failure.

### 13.4 Runtime failures

A successful deployment does not guarantee permanent operational availability.

The normal application should provide understandable error messages when operations fail.

In particular:

- Database connection failures should be communicated clearly.
- Failed comment submissions should produce visible feedback.
- Unexpected or malformed errors should remain readable.
- Users should retain unsubmitted comment text where appropriate.
- Uncertain failures should not be misrepresented as specific diagnoses.

Improve normal API and widget error handling independently of the installation assistant.

### 13.5 Future interactive diagnostics

A future diagnostic helper may allow the operator to paste deployment logs or configuration into a browser-local tool.

The helper could recognize Simple Comment diagnostic identifiers, known provider errors and common configuration problems.

When the evidence is inconclusive, it must say so.

Pasted information must remain local to the browser. Deployment logs and configuration may contain sensitive information.

A future general-purpose `GET /status` endpoint may provide additional operational observations.

Such an endpoint should be introduced in response to concrete diagnostic requirements, not as infrastructure required for the initial installation experience.

Requesting status should not itself trigger notifications or modify the installation.

---

## 14. Version-specific interactive documentation

The installation assistant should establish the foundation of a broader, version-specific help system.

Installed copies of Simple Comment should provide help appropriate to the software revision actually deployed.

The proposed public location is `/help/`, with corresponding source resources under `src/static/help/`.

The exact directory structure and filenames remain implementation-design decisions.

Possible help areas include:

- Initial installation.
- Owner and service configuration.
- Database configuration.
- Website connection.
- Troubleshooting and diagnostics.
- Email notifications.
- Styling and customization.
- Renderers and other future extensions.

For 1.0, implement only the help resources required to install, connect and troubleshoot the product.

Help resources should remain usable when the commenting API is unavailable.

They should accompany both the static welcome deployment and the configured application deployment where applicable.

The GitHub documentation remains important for prospective adopters, contributors, detailed reference material and operator procedures.

However, links to a changing branch such as `master` may not accurately describe an older deployed installation. Use locally deployed documentation or revision-appropriate references where practical.

Avoid maintaining multiple independently authored versions of the same substantive guide.

A future documentation-generation mechanism may allow static help articles and GitHub documentation to share source material. Do not make that infrastructure a prerequisite for the installation assistant.

---

## 15. Architectural boundaries

The following decisions establish the intended architectural direction.

### 15.1 Static first deployment

The first deployment remains a straightforward static deployment.

It does not build the commenting application or publish operational commenting Functions.

No setup-specific API endpoint is required.

### 15.2 Client-side conceptual progression

Configure and Store are distinct user experiences within a shared static installation assistant.

State is carried between them in the browser.

Progression does not require an intermediate Netlify deployment.

### 15.3 One configured deployment

The installer prepares the complete initial configuration and performs one subsequent deployment to activate the commenting service.

The configured production build validates its required configuration and performs the necessary database preparation.

Website connection is a separate task and may require a subsequent configuration change and deployment.

### 15.4 Separation from ordinary commenting

The installation and help experience should not introduce unnecessary dependencies, requests or initialization overhead into the ordinary commenting widget.

Existing API Functions should not be wrapped in installation-specific middleware merely to support onboarding.

### 15.5 Independent design and deployment integration

The static assistant should be designed, implemented and inspected independently of its eventual Netlify integration.

Do not introduce dynamic HTML reconstruction or onboarding-specific application-build transformations when ordinary static resources are sufficient.

The unconfigured deployment should publish the appropriate static resources through a straightforward mechanism.

---

# Work disposition

The following sections record the release-scope decisions and rationale agreed alongside the product direction. They are a coordination reference, not a live issue-status tracker. GitHub issues and the release roadmap should be used for current work status.

## 16. Required or prioritized for Simple Comment 1.0 — Todo

Existing issues should be reused where appropriate. New issues should be created only after the existing issue inventory has been reviewed.

### A. Static interactive installation assistant

Design and implement the static first-run experience.

Include:

- The four-step installation narrative.
- Navigable progress indicator and icons.
- Visual alignment with the demonstration page.
- Separate Configure and Store screens.
- Shared in-memory form state.
- Accessible password visibility controls.
- Automatically generated, editable signing key.
- Cumulative, read-only `.env` preview.
- Secret visibility controls.
- Accurate configuration serialization and copying.
- Inline validation and sensible defaults.
- Netlify handoff and deployment guidance.
- One configuration import and one subsequent deployment.

The initial assignment is the local design and implementation of this experience, not its integration into Netlify.

### B. Deployment integration and configuration validation

Integrate the approved static installation assistant into the deployment process.

Include:

- The lightweight zero-core-settings welcome deployment.
- Publication of the appropriate static help resources.
- Validation of incomplete and malformed configuration.
- Actionable, secret-safe build errors, including candidate-version guidance.
- Preservation of the last successful deployment on failure, subject to the distinctions in sections 9.5 and 12.
- Appropriate production configuration scopes and explicit migration guidance for existing installations.
- Verification of the accepted zero-visible-settings behavior following a working deployment.
- Verification that ordinary configured deployments continue to work.

Use [#387](https://github.com/rendall/simple-comment/issues/387) for the configuration validation contract and diagnostics. Keep static resource publication and help integration as a separately bounded assignment.

### C. Automatic database preparation

Complete existing issue [#386](https://github.com/rendall/simple-comment/issues/386) and reconcile its implementation in [PR #442](https://github.com/rendall/simple-comment/pull/442) with the agreed installation direction.

Retain the existing database preparation and verification work where applicable.

Complete the required hosted rehearsal, including actual Netlify and Atlas connectivity, credential scope behavior, index verification and failed-deployment recovery.

Distinguish fresh database preparation from existing-database upgrades. Preserve the existing upgrade safeguards and verify what happens if a later build step fails after database preparation succeeds.

Do not replace working engineering with a new implementation merely because the installation presentation has changed.

### D. Runtime error handling

Build on issue [#432](https://github.com/rendall/simple-comment/issues/432) and related existing diagnostic work.

Ensure meaningful database connection errors, readable unexpected errors and visible feedback when comment submission fails.

Verify that failed submissions preserve user input appropriately.

Ordinary API failure handling should remain independent of onboarding.

Remove obsolete requirements referring to the partially configured onboarding flow.

### E. Connect your website

Develop the guided website-connection experience.

Include configuration generation for supported hosting arrangements, preservation of existing settings, deliberate cookie-mode changes and verified embedding instructions.

Complete hosted cross-site verification under [#388](https://github.com/rendall/simple-comment/issues/388).

Prioritize the simpler widget-embedding investigation under [#385](https://github.com/rendall/simple-comment/issues/385).

If simpler embedding is achievable through a small, dependable change, include it in 1.0. If it requires substantial redesign, evaluate its release priority separately. The verified manual embedding path is an acceptable release outcome.

### F. Version-specific help foundation

Establish the static help location and make the required installation, website-connection and troubleshooting resources available during and after installation.

Reconcile the existing installation guide and supporting documentation with the new experience under [#435](https://github.com/rendall/simple-comment/issues/435).

Use version-appropriate documentation references, distinguishing the candidate build from the published deployment when explaining failures.

Do not require a comprehensive migration of all documentation before release.

### G. End-to-end installation rehearsal

Update and complete the relevant installation and release-readiness requirements under [#400](https://github.com/rendall/simple-comment/issues/400).

Perform a genuine first-time installation using disposable infrastructure and the published installation experience.

The recommended path should require no undocumented commands, existing developer configuration or assumed knowledge of the repository.

Verify success, representative failures and recovery, including configuration visibility changes, failed candidate deployments and existing-database preparation safeguards.

Retain the existing security, moderation, guest-session and authentication verification requirements.

---

## 17. Deferred — Backlog

The following ideas remain potentially valuable but are not required for the initial installation experience.

### General-purpose status endpoint

Introduce `GET /status` when concrete operational diagnostic requirements justify it.

Keep the endpoint independent of presentation and avoid requiring it during the unconfigured deployment.

### Interactive deployment-log analyzer

Allow operators to paste deployment logs into a browser-local diagnostic helper.

Recognize stable Simple Comment error identifiers and sufficiently well-understood provider errors. Provide focused corrective guidance and identify inconclusive results.

### Existing configuration import, validation and interactive recovery

Allow operators to paste existing configuration into a browser-local helper.

Parse and validate the configuration, populate relevant fields and prepare deliberate changes without overwriting unrelated settings.

Provide focused tasks for correcting configuration, changing database credentials and troubleshooting established installations.

Preserve existing identities, data, settings and signing keys unless the operator deliberately requests a change.

### Editable environment-variable preview

Investigate direct editing of the raw `.env` representation with corresponding updates to the form.

Account for parsing, invalid intermediate states, duplicate keys, secret masking and preservation of unknown configuration.

The read-only preview remains the 1.0 approach.

### Comprehensive version-specific documentation

Expand the deployed help system beyond the resources required for 1.0.

Investigate shared documentation sources to minimize drift between GitHub documentation and deployed help.

### Interactive notification configuration

Guide operators through configuring Resend or SendGrid, preparing their settings and verifying notification delivery.

### Interactive customization and renderer configuration

Provide interactive help for styling, renderers and other configurable aspects of Simple Comment.

These are opportunities to extend the same approachable configuration philosophy beyond installation.

### Administrator notifications about operational problems

Investigate incident detection, diagnostic reporting and administrator alerts.

Avoid coupling alert delivery directly to public status requests. Establish appropriate deduplication and notification policies.

### Preinstallation compatibility widget

Retain the proposal under [#389](https://github.com/rendall/simple-comment/issues/389) for a lightweight diagnostic embed that prospective adopters can use to evaluate their website before provisioning their own installation.

This remains an attractive adoption feature but is not a prerequisite for 1.0.

### Agent-assisted installation

Retain [#391](https://github.com/rendall/simple-comment/issues/391) as a separate documentation task. Reconcile its canonical instructions with the new installation experience, while preserving its authorization, secure credential handling and verification requirements.

---

## 18. Abandoned or superseded approaches

The following approaches are explicitly superseded by this product direction.

They should not be restored merely because they appeared in previous implementation plans or reverted pull requests.

| Superseded approach | Reason |
| --- | --- |
| `/setup-status` endpoint | Installation progression no longer requires a setup-specific API endpoint. |
| Publishing a status Function in the zero-configuration deployment | The build already knows it has no visible core configuration. |
| Redeploying between Configure and Store | Conceptual progression does not require infrastructure progression. |
| Partially configured operational application deployments | Introduces unnecessary complexity and additional failure modes. |
| Installation-specific wrappers around existing API Functions | Couples onboarding to ordinary commenting behavior and contributed to a production regression. |
| Dynamic reconstruction of HTML documents | Static resources can provide the intended experience directly. |
| Onboarding-specific Vite transformations | Unnecessary for an independently usable static installation assistant. |
| Requiring the entire welcome experience to be one self-contained HTML file | A small collection of local static resources can remain lightweight and be easier to inspect and maintain. |
| Automatically publishing a troubleshooting page in place of a failed configured deployment | Risks replacing a previously functioning service. |

The useful product-design and presentation work from the previous staged installer should be retained.

The architectural mechanisms that are no longer necessary should be abandoned.

---

## 19. Existing issue reconciliation

The following dispositions record the agreed direction for known installation-related issues as of December 10, 2026. They describe the intended reconciliation, not a claim that the issue updates have already been performed.

| Issue | Subject | Disposition |
| --- | --- | --- |
| [#382](https://github.com/rendall/simple-comment/issues/382) | First-time installation documentation | Preserve its product principles and findings. Keep closed. Reconcile documentation through #435. |
| [#425](https://github.com/rendall/simple-comment/issues/425) | Initial welcome deployment | Keep closed. Preserve the lightweight unconfigured deployment behavior. |
| [#429](https://github.com/rendall/simple-comment/issues/429) | Inline welcome form | Preserve browser-local preparation, signing-key generation and visual alignment. Annotate superseded presentation and single-file restrictions. |
| [#431](https://github.com/rendall/simple-comment/issues/431) | Staged database setup | Record as superseded. Preserve conceptual separation and the useful presentation decisions, not the intermediate deployment or setup-status mechanism. |
| [#434](https://github.com/rendall/simple-comment/issues/434) | Database provisioning guidance | Retain Atlas guidance before the form and plain-language explanations. Supersede the separate import and redeployment, and the mandatory local preparation commands in the recommended path once automatic preparation is verified. |
| [#437](https://github.com/rendall/simple-comment/issues/437) | Database page presentation and handoff | Preserve compact presentation, validation, masked preview and direct Netlify links. Supersede the separate database-only import and deployment. |
| [#385](https://github.com/rendall/simple-comment/issues/385) | Simpler widget embedding | Prioritize the investigation. Determine implementation and release scope from evidence. |
| [#386](https://github.com/rendall/simple-comment/issues/386) | Automatic database preparation | Retain and complete. Reconcile PR #442 with the agreed flow and operational safeguards. |
| [#387](https://github.com/rendall/simple-comment/issues/387) | Configuration preflight | Prioritize the validation contract, scope behavior, preservation of the last successful deploy and actionable candidate-version errors. |
| [#388](https://github.com/rendall/simple-comment/issues/388) | Cross-site authentication and diagnostics | Retain as a release-readiness requirement. Focus remaining scope on hosted verification and supported arrangements rather than repeating the completed implementation investigation. |
| [#389](https://github.com/rendall/simple-comment/issues/389) | Preinstallation compatibility diagnostic widget | Defer to backlog. |
| [#391](https://github.com/rendall/simple-comment/issues/391) | Agent-assisted installation | Retain in backlog and align with the new canonical installation experience. |
| [#400](https://github.com/rendall/simple-comment/issues/400) | 1.0 release readiness | Update installation rehearsal and verification requirements; retain existing security requirements. Distinguish #419's completed implementation from remaining hosted verification. |
| [#432](https://github.com/rendall/simple-comment/issues/432) | Database connection and runtime errors | Retain and refine. Remove the obsolete staged-onboarding requirement and verify posting-error feedback and input preservation. |
| [#435](https://github.com/rendall/simple-comment/issues/435) | Installation documentation | Rewrite to describe the interactive installation experience rather than the reverted staged deployment architecture. Coordinate README, installation, Atlas, configuration and troubleshooting guidance. |
| [#294](https://github.com/rendall/simple-comment/issues/294) | Unique user IDs | Completed. Do not reopen for fresh-installation work. Retain the upgrade safeguards. |
| [#362](https://github.com/rendall/simple-comment/issues/362) | Comment and topic ID index | Completed. Do not reopen for fresh-installation work. |

Relevant pull requests, including [#433](https://github.com/rendall/simple-comment/pull/433), [#436](https://github.com/rendall/simple-comment/pull/436), [#438](https://github.com/rendall/simple-comment/pull/438), [#439](https://github.com/rendall/simple-comment/pull/439), [#442](https://github.com/rendall/simple-comment/pull/442) and [#443](https://github.com/rendall/simple-comment/pull/443), should be treated as historical implementation evidence and sources of useful design and technical work.

Avoid duplicate assignments and contradictory requirements.

A parent installation-experience issue should coordinate the remaining work, maintain traceability to this product direction and identify dependencies between bounded implementation assignments.

The three new substantive 1.0 assignments are the static installation assistant, publication of version-specific installation and help resources, and guided website connection. The parent coordination issue is not itself an implementation assignment.

Reconcile the release roadmap with these priorities. Preserve unrelated work as independent issues rather than expanding installation scope merely because it relates to adoption.

---

## 20. Implementation strategy

### Phase 1 — Approve product direction

Review this document and establish the agreed vision, presentation principles, release priorities, deferred features and superseded approaches.

This product direction was approved on December 10, 2026. The technical lead's subsequent clarifications concerning configuration visibility, bulk imports, database changes and documentation versions are incorporated above.

This document does not itself authorize implementation.

### Phase 2 — Reconcile project issues

Review existing installation issues, plans and checklists.

Update relevant issues to reflect the approved direction.

Create missing 1.0 Todo issues and post-1.0 Backlog issues.

Record superseded approaches explicitly.

Preserve the rationale and intended user experience when creating individual issues.

Link issues and plans to this document. Keep task status in GitHub rather than continually editing the product vision as individual assignments are completed.

### Phase 3 — Plan the static installation assistant

Author and critically review a formal implementation plan according to the repository's [planning norms](norms/plan.md).

The plan should concern the static installation assistant and its local design environment.

Establish the applicable behavior, visual direction, scope, architectural boundaries, non-goals and validation strategy.

After plan approval and conformance QC, prepare an executable implementation checklist according to the repository's [checklist norms](norms/checklist.md).

### Phase 4 — Implement and inspect locally

The installation assistant must be independently usable for design review.

It should be possible to serve and inspect it locally without:

- MongoDB.
- Netlify.
- A working Simple Comment API.
- Real credentials.
- Building the commenting application.
- Deploying anything.

The local environment should allow inspection of the complete static configuration experience, including navigation, input validation, state preservation, signing-key generation, secret visibility, environment-variable previews and clipboard behavior.

Use representative fictitious configuration values.

Inspect the experience interactively at desktop and mobile viewport sizes.

The maintainer and project manager should be able to evaluate and refine the actual interface before deployment integration.

A suitable local HTTP serving mechanism is sufficient. Do not introduce additional application infrastructure merely to preview static pages.

### Phase 5 — Integrate the approved experience

Once the static assistant is satisfactory, commission its integration into the production deployment process as a separate technical assignment.

Preserve the initial static deployment and the established behavior of the configured application.

Complete deployment validation, database preparation and recovery behavior. Independent technical work can proceed in parallel where it does not dictate the appearance or internal navigation of the installation assistant.

### Phase 6 — Connect and verify

Complete the website-connection experience, supported authentication arrangements, embedding guidance and version-specific installation documentation.

Perform the end-to-end installation and release-readiness rehearsal.

Record actual verification evidence and known limitations.

---

## 21. What success looks like

A prospective adopter discovers Simple Comment and understands its proposition.

They obtain their own copy and deploy it.

They are welcomed into an attractive, comprehensible installation experience that immediately communicates their first accomplishment.

They establish their owner identity.

They provide a database they control.

They can see the configuration taking shape and understand what they are about to save.

They import the settings, deploy the application and post their first comment.

They connect Simple Comment to their website.

If something goes wrong, they have a clear path to understanding and correcting the problem.

When they return later, the same installation provides help appropriate to the version they are operating.

They have not surrendered their data or their independence. They have not been required to become a Simple Comment developer merely to install it.

The installation experience itself delivers on the project's proposition:

**Your community. Your website. Your data.**
