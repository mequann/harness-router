# copperline-router — a cache-aware model router for Pi

TRP2 Week 1, "The Routed Harness". A Pi extension that picks the model and reasoning effort for every
LLM call and every sub-task, prices each switch against the warm prompt cache before making it, and
tells the engineer what it did. Policy (`policy.json`, explained in [POLICY.md](POLICY.md)) is separate
from the decision engines. Design: [DESIGN.md](DESIGN.md).

## Quick commands (PowerShell, in this folder)

Keys go in `.env` (copy `.env.example`; git ignores `.env`). Run `.\r` alone to show this list.

| Command | What it does | Needs keys? |
|---|---|---|
| `.\r build` | Build the Docker image (once) | no |
| `.\r check` | Pi loads the plugin and the unit tests pass | no |
| `.\r fake` | Real Pi run on 3 fake models: step-up, switch, trace, receipt | no, $0 |
| `.\r nextcall` | Does a model switch take effect at the next LLM call? | no |
| `.\r test` | One real routed task (default profile `free-3way`) | yes |
| `.\r test free-1` | Same, with another profile (`.\r profiles` lists them) | yes |
| `.\r pi` | Open Pi with the router; then type `/route`, `/route receipt` | yes |
| `.\r pi faux` | Open Pi with the router on fake models | no |
| `.\r traces` | Show the latest decision records | no |

## Pinned platform
- Pi: `@earendil-works/pi-coding-agent` **1.8.0**
- Harbor: **0.28.0**, built-in `pi` agent adapter for A and B; `harbor_agent/routed_pi.py:RoutedPi`
  (subclass of it that installs this plugin) for Best.
- Node ≥ 22 (tests use Node's built-in TypeScript stripping).

## Run it in a container
Step-by-step guide: [CONTAINER.md](CONTAINER.md) (build, check without keys, run a real task, watch `/route`).

## Install into Pi (one command)
```bash
pi install "$(pwd)"            # or: cp -r . ~/.pi/agent/extensions/copperline-router
```
Then `pi --model router/auto`. Run Pi in a container: plugins run with full access to the machine.

## Run a configuration through Harbor (one command)
```bash
scripts/run.sh A    HELDOUT.md   # pinned to tier 3 (groq/qwen/qwen3.8-27b)
scripts/run.sh B    HELDOUT.md   # pinned to tier 1 (groq/openai/gpt-oss-20b)
scripts/run.sh Best HELDOUT.md   # router/auto with the engine in the policy file
node scripts/results.mjs > results-table.md
```
Dataset: Harbor's `swe-rebench/swe-rebench-leaderboard`. Run from Linux or WSL (bash, Node ≥ 22, Docker).
The pool is `policies/free-groq-gemini.json` (free tiers, shadow prices; see [POLICY.md](POLICY.md)).
Another pool: `ROUTER_POLICY=policies/<file>.json scripts/run.sh ...`.
Needs Docker (8 GB per task as the dataset sets it, ~30 GB disk) and `GROQ_API_KEY`, `GEMINI_API_KEY`.

## Using it in Pi
- `/route` — the last 5 decisions in plain words, with stay/switch cost.
- `/route off` — routing off, Pi pinned to `policy.pinned_model`. `/route on` — back on.
- `/route receipt` — model mix, cost, cache hit rate, estimated cost if pinned to A.
- A receipt is printed at the end of every task; decision records go to `.pi-router/<session>.jsonl`
  (or `$ROUTER_TRACE_DIR`).
- `ROUTER_ENGINE=jev|rules` swaps the engine; `ROUTER_POLICY=path` points at another policy file.

## Tests
`npm test` — cost model (incl. the brief's 60k example), floors, step-up/down, payback guard, signals.

## Layout
| Path | What |
|---|---|
| `router/index.ts` | Extension entry: virtual model, `/route`, `delegate` tool, traces, receipt |
| `router/policy.ts`, `policies/` | Policy loader and `decide()`; pool files (`free-groq-gemini.json` for held-out runs, `policy.json` = paid production pool) |
| `router/cost.ts` | Switch-cost estimate |
| `router/signals.ts` | Session signals (failed commands, failing tests, repeated edits, no progress) |
| `router/engines/` | `rules` (no LLM) and `jev` (hosted classifier) behind one interface |
| `harbor_agent/routed_pi.py` | Harbor agent for Best |
| `scripts/` | run, results table, trace collection, next-call test |
| `interim/`, `PREDICTIONS.md` | Interim submission (world, scenarios, sources, predictions) |
| `BUGS.md`, `KNOWN_GAPS.md` | Bugs found and how each was fixed; gaps still open |
| `tuning-runs/` | Harbor tuning runs (not held-out; never in RESULTS.md) |

## Credit and what is ours
- Pi's `examples/extensions/jev-router.ts` (MIT, in the Pi 1.8.0 package): the pattern of a virtual
  model with `route()` and router state, and the `classify()` call shape used in `engines/jev.ts`.
- Pi's `examples/extensions/subagent/` (MIT): the child-process JSON-mode pattern used by `delegate`.
- Harbor's `harbor/agents/installed/pi.py` (Apache-2.0): subclassed, not copied.
- Everything else — policy, cost model, signals, rules engine, traces, receipt, `/route`, scripts,
  tests, docs — is ours. No third-party package is installed besides Pi and `typebox` (Pi's own dependency).
# harness-router
