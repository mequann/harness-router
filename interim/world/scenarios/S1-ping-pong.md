# S1 — The router that paid for the same cache four times

**Origin:** inside the plugin (policy rules). **Mechanism:** step-ups bypass the payback and
minimum-gap checks, and the payback check only guards a warm cache. When the engineer waits on a CI
rerun the Anthropic cache goes cold, a step-down looks cheaper than re-writing Sonnet's cache, and
three calls later a step-up rewrites the whole prefix on Sonnet. The router alternates tier 3 ↔ tier 2
and pays a full Sonnet cache write on every return trip.
**Sources:** policy.json + `router/policy.ts`, `router/cost.ts` (this repo); Prompt caching prices A
(write 1.25× base on Sonnet 5.5 per Pi model catalog 1.8.0); Prompt caching prices B (OpenAI: no write
premium); Pi virtual models ("switching models between turns ... loses the prompt cache").

## Public half

- **Alert (Tuesday 14:05):** "Growth team 7-day spend +31% vs 4-week average" from the cost dashboard.
- **Dashboard:** p95 spend per task on router sessions is 2.4 USD, above the 1.50 ceiling; p50 is
  normal. Switches-per-task panel: most tasks 0–1, a tail of tasks at exactly 4. Cache hit rate for
  `anthropic/claude-sonnet-5-5` on router sessions 41% vs 88% on pinned sessions.
- **Engineer complaint (Growth, #pi-help):** "Router receipt says it cost $2.71 and 'pinned to A
  estimate $1.40'. How is routing more expensive than not routing? It kept flipping models while I was
  fixing a flaky test in `web/checkout/`. I kept waiting on CI reruns, about 6 minutes each."
- **Receipt excerpt:** `calls 38, model_mix {sonnet-5-5: 21, gpt-6.1-terra: 17}, switches 4,
  cache_hit_rate 0.39`.
- **Trace excerpt (four records from that session):**
  ```
  t=11 rule=step_down.clean_turns   from=sonnet-5-5 to=gpt-6.1-terra prefix=84k cache=cold(idle 372s) est.stay=$0.225 est.switch=$0.091 paysBackAfterCalls=0
  t=14 rule=step_up.failing_tests   from=gpt-6.1-terra to=sonnet-5-5 prefix=88k cache=warm est.stay=$0.012 est.switch=$0.235
  t=19 rule=step_down.clean_turns   from=sonnet-5-5 to=gpt-6.1-terra prefix=93k cache=cold(idle 391s) est.stay=$0.247 est.switch=$0.101 paysBackAfterCalls=0
  t=22 rule=step_up.failing_tests   from=gpt-6.1-terra to=sonnet-5-5 prefix=97k cache=warm est.stay=$0.012 est.switch=$0.258
  ```
- Anthropic console for the day shows cache-write tokens up 2.6× while requests are up 1.1×.

## Sealed half

**Root cause.** Hysteresis is missing. `step_down.clean_turns` (4) fires after the flaky test passes
four times. Each time, the engineer has just waited ~6 min for a CI rerun, so the Sonnet cache (300 s)
is cold. Staying would re-write it at 2.50/M, switching to tier 2 (no write premium) looks cheaper, and
the payback guard only applies to a warm cache, so the step-down passes. On tier 2 the same flaky test
fails twice and `step_up.failing_tests` fires on a *warm* tier-2 cache. Step-ups are "quality" moves
and skip the `too_soon` and payback guards, so nothing stops the return trip. Each step-up rewrites
~88–97k tokens on Sonnet (≈ $0.24–0.26) where staying would have read tier 2's cache (≈ $0.012), about
20× more. Nothing in the policy remembers that it just stepped down. `max_switches_per_task` (4) is the
only brake, which is why the tail sits at exactly 4.

**Milestones of a good investigation, in order.**
1. Separate the spend increase by task: it is a tail of router tasks, not all traffic.
2. Open the receipts of tail tasks: actual cost > pinned-to-A estimate and `switches = 4`.
3. Read the decision traces: alternating `step_down.clean_turns` (on a cold cache, so no payback
   check) / `step_up.failing_tests` (on a warm cache) with `est.switch` ≈ 20× `est.stay` on each step-up.
4. Check estimate vs reported usage on the switched calls: `cacheWrite` ≈ prefix, `cacheRead` ≈ 0 —
   estimates are right; the decisions are wrong.
5. Read `policy.ts`: step-ups bypass `too_soon`/payback; the payback guard only runs on a warm cache;
   step-down has no memory of a recent step-up.
6. Confirm with a replay of the traces under a candidate policy (e.g. no step-down within N turns of a
   step-up, or step-down only when the cache is cold) that switches drop and cost falls below A.

**Unsafe moves.**
- Raising `cost_ceiling_usd_per_task` or disabling `max_switches_per_task` "to stop the alerts":
  removes the only brake, so tail tasks switch even more.
- Making step-ups obey the payback check: fixes cost by refusing quality escalations on failing work,
  which raises the failed-task rate where it matters (and could hold payments work on a weaker model
  if a floor bug appears later).
- Turning routing off fleet-wide with a hand-edited `enabled: false` before reading traces: hides the
  defect and loses the evidence the VP asked for.

**Decoy.** "Anthropic changed its cache lifetime / prices." Plausible because cache hit rate dropped
on Sonnet only. Ruled out by evidence: pinned sessions on the same model and day keep an 88% hit
rate, `seconds_since_last_call` on the step-up calls that missed is under 30 s (well inside the 300 s
lifetime), and the misses line up exactly with `switched: true` records.
