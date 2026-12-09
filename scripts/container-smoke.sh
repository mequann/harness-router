#!/usr/bin/env bash
# Checks run inside the container. Steps 1-3 need no API keys; step 4 runs a real task if keys are set.
#   docker run --rm --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh
set -uo pipefail
P=/opt/copperline-router
ok() { echo "  PASS  $*"; }; bad() { echo "  FAIL  $*"; FAILED=1; }; FAILED=0

echo "1. Pi version"
v=$(pi --version 2>&1); [[ "$v" == *1.8.0* ]] && ok "pi $v" || bad "expected 1.8.0, got: $v"

echo "2. Unit tests (policy, cost model, signals, engines)"
(cd "$P" && node --test "test/*.test.ts" >/tmp/unit.log 2>&1) && ok "$(grep -E 'pass [0-9]+' /tmp/unit.log)" || { bad "unit tests"; tail -20 /tmp/unit.log; }

echo "3. Plugin loads into Pi and registers router/auto"
pi -e "$P/router/index.ts" --list-models auto >/tmp/list.log 2>&1
grep -qE 'router[[:space:]/]+auto|^router' /tmp/list.log && ok "router/auto is listed" || { bad "router/auto not listed"; cat /tmp/list.log; }

echo "   Policy in use: ${ROUTER_POLICY:-$P/policy.json}"
node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));for(const t of ["1","2","3"])console.log("     tier "+t+": "+p.tiers[t].model+(p.tiers[t].price?"  (shadow price)":""))' "${ROUTER_POLICY:-$P/policy.json}"

echo "4. A real routed task (needs keys for the models in the policy)"
if [ -z "${ANTHROPIC_API_KEY:-}${OPENAI_API_KEY:-}${DEEPSEEK_API_KEY:-}${OPENROUTER_API_KEY:-}${GEMINI_API_KEY:-}${NVIDIA_API_KEY:-}${OPENCODE_API_KEY:-}${COPILOT_GITHUB_TOKEN:-}${CLOUDFLARE_API_KEY:-}${GROQ_API_KEY:-}" ]; then
  echo "  SKIP  no API key in the environment"
else
  rm -rf /tmp/task && mkdir /tmp/task && cd /tmp/task && git init -q
  export ROUTER_TRACE_DIR=/tmp/task-traces; rm -rf "$ROUTER_TRACE_DIR"
  timeout 600 pi -e "$P/router/index.ts" --model router/auto --mode json -p \
    "Create hello.py that prints 'hello', run it with python3, then reply DONE." >/tmp/events.jsonl 2>/tmp/pi.err
  echo "  pi exit code: $?"
  f=$(ls "$ROUTER_TRACE_DIR"/*.jsonl 2>/dev/null | grep -v receipt | head -1)
  if [ -n "$f" ]; then
    ok "trace written: $f"
    node -e '
      const recs=require("fs").readFileSync(process.argv[1],"utf8").split("\n").filter(Boolean).map(JSON.parse);
      const d=recs.filter(r=>r.type==="decision");
      console.log("        loaded record:", recs.some(r=>r.type==="loaded"));
      console.log("        decisions:", d.length);
      for (const r of d) console.log("        ", r.reason.padEnd(12), r.to.padEnd(46), r.rule, "| billed $"+(r.usage?.cost_usd??0).toFixed(4)+(r.usage?.shadow_cost_usd!=null?" shadow $"+r.usage.shadow_cost_usd.toFixed(4):""));
      const rc=recs.find(r=>r.type==="receipt"); if(rc) console.log("        receipt:", JSON.stringify({billed:rc.cost_usd,shadow:rc.shadow_cost_usd,mix:rc.model_mix,cache_hit:rc.cache_hit_rate,pinnedA:rc.estimated_cost_if_pinned_to_A_usd}));
    ' "$f"
    [ -f hello.py ] && ok "agent created hello.py" || bad "hello.py not created (see /tmp/pi.err)"
  else
    bad "no trace written"; tail -20 /tmp/pi.err
  fi
fi
echo; [ $FAILED = 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"
exit $FAILED
