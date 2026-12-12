# Memo to Copperline's VP of Engineering

**Recommendation: do not turn routing on for the fleet yet.** Run it for one team, on our paid keys,
after one fix: the router must not send a request to a model whose rate limit is smaller than the request.
Our held-out runs could not show that routing saves money without losing quality, so there is nothing yet
to justify a fleet-wide switch.

**What routing saved and cost on these tasks.** We ran five new SWE-rebench tasks three ways: Pi pinned to
our strongest model (A, Qwen 3.8 27B on Groq), pinned to the cheapest (B, gpt-oss-20b on Groq), and routed
(Best). All three solved 0 of 5. In 11 of the 15 runs, the free tier's per-minute token limit stopped the task
before the model could finish, so the result measures the free quota, not the models or the router.
At the shadow prices we set (free tiers bill $0), routing cost $0.062 in total against $0.065 pinned to A
(5% less) and $0.003 pinned to B; it was also slower per call (2.8 s against 1.1 s), because it starts on
Gemini. It reused cached context more (37% of input against 11%). Details: RESULTS.md, FAILURES.md.

**What an engineer will see:** the routed model next to the selection in Pi's footer; a receipt at the
end of every task (model mix, cost, cache hit rate, estimated cost if pinned); `/route` explains the
last five decisions in one line each: which model, which rule, and what staying would have cost.

**How to turn it off:** `/route off` in any session pins Pi to the tier-3 model immediately. Fleet-wide:
set `"enabled": false` in `policy.json`, or stop selecting `router/auto`.
