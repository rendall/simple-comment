# Embed the widget from the adopter's deployment

Status — Revised for coordinated review · Reference `3240c2f`

[#385](https://github.com/rendall/simple-comment/issues/385) · [Investigation and scenario matrix](https://github.com/rendall/simple-comment/issues/385#issuecomment-7438943564) · [Release readiness](../RELEASE_READINESS.md)

## Goal

Let someone who has deployed Simple Comment add it to an existing website by copying a short HTML snippet that uses their own deployment.

## Intent

The adopter configures their comment service and then points their website at its stylesheet and JavaScript. They can apply their own CSS and choose when to upgrade the deployment. If the website needs to host the files itself, the guide explains how to copy a complete, matching set. This improvement is optional before 1.0. If hosted verification identifies a need for substantial runtime work, keep the verified copied-files instructions and bring that work back for review.

## In Scope

- Make the deployment-hosted snippet the preferred path for a website and comment service on sibling HTTPS subdomains. Keep the existing combined-origin instructions and the copied-files alternative. Use [the installation guide](../INSTALLATION.md#embed-the-widget) as the primary source and reconcile the related configuration, troubleshooting, styling and maintenance guidance where it describes this procedure.
- Explain how to find the two URLs on the adopter's successful deployment. Build with the absolute comment API URL for a separate publisher. A combined deployment can use the relative API URL. Configure exact `ALLOW_ORIGIN` entries and, where needed, a scoped referrer pattern for topic creation. Use the setting name verified for the target release under [#400](https://github.com/rendall/simple-comment/issues/400#configuration-cleanup). The setting on the reference revision is `VITE_SIMPLE_COMMENT_API_URL`.
- Explain how the publisher's Content Security Policy applies to scripts, styles and API connections. Describe the data URL used for avatars and the partial styling observed when inline styles are restricted. Give the relevant directive and resource origin when troubleshooting. Keep the publisher's existing security and privacy protections in place.
- Explain that the two stable URLs follow the published deployment. When updating a local copy, replace the related public files as one set and use a release compatible with the API. Document reloading an already-open page if it needs the new bundle, including the plain-text fallback if a previous Markdown chunk is unavailable. The fallback uses the public `js/`, `css/`, and referenced support files from the same build. Load local CSS overrides after the widget stylesheet.

### Proposed snippet

The example assumes the adopter has already configured and published their comment service at `https://comments.example.com`.

```html
<link rel="stylesheet" href="https://comments.example.com/css/simple-comment-style.css">
<div id="simple-comment"></div>
<script type="module" src="https://comments.example.com/js/simple-comment.js"></script>
```

## Out of Scope

- Runtime changes, a new loader, asset distribution infrastructure, and a frontend configuration contract of its own. [#400](https://github.com/rendall/simple-comment/issues/400) owns the API setting cleanup.
- Authentication lifecycle, session validity and cookie policy. [#212](https://github.com/rendall/simple-comment/issues/212), [#293](https://github.com/rendall/simple-comment/issues/293) and [#388](https://github.com/rendall/simple-comment/issues/388) own those contracts. [#389](https://github.com/rendall/simple-comment/issues/389) owns the optional diagnostic widget.

## Evidence and Limits

- Public Netlify responses carried the expected MIME types and static asset CORS headers. The regular entry, stylesheet and deferred Markdown module matched the reference build with the demo's API setting. The relative Markdown import resolved from the module. The demo's relative API setting resolved from the embedding page and failed on a publisher without that API.
- Chromium 156 on disposable HTTPS hosts exercised first-topic creation, guest posting and replies, session reload, owner sign-in, and matching assets after a simulated redeploy. The published asset responses were captured and replayed in the browser because the test profile rejected the Cloud proxy certificate. Hosted adopter verification and other browser engines still need evidence. [Investigation and scenario matrix](https://github.com/rendall/simple-comment/issues/385#issuecomment-7438943564)
- The reference embed used two startup asset requests and one deferred Markdown request when comments rendered. Both installation paths use the same release files. The documentation proposal adds no client code, dependencies, or startup requests. [Performance policy](../PERFORMANCE_POLICY.md)

## Coordination

- Use one hosted adopter installation for #385's asset and redeploy evidence and the existing [#388 and #400 rehearsal](https://github.com/rendall/simple-comment/issues/400#end-to-end-installation-and-hosted-rehearsal). Settle the API variable spelling before finalizing the example, and reconcile any shared installation and troubleshooting edits in one review. Keep claims about unrelated sites tied to the evidence from #388.
- The current widget starts new guest sign-in with a bodyless `POST /gauth`, then creates the guest through `POST /user`. The [#293 proposal](https://github.com/rendall/simple-comment/blob/c8ede38fcf3fa80f95f9949395589d89740bc4e1/docs/plans/account-session-validity.md#account-creation-and-session-issuance) changes `/gauth` to take the guest profile and return the created ID. Use matching Functions and widget builds for that release. A copied or already-loaded older widget can still style and read a discussion while its guest sign-in uses the earlier contract. Exercise a fresh guest and a returning guest after the upgrade, and explain when to update copied files or reload. If the rehearsal includes #293's planned signing-key rotation, begin the post-upgrade check with sign-in and verify persistence on the resulting session.
- Reuse the harmless private terms fixture in #400 to confirm that #316's server-side name checks have the terms file in the Functions that need it and that the file is absent from the public widget files. The independent module, stylesheet, API and cookie observations from #385 can inform #389's design.

## Acceptance Criteria

- The guide presents one copyable snippet using the adopter's own deployment, plus the API URL, trusted-origin and CSP configuration it requires. A first-time reader can find the working asset URLs and test an unused nested page. The copied-files alternative describes a complete public asset set and how to upgrade it together.
- The candidate snippet on the hosted same-site setup renders styled comments and lazy Markdown. A fresh topic, guest post, reply and session reload succeed with the verified configuration. The same snippet loads the matching files and a saved discussion on a fresh page after a real redeploy. Record the browser, topology, configuration spelling and results.
- Installation and troubleshooting guidance distinguishes asset failures, API URL and origin errors, topic referrer checks, and session failures. The upgrade instructions cover compatible API and widget builds, including when a hosted release changes guest sign-in. Use the evidence limits above when reviewing support claims.

## Validation Strategy

Use the shared disposable Netlify installation and a nested publisher page over HTTPS. Record the revision, API origin, browser and cookie mode along with the observed module, stylesheet, dynamic import and API responses. Verify the page by following the proposed guide and repeat the loading and rendered discussion check after publishing the next deployment. Reuse existing hosted guest, owner and moderation evidence where the same deployment and configuration cover the required checks. Review the copied-assets instructions against the verified production file tree and the final documentation against the settings that ship.
