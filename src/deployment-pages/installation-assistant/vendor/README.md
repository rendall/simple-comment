# Installation Assistant domain classifier

The assistant serves the self-contained browser ES module from [tldts 6.1.86](https://www.npmjs.com/package/tldts/v/6.1.86). This is the same release already pinned transitively in the repository's lockfile. Its MIT terms are in `TLDTS-LICENSE.txt`. Its generated suffix data comes from the [Public Suffix List](https://publicsuffix.org/list/), distributed under the Mozilla Public License 2.0 in `PUBLIC-SUFFIX-LIST-LICENSE.txt`. The [corresponding npm source package](https://registry.npmjs.org/tldts/-/tldts-6.1.86.tgz) contains the generated trie at `package/src/data/trie.ts` and the upstream source map.

| File                                     | SHA-256                                                            |
| ---------------------------------------- | ------------------------------------------------------------------ |
| Upstream `package/dist/index.esm.min.js` | `5cf7636bb2009c3a47b8bdc7990c0af79b547e17e865c3a04bea7f6060697250` |
| Served `tldts-6.1.86.js`                 | `a73a41d9988771b11eac5d58e2e09fcc58a105ea681c9856452a2f3f0ce4787f` |

To refresh, download a pinned release from the npm registry and verify its integrity against registry metadata. Extract `package/dist/index.esm.min.js` and the upstream `LICENSE`. Copy the module here as `tldts-<version>.js`, omitting only the final `sourceMappingURL` line so a local debug session does not request an unavailable map. Update the version, source links, both checksums, license notices, assistant import and exact Prettier ignore entry. Run the assistant classification and build-boundary checks, including recognition of `netlify.app` and `github.io` as private suffixes.
