# Deployment operations

This guide is for maintainers managing an existing Netlify site. For a first installation, follow the [installation guide](INSTALLATION.md).

## Optional Git build filtering

Automatic filtering is off by default. On a Git-connected site, first verify the [rollout and hosted checks](plans/netlify-markdown-build-filter-checklist.md) on an isolated site. Netlify must start the ignore command to make this decision. A quota refusal before startup still blocks a build.

Set `SIMPLE_COMMENT_SKIP_MARKDOWN_BUILDS` for **Builds** in **Production only**. Leave other contexts unset. Branch deploys and Deploy Previews always continue through the filter. Keep previews enabled while GitHub requires their results. Changing branch selection, previews or required checks needs a separate maintainer decision.

1. With `observe`, publish normally. Compare `/.well-known/simple-comment-release.json` against the active production deploy and verify no-store headers. The public marker contains the site name, branch, context and Git SHA. Leave the feature off for private identifiers.
2. With `1`, compare production against the live marker. Only verified repository Markdown changes across the entire range can skip. Shipped copy, earlier unpublished code or inconclusive evidence require a build. Suspend filtering during manual publish changes or uncertain cache behavior.
3. For an environment change, private terms or other external inputs, use an authorized private [Netlify build hook](https://docs.netlify.com/build/configure-builds/build-hooks/) bound to the intended branch. Confirm the branch, trigger it once through the operator's secret manager and check the new published deploy ID and effective change. Verify the hook bypass on an isolated site first. If uncertain, unset the option before rebuilding. Keep hook URLs, credentials and terms out of logs and tickets.
4. To roll back, unset the production option. Normal builds resume. A previously published marker can remain public until replaced.

## Promote a staging candidate

Use this procedure only after staging is authorized and configured. The project keeps production on `master`. Reserve `staging` for one acceptance activity. Provision `staging-2` only for concurrent work. Check branch origins, cookie policy, nonproduction credentials and data isolation before the first promotion. Never develop, resolve conflicts or make commits on these pointers. Never merge from them into any branch. Release from the reviewed PR.

1. **Reserve.** The tech lead maintains one shared assignment record per slot in the project tracker. Check the owner, active PR and current tip. An active or unknown assignment blocks reassignment. Obtain the owner's explicit release or handoff, even for a correction. If occupied, wait or use a separately approved slot. Serialize reservations through the tech lead. A Git lease detects a changed ref. It cannot tell whether a reviewer is using an unchanged one.
2. **Record.** Reserve the slot for the new activity before pushing. Record the slot, owner, PR, walkthrough, release or handoff link, previous full SHA (or confirmed absence), reviewed candidate SHA, source tree, engineering run and time. Confirm `origin` is the intended repository. Use a trusted checkout of [the helper](../scripts/promote-staging.sh) with the reviewed commit available locally. Check `git rev-parse "$candidate^{tree}"` against the record.
3. **Check for skips.** Inspect the full commit message and any relevant PR title and squash text for historical skip directives. The helper refuses marked tips including `[skip netlify]` and `[skip ci]`. Use an already reviewed unmarked equivalent if available, reconciling its tree and inputs. Otherwise stop for a maintainer decision. Never rewrite a reviewed commit or manufacture a change to trigger a build.
4. **Promote once.** Supply the numeric PR and full SHA from the record. Use `new` only when the remote ref is absent. Otherwise use `released:` with the exact previous SHA from the owner's handoff. Run just the applicable command.

```bash
# New slot
bash scripts/promote-staging.sh staging "$pr" "$candidate" new

# Reassign a released slot, including across divergent histories
bash scripts/promote-staging.sh staging "$pr" "$candidate" "released:$previous"
```

The helper uses `--force-with-lease` for that exact ref and expected value. It moves only the staging pointer and prints the candidate tree. On a mismatch, error or no-op, stop and reconcile with the owner. Never copy a newly observed tip into the lease to retry. For an intentional rebuild of an already assigned revision, follow the private hook procedure above after approval.

**Verify and hand back.** Save the promotion output with the reservation. Confirm the actual deploy matches the candidate SHA and tree, then record the Netlify deploy ID, immutable deploy URL, relevant configuration differences, checks and decision. Verify origin-sensitive behavior on the branch URL. Missing, suppressed or failed deployments can leave the old site visible. Hold acceptance until the new deployment is verified. Record owner release before any subsequent handoff.
