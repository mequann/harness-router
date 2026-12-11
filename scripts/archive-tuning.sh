#!/usr/bin/env bash
# Move a tuning run out of runs/ and traces/, so those folders hold only held-out runs (RESULTS.md reads them).
#   bash scripts/archive-tuning.sh 2026-12-12-groq-gemini
set -euo pipefail
LABEL="${1:?usage: archive-tuning.sh <label>}"
cd "$(dirname "$0")/.."
DEST="tuning-runs/$LABEL"
[ -e "$DEST" ] && { echo "$DEST already exists; pick another label" >&2; exit 1; }
[ -d runs ] || [ -d traces ] || { echo "nothing to move: no runs/ or traces/" >&2; exit 1; }
mkdir -p "$DEST"
for d in runs traces; do [ -d "$d" ] && mv "$d" "$DEST/$d"; done
echo "moved to $DEST"
