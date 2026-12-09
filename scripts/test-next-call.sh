#!/usr/bin/env bash
# Does a model change made during an agent run take effect at the next LLM call?
# Run inside a container with two providers' keys:  scripts/test-next-call.sh anthropic/claude-sonnet-5-5 deepseek/deepseek-flash
# Free, no keys: EXTRA_EXT=test/fixtures/faux-tiers.ts FAUX_FAILS=2 scripts/test-next-call.sh faux3/strong faux1/cheap
set -euo pipefail
FROM="${1:?start model}"; TO="${2:?model to switch to}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
TMP=$(mktemp -d); cd "$TMP"
PROBE_SWITCH_TO="$TO" pi -ne ${EXTRA_EXT:+-e "$EXTRA_EXT"} -e "$HERE/test/next-call-probe.ts" --mode json -p --no-session --model "$FROM" \
  "Run the shell command 'echo one'. Then run 'echo two'. Then reply DONE." > events.jsonl 2> probe.err || true
cat probe.err
node -e '
const lines=require("fs").readFileSync("events.jsonl","utf8").split("\n").filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);
const models=lines.filter(e=>e.type==="message_end"&&e.message?.role==="assistant").map(e=>e.message.provider+"/"+e.message.model);
console.log("assistant models in order:", models.join(" -> "));
const to=process.argv[1]; const i=models.indexOf(to);
console.log(i===1?"RESULT: switch took effect at the next LLM call": i>1?`RESULT: switch took effect ${i-1} calls late`:"RESULT: switch did not take effect in this run");
' "$TO"
