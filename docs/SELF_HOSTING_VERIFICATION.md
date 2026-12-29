# Independent hosting verification

[Installation guide](INSTALLATION_SELF_HOSTED.md) · [Plan](plans/independent-hosting.md) · [Checklist](plans/independent-hosting-checklist.md) · [Issue 480](https://github.com/rendall/simple-comment/issues/480)

## Evaluation

The local production stack passed fresh installation, two-site browser use, disconnected operation and recovery with disposable data. It is ready for operator evaluation. Keep release approval pending independent acceptance on the target hardware and proxy, hosted Netlify checks and the project's release decision. No shared deployment, production database or real email service participated.

The branch started from `43d371c`. Production code and tests through `0468fc4` were exercised on Linux x86-64 with four available CPUs, 16 GiB RAM, rootless Docker 29.9.2, Compose 2.40.3, Node 24.23.0, Yarn 1.22.22 and Chromium 156.0.8078.79. The database was MongoDB Community 8.0.40 in Compose and 8.2.1 for native tests. A subsequent refresh of master at `4c9ebae` changed the release roadmap only.

### Follow-up to the technical review

The [review of `3272ead`](https://github.com/rendall/simple-comment/pull/605#issuecomment-8188120812) identified three problems and an ambiguity in wildcard validation. The original measurements below refer to the first rehearsal. The follow-up through `21e8a20` used the same toolchain.

- A failed database dump (exit 42) and a failed settings archive each returned 0 from the old instructions when the restart succeeded. The new `sh standalone/backup.sh` preserves failure and tries to restart after a successful stop. `node --test standalone/backup.test.ts` covers nine cases using a Compose stub, including corrupt output, missing private files and simultaneous dump and restart failures. A real Compose rehearsal restored both users and all three discussion records to an empty volume, then verified the existing session and held reply.
- A disposable database with no parent index and a conflicting nonunique comment ID index reproduced the misleading startup failure. The compiled server now reports all unresolved requirements. The regression checks that the conflict is visible, the private index name stays out of logs and the missing parent index stays absent.
- The previous wildcard replacement built a sample hostname for the shared matcher. It did not escape user input. Startup now explicitly rejects a second wildcard. Credentialed preflight checks cover the whole-label and prefix forms, a deeper host and an unmatched prefix.
- Both full validation paths call `yarn run ci:build`. The updated command passed 66 build checks and all 10 standalone test groups, including the five HTTP groups previously run on their own. A separate engineering review checked failure propagation and parity. Browser and Compose rehearsals remain separate.

### Integrating Connect later

[Draft #602](https://github.com/rendall/simple-comment/pull/602) is separate work. In a disposable combination of `3272ead` and `a3cd5d56`, resolving the Service Home conflict alone left two 404s, Netlify instructions and no loopback embed. The following changes were tested only in disposable copies, including a repeat with `21e8a20` and `a3cd5d56`.

1. Keep the standalone mode and local help when mounting Connect. Pass the mode to the installation and settings components. Use the canonical page origin for standalone embeds, including loopback, and give local instructions for changing `.env` and recreating the app.
2. Register `website-access` through the shared handler service, with the exact hyphenated route. Extend the HTTP fixture and public asset list to serve the generated `site-classification-<hash>.js` chunk. Keep unrelated files and maps private.
3. Rerun these checks on the actual integration candidate. Chromium on local HTTPS distinguished recognized and unlisted sites, loaded the classifier, generated a working embed and showed the local settings instructions. An anonymous access check returned 401. On HTTP loopback the code used the correct host and port. The combined build still needs its own packaging and hosted verification.

## Architecture and provider boundaries

| Area                  | Standalone behavior                                                                                                                                                                                                                                           | Existing hosted behavior                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| HTTP                  | Node's HTTP server retains encoded request targets, header multiplicity and query values. It maps six routes to the existing functions. Only the public asset inventory is served.                                                                            | Netlify continues to invoke the function exports.                                                                         |
| Application           | One warmed MongoDB service and one loaded moderation list for the process. Reused index checks run before listening.                                                                                                                                          | Per-function initialization, lazy bundled terms, optional Blobs fetch and production build-time database setup.           |
| Browser               | The same Vite production entries and automatic module-origin routing, with separate output in `standalone/build/dist`. Home handles private hosts, supplies offline help and disables release requests.                                                       | The Installation Assistant, existing API address options, release marker and administrator update check remain available. |
| Optional integrations | The existing mail adapters run only when configured. No version, Blobs, CDN, hosted font, analytics or remote identity requirement. A remote MongoDB URI, public DNS or public certificate service may introduce network dependencies chosen by the operator. | The guided route uses GitHub, Netlify, Atlas and optional mail or private terms services.                                 |
| Supply                | The build uses locked packages, Vite and webpack. Docker normally obtains the Node and MongoDB images and Yarn downloads packages. The runtime can be moved and restarted entirely from local artifacts.                                                      | The regular build scripts and publication directories are independent of standalone output.                               |

The adapter uses the maintained Node HTTP parser and the application's own route and policy checks. A second framework would add another layer of URL, header and body handling. A static proxy alone could not execute the existing backend. No new runtime package, API version, database model, widget entry or external authentication system was introduced.

## How to repeat the checks

Use a clean checkout and disposable machine. The browser scripts need Chromium, OpenSSL and local TCP listeners. MongoDB tests can use an installed MongoDB 8.2.1 binary by exporting `MONGOMS_SYSTEM_BINARY` with its absolute path. Otherwise the test helper can download it.

```sh
yarn install --frozen-lockfile --production=false
yarn test:standalone
yarn test:standalone:browser
yarn --silent perf:assets standalone/build/dist --check-budget
docker pull mongo:8.0
docker build -t sc-evaluation .
node scripts/test-self-hosted.ts --image sc-evaluation
git fetch origin refs/heads/master && yarn run ci:local --base FETCH_HEAD
```

The optional image test uses two randomly named Compose projects with separate temporary settings and volumes, then removes those projects and volumes. It uses prebuilt local images only. The native test launches the same production entry with isolated databases. The installed browser trusts the test certificate for this fixture only. The browser's network events are checked for third-party page requests. The harness keeps unrecognized origins on a loopback proxy without a CONNECT tunnel.

### Build environment qualification

The Cloud computer uses a managed HTTPS proxy. In the first build, Yarn correctly rejected the proxy certificate inside the official Node image. For the restart, recovery and upgrade rehearsals, a temporary build file mounted this environment's CA as a BuildKit secret during dependency installation. Those two images started with `5789d91ce337` and `98f73ccbdb50`. The shipped Dockerfile now supports an optional `registry_ca` secret for this situation. Normal public registries need no override. The direct registry path outside this proxy remains unverified.

For a trusted private registry CA, put the following in a local `compose.override.yaml` alongside `compose.yaml`. Set `REGISTRY_CA` to the absolute path of the public certificate in PEM format outside the source directory. Use only a CA you independently trust. The setting affects Yarn installation only. Configure Docker's own trust separately if needed for base images.

```yaml
services:
  app:
    build:
      secrets: [registry_ca]
secrets:
  registry_ca:
    file: ${REGISTRY_CA:?}
```

The final clean installation used the shipped Dockerfile, this override with the environment's `CODEX_PROXY_CERT` variable in place of `REGISTRY_CA`, and the guide's unmodified Compose commands. The directory was named `clean-build`. Both `APP_PORT` and the loopback public address used port 3210. The resulting image started with `a3651d0c786b` and returned 200 from readiness. The app ran with neither the build secret nor its environment variable. TLS verification stayed enabled throughout. The equivalent direct build is `docker build --secret id=registry_ca,src="$REGISTRY_CA" -t sc-evaluation .`.

## Results

| Exercise                         | Observation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh installation               | A source-only directory, `sh standalone/init.sh`, synthetic owner email and private test phrase, then Compose. No account, Atlas URI or provider token. The app ran as UID 1000 on a read-only filesystem. Only 127.0.0.1:3000 was published.                                                                                                                                                                                                                                                   |
| Database authorization           | Anonymous reads failed with MongoDB code 13. The app account had only `readWrite` on `simple-comment`. Verified `parentId_1`, `id_1`, `discussionId_1`, `isApproved_1` and `id_unique` in addition to default indexes.                                                                                                                                                                                                                                                                          |
| Native installation              | Copied the compiled directory and initialized settings into a new directory without `node_modules`. Ran `node --env-file=.env standalone/build/server.cjs` with a separate authenticated local MongoDB user. Verified readiness, Home, owner login, session verification and SIGTERM exit 0.                                                                                                                                                                                                    |
| HTTP and failure paths           | Eight standalone test groups passed including the real six handlers, guest Bearer access, Basic challenge, duplicate and spoofed headers, repeated queries, encoded paths, UTF-8 and body limits, static exclusions, compression, configuration and secret handling. A one-off container with a public HTTP URL exited with the expected setting name. Unreadable and malformed explicit terms fail closed.                                                                                     |
| Proxy                            | Nginx 1.30.9 in a local container passed `nginx -t` with the guide's location block. A locally trusted certificate on 127.0.0.1:3443 exercised Home, Secure HttpOnly owner cookie, verify, creation and retrieval of `/hello/a%20story/`, posting and logout.                                                                                                                                                                                                                                   |
| Browser, both native and Compose | Signed in, changed owner display name, posted from Home, viewed offline help, used the exact Connect HTML and prepared-discussion module on a separate HTTPS listener. Selected the prepared discussion and created a pathname discussion on a nested page with a query. Confirmed Markdown, guest posting and reload, registration, nested reply, edit into a private-term hold, public redaction, approval, counts, manual unpublishing, republishing and logout.                             |
| Browser sessions                 | Same-site sibling HTTPS hosts shared the Strict session. An unrelated HTTPS site used a separate Secure, HttpOnly, SameSite=None, Partitioned session. A disallowed origin in the same partition sent a cookie but the write returned 403 and the response was inaccessible. No external page requests.                                                                                                                                                                                         |
| Secrets                          | Checked the packaged files and container logs for the synthetic signing key, passwords, MongoDB URI, owner email and term. No matches. No MongoDB root credential in the app environment. Direct requests for private settings, source maps, server bundle and fixtures returned 404.                                                                                                                                                                                                           |
| Restarts and rollback            | Reused the original owner cookie, guest post and held owner reply after app restart, database restart, image rebuild, rollback to the first image and reapplication of the update. During the database outage, liveness returned 200 and readiness 503. Readiness recovered automatically.                                                                                                                                                                                                      |
| Recovery                         | Stopped the writer, used the guide's archive commands, restored to an independent empty volume with MongoDB tools 100.20.1. Three discussion/comment records and two accounts restored with zero failures. Verified login, published and held replies and signed-out redaction. A second restore into populated storage was refused. Rechecked trusted settings extraction with `tar -xzpf` under umask 077. Settings remained mode 0600, the private directory 0700 and the mounted list 0644. |
| Disconnected installation        | Cold-started the recovered service with only its internal storage network. The route table had no default route and the connectivity control returned `ENETUNREACH`. Owner authentication, existing discussion reads, guest creation, posting, private-term holds and anonymous redaction succeeded. Repeated after updating the image.                                                                                                                                                         |

For the isolated network check the disposable Compose override was as follows.

```yaml
services:
  app:
    networks: !override [storage]
    ports: !reset []
```

With the override alongside the original Compose file, use `docker compose -f compose.yaml -f isolated.yaml up -d --no-build --pull never --wait`. Run HTTP checks inside the app container using `docker compose exec -T app node` with a local script on standard input. The test used the default loopback URL, an owner login, a new topic, a guest comment, an owner reply containing the private marker, and authenticated and anonymous topic reads. The browser matrix ran separately with local HTTPS listeners. It did not rely on an internet connection to a hosted site.

## Resources and widget budget

Read PID 1's `VmRSS` in each container and sampled user plus system ticks in `/proc/1/stat` over idle intervals with the regular health check enabled. Rootless Docker reported a shared cgroup in `docker stats`, so those aggregate figures were excluded. These measurements cover the long-lived processes, excluding the Docker daemon, OS cache outside process RSS, transient probe processes, builds and the reverse proxy.

| Component | First build after light use                | Updated image after light use  | Image size from Docker             |
| --------- | ------------------------------------------ | ------------------------------ | ---------------------------------- |
| Node      | 85.4 MiB RSS, 0.05% of one core over 60 s  | 76.8 MiB RSS, 0.13% over 90 s  | 222 MiB, including Node and Debian |
| MongoDB   | 202.9 MiB RSS, 5.61% of one core over 61 s | 199.7 MiB RSS, 1.38% over 90 s | 908 MiB                            |

These are small, variable samples with two users and one discussion. The app directory in the updated container was 2,653,311 bytes. The last Home help edit increased this to 2,653,345 bytes in the clean installation. WiredTiger cache was configured at 0.25 GiB. Cache size is not a process memory cap. Allow headroom for traffic, growing indexes, write bursts, backups and operating system services. No load or long-duration capacity claim follows from these readings.

```sh
for service in app mongo; do
  docker compose exec -T "$service" sh -c '
    grep -E "VmRSS|VmHWM" /proc/1/status
    awk "{print \$14+\$15}" /proc/1/stat
    getconf CLK_TCK
    date +%s'
done
```

At the same automatic API setting on `43d371c` and this branch, the widget JavaScript, CSS and deferred Markdown module had identical SHA-256 digests. Both HTTPS browser modes requested one initial widget JavaScript file. Service Home loads independently.

| Widget assets | Measured bytes, both builds | Approved limit |
| ------------- | --------------------------: | -------------: |
| Initial raw   |                     224,329 |        228,000 |
| Initial gzip  |                      70,017 |         74,000 |
| Combined raw  |                     325,305 |        332,000 |
| Combined gzip |                     111,282 |        117,000 |

Use Node 24.23.0, Vite 6.4.6 and the repository reporter with gzip level 6. The baseline used `SIMPLE_COMMENT_API_URL='*/.netlify/functions' yarn build:frontend` and `yarn --silent perf:assets dist --check-budget`. The CI build uses the different, page-relative API setting.

## Hosted compatibility and outstanding work

- The original full local run against refreshed master passed. It covered the frozen install, validation routing (8), lint, formatting, type checks, production Netlify builds, budgets and artifact tests (71), environment (10), backend (1,291), frontend unit (401) and components (297). See [the draft PR](https://github.com/rendall/simple-comment/pull/605) for the latest engineering run and outstanding hosted evidence.
- In a separate clean source copy, `node scripts/build-netlify.mjs` with no application settings produced the Installation Assistant and an empty functions directory. A second build with synthetic production-context settings and disposable MongoDB ran setup and produced Home, all six functions and the usual version-check capability. The marker script ran with filtering off. No deploy was made.
- Extra Netlify CLI browser diagnostic `node scripts/test-widget-sessions.ts` passed the default path on the first run. A custom-prefix run observed two refused first-visit requests instead of the expected one after session restoration. The same assertion failed on clean `43d371c` with the same dependencies. A branch repeat also saw it on the default route. Both writes returned 403. The original assertion remains unchanged. This diagnostic is outside the green CI parity run.
- Existing build warnings include a dynamic MongoDB driver dependency and a Node punycode deprecation. Separate Markdown checks found the same 25 decorative icon warnings in README, heading punctuation in the guided installation and table formatting in the configuration reference as on the baseline. The new guides and planning documents passed.
- Independent review led to separate native output, explicit checks for the deferred module, safer failure logs, clearer restart instructions and single-pass construction of decoded form fields. Keep the existing session diagnostic under investigation. Live provider delivery, hosted Netlify, real DNS and certificate renewal, non-Chromium browsers, other CPU architectures, prolonged load and upgrades across incompatible database versions remain unverified. Only the maintainer can approve hosted acceptance and release under [the project conventions](norms/implementation.md#release-readiness-before-merging-into-master).
