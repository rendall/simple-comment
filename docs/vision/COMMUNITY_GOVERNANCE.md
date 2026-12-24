# Community governance

Status: exploratory product vision, 17 December 2026. Not an implementation specification or a 1.0 commitment.

## Purpose

The freedom to operate a community includes the freedom to decide whom to invite into it. Simple Comment should allow owners to organize participation according to the needs of their communities, without requiring a centralized authority or treating programmatic clients as inherently illegitimate.

The central idea is simple: a topic can grant read access, write access, or both to individual accounts or groups. Owners, and participants acting within delegated authority, can choose whether guests, registered users generally, or only selected people may participate. Guests might be permitted to request inclusion in a particular topic.

This extends the vision of independent social media beyond public comment sections to communities with their own boundaries.

## Topic permissions

Read means permission to see the conversation; write means permission to contribute. Consider them independently. A grant can target an individual or a group. Use stable account identifiers rather than mutable display names; present names and handles to operators.

Illustrative arrangements, not defaults:

| Discussion                | Read                                                 | Write                                        |
| ------------------------- | ---------------------------------------------------- | -------------------------------------------- |
| Community announcements   | Everyone                                             | Authorized editorial staff                   |
| General discussion        | Everyone                                             | Guests and registered users                  |
| Neighborhood association  | Everyone                                             | Association members and selected individuals |
| Board discussion          | Board members, former board members, invited auditor | Board members                                |
| Private family discussion | Family                                               | Family                                       |
| Suggestion box            | Authorized recipients                                | Invited or public submitters                 |

All could coexist on one installation, with one account system and widget, including on the same client website.

## Groups as first-class objects

**Groups organize people. Topics organize conversations. Permissions connect the two.**

A group is fundamentally an editable collection of accounts, independent of any particular discussion. Its social meaning belongs to the people who organize it, not to Simple Comment. The software need not prescribe friends, followers, families, polycules, gaming circles, knitting clubs or other kinds of relationships.

The minimal candidate model is a stable group identifier, a name, an owner or responsible manager, and a collection of stable account identifiers. Subject to installation policy, participants can create, edit and delete their own collections and add or remove accounts. This capability need not be reserved to installation owners: registered users, selected accounts and potentially guests could receive it. Guest eligibility remains an open policy question.

An account can occur in many collections; a collection can be reused across many topics; a topic can grant access to many collections or individual accounts. A group does not intrinsically confer discussion access: each topic grants read, write or both independently. For example, a participant could invite their knitting circle and polycule into a discussion while not granting access to their gaming group. Someone who belongs to both an included and an omitted group would still qualify through the included group under the proposed additive model.

Candidate built-in groups: everyone (including signed-out readers), authenticated guests, registered users, moderators, administrators and owner. Define precisely how these categories overlap before implementation. Small communities need not create groups: direct individual grants should suffice. Guests may be individually admitted without requiring registration, subject to reliable identity continuity.

### Attributes and social meaning

Explore composable attributes rather than hardcoding social relationship types. The following are possibilities, not mandatory fields or approved features.

| Dimension             | Candidate arrangements                                |
| --------------------- | ----------------------------------------------------- |
| Collection visibility | Private, restricted, public                           |
| Membership visibility | Private, visible to members, public                   |
| Admission             | Manager-assigned, invited, by request, open           |
| Consent               | Unilateral classification or voluntary affiliation    |
| Departure             | Voluntary withdrawal or manager-controlled removal    |
| Profile presentation  | Hidden or voluntarily displayed affiliation           |
| Management            | Creator, delegated managers, shared stewardship       |
| Notifications         | Silent inclusion, invitation, membership notification |

A private personal collection may resemble an address book or friends list: its creator organizes accounts without asking each person to consent to private classification. A public list may resemble Twitter-style lists, including unilateral classifications. A shared affiliation group may instead represent a voluntary association with invitations, membership rights, managers and continuity beyond its founder. These could be configurations of the same underlying primitive rather than separate object types.

Distinguish classification by another person from self-identified affiliation. Being listed does not imply endorsement, consent or a relationship with the list creator. Publicly labeling someone (for example, adding them to a derogatory “trolls” list) and notifying them can become harassment. Public list visibility, notifications, consent, departure and remedies need deliberate design. Do not treat public classification as verified affiliation.

A person might voluntarily join an affiliation group without exposing that fact on their profile, or choose to display it publicly. Group existence, membership disclosure, profile presentation and admission consent are distinct dimensions. Sensitive affiliations deserve particular care; avoid leaking membership through permissions, public lists, notifications or other secondary paths. Decide what private or undisclosed membership means to managers, other members and outsiders.

### Delegated community governance

