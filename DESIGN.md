# Design

## Where it sits
`copperline-router` is a Pi 1.8.0 extension. It registers a **virtual model** `router/auto`; Pi calls its
`route(request)` before every LLM request and sends the request to the physical model it returns
(Pi virtual models). The plugin never touches `before_provider_request` or `context`: Pi builds the
prompt, tools and history. The only context the plugin assembles is a sub-task's spec.

## Engines and their shared interface
`router/engines/types.ts`: `advise(input) → { engine, tier, effort, confidence, reason }`, where
`input = { taskText, signals, currentTier, prefixTokens }`.
- `rules` (`engines/rules.ts`, no LLM): keywords for mechanical vs. hard work, issue length, code
  blocks, failures in the session, long context.
- `jev` (`engines/jev.ts`): TypeSafe Jev through `ctx.modelRegistry.classify` (simple / standard /
  complex with probabilities). If no classifier is configured it falls back to `rules` and labels the
  advice `jev(fallback:rules)`.
Swap with `policy.engine` or `ROUTER_ENGINE=jev` — no policy change. The engine is called on
`reason = user` requests only; continuations reuse the stored advice (no added latency per tool turn).

## Policy (`router/policy.ts`, the file in `ROUTER_POLICY`; held-out runs use `policies/free-groq-gemini.json`)
`decide()` order: max-switches → cost ceiling → step-up signals → step-down (clean turns / latency) →
engine advice (if confidence ≥ 0.6) → **floors applied last** → effort bump at tier 3 → no-switch guard
(min turns between switches; payback within N calls when warm). Step-ups and floor raises are
"quality" moves and are not blocked by the payback guard. Retries stay on the failed model.

## Levels of routing
| Level | When it decides | Context the work receives | What it costs |
|---|---|---|---|
| Per call (`route()`) | Before every LLM call in the session | The full Pi conversation, unchanged | A switch rewrites the whole prefix into the new model's cache (priced below); staying reads it |
| Sub-task (`delegate` tool) | When the agent hands off a self-contained job | Only the written spec (goal, files, constraints, how to verify), ≤ 6,000 chars; no history | Spec tokens at the input price on a cold cache; no switch premium. Usage added to the parent session via `pi.appendUsage` |

## Switch-cost model (`router/cost.ts`)
Prices from Pi's catalog (`model.cost`, USD/M tokens); cache lifetime from `model.promptCache.short`
(300 s default). Prefix `P` = `ctx.getContextUsage().tokens`. Warm = no compaction since last call and
`secondsSinceLastCall < lifetime`.
- stay = P × (warm ? read_cur : write_cur) + out × output_cur
- switch = P × write_new + out × output_new (write = cacheWrite, or input price where a provider has no
  write premium)
- saving per later call = (P × read_cur + out × out_cur) − (P × read_new + out × out_new)
- payback calls = ⌈(switch − stay) / saving⌉
Worked check (`test/core.test.ts`): 60k prefix, read 0.05×, write 1.25×, target at 1/5 price → stay
3,000, switch 15,000 token-equivalents, pays back after 5 calls. Every estimate is logged in the
decision record next to the usage the provider reported for that call.
Known limit: long-context price tiers are ignored; non-Anthropic caches are best-effort (see S3).

## What a switch loses
- The prompt cache on the old model (the reason for the cost model).
- Thinking blocks / signatures of another provider: Pi replays the conversation as after a manual
  `/model` switch; provider-specific reasoning is dropped or converted (Pi virtual models, message types).
- Tool-format differences are handled by Pi's provider adapters; the plugin does not reformat.
- A switch to a model with a smaller window can force Pi to compact before the request (scenario S2);
  policy 1.0.0 does not check this yet (KNOWN_GAPS).

## Compaction
Pi compacts on threshold or overflow and rewrites the prefix. The plugin listens to `session_compact`
and marks the cache cold, so the next decision prices a switch against a cold stay (a cheap moment to
switch). Compaction summaries are `direct` requests and stay on the last routed model.

## Does a model change take effect at the next LLM call?
With a virtual model, yes by construction: `route()` runs before each request and its return value is
the model that request uses (Pi virtual models). `pi.setModel()` (used by `/route off`) changes the
session's selected model; whether a change made mid-run applies to the very next request of the same
run was tested with `scripts/test-next-call.sh`. It runs a two-tool-call task, calls `pi.setModel()`
from a `turn_end` hook after the first call, and checks which model answered the next request.
Result on Pi 1.8.0 (9 Dec 2026, fake tiers, no key): `faux3/strong -> faux1/cheap -> faux1/cheap`.
**The switch took effect at the very next LLM call.** Re-run with two real providers to confirm.

## Platform
Pi `@earendil-works/pi-coding-agent` 1.8.0; Harbor 0.28.0 with its built-in `pi` adapter, extended by
`harbor_agent/routed_pi.py` (installs the plugin into `~/.pi/agent/extensions/`, writes traces to the
agent logs dir). The first record of every trace is `{"type":"loaded", ...}`, proving the plugin loaded.
