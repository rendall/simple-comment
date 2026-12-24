#!/usr/bin/env bash
set -euo pipefail

export TZ=UTC
npm ci --prefix scripts/markdown-validation --ignore-scripts --no-audit --no-fund
node scripts/markdown-validation/check.mjs "$1"
