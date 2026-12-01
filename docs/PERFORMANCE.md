# Performance

## Production asset report

From a checkout with the reporter, use the Node version in `.nvmrc` and Yarn 1. Build the production embed with a fixed API URL so that both revisions use the same build input.

```sh
yarn install --frozen-lockfile --production=false
VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions yarn run build:frontend --mode production
yarn --silent run perf:assets dist
```

The report is JSON. It lists each measured file and the raw and gzip byte totals in two groups.

- **Initial** starts at `js/simple-comment.js` and `css/simple-comment-style.css`, follows local static imports and re-exports, and includes any widget preloads you supply.
- **Deferred** follows the regular embed's literal dynamic imports and the dependencies in their Vite preload tables. The current regular embed uses this path for Markdown. Files already counted in the initial group contribute zero additional deferred bytes.

The reporter measures JavaScript and CSS. It counts each file once and gzips each file separately at level 6 with Node's bundled zlib. Demo page assets, source maps, fonts, API responses, and HTTP overhead are outside this measurement. The totals describe the build under the reported compression settings. [Public embed contract](INSTALLATION.md#embed-the-widget)

If the host page explicitly preloads a widget asset, include its path relative to the build directory. Repeat `--preload` for additional files.

```sh
yarn --silent run perf:assets dist --preload assets/extra-widget-module.js
```

## Compare builds

Build each revision with its own lockfile and the same production options. Keep the report's Node and zlib versions and the preload list consistent across the comparison. Run the same command against each directory from the checkout that contains the reporter.

```sh
yarn --silent run perf:assets /path/to/base/dist
yarn --silent run perf:assets /path/to/candidate/dist
```

A compatible archive can be measured directly. The reporter follows the emitted local module references and Vite preload tables, so the procedure works with archived builds that have no manifest. A Vite manifest can independently verify the inventory. For a scratch build with a manifest, use `yarn run build:frontend --mode production --manifest` with the same API URL and verify that the measured runtime files match the original output before using its metadata. The reporter reads both directories as supplied. It exits with an explanation if a file is missing or the graph contains an unsupported reference, such as a computed import or a CSS `@import` left in the output.

An older eager Markdown build can legitimately report zero deferred bytes because the parser is included in its initial JavaScript. For a revision intended to lazy-load Markdown, check that the report shows the parser in the deferred group. Investigate an unexpected change to that inventory, along with the total effect on a visit that displays comments. [Eager Markdown implementation](https://github.com/rendall/simple-comment/pull/317) · [Lazy-loading comparison](https://github.com/rendall/simple-comment/pull/319)

## Production asset reference

The regular embed was measured at `fe3137e615a7e2c3f9d14756426b6e43c346c7a8` on December 1, 2026. The build used the revision's lockfile, Node 22.22.0, Yarn 1.22.22 and Vite 6.4.5 on Debian 13.6 x86-64. [Measured revision](https://github.com/rendall/simple-comment/commit/fe3137e615a7e2c3f9d14756426b6e43c346c7a8)

The build ran in production mode with `VITE_SIMPLE_COMMENT_API_URL=/.netlify/functions`. The regular embed was measured without extra host preloads. Vite emitted a manifest for verification, and the same runtime files produced identical results in a copy without the manifest. The gzip measurements used level 6 per file and zlib `1.3.1-470d3a2`.

| Asset group                      |   Raw bytes | Gzip bytes |
| -------------------------------- | ----------: | ---------: |
| Initial JavaScript               |     202,609 |     67,049 |
| Initial CSS                      |      14,440 |      2,418 |
| **Initial total**                | **217,049** | **69,467** |
| **Additional deferred Markdown** | **101,698** | **42,163** |
