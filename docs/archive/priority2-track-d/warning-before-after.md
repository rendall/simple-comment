# Priority 2 Track D Warning Before/After

Source logs:
- [build-frontend-baseline.log](https://github.com/rendall/simple-comment/blob/c089b611dc52f6e1c8d056204c21ae3b26a948f0/docs/archive/priority2-track-d/build-frontend-baseline.log)
- [build-frontend-after.log](https://github.com/rendall/simple-comment/blob/c089b611dc52f6e1c8d056204c21ae3b26a948f0/docs/archive/priority2-track-d/build-frontend-after.log)

## Before

Unique frontend noisy message signatures observed:

1. `The CJS build of Vite's Node API is deprecated.`
2. `[vite-plugin-svelte] WARNING: ... no exports condition for svelte`
3. `/css/simple-comment-style.css doesn't exist at build time, it will remain unchanged to be resolved at runtime`

Count: `3`

## After

Unique frontend noisy message signatures observed:

1. `The CJS build of Vite's Node API is deprecated.`
2. `[vite-plugin-svelte] WARNING: ... no exports condition for svelte`

Count: `2`

Removed signature:

- `/css/simple-comment-style.css doesn't exist at build time, it will remain unchanged to be resolved at runtime`

## Measured Delta

- Net change in noisy frontend message signatures: `-1`
- Repo-local stylesheet-path warning: removed
- Vite CJS deprecation notice: unchanged
- `carbon-icons-svelte` metadata warning: unchanged

## Validation Results

- `yarn run build:frontend`: passed
- `bash ./scripts/validate-frontend-artifacts.sh dist`: passed
- `bash ./scripts/smoke-frontend-embed.sh dist`: passed
- Built HTML contract check:
  - `dist/index.html` and the old secondary HTML page still point to `/css/simple-comment-style.css`

## Loop Decision

- Decision: `ACCEPT`
- Rationale:
  - The selected stylesheet-path mitigation removed the only repo-local frontend build warning/noise signature.
  - The build artifact contract and embed smoke checks remained green.
  - The emitted HTML asset reference contract stayed aligned with the pre-Track D baseline.
