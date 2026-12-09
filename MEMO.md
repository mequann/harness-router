# Memo to Copperline's VP of Engineering

DRAFT — the recommendation is written after the held-out runs, from RESULTS.md, and leads this memo.

**Recommendation:** _pending results._

**What routing saved and cost on these tasks:** _pending — cost per passed task and pass rate for
Pi pinned to Sonnet 5.5 (A), pinned to DeepSeek Flash (B), and routed (Best)._

**What an engineer will see:** the routed model next to the selection in Pi's footer; a receipt at the
end of every task (model mix, cost, cache hit rate, estimated cost if pinned); `/route` explains the
last five decisions in one line each — which model, which rule, and what staying would have cost.

**How to turn it off:** `/route off` in any session pins Pi to Sonnet 5.5 immediately. Fleet-wide:
set `"enabled": false` in `policy.json`, or stop selecting `router/auto`.
