# Custom Vite configuration checklist

Source plan: [Custom Vite configurations](custom-vite-config.md)

- [x] C01 `[build]` Move the default config and add the native selector in `vite.config.ts`. Explain the reserved file beside its detection.
  - Trace: “with the same settings and behavior” and “Select an existing custom config with Vite's native loader” (In Scope).
  - Validate with T01 and T03.
- [x] C02 `[docs]` Document config ownership, selection, commands, and a working extension in `docs/DEVELOPMENT.md`. Link it from the installation guide.
  - Trace: “keep the canonical example and upgrade guidance in `docs/DEVELOPMENT.md`” (In Scope).
  - Validate with T02.
- [x] T01 `[validation]` Compare default build artifacts with the base and run local CI on the pinned toolchain.
  - Trace: “Compare production frontend output against the base” (Validation Strategy).
  - All 42 default build files matched the base. The build and asset gates passed. A reduced-concurrency run passed all 1,477 application tests after the initial backend timeouts. [Validation evidence](https://github.com/rendall/simple-comment/pull/472)
- [x] T02 `[validation]` Run the documented extension and inspect the custom pages and widget assets.
  - Trace: “Build the documented example as written and inspect HTML and embedding asset paths” (Validation Strategy).
- [x] T03 `[validation]` Verify async replacement, build, dev and preview selection, working directory independence and malformed-config failure. Remove disposable fixtures.
  - Trace: “Run a different async replacement via build, dev, and preview” (Validation Strategy).

## Behavior Slices

| Goal | Items | Type |
| --- | --- | --- |
| Select the upstream default or adopter config | C01, T01, T03 | behavior |
| Document and verify an adopter-owned site | C02, T02 | behavior |
