# Use automatic API routing in new installations

[Issue #535](https://github.com/rendall/simple-comment/issues/535) · [Routing evidence](https://github.com/rendall/simple-comment/issues/534#issuecomment-7813031491)

Rendall approved this [combined plan and executable checklist](https://github.com/rendall/simple-comment/issues/535#issuecomment-8063855518) on 25 December 2026.

## Goal and scope

Give new Netlify installations the API address already supported by Service Home and the hosted widget. Supply the value through setup. Preserve the existing resolver, saved configurations, validation, embedding contract, origin permissions and cookie choices. Existing operators keep control of any change and rollback. Broader Connect and session guidance stays with #448 and #500.

## Acceptance

- **A1** A complete standard export contains nine settings including `SIMPLE_COMMENT_API_URL=*/.netlify/functions`. An incomplete setup remains blocked. Only the API value changes.
- **A2** The hosted guide, preview and manual example agree. Operators can select explicit addresses, publisher proxies or custom paths and revert by restoring their previous setting and rebuilding.
- **A3** Home and an authorized external embed built with this setting reach the service. Missing settings remain invalid. Existing explicit values still take precedence over any automatic choice.

## Checklist

### Behavior · Supply the value and document it

- [x] **C1** `[installer]` Change `deploymentSettings` in the Assistant’s `settings.js` for valid setups. Verify A1 with the exported configuration in `scripts/installation-assistant.test.mjs`, including incomplete setup, client origins and cookie modes.
- [x] **C2** `[docs]` Align the hosted instructions in `docs/INSTALLATION.md` and `docs/CONFIGURATION.md`. Check the masked screenshot, override and rollback steps and keep the intentional local proxy example. A2.
- [x] **T1** `[integration]` Exercise the generated setting with a production build of Home and an external embed. Check API destinations, sign-in and posting, reusing the accepted #534 evidence. Run the existing API tests for missing, explicit and custom routes. A1–A3.

### Mechanical · Review and acceptance

- [x] **V1** `[engineering]` Verify local CI, independent review, widget isolation, budgets and PR checks. Record evidence and remaining limits for A1–A3 in the PR.
- [x] **V2** `[acceptance]` Maintainer and PM verify the new setup on an authorized candidate under #535 before release. Reuse unchanged #534 results. A1–A3.
- [x] **R1** `[governance]` After acceptance, archive this combined plan and checklist in `docs/archive/`, preserve decisions, evidence and deferrals, repair links and mark complete there.

## Verification

**C1** On Node 24.23.0, three updated Assistant tests failed on `56e413a` with the old absolute address. All 20 passed after the change, including the masked preview, copied settings and absolute embed asset URLs.

**C2** Chromium 158 showed the automatic address in the preview and clipboard with nine settings and three secrets masked in the screenshot. All three hosted examples matched the Assistant’s API address, origins and cookie mode. Checked the override and rollback links and confirmed the local proxy examples remain unchanged.

**T1** The isolated HTTPS session fixture built once with the API value parsed from a nine-setting Assistant export. It also used the exported origins and cookie mode. Chromium 158, local Functions and MongoDB 8.2.1 verified Home posting, reload and approval, same-site sign-in and logout, and unrelated-site guest and member posts across reloads. All API traffic reached the selected service. Both denied writes returned 403 and saved nothing. The 49 routing tests passed, including missing and explicit settings and custom paths. [Hosted routing evidence](https://github.com/rendall/simple-comment/issues/534#issuecomment-7813031491) still applies to the unchanged resolver. See the implementation PR for V1 results.

## Acceptance and closeout

On 26 December 2026, Rendall confirmed product acceptance. Nora reviewed the evidence and recorded the [release decision](https://github.com/rendall/simple-comment/pull/570#issuecomment-8081010188). [PR #570](https://github.com/rendall/simple-comment/pull/570) records the engineering results and independent review.
