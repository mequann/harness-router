#!/usr/bin/env bash
# Run one configuration through Harbor on a list of SWE-rebench task ids.
#   scripts/run.sh A    HELDOUT.md     # Pi pinned to the strongest model (tier 3)
#   scripts/run.sh B    HELDOUT.md     # Pi pinned to the cheapest model (tier 1)
#   scripts/run.sh Best HELDOUT.md     # Pi + copperline-router (router/auto)
# Pool: ROUTER_POLICY (default policies/free-groq-gemini.json) sets the tier models for A, B and Best alike.
# Needs: harbor 0.28.0, Docker, and the keys for that pool in the environment (free-groq-gemini: GROQ_API_KEY
# and GEMINI_API_KEY). Never on a machine with other credentials: Pi plugins run with full access.
set -euo pipefail
CONFIG="${1:?A|B|Best}"; IDS_FILE="${2:?file with task ids}"
DATASET="${DATASET:-swe-rebench/swe-rebench-leaderboard}"
PI_VERSION="1.8.0"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
export ROUTER_POLICY="$(cd "$HERE" && realpath "${ROUTER_POLICY:-policies/free-groq-gemini.json}")"
STRONG=$(node -e 'console.log(require(process.argv[1]).tiers["3"].model)' "$ROUTER_POLICY")
CHEAP=$(node -e 'console.log(require(process.argv[1]).tiers["1"].model)' "$ROUTER_POLICY")
echo "policy: $ROUTER_POLICY  (A=$STRONG, B=$CHEAP)"

case "$CONFIG" in
  A)    AGENT=(-a pi);                         MODEL="$STRONG" ;;
  B)    AGENT=(-a pi);                         MODEL="$CHEAP" ;;
  Best) AGENT=(-a harbor_agent.routed_pi:RoutedPi); MODEL="router/auto" ;;
  *) echo "unknown config $CONFIG" >&2; exit 2 ;;
esac

# Task ids: one per line or in backticks; lines starting with # are ignored.
# Ids may carry a suffix, e.g. a2aproject__a2a-python-682_interface (a different task from ..._682).
mapfile -t IDS < <(grep -oE '[A-Za-z0-9_.-]+__[A-Za-z0-9_.-]+-[0-9]+(_[A-Za-z]+)?' "$IDS_FILE" | sort -u)
[ ${#IDS[@]} -gt 0 ] || { echo "no task ids found in $IDS_FILE" >&2; exit 2; }
# Harbor names the leaderboard's tasks "swe-rebench/<id>".
INCLUDE=(); for id in "${IDS[@]}"; do INCLUDE+=(--include-task-name "swe-rebench/$id"); done
ENVS=(); for k in OPENROUTER_API_KEY GEMINI_API_KEY GROQ_API_KEY NVIDIA_API_KEY ANTHROPIC_API_KEY OPENAI_API_KEY DEEPSEEK_API_KEY TYPESAFE_API_KEY; do [ -n "${!k:-}" ] && ENVS+=(--agent-env "$k=${!k}"); done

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
