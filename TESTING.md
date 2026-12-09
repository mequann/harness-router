# Test the router yourself, inside Pi

A hands-on check of every routing behaviour, with what you should see at each step. It takes about
10 minutes and roughly 15–20 LLM calls of free quota. Run `.\r guide` to print this file.

Before you start:
- Docker Desktop is running.
- Your keys are in `.env`: `OPENROUTER_API_KEY`, `GEMINI_API_KEY` and `GROQ_API_KEY`. Copy `.env.example` if you don't have the file yet.
- You are in this folder: `cd C:\Users\mequanint.acham\Desktop\10\weeks\week1\routed-harness`.

The default profile is `free-3way`:

| Tier | Model | Provider |
|---|---|---|
| 1 cheap | Nemotron 3.5 Lightning (free) | OpenRouter |
| 2 mid (start) | Gemini 3.8 Flash | Google |
| 3 strong | gpt-oss-120b | Groq |

Do the steps **in this order**. Step 2 only works while you are still below the strong tier.

## Zero-cost checks first (no keys)

```powershell
.\r check
```
Ends with `ALL CHECKS PASSED`. Pi loads the plugin and the unit tests pass.

```powershell
.\r fake
```
Ends with `FAUX TEST PASSED`. Real Pi runs on three fake models and the router steps up and switches.

## 0. Start Pi with the router

```powershell
.\r pi
```
**Expect:** the Pi banner `v1.8.0` and `[Extensions] router`. The footer, bottom right, shows something like
`(router) auto • medium → <model> • medium`.

## 1. Easy task: should stay on cheap or mid

```
create hello.py that prints hello and run it
```
**Expect:** the file is created and running it prints `hello`. The footer shows Gemini 3.8 Flash or Nemotron.

```
/route
```
**Expect:** one line per call, for example:
`08:23:15 kept google/gemini-3.8-flash at medium effort, because rule "engine.rules" fired (engine rules: ordinary task).`
A line may also say `switched ... → ... because rule "step_down.latency"`. That means the free Gemini call took
longer than the 60-second target, so the router dropped to the cheap model.

## 2. Repeated failures: should step up to the strong model

```
run the command python3 nothing.py, then run exactly the same command again two more times, and tell me the error
```
**Expect:**
- Each run fails with `No such file or directory`.
- After the 2nd failure, the footer changes to `→ openai/gpt-oss-120b`.

`/route` shows a line like:
`switched google/gemini-3.8-flash → groq/openai/gpt-oss-120b ... because rule "step_up.failed_commands" fired`

## 3. Risky folder: held on the strong model

```
create payments/ledger.py with a function round_money(x) that rounds to 2 decimals using Decimal
```
**Expect:** the footer stays on `openai/gpt-oss-120b`. `/route` shows the rule `engine.rules+floor:payments/`.
Work that touches `payments/` is never allowed below tier 3.

## 4. Receipt

```
/route receipt
```
**Expect** JSON like this (your numbers will differ):
```json
"calls": 7,
"model_mix": { "google/gemini-3.8-flash": 3, "openrouter/nvidia/nemotron-3.5-lightning:free": 1, "groq/openai/gpt-oss-120b": 3 },
"shadow_cost_usd": 0.0097,
"cache_hit_rate": 0.115,
"switches": 4,
"estimated_cost_if_pinned_to_A_usd": 0.0191
```
Check two things:
- `model_mix` has **2 or more models**, so the router really switched.
- `shadow_cost_usd` is **below** `estimated_cost_if_pinned_to_A_usd`. The router was cheaper than using the strong model for everything.

## 5. Turning routing off and on (no LLM calls)

| Type | Expect |
|---|---|
| `/route policy` | `policy 1.0.0-free-3way from /opt/copperline-router/policies/free-3way.json, engine rules` |
| `/route off` | `Routing off. Pi is pinned to groq/openai/gpt-oss-120b.` |
| `/route on` | `Routing on (router/auto).` |

## 6. Leave Pi and read the evidence

Press `Ctrl+C` twice, then:
```powershell
.\r traces
```
**Expect** JSON lines in this order:
1. One `"type":"loaded"` record.
2. One `"type":"decision"` per LLM call, each with `rule`, `from`, `to`, `switched`, `estimate` and `usage`.
3. A `"type":"receipt"` record after each task.
4. A `"type":"routing_off"` record if you ran `/route off`.

## Pass checklist

- [ ] Step 1 ran on Gemini or Nemotron, not Groq
- [ ] Step 2: `/route` shows `step_up.failed_commands` and a switch to Groq
- [ ] Step 3: `/route` shows `floor:payments/`
- [ ] Step 4: `model_mix` has 2 or more models
- [ ] Step 6: `.\r traces` shows `loaded`, the decisions and a receipt

## Problems and what they mean

| You see | Meaning | Do |
|---|---|---|
| `429` / "rate limit" | Free-tier limit hit. Groq allows about 8,000 tokens a minute | Wait 1 minute, then type the same thing again |
| `401` / "API key not valid" | A wrong key in `.env` | Paste the key again, no quotes or spaces |
| `Function call is missing a thought_signature` | Fixed 9 Dec 2026: the router no longer switches onto Gemini 3+ in the middle of a turn after another model made tool calls (`no_switch.gemini_signature`) | Run `.\r build` if your image is older |
| `python: command not found` | Fixed 9 Dec 2026 in the Docker image | Run `.\r build` once |
| Step 2 jumps to Groq at once with rule `engine.rules` | The router read the prompt as a hard task | That is also correct routing. Use the exact prompt above in a fresh session to see `step_up` |
| `no_switch.max_switches` | The task hit its switch limit (4 per task) | Expected on long tasks. The count resets with each new prompt |

## What a first real run showed (9 Dec 2026)

- `step_down.latency`: Gemini's free tier took 87 s on one call, so the router dropped to Nemotron.
- The next call, `engine.rules`, moved straight back up to Gemini. That is the **ping-pong** predicted in
  scenario S1 (`interim/world/scenarios/S1-ping-pong.md`): a cost or latency step-down followed by an
  engine step-up within a few calls. KNOWN_GAPS #6 covers it.
- `step_up.failed_commands` fired after 2 failed commands and switched Gemini → Groq.
- The Gemini signature error and the missing `python` were found by this run and are fixed.
