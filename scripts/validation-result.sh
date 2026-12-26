#!/usr/bin/env bash
set -euo pipefail

case "$MODE/$QUALITY/$BUILD/$TEST" in
  markdown/success/skipped/skipped) echo 'Markdown passed. Application jobs intentionally omitted.' ;;
  full/success/success/success) echo 'All application validation passed.' ;;
  *) echo 'Incomplete or failed validation.' >&2; exit 1 ;;
esac