The installation owner could independently determine who may create groups, manage their own or delegated groups, create discussions, configure discussion audiences and moderate discussions. Group creators could manage membership and potentially delegate that capability. Discussion creators could choose audiences within the authority granted to them. An installation might remain centrally managed or support many participant-organized communities without changing the underlying software.

Membership is distinct from authority. A board member need not be a moderator. Whether installation moderators can read private topics, and under what circumstances the owner has recovery access, are explicit design questions, not assumed grants. Resolve the effects of membership changes on existing grants, group deletion, manager succession and revocation before implementation. In particular, granting access to a group managed by someone else may delegate control over the future audience; this needs to be understandable to the person granting access.

### Minimal starting point

The smallest useful candidate is private, editable account collections and topic grants referencing them. Public affiliation, voluntary membership, invitations, delegated management, profile presentation and notifications can evolve separately. Do not require a complete social graph or elaborate group taxonomy to deliver the basic primitive.

## Defaults and overrides

Automatic topic creation makes per-topic configuration alone impractical. Consider installation-wide defaults for read, write and access requests, inherited by new and existing topics unless explicitly customized. The simplest public installation should require no additional setup.

Service Home could offer participation settings and each discussion could choose between installation defaults and custom permissions. Explicit private topics must not accidentally become public when defaults change. Decide inheritance, precedence and migration behavior before implementation.

A proposed starting model is additive grants: membership and individual grants accumulate, and no grant means no access. Avoid explicit deny rules initially because conflicting group grants introduce precedence complexity. Account suspension and community-wide bans are separate enforcement concerns. Owner recovery is desirable but must have a defined privacy boundary.

## Invitations and requests

Owners could independently allow or disallow participation requests. A visitor who can read but cannot contribute might see “Request to join” instead of a composer. A guest or registered account could submit a short introduction; an authorized reviewer could approve or decline, grant access to the topic, or add the person to an appropriate group. Determine who may review requests and grant membership.

Candidate presets for an understandable interface: open participation, registered accounts only, by request, invitation only, read-only and closed. These are conveniences over permissions, not separate authorization systems.

Resolve request visibility, identity continuity, duplicate requests, withdrawal, revocation and flooding before designing the workflow. For private topics, decide whether discovery or requesting access is possible without revealing private metadata.

## Independent read and write

Do not assume write always implies read. Write-only access could support suggestion boxes, private feedback, reports, interview questions or independent responses without exposing other submissions. A widget might invite a private message to an author or authorized recipient group.

Open questions include whether submitters can see their own contributions, how replies and notifications work, and whether the initial implementation should support only readable discussions while preserving this longer-term possibility.

## Open API and service protection

Community governance and service protection are separate questions. The API can remain open and documented while all clients obey the same server-enforced topic permissions. Creating many new identities should not grant access to a restricted community.

Topic permissions can address uninvited participation, unauthorized reading and automated accounts manufacturing apparent consensus in invitation-only discussions, assuming membership is not compromised. They do not prevent automated posting in deliberately open discussions, creation of unused accounts, flooding access requests, hosting quota exhaustion or abuse by authorized participants.

The separate [API investigation (#536)](https://github.com/rendall/simple-comment/issues/536) informs resource protection and the maintainer's open-access policy decision. Do not presume CAPTCHA, identity verification or a particular rate-limiting mechanism. Consider privacy, accessibility, legitimate automation and operator costs.

## Relationship to existing concepts

Existing origin trust and page restrictions govern website integration and automatic topic creation, not membership. Existing account privileges govern administrative authority. Automatic moderation terms and manual moderation govern publication of contributions. Topic permissions would govern who can retrieve or contribute to a conversation. Groups organize participants.

Encryption and authorization are distinct: permission to retrieve encrypted material is not possession of its decryption key. Future federation might let independent communities recognize external identities or memberships on their own terms; no federation protocol is proposed here.

## Enforcement and operational implications

The conceptual model is small, but a future design must consider all access paths: topic discovery, direct comment reads, nested replies, moderation queues, user histories, search, counts, latest-comment previews, notifications, caching, membership changes and revocation, guest recovery and session state. Private topics must not leak content or metadata through secondary features. Consider the performance and operational cost of authorization, preserving the lightweight ordinary widget.

## Possible sequence

This is a candidate progression, not a schedule or approved scope:

1. Installation-wide participation defaults.
2. Topic read/write permissions for built-in groups and individual accounts.
3. First-class editable groups, including participant-managed collections where installation policy permits.
4. Invitations and participation requests.
5. Delegated group management, topic-specific moderators and optional public affiliation and profile presentation.
6. Advanced arrangements such as write-only submissions.

The full initiative belongs after 1.0. The independent API investigation may identify a narrower release-critical protection or participation control; any such work requires its own decision and approval. Do not implement from this document.
