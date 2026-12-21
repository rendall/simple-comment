#!/usr/bin/env bash
set -euo pipefail

export TZ=UTC
npm ci --prefix scripts/markdown-validation --ignore-scripts --no-audit --no-fund
node --test scripts/tests/classify-markdown-changes.test.mjs scripts/tests/validation.test.mjs scripts/tests/preview-gate.test.mjs
