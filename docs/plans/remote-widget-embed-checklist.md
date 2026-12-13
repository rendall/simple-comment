# Remote widget embed

The [scope and acceptance criteria in #468](https://github.com/rendall/simple-comment/issues/468) are the implementation plan for this checklist. The browser test uses two local origins, a production build and synthetic API responses. The maintainer owns hosted verification.

- [x] Publish the default widget typography in the shared stylesheet. Preserve showcase typography, inherited font overrides and the host page's styles.
- [x] Document the three-element remote embed. Use the existing absolute API URL, trusted-origin and session settings.
- [x] Verify the production embed in Chromium across two origins. Check stylesheet, font and chunk requests, rendered typography, customization, API routing, posting, replies and reload. Run regression checks and asset budgets.
  - Chromium 158 used the production build on two loopback origins with the real Functions handlers and a disposable MongoDB database. The stylesheet, module, lazy Markdown and all six Plex faces loaded from the server. Host text retained its font, all three inherited font overrides worked, and the server showcase retained its Plex interface. Owner sign-in, first discussion creation, posting, replying and reload passed.
  - The pinned Node and zlib budget check passed for the absolute-API build and the default build. The absolute-API build used 71,047 initial gzip bytes and 113,210 combined gzip bytes.
