# World: Copperline's agent platform (week of 7 December 2026)

Copperline is a payments company in Toronto with 220 engineers. Most coding work runs through the Pi
coding agent (`@earendil-works/pi-coding-agent` 1.8.0) inside per-engineer dev containers. Until this
week every session ran pinned to one frontier model at default effort. The internal tooling team is
piloting a router plugin, `copperline-router`, on a subset of teams.

## People and who owns what

| Who | Role | Owns | Where they look first |
|---|---|---|---|
| Amara Osei | Tooling team lead | `copperline-router` code, `policy.json`, release of new policy versions | `/route` output, decision traces |
| Dev Patel | Tooling engineer, on call this week | Harbor evaluation runs, trace pipeline, cost dashboard ingestion | Cost dashboard, `traces/*.jsonl` |
| Lucie Tremblay | Platform/FinOps analyst | Monthly provider invoices, budget alerts | Cost dashboard, provider billing consoles |
| Payments team (9 engineers) | Users | `services/payments/`, `services/ledger/` | Pi footer, router receipts |
| Identity team (6 engineers) | Users | `services/auth/` | Pi footer, router receipts |
| Growth team (14 engineers) | Users, heaviest Pi users | `web/`, `services/notifications/` | Pi footer |
| VP of Engineering | Budget owner | Decision to keep or remove the router | Weekly cost report |

## Systems

### Pi (the harness)
- Pi builds the system prompt, tool list and history; the plugin does not rewrite requests except to
  assemble a sub-task's spec. (Pi extensions)
- Pi resends the whole conversation each call; providers cache the prefix. (Prompt caching prices A; B)
- Threshold compaction triggers when `contextTokens > contextWindow - reserveTokens` (reserve 16,384),
  summarises older messages and keeps the last ~20k tokens. A compaction rewrites the prefix, so the
  next call is a full cache miss. (Pi compaction)
- With a virtual model, Pi checks compaction against the context window of the model each request is
  routed to, and compacts before sending if that window is too small. (Pi virtual models)
- After a model switch Pi replays the conversation as after a manual `/model` change: another
  provider's thinking blocks/signatures are not replayable and are dropped or converted.
  (Pi virtual models; Pi message types)
- Models that accept mid-conversation system messages get prompt/tool patches in place and keep their
  cached prefix; other models get the whole prompt replayed, a cache miss once per change. (Pi extensions)

### copperline-router (the plugin, policy 1.0.0)
- Registers the virtual model `router/auto`. Its `route()` hook runs before every LLM call.
- **Policy file** `policy.json` (owner: Amara). Three tiers:

  | Tier | Model | Price in/out/cache-read/cache-write (USD per M tokens) | Context window |
  |---|---|---|---|
  | 1 | `deepseek/deepseek-flash` | 0.30 / 1.20 / 0.006 / (no write premium) | 1,000,000 |
  | 2 | `openai/gpt-6.1-terra` | 1.00 / 5.00 / 0.05 / 1.25 | 272,000 |
  | 3 | `anthropic/claude-sonnet-5-5` | 2.00 / 10.00 / 0.10 / 2.50 | 1,000,000 |

  Prices from Pi's bundled model catalog 1.8.0 (Pi model catalog 1.8.0). Anthropic cache lifetime 300 s
  (short) / 3600 s (long) (Prompt caching prices A); OpenAI and DeepSeek cache automatically with no
  write premium (Prompt caching prices B).
- Floors: `payments/` and `auth/` → tier 3, `migrations/` → tier 2. A floor is raised by any touched
  path *or by the path string appearing in the task text*. Nothing can lower a floor.
- Step up one tier on: 2 failed commands in a row, 2 failing test runs, 3 edits to one file, or 6 turns
  without a successful edit. At tier 3, step up effort instead of model. Step-ups bypass the payback
  check and the minimum-turns-between-switches rule.
- Step down one tier after 4 clean turns, or when the last call's latency exceeds 60 s; step-downs must
  pay back the cache rebuild within 3 calls when the cache is warm.
- Never more than 4 switches per task; cost ceiling 1.50 USD per task (then tier 1, floors still hold).
- **Engines** (swappable via `policy.engine` or `ROUTER_ENGINE`): `rules` (no LLM: keywords, length,
  session failures) and `jev` (TypeSafe Jev classifier through Pi's model registry; falls back to
  `rules` when no classifier is configured). Engine advice is used only when confidence ≥ 0.6.
- **Switch pricing**: before any switch the plugin logs `stayUsd` (prefix × cache-read price if the
  cache is warm, else write price) and `switchUsd` (prefix × target write price), plus payback calls.
  Prefix size comes from `ctx.getContextUsage()`.
- **Sub-tasks**: a `delegate` tool runs a fresh `pi -p --no-session --no-extensions` child on a written
  spec (≤ 6,000 chars) at tier 1 unless the spec raises a floor.
- **Visibility**: `/route` explains the last 5 decisions; `/route off` pins Pi to
  `anthropic/claude-sonnet-5-5`; a receipt is printed at the end of each task with model mix, cost,
  cache hit rate and an *estimated* cost if pinned to tier 3.
- **Traces**: one JSONL record per decision in `.pi-router/<session>.jsonl` (engine input/output, rule,
  stay/switch estimate, reported usage, outcome). Dev's pipeline copies them nightly to the dashboard.

### Cost dashboard (owner: Dev, read by Lucie and the VP)
Panels: spend per team per day; spend per task (p50/p95); cache hit rate per model
(`cacheRead / (input + cacheRead + cacheWrite)`); switches per task; estimate-vs-actual ratio per
decision (`usage.cost_usd / estimate.switchUsd` for switched calls, `/ stayUsd` otherwise); receipt
"pinned-to-A estimate" vs actual. Budget alert: a team's 7-day spend 25% above its 4-week average.

### CI and evaluation
GitHub Actions runs repository tests on PRs. Router evaluation runs SWE-rebench tasks through Harbor
with the Pi adapter in Docker (4 GB per task); results and traces are committed to the router repo.

### Provider consoles (owner: Lucie)
Anthropic, OpenAI and DeepSeek usage pages show per-day tokens split into cached and uncached input.
They lag ~1 hour and do not show per-session detail.
