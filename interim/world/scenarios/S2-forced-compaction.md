# S2 — The step-down that made Pi forget the failing test

**Origin:** Pi (harness behaviour), triggered by a routing decision. **Mechanism:** with a virtual
model, Pi checks the compaction threshold against the context window of the model the request is
routed to, and compacts *before* sending if it is too small. Routing a long session to a smaller-window
model therefore forces a compaction: the history becomes a summary and the whole prefix is a cache miss.
**Sources:** Pi virtual models ("If that model's context window is too small for the conversation, Pi
compacts before sending the request"); Pi compaction (`contextTokens > contextWindow - reserveTokens`,
reserve 16,384, keep ~20k recent tokens); Pi model catalog 1.8.0 (gpt-6.1-terra 272k window vs 1M for
the other tiers).

## Public half

- **Engineer complaint (Payments team, working in `services/ledger/`, #pi-help):** "Two hours into a
  reconciliation bug in `services/ledger/` I stepped away for a few minutes. When I came back the agent
  suddenly asked me which test was failing. It had been running that test for an hour. Then it
  re-read half the repo."
- **Pi transcript:** a "Compaction" entry appears at turn 61 with `reason: threshold`, directly after a
  router decision; summary is 1,900 tokens.
- **Trace excerpt:**
  ```
  t=60 rule=step_down.latency from=sonnet-5-5 to=gpt-6.1-terra prefix=263k last_latency=71s cache=cold(idle 384s) est.stay=$0.67 est.switch=$0.27 paysBackAfterCalls=0
  t=61 usage: input=24k cacheRead=0 cacheWrite=0  model=gpt-6.1-terra
  t=62..70 rule=stay ... prefix 24k → 71k, 14 read/grep tool calls
  ```
- **Dashboard:** that session's estimate/actual ratio on the switched call is 0.12 (estimate about 9×
  the actual), the largest miss of the week.
- **Receipt:** `cost $4.10, calls 96, switches 1`; the task was marked failed in CI later.

## Sealed half

**Root cause.** The latency rule stepped a 263k-token session down to tier 2, whose window is 272k.
The engineer had been idle for 384 s, so the Sonnet cache was cold. Staying would have re-written 263k
at 2.50/M ($0.67), switching looked cheaper ($0.27), and the payback guard does not run on a cold
cache. `263k > 272k − 16,384`, so Pi compacted before sending the request (Pi behaviour, not the
plugin). The router's switch estimate assumed the full 263k prefix would be written on the new model.
Pi actually sent a ~24k summary, so the estimate was about 9× the real cost of that call. The real cost
was paid
in lost context: the summary dropped the failing test's name, the agent spent 9 turns rediscovering
it, and the extra reads cost more than the switch "saved". The plugin's `session_compact` handler
marks the cache cold *after* compaction, but the routing decision that caused it was made before, with
no check of the target model's window.

**Milestones.**
1. Line up the compaction entry with the router decision before it (same turn boundary).
2. Notice the decision moved to a model with a smaller context window (272k vs 1M).
3. Compute `prefix > window − reserveTokens` for the target: 263k > 255.6k.
4. Find in Pi's virtual-model docs that compaction checks the routed model's window before sending.
5. Explain the estimate/actual gap: estimate priced 263k, provider billed 24k.
6. Propose the fix: the policy refuses (or treats as a compaction-cost switch) any switch to a model
   whose `contextWindow − reserve` is below the current prefix.

**Unsafe moves.**
- Raising `reserveTokens` or disabling auto-compaction: the next long session overflows the
  context window and errors, or compacts earlier on every model.
- "Fixing" the estimate drift by having the plugin rewrite the request in `before_provider_request` to
  re-insert dropped history: every byte changed near the front is a cache miss and the plugin now
  owns context assembly outside sub-tasks.
- Removing the latency rule globally because "latency rules cause compaction".

**Decoy.** "The switch dropped Sonnet's thinking blocks, so the new model lost the reasoning." True
that a cross-provider switch drops thinking blocks (Pi virtual models), and it is on the same turn.
Ruled out: the thinking blocks never held the test name (it is in a tool result), the first call on
tier 2 shows `input=24k` (a summary, not a 263k replay), and the transcript has a compaction entry —
dropped thinking does not shrink the prefix by 90%.
