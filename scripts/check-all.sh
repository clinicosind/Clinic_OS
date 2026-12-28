#!/usr/bin/env bash
# Runs every test and check for this repo, all of them even if one fails. Commit first.
# Usage: bash scripts/check-all.sh [base]   (base defaults to origin/dev)
bad=0
run() { echo "== $*"; "$@" || { echo "FAILED: $*" >&2; bad=1; }; }
run npm test
run npm run lint
run npm run typecheck
run bash scripts/check-branch-name.sh
run bash scripts/check-large-files.sh
run bash scripts/check-tracking.sh "${1:-origin/dev}"
[ "$bad" = 0 ] && echo "All checks passed."
exit "$bad"
