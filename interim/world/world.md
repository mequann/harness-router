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

### What the engineers use Pi for
- **Payments:** small fixes and tests in the ledger and payout code, and reviews of rounding and idempotency changes.
- **Identity:** session and token handling, plus migrations that touch the user tables.
- **Growth:** front-end tickets and notification templates. Most of these are short, mechanical tasks and
  make up most Pi traffic.
- Typical task: an issue or ticket pasted into Pi, 10–40 LLM calls, tests run in the container, a PR opened.

### Who is paged, and when
| Alert | Fires when | Pages | Escalates to |
|---|---|---|---|
| Team budget alert (cost dashboard) | A team's 7-day spend is 25% above its 4-week average | Dev Patel (tooling on-call) by Slack page; Lucie copied | Amara, if the cause is the router or policy |
| Router error rate | More than 5% of `route()` calls in an hour throw (for example "model not in Pi's catalog") or end in `retry.stay` loops | Dev Patel | Amara |
| Provider outage | A provider's status page or repeated 5xx/429 errors in traces | Dev Patel | The provider's support (Lucie owns the accounts) |
| Engineer complaint | Posted in `#pi-help` ("Pi got slow/dumb/expensive") | Nobody is paged; Dev triages in work hours | Amara |

Only Amara may change `policy.json` or turn routing off for a team (`/route off` is per session; a
team-wide off is a policy release).

### Gateway
There is **no gateway** between Pi and the production providers. Pi calls Anthropic, OpenAI and
DeepSeek directly with per-team keys from the dev container's environment. Cost per team therefore
comes from Pi's own usage records (the router traces), not from a proxy. In the free evaluation pool
below, **OpenRouter** does act as a gateway for tier 1: it forwards requests to the model host and applies
its own rate limits (Gateway free-tier limits).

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
  | 2 | `openai/gpt-6.1-terra` | 1.00 / 5.00 / 0.05 / (no write premium) | 272,000 |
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
  cache is warm, else write price) and `switchUsd` (prefix × target write price; the input price when
  the provider has no write premium), each plus 1,500 expected output tokens, and payback calls.
  The cache counts as warm when the last call was within the current model's cache lifetime and
  nothing (compaction, session start, sub-task) reset it. The payback check applies only to a warm
  cache. Prefix size comes from `ctx.getContextUsage()`.
- **Sub-tasks**: a `delegate` tool runs a fresh `pi -p --no-session --no-extensions` child on a written
  spec (≤ 6,000 chars) at tier 1 unless the spec raises a floor.
- **Visibility**: `/route` explains the last 5 decisions; `/route off` pins Pi to
  `anthropic/claude-sonnet-5-5`; a receipt is printed at the end of each task with model mix, cost,
  cache hit rate and an *estimated* cost if pinned to tier 3 (printed as "pinned to A").
- **Traces**: one JSONL record per decision in `.pi-router/<session>.jsonl` (engine input/output, rule,
  stay/switch estimate, reported usage, outcome). Dev's pipeline copies them nightly to the dashboard.

### Evaluation pool this week (owner: Dev): `free-3way`
The production tiers above are what the router is meant to run on. The tooling team has no paid
evaluation budget this week, so every router run this week, including the Best runs on the held-out
tasks, uses `policies/free-3way.json`. It has the same rules as `policy.json` 1.0.0 and three free
models:

| Tier | Model | Shadow price in/out/cache-read/cache-write | Context window | Free-tier limit |
|---|---|---|---|---|
| 1 | `openrouter/nvidia/nemotron-3.5-lightning:free` | 0.10 / 0.40 / 0.01 / 0.125 | 1,000,000 | 20 requests/min, 50/day (Gateway free-tier limits) |
| 2 | `google/gemini-3.8-flash` | 0.50 / 2.00 / 0.05 / 0.625 | 1,048,576 | Per-project limit, shown only in AI Studio (Gemini rate limits) |
| 3 | `groq/openai/gpt-oss-120b` | 2.00 / 10.00 / 0.20 / 2.50 | 131,072 | About 8,000 tokens/min and 200,000/day (Groq rate limits) |

- All three bill $0. The policy gives each tier a **shadow price**, used for switch estimates, the cost
  ceiling and receipts (`shadow_cost_usd`, labelled "not billed"). The dollar figures are not real money.
- Observed in our runs (`interim/observed/`):
  - Gemini 3.8 Flash calls on the free tier took **79–103 s** each. That is above the 60 s latency target,
    so `step_down.latency` fires right after them.
  - Groq failed three times in a row after a few calls in one minute, which the router logged as `retry.stay`. A rate limit is the likely cause; the trace does not record the error text.
  - Groq served exactly one 1,024-token cache read, then none.
- Gemini 3+ rejects a request whose current turn contains another model's tool calls, because those
  calls lack Google's thought signature (HTTP 400 `INVALID_ARGUMENT`) (Gemini thought signatures). We
  saw this live, and policy 1.0.0's code now has a guard for it:
  - In the middle of a turn, the router never switches *to* Gemini after another model has made tool calls.
  - If the move was an escalation, it goes one tier higher instead (`+skip_tier_2:gemini_signature`).
  - Otherwise it stays where it is (`no_switch.gemini_signature`).
  - Side effect: a latency step-down from Gemini followed by the engine's "back to tier 2" escalation
    lands on **tier 3**, the most expensive model.
- The tier-3 window is 131k, not 1M. Pi compacts before any call routed to Groq once the context is above
  131,072 − 16,384 = 114,688 tokens (Pi compaction).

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
