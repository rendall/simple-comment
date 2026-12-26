# Report the result of moderation terms validation

[Issue #538 and writer evidence](https://github.com/rendall/simple-comment/issues/538#issuecomment-7807348966) · [Walkthrough #537](https://github.com/rendall/simple-comment/issues/537)

The maintainer approved the combined tooling plan and checklist in the project conversation with distinct outcomes for absent and empty files. The maintainer and PM own the guide. This CLI change leaves deployment, storage, server policy and the reader’s runtime fallback unchanged. Local validation cannot establish which terms a running deployment uses.

## Acceptance

| ID | Input to `yarn run validate:moderation-terms` | Output | Exit |
| --- | --- | --- | --- |
| A1 | At least one active term | ✔ Moderation terms validated successfully. Green when supported, readable as plain text. | 0 |
| A2 | Empty, blank or comments only | No active terms found in moderation-terms.txt. | 0 |
| A3 | Optional file absent | Optional moderation-terms.txt file not found. | 0 |
| A4 | Invalid or unreadable file | A fixed error on stderr without success text. | Nonzero |

Only A1 receives success styling. Never print terms or private file contents.

## Report one file read · behavior · C1–C2, T1

- [x] C1 [reader] In `src/lib/moderation-terms.ts` distinguish ENOENT from a parsed empty list in one read. Keep `readModerationTerms` returning an empty list for either. A2–A4, T1.
- [x] C2 [CLI] Point the existing command at `scripts/validate-moderation-terms.mjs` and use Node terminal support for the populated outcome. A1–A4, T1.
- [x] T1 [checks] Exercise the command on isolated synthetic files. Check status, both streams, private content, color support and plain output. A1–A4. The three new tests failed before implementation. All seven reader and command tests passed afterward. The Yarn command passed all five input cases with forced and disabled color. Independent checks included invalid UTF-8, NUL and unreadable paths.

## Verify and hand off · mechanical · V1–V2, R1

- [x] V1 [CI] Run full local CI and check the focused diff against the #533 branch. A1–A4.
- [ ] V2 [review] Verify the focused PR, target and applicable checks. Share sanitized results with #538 writers. Keep editorial acceptance separate. A1–A4.
- [ ] R1 [governance] After acceptance archive the combined plan and checklist in `docs/archive/`. Preserve decisions, evidence and deferrals, repair links and mark complete in the archive.

**V1 evidence.** The Netlify preflight fixture needed the new CLI file alongside the reader. With the fixture updated, the original rejection assertion passed and full local CI passed on Node 24.23.0 and Yarn 1.22.22. All four asset measurements matched e834747. Independent review confirmed the private-safe outcomes and unchanged runtime behavior.
