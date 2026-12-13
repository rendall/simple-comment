# Remote widget embed

The [scope and acceptance criteria in #468](https://github.com/rendall/simple-comment/issues/468) are the implementation plan for this checklist. The browser test uses two local origins, a production build and synthetic API responses. The maintainer owns hosted verification.

- [x] Publish the default widget typography in the shared stylesheet. Preserve showcase typography, inherited font overrides and the host page's styles.
- [x] Document the three-element remote embed. Use the existing absolute API URL, trusted-origin and session settings.
- [ ] Verify the production embed in Chromium across two origins. Check stylesheet, font and chunk requests, rendered typography, customization, API routing, posting, replies and reload. Run regression checks and asset budgets.
