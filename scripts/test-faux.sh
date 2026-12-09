#!/usr/bin/env bash
# $0 end-to-end test: real Pi + the router + three scripted fake tiers (no API key, no network).
# Run in the container:
#   docker run --rm -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/test-faux.sh
set -euo pipefail
R=/opt/copperline-router
[ -d "$R" ] || R="$(cd "$(dirname "$0")/.." && pwd)"
WORK=$(mktemp -d); T="$WORK/traces"; mkdir -p "$T"
cd "$WORK" && git init -q . && echo "def add(a, b): return a - b" > calc.py

echo "== Pi run on fake tiers (script: 3 failing commands, then done)"
ROUTER_POLICY="$R/test/policies/faux.json" ROUTER_TRACE_DIR="$T" \
  pi -e "$R/router/index.ts" -e "$R/test/fixtures/faux-tiers.ts" --model router/auto \
     --mode json -p --session-dir "$WORK/sessions" "Fix the failing test in calc.py" > "$WORK/events.jsonl"

node - "$T" "$WORK/events.jsonl" <<'EOF'
const fs = require("fs"), path = require("path");
const [dir, events] = process.argv.slice(2);
const recs = fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl"))
  .flatMap((f) => fs.readFileSync(path.join(dir, f), "utf8").trim().split("\n").map((l) => JSON.parse(l)));
const msgs = fs.readFileSync(events, "utf8").trim().split("\n").map((l) => { try { return JSON.parse(l); } catch { return {}; } })
  .filter((e) => e.type === "message_end" && e.message?.role === "assistant").map((e) => e.message);
const dec = recs.filter((r) => r.type === "decision" && r.level === "call");
for (const d of dec) console.log(`   ${d.rule.padEnd(40)} ${String(d.from).padEnd(14)} -> ${d.to}  cacheRead=${d.usage?.cacheRead} shadow=$${d.usage?.shadow_cost_usd ?? "-"}`);
let ok = true;
const check = (cond, label) => { console.log(`  ${cond ? "PASS" : "FAIL"}  ${label}`); ok &&= !!cond; };
check(recs[0]?.type === "loaded", "first trace record is 'loaded'");
check(dec.length > 0 && dec.length === msgs.length, `one decision per LLM call (${dec.length} decisions, ${msgs.length} calls)`);
check(dec.every((d, i) => d.to === `${msgs[i]?.provider}/${msgs[i]?.model}`), "each decision's model is the model that actually answered");
check(dec.some((d) => d.rule.startsWith("step_up")), "step-up fired after repeated failures");
check(dec.some((d) => d.switched), "at least one real model switch");
check(recs.some((r) => r.type === "receipt"), "receipt written");
console.log(ok ? "FAUX TEST PASSED" : "FAUX TEST FAILED");
process.exit(ok ? 0 : 1);
EOF
