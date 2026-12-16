# Policy

Simple Comment lets you decide how visitors participate in your discussions. You do not need to configure a participation policy to complete the [first installation](INSTALLATION.md).

## Default policy

With the supplied policy, visitors can:

- Read discussions and user profiles without signing in.
- Start a discussion when a permitted page is visited for the first time.
- Comment using guest accounts or register their own accounts.
- Delete their own accounts.

The default maximum comment length is 5,000 characters. These participation settings do not turn off automatic link or private-term holds; see [Moderation](MODERATION.md).

## Change the policy

The current release reads the policy from [`src/policy.json`](../src/policy.json). To change it, edit that file in your own fork, keeping the values valid JSON, and review the changes before deploying. There is no separate policy-settings interface in the widget.

Use `true` or `false` for the switches, and a number for the comment length. For example, to require a registered account for commenting, set `isGuestAccountAllowed` to `false`. Changing who can create or read discussions or accounts can also affect the first-visit and registration flows.

Rebuild and deploy the changed release, then use its matching widget assets on your website if you publish those files separately. Recheck the intended reader, guest, registered-user and owner journeys on a test page, and test that disallowed actions are rejected. Avoid testing restrictive settings on your live community first. See [Maintenance](MAINTENANCE.md#update-your-installation).

### First visits

With `canFirstVisitCreateTopic` enabled, a non-administrator needs a trusted source to start a discussion. The optional [page list](CONFIGURATION.md#allowed-origins-and-new-discussions) can further restrict creation. Administrators may create topics directly in either mode. Session protections and access to existing discussions remain unchanged.

## Policy fields

```ts
{
  isGuestAccountAllowed : boolean, // if true, a visitor can post anonymously using a guest account. if false, only authenticated users can comment.
  canFirstVisitCreateTopic : boolean, // if a discussion does not exist for a page, shall it be created when visited for the first time, or does admin create all topics?
  canGuestCreateUser : boolean, // enable new guest signup along with isGuestAccountAllowed, and allow active guests to register regular accounts when canPublicCreateUser is false
  canGuestReadDiscussion : boolean, // can a user with guest credentials browse and read discussions? if 'canPublicReadDiscussion' is set to 'true' this setting is ignored
  canGuestReadUser : boolean, // can a user with guest credentials view user profiles? if 'canPublicReadUser' is true, this setting is ignored
  canPublicCreateUser : boolean, // can a user with no credentials create (their own) user profile?
  canPublicReadDiscussion : boolean, // can a user with no credentials browse and read discussions?
  canPublicReadUser : boolean, // can an anonymous visitor view any user's profile?
  canUserDeleteSelf : boolean, // can a user delete their own profile?
  maxCommentLengthChars : number, // Attempting to post a comment longer than this number of characters will be rejected by the API
}
```

New guest signup requires both `isGuestAccountAllowed` and `canGuestCreateUser`. `canPublicCreateUser` governs anonymous registration of regular accounts.
