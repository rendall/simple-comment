# Mixed sessions and routing rehearsal

Local evidence for [#534](https://github.com/rendall/simple-comment/issues/534) T05 and T07, for use in [#500](https://github.com/rendall/simple-comment/issues/500). This covers the [approved matrix](widget-api-origin-checklist.md). Hosted rehearsal remains separate.

## What installers should expect

In this browser, a widget on a sibling HTTPS host shared Service Home’s signed-in identity. Logging out of that widget also signed the operator out of Home. An unrelated publisher started signed out, even with Home signed in. Logging out there left Home signed in.

Partitioning depends on the top-level site and cookie host. Separate origins or ports alone do not ensure separate sessions. Check the behavior in the browsers and privacy settings visitors use. A client must permit partitioned cookies for this cross-site flow. Keep browser protections enabled.

## Observations

Each row used one unchanged build, service host, nondefault HTTPS port, browser context and configuration per run. Only the two publisher origins were authorized for cross-origin use. The test used `PARTITIONED_COOKIES=true`, synthetic accounts, a seeded discussion and two held comments. It checked the identity using credentialed `GET /verify`, saved authors in MongoDB, and rendered posts after reload.

| Context | Result |
| --- | --- |
| Service Home | Signed in as the owner, posted in Test, reloaded and approved the first held comment. |
| Same-origin widget | Verified the owner, posted and reloaded. Widget logout left Home signed out (401). Signed back in at Home. |
| Same-site sibling widget | Verified the owner, posted and reloaded. Widget logout again left Home signed out (401). Signed back in at Home. |
| Unrelated widget | Started signed out (401). Posted as a guest, reloaded, signed out and repeated with a separate registered account. Verified sign-out (401) and returned to Home. |
| Home after unrelated logout | Verified the owner, approved the second held comment, signed out and confirmed 401. |

Both approval requests returned 200 and published the reviewed comments in MongoDB. An untrusted sibling of the unrelated publisher attempted a credentialed comment write. An authorized publisher attempted first-visit creation from a restricted page. Both returned 403 at the service. Neither created a record or retried a write elsewhere.

## Reproduce

Run `node scripts/test-widget-sessions.ts` from the project root with dependencies installed, Chromium on PATH, OpenSSL and MongoDB Memory Server’s 8.2.1 binary available. The [test](../../scripts/test-widget-sessions.ts) builds the applications and Functions, pins the local fixture certificate, and uses isolated data. It runs once for `*/.netlify/functions` and once for `*/api/v1`. The latter maps internally to the same handlers, including `POST /api/v1/comment/{id}/approve`. No public redirect or backend path change is involved.

Observed with application source at `1d86e77` on Linux with Node 24.23.0 and headless Chrome 156.0.8078.79, using a fresh browser context with default cookie settings. The isolated test container required the browser process flag `--no-sandbox`. No cookie or tracking protection flags were changed. These local observations do not establish support in other browsers or validate a hosted operator’s configuration.
