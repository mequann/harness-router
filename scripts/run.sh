#!/usr/bin/env bash
# Run one configuration through Harbor on a list of SWE-rebench task ids.
#   scripts/run.sh A    HELDOUT.md     # Pi pinned to the strongest model (tier 3)
#   scripts/run.sh B    HELDOUT.md     # Pi pinned to the cheapest model (tier 1)
#   scripts/run.sh Best HELDOUT.md     # Pi + copperline-router (router/auto)
# Needs: harbor 0.28.0, Docker, and ANTHROPIC_API_KEY / OPENAI_API_KEY / DEEPSEEK_API_KEY in the environment
# (never on a machine with other credentials: Pi plugins run with full access).
set -euo pipefail
CONFIG="${1:?A|B|Best}"; IDS_FILE="${2:?file with task ids}"
DATASET="${DATASET:-swe-rebench}"
PI_VERSION="1.8.0"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
STRONG=$(node -e 'console.log(require(process.argv[1]).tiers["3"].model)' "$HERE/policy.json")
CHEAP=$(node -e 'console.log(require(process.argv[1]).tiers["1"].model)' "$HERE/policy.json")

case "$CONFIG" in
  A)    AGENT=(-a pi);                         MODEL="$STRONG" ;;
  B)    AGENT=(-a pi);                         MODEL="$CHEAP" ;;
  Best) AGENT=(-a harbor_agent.routed_pi:RoutedPi); MODEL="router/auto" ;;
  *) echo "unknown config $CONFIG" >&2; exit 2 ;;
esac

# Task ids: one per line or in backticks; lines starting with # are ignored.
mapfile -t IDS < <(grep -oE '[A-Za-z0-9_.-]+__[A-Za-z0-9_.-]+-[0-9]+' "$IDS_FILE" | sort -u)
[ ${#IDS[@]} -gt 0 ] || { echo "no task ids found in $IDS_FILE" >&2; exit 2; }
INCLUDE=(); for id in "${IDS[@]}"; do INCLUDE+=(--include-task-name "$id"); done
ENVS=(); for k in ANTHROPIC_API_KEY OPENAI_API_KEY DEEPSEEK_API_KEY TYPESAFE_API_KEY; do [ -n "${!k:-}" ] && ENVS+=(--agent-env "$k=${!k}"); done

OUT="$HERE/runs/$CONFIG"
mkdir -p "$OUT"
cd "$HERE"
PYTHONPATH="$HERE" harbor run \
  -d "$DATASET" "${INCLUDE[@]}" \
  "${AGENT[@]}" -m "$MODEL" --ak version="$PI_VERSION" \
  "${ENVS[@]}" \
  ${SKIP_CRED:+--skip-credential-checks} \
  --n-concurrent "${CONCURRENCY:-2}" \
  --jobs-dir "$OUT"
# Best: collect decision records into traces/
if [ "$CONFIG" = Best ]; then node scripts/collect-traces.mjs "$OUT" traces; fi
