# Routing policy (version 1.1.0-groq-gemini)

This page explains the active policy file, `policies/free-groq-gemini.json`, in plain words. The file
is the only place these rules are set. Change the file, bump `version`, and every decision record will
show which version made it. The held-out runs (A, B and Best) use it: `scripts/run.sh` defaults to it.

## Which models may run

| Tier | Model | Provider | Used for |
|---|---|---|---|
| 1 (cheapest) | `openai/gpt-oss-20b` | Groq | Small, mechanical work; sub-tasks by default |
| 2 (middle) | `gemini-3.8-flash` | Google | Ordinary work; where every task starts |
| 3 (strongest) | `qwen/qwen3.8-27b` | Groq | Hard or sensitive work; what Pi uses when routing is off |

**Why this pool (11 Dec 2026).** It replaced version `1.0.0-free-3way` (Nemotron on OpenRouter, Gemini,
Groq gpt-oss-120b) after the first Harbor tuning run: gpt-oss-120b called a tool Pi never offered
(`repo_browser.search`), Groq rejected the call and Pi ended the task; and a free OpenRouter key allows
50 free-model requests a day, too few for one SWE-rebench task. The rules below did not change.

No other model can be chosen. Effort (reasoning) is `medium` on every tier unless a rule below raises it.

**Prices.** These are free tiers: providers bill $0. So that switches can still be priced, each tier
has a **shadow price** in the file (per million tokens, input / output: tier 1 $0.10 / $0.40,
tier 2 $0.50 / $2, tier 3 $2 / $10; tier 3 costs 20× tier 1). Every cost the router shows, including
the cost ceiling, uses these shadow prices and is labelled as such. They are not money paid.

**Changing the pool.** Point `ROUTER_POLICY` at another file in `policies/` (for example
`policies/sonnet-gpt-deepseek-direct.json`, Copperline's paid production pool, which is the same as
`policy.json`) and update the table above. The rules below are the same in every pool file.

## Limits

- **Cost ceiling:** 1.50 USD per task. After that the router moves to tier 1, except where a
  minimum tier (below) applies.
- **Latency target:** 60 seconds per model call. If the last call took longer, the router may move one
  tier down (only if that pays off, see "When not to switch").

## Minimum tiers for sensitive work

| If the work touches… | It never runs below |
|---|---|
| `payments/` | Tier 3 |
| `auth/` | Tier 3 |
| `migrations/` | Tier 2 |

"Touches" means a file the agent reads or edits under that folder, **or** the folder name appearing in
the task text. Nothing — not the decision engine, not the task text, not the cost ceiling — can move
work below these minimums. Text can only raise the tier.

## Who suggests a tier

A decision engine suggests a tier with a confidence. Its suggestion is used only when its confidence is
at least **0.6**. Two engines exist: `rules` (no AI; looks at the task wording and the session) and `jev`
(asks a hosted decision model). `policy.engine` picks one. The engine never overrides anything on this page.

## When to step up (one tier at a time)

- 2 failed commands in a row, or
- 2 failing test runs, or
- 3 edits to the same file, or
- 6 turns without a successful edit.

Already on tier 3? Raise effort to `high` instead of changing model (keeps the cache).
Step-ups happen even when they cost more: they are about getting the task right.

## When to step down (one tier at a time)

- 4 turns in a row where every command succeeded, or
- the last call was slower than the latency target.

## When not to switch at all

- A step-down or engine-suggested move is refused when the cache is warm and the switch would not
  pay for itself within **3** calls.
- No such move within **3** turns of the last switch.
- Never more than **4** switches in one task.

## Sub-tasks

A sub-task handed to a fresh agent gets a written spec of at most 6,000 characters and runs on tier 1,
unless its spec mentions a sensitive folder (then the minimum tier above applies).

## Turning it off

Type `/route off` in Pi: Pi is pinned to `groq/qwen/qwen3.8-27b` (the tier-3 model) and routing stops.
`/route on` turns it back on. Setting `"enabled": false` here has the same effect for new sessions.
