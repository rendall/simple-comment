# Lazy-load comment Markdown

Status — Scope confirmed for checklist drafting

Historical reference — [PR #317](https://github.com/rendall/simple-comment/pull/317), commit `8680fc5`. This plan is for a separate follow-up after the Markdown implementation is available on the target branch. Its behavior baseline is the approved [issue #315 checklist](comment-markdown-checklist.md). Use the actual eager-loading starting revision for the controlled before-and-after comparison.

## Goal

Reduce the comment widget’s startup download by fetching the Markdown parser when the first visible comment body appears.

## Intent

Readers can start reading comments right away. The widget shows the first comment body as readable text and downloads the formatting code in the background, even when the discussion contains only plain text. When the download finishes, the widget applies the existing renderer to the current comments. A discussion with no visible comment bodies skips the download. If the download fails, readers can keep reading and using the discussion.

## In Scope

- Build the browser parser as a separate JavaScript file that the widget requests through a dynamic import. Keep it out of the files and preloads that the browser fetches at startup. Reuse the same in-flight download and loaded renderer across comments and widget instances on the page. Sharing covers regular and legacy secondary widgets from the same build and asset origin.
- Start the import when the widget renders the first comment body available to the current viewer. Initial, historical, nested, focused, and newly displayed bodies can all start the import. The decision depends only on whether the body is displayed. Hidden or deleted bodies, deletion skeletons, the edit view, and metadata are ineligible.
- Display the comment immediately through escaped text rendering while the parser is pending or unavailable. Preserve readable line breaks and direction, including mixed right-to-left and left-to-right text. Keep the normal editor, comment controls, and visibility rules available throughout loading.
- Verify that the built chunk loads from the widget’s asset origin when the widget is embedded on another site. Keep the current public entry script URLs and deliver the chunk with the rest of the build.

## Out of Scope

- Changes to the Markdown allowlist, parser library, URL rules, storage, edit source, API contracts, or server-side moderation.
- Changes to discussion fetching, viewport-based rendering, or the composer.
- Detecting Markdown syntax before loading, storing renderer hints, or adding a renderer registry.
- Prefetching on page load or idle, background retries after a download failure, and new settings or controls for loading Markdown.

## Acceptance Criteria

1. **Before the first body.** With a cold browser cache, the browser makes zero parser requests while the discussion is loading or has no visible comment bodies. A discussion with only placeholders also skips the request.
2. **First visible comment.** The first visible comment body starts one parser download, including when its source is entirely plain text. Concurrent and later bodies across comments and widget instances reuse that load. Once loaded, all eligible bodies use the eager renderer’s behavior from PR #317, including formatting, links, and plain text.
3. **Updates during loading.** The shared load returns the renderer. Derive the rendered body from the latest source, visibility, editing and deletion state, and renderer availability. A late result cannot restore obsolete or private text. Removing the body or destroying its component during loading must leave it gone after the load settles.
4. **Failure path.** While a download is pending or after a failure, readable, escaped source is sufficient for affected bodies. The widget continues to accept reads and edits. A failed import does not cause a request loop during that page visit, and a fresh page load can try again. A renderer exception affects only that comment. Other comments can still use the loaded renderer.
5. **Build and hosting.** The production build emits a separate parser chunk. No eager browser entry or static preload brings in the parser or dependencies used only by it. The regular and legacy secondary embeds can fetch it from the script’s asset origin, including when the embedding page is on another origin.
6. **Moderation and editing.** A slow or failed browser download has no effect on publication or hold decisions. The editor and API still use the submitted source.

## Risks and Mitigations

- **Formatting arrives after plain text.** Accept the brief presentation change. Keep the comment and controls in place and avoid taking keyboard focus. Use the latest visible source when applying formatting.
- **A separately cached entry refers to an unavailable chunk.** Ship the entry and its chunks together using the existing build. Verify cross-origin loading and exercise the escaped fallback when a chunk is unavailable.
- **Discussions with visible comments still fetch the parser on a cold visit.** The first body can appear while the parser downloads. The total transfer on these visits can stay roughly the same, with extra overhead for a separate file. Record initial and deferred gzipped bytes separately to show what moves out of startup.

## Validation Strategy

- **Unit.** Pass when concurrent callers share one import, later calls reuse its result, and a rejected import stays settled for the page visit.
- **Component integration.** Resolve and reject a controlled loader promise. Pass when plain and formatted bodies trigger the same loader, ineligible bodies skip it, pending and failed comments remain readable and editable, and loaded bodies match PR #317. Cover multiline and mixed-direction source in the escaped fallback. Verify current source and permissions after edits, deletion, viewer changes, and component destruction during loading. Retain the renderer-exception test and confirm that a later comment still formats after an exception.
- **Browser download check.** Add one focused Cypress spec against the production build. With a cold cache, the browser must make zero parser requests before any visible body appears. Use plain text as the first visible body to confirm that its appearance starts one download. Two widget instances on one host page and later visible bodies must reuse the load. Delay or block the request to confirm readable fallback and no retry loop. A fresh page must be able to try again.
- **Build and embed smoke.** Measure the complete initial and incremental deferred gzipped JavaScript graphs from the same starting revision and follow-up build. Count each distinct file once per graph and count a deferred dependency only if it is absent from the initial graph. Keep PR #317’s 108.10 kB eager comment entry as a historical reference. Pass when parser code is absent from the initial graph, initial gzipped JavaScript is smaller, and each of the regular and legacy secondary embeds loads the chunk from the asset origin on a real cross-origin host page.
- **Behavior and contract parity.** Run `yarn run ci:local` and the existing Markdown, RTL, and manual-hold Cypress specs. Confirm full URL labels, raw-source editing, and current-viewer visibility. Record the disposition of every failed required check. Investigate new failures and material worsening of existing failures before completion. Record the existing edit and load-time Cypress failures from PR #317 as baseline evidence if those specs are rerun.
