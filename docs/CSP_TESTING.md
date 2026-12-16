# Widget Content Security Policy tests

Run the Chromium matrix from the repository root with the usual Node.js and Yarn versions, the development dependencies (including Netlify CLI), Chromium and OpenSSL available. The MongoDB test harness uses its cached test binary or downloads it on the first run. You can point it to an existing matching binary with `MONGOMS_SYSTEM_BINARY`.

```sh
yarn run test:csp --report /tmp/simple-comment-csp.json
yarn run test:csp --require-all
```

Pass `--browser /path/to/chromium` to select an executable. The regular run fails when a control probe, required widget behavior or unrecognized policy gap fails. It lists reproduced compatibility gaps separately. The strict run also exits nonzero while any such gap is present. Use the same command after the fixes in [#487](https://github.com/rendall/simple-comment/issues/487) and verify the combined policy on an authorized HTTPS host.

## What the suite exercises

The runner builds with the production Vite and Functions configs in a temporary directory. A loopback HTTPS fixture serves the ordinary three-element embed on a publisher origin and serves the production module, stylesheet and fonts from a distinct service origin. Functions use a disposable MongoDB instance and synthetic users. Each profile gets a fresh browser context. The combined profile also runs on a separate site with partitioned cookies enabled. The browser verifies the request's `Sec-Fetch-Site`, the cookie's `Partitioned` attribute and the session restored after reload.

The publisher sends an enforcing `Content-Security-Policy` response header. The runner compares the header Chromium received with the intended value. A separate control page with the same header tests inline script, eval, stylesheet and inline style forms, and intentionally disallowed script, CSS, font, API and image origins. It checks both the outcome and the corresponding browser violations. The widget page records its own violations from before startup through interactions, so the control probes cannot be mistaken for widget failures.

The tested widget must render a seeded comment using deferred Markdown and the intended loaded fonts. The suite holds the intercepted topic request while it inspects loading styles and seeds the discussion. It waits for the generated avatar to replace the placeholder and checks for a 48 px natural width when decoding succeeds. The write profiles also create a real guest session, post a top-level comment and reply, reload to verify persistence, and delete the top-level comment. While deletion is pending, the suite compares the skeleton body height and computed maximum height with the recorded 32 px no-CSP baseline for this fixture. The JSON report records exact headers, build artifact hashes, browser version, control results, browser-visible evidence and service response statuses.

## Baseline matrix

`S` is the exact HTTPS service origin, including its port. The other test origin serves the intentionally disallowed assets. These profiles measure the ordinary widget embed in this fixture. A publisher integrating the widget must account for its own site's resources when choosing a policy.

| Profile                             | Restriction                                                                                                 | Observed result                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `no-policy`                         | No CSP header                                                                                               | Pass                                                                                         |
| `no-inline-script`                  | `script-src S 'unsafe-eval'`                                                                                | Pass                                                                                         |
| `no-eval`                           | `script-src S 'unsafe-inline'`                                                                              | Pass                                                                                         |
| `script-origin`                     | `script-src S 'unsafe-inline' 'unsafe-eval'`                                                                | Pass                                                                                         |
| `stylesheet-origin`                 | `style-src S 'unsafe-inline'`                                                                               | Pass                                                                                         |
| `no-inline-style-elements`          | `style-src S 'unsafe-inline'; style-src-elem S`                                                             | Inline style elements blocked. Loading animation absent.                                     |
| `no-inline-style-attributes`        | `style-src S 'unsafe-inline'; style-src-attr 'none'`                                                        | Inline style attribute blocked. Measured styles retained.                                    |
| `font-origin`                       | `font-src S`                                                                                                | Pass                                                                                         |
| `connection-origin`                 | `connect-src S`                                                                                             | Pass                                                                                         |
| `image-origin-with-data`            | `img-src S data:`                                                                                           | Pass                                                                                         |
| `image-origin-without-data`         | `img-src S`                                                                                                 | Data avatars blocked.                                                                        |
| `combined-origin-restricted`        | `default-src 'none'; script-src S; font-src S; connect-src S; style-src S 'unsafe-inline'; img-src S data:` | Pass                                                                                         |
| `combined-strict-styles`            | Combined policy with `style-src S; style-src-attr 'none'`                                                   | Both inline style restrictions triggered. Loading animation absent.                          |
| `combined-strict-styles-and-images` | Strict styles and `img-src S`                                                                               | Loading animation absent and data avatars blocked. Both inline style restrictions triggered. |
| `cross-site-partitioned`            | Combined origin-restricted policy on a separate site with partitioned sessions                              | Pass                                                                                         |

The baseline used the production build from `8689205` with Chromium 156.0.8078.79, Node 24.23.0 and MongoDB 8.2.1. Ten profiles passed without widget violations and five exposed compatibility gaps. All eight write profiles authenticated, posted, replied, restored the session on reload and deleted successfully.

- **Inline style elements.** The blocked elements coincided with the loss of the loading skeleton's CSS animation. The computed animation name changed from the Svelte-scoped skeleton animation to `none`.
- **Inline style attributes.** The widget emitted a `style-src-attr` violation. Chromium retained the 160 px loading spacer and the 32 px applied deletion skeleton height and maximum height measured with the same fixture under no CSP. The violation still counts as a gap.
- **Data images.** With `img-src S`, the widget's avatar generated an `img-src` violation and decoded to zero natural width. The avatar's 40 px layout slot remained. With `img-src S data:`, the same avatar decoded at 48 px natural width.

The combined origin-restricted profile allowed the service origin for scripts, stylesheets, fonts, API connections and images. It also allowed inline styles and `data:` images. Scripts and deferred Markdown ran without inline JavaScript or eval allowances. The observed style and avatar failures provide the regression targets for [#487](https://github.com/rendall/simple-comment/issues/487). Installation documentation can use this evidence after the hosted verification for that follow-up. [#435](https://github.com/rendall/simple-comment/issues/435)

## Cypress comparison

An isolated check with Cypress 15.21.2 and headless Chromium 156 served an HTTP header of `default-src 'none'; script-src 'self'; style-src 'self'; frame-ancestors 'none'`. The page included an inline script that set a marker and an inline style that set the body color. An `onBeforeLoad` listener recorded `securitypolicyviolation` events and their `originalPolicy`, with nonce values redacted.

| Cypress setup                                                                         | Observed behavior                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default                                                                               | The inline script ran and neither probe emitted a violation.                                                                                                                                                |
| Isolated `experimentalCspAllowList: ["default-src", "script-src", "script-src-elem"]` | Both inline probes were blocked. Events reported `default-src 'none' 'nonce-REDACTED'; script-src 'self' 'nonce-REDACTED'; style-src 'self'`. The runner had inserted nonces and removed `frame-ancestors`. |

The matrix uses ordinary Chromium because it needs the original enforcing header. The Cypress result applies to this pinned runner and probe. The browser suite covers local Chromium only. Hosted browser environments, other browser engines, Trusted Types, frame embedding restrictions and the optional single-script embed ([#483](https://github.com/rendall/simple-comment/issues/483)) are unverified here. See the [Cypress CSP reference](https://docs.cypress.io/app/references/content-security-policy).
