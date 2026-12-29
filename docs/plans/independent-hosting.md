# Independent production hosting

## Goal and intent

[Issue 480](https://github.com/rendall/simple-comment/issues/480) describes an operator who wants to run the whole service on one Linux machine. After acquiring software, they can install, use and recover it without provider accounts. The maintainer commissioned this isolated experiment, authorizing planning, checklist and implementation without intermediate approval. The existing release process, engineering review and security and performance policies still apply.

## Scope and design

- Build the production widget and Service Home using automatic module-origin routing. Keep the public asset paths and API prefix. Adapt Node HTTP to the six existing handler modules. Use their existing policy, authentication, cookies, data, moderation and notification code. Share the database service in the long-lived process. Reuse the index inspector before listening.
- Ship the compiled server and static files in a non-root Node container, with an authenticated MongoDB Community container, a persistent volume and local configuration. Support an operator-managed MongoDB via the same native server. Use the operator's reverse proxy for TLS.
- Separate server-only settings and private terms from build inputs. Keep version requests off in standalone Service Home. Retain the guided Netlify installation, its version checks and optional provider integrations.
- Node's maintained HTTP parser exposes raw request targets and duplicate headers. An Express or Fastify router adds another parsing and error layer to an already routed API. A static proxy alone cannot execute the handlers. Bundling with the existing webpack setup avoids shipping the development dependency tree or introducing a second runtime toolchain.
- Out of scope are shared deployments, publishing, changes to the license or release workflow, database migrations, a second API, new mail providers, high availability and an automatic updater.

## Acceptance and evidence

- AC1. Clean local installation, safe defaults, useful startup failures, repeatable index preparation and durable secrets. Verify via configuration tests, container and native startup, conflicting input and readiness probes.
- AC2. Preserve authentication, privacy, trusted origins, cookies, API responses, raw paths and existing functionality. Check focused HTTP tests, application suites and browser journeys on separate TLS origins. Reject ambiguous credentials and prevent forwarding headers from changing provenance.
- AC3. Serve a working local Home and public embed without mandatory outbound requests. Verify owner and account actions, pathname and selected discussions, guest and registered participation, Markdown, replies, edits and moderation including private terms. Exercise disconnected operation. Compare production assets and initial requests under the performance and embedding policies.
- AC4. Demonstrate restart, rebuild, backup and isolated restore. Record reproducible commands, exposure, resource measurements, limitations, recovery and update instructions.
- AC5. Preserve Netlify support. Exercise full local parity, including Netlify artifacts and guided installer, and obtain independent engineering review. Record outstanding browser, platform and hosted checks with their scope.

## Acceptance ownership

The maintainer and tech lead own release decisions, hosted verification and final acceptance under #480. Hold integration pending those steps. This experiment permits a draft PR only. Keep the [checklist](independent-hosting-checklist.md) active until acceptance.
