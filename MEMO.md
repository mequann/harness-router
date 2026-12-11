# Memo to Copperline's VP of Engineering

DRAFT — the recommendation is written after the held-out runs, from RESULTS.md, and leads this memo.

**Recommendation:** _pending results._

**What routing saved and cost on these tasks:** _pending — cost per passed task and pass rate for
Pi pinned to Qwen 3.8 27B on Groq (A), pinned to gpt-oss-20b on Groq (B), and routed (Best)._
These ran on free tiers as a stand-in for Copperline's paid pool: costs are at shadow prices set in
the policy file, not money paid, so the result shows the router's behaviour, not Copperline's bill.

**What an engineer will see:** the routed model next to the selection in Pi's footer; a receipt at the
end of every task (model mix, cost, cache hit rate, estimated cost if pinned); `/route` explains the
last five decisions in one line each — which model, which rule, and what staying would have cost.

**How to turn it off:** `/route off` in any session pins Pi to the tier-3 model immediately. Fleet-wide:
set `"enabled": false` in `policy.json`, or stop selecting `router/auto`.
