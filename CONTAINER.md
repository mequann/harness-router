# Run and test the router inside Pi, in a container

This page takes you from nothing to watching the router choose models inside a real Pi session.
Everything runs in Docker, because Pi has no permission prompts and plugins can do anything on the
machine they run on. Your API keys go into the container only for the run you start.

Commands are for **PowerShell on Windows**. Run them from this folder:

```powershell
cd C:\Users\mequanint.acham\Desktop\10\weeks\week1\routed-harness
```

---

## What is inside the container

| Path in the container | What it is |
|---|---|
| `pi` (global) | Pi coding agent **1.8.0** (`@earendil-works/pi-coding-agent`) |
| `/opt/copperline-router/` | This repository: the plugin (`router/`), `policy.json`, tests, scripts |
| `/opt/node_modules/typebox` | The one library the plugin imports |
| `/play` | An empty git repo where the agent works |
| `/traces` | Where decision records and receipts are written (`ROUTER_TRACE_DIR`) |

Starting the container runs `pi -e /opt/copperline-router/router/index.ts --model router/auto`.
`-e` loads the plugin into Pi, and `router/auto` is the model the plugin adds.

---

## Step 1: build the image (once, about 5–10 minutes)

```powershell
docker build -t copperline-router .
```

If it fails with `ECONNRESET` or `ETIMEDOUT`, the npm download from inside Docker was interrupted.
Run the same command again (finished layers are cached), or try another network or turn off the VPN.

## Step 2: check it with no API keys (1 minute)

```powershell
docker run --rm --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh
```

Expected:

```
1. Pi version
  PASS  pi 1.8.0
2. Unit tests (policy, cost model, signals, engines)
  PASS  ℹ pass 12
3. Plugin loads into Pi and registers router/auto
  PASS  router/auto is listed
4. A real routed task (needs keys for the models in policy.json)
  SKIP  no API key in the environment
```

Check 3 is the proof that **the plugin is loaded inside Pi**.

### Step 2b: a real routed run at $0 (fake models, no key)

Pi 1.8.0 includes a scripted fake model provider. `test/fixtures/faux-tiers.ts` registers three fake tiers: `faux1/cheap`, `faux2/mid` and `faux3/strong`. Each has its own price and its own prompt cache. The script makes the agent run a failing command 3 times and then finish. The router should step up and switch models.

```powershell
docker run --rm -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/test-faux.sh
```

Expected (cache numbers may differ):

```
   engine.rules                    null        -> faux2/mid     cacheRead=0
   engine.rules                    faux2/mid   -> faux2/mid     cacheRead=1424
   step_up.failed_commands         faux2/mid   -> faux3/strong  cacheRead=0
   step_up.failed_commands+effort  faux3/strong-> faux3/strong  cacheRead=1487
  PASS  first trace record is 'loaded'
  PASS  one decision per LLM call (4 decisions, 4 calls)
  PASS  each decision's model is the model that actually answered
  PASS  step-up fired after repeated failures
  PASS  at least one real model switch
  PASS  receipt written
FAUX TEST PASSED
```

What this proves: the router runs inside real Pi and Pi's real tools. Each decision is the model that actually answered. A switch loses the cache: `cacheRead` drops to 0 on the new model.

Use the fake tiers interactively too. In Pi, type any task and watch `/route`:

```powershell
docker run -it --rm -e ROUTER_POLICY=/opt/copperline-router/test/policies/faux.json -v "${PWD}:/opt/copperline-router" copperline-router -e /opt/copperline-router/test/fixtures/faux-tiers.ts --model router/auto
```

## Step 3: choose models you have keys for

Open `policy.json`. The three tiers must use models from **at least two providers**, and the most
expensive must cost at least 3× the cheapest per token.

```json
"pinned_model": "anthropic/claude-sonnet-5-5",
"tiers": {
  "1": { "model": "deepseek/deepseek-flash",     "effort": "medium" },
  "2": { "model": "openai/gpt-6.1-terra",        "effort": "medium" },
  "3": { "model": "anthropic/claude-sonnet-5-5", "effort": "medium" }
}
```

Other examples:
- Anthropic + DeepSeek only: tier 2 = `anthropic/claude-haiku-4-5`
- OpenAI + Google: tiers `google/gemini-2.5-flash`, `openai/gpt-6.1-terra`, `openai/gpt-6-sol`

To see exact model ids:

```powershell
docker run --rm --entrypoint pi copperline-router --list-models sonnet
```

Edited `policy.json`? Either rebuild (step 1) or mount your live copy with `-v` (step 5).

### Free option: three ready-made profiles with 3 free models each (9 models)

Each profile is a complete policy file in `policies/`. The rules are the same as `policy.json`; only
the models change. Every profile mixes at least two providers. All 9 ids were checked against Pi
1.8.0's catalog.

| Profile | Tier 1 (cheap) | Tier 2 (middle) | Tier 3 (strong) | Keys needed |
|---|---|---|---|---|
| `free-1` | `google/gemma-4-26b-a4b-it` | `nvidia/z-ai/glm-5.3-flash` | `nvidia/moonshotai/kimi-k3.1-pro` | `GEMINI_API_KEY`, `NVIDIA_API_KEY` |
| `free-2` | `openrouter/nvidia/nemotron-3.5-lightning:free` | `google/gemma-4-31b-it` | `nvidia/nvidia/nemotron-3-ultra-550b-a55b` | `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, `NVIDIA_API_KEY` |
| `free-3` | `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` | `openrouter/nvidia/nemotron-3.5-super-vl:free` | `nvidia/mistralai/mistral-large-4-1t-a52b` | `NVIDIA_API_KEY`, `OPENROUTER_API_KEY` |

Where to get the free keys:

| Key | Where | Free limits (check the site) |
|---|---|---|
| `GEMINI_API_KEY` | aistudio.google.com → Get API key | Per-minute and per-day request caps |
| `NVIDIA_API_KEY` | build.nvidia.com → sign in → Get API Key | Free credits / rate limits |
| `OPENROUTER_API_KEY` | openrouter.ai → Keys | `:free` models: small daily request cap (higher after a one-time top-up) |
| `OPENCODE_API_KEY` | opencode.ai → Zen → API keys | `-free` models only |

**Shadow prices.** Free models report a cost of $0, which would make every switch look free and the
cost math meaningless. Each profile therefore sets a `price` on every tier (USD per M tokens):

| Tier | Input | Output | Cache read | Cache write |
|---|---|---|---|---|
| 1 | 0.10 | 0.40 | 0.01 | 0.125 |
| 2 | 0.50 | 2.00 | 0.05 | 0.625 |
| 3 | 2.00 | 10.00 | 0.20 | 2.50 |

The router uses these for its stay/switch estimates. Records show `shadow_cost_usd` next to the real
`cost_usd` (which is 0), and the receipt shows `shadow_cost_usd`, labelled "not billed". Use the
profiles to **test the plugin's behaviour**. For the graded A/B/Best results, the brief wants a real
price gap (most expensive ≥ 3× the cheapest, at the prices you paid), so use paid models there or state
plainly that the runs were on free tiers.

Pick a profile with `-e ROUTER_POLICY=...`, e.g. for `free-1` (keys set in step 4):

```powershell
docker run --rm -e GEMINI_API_KEY -e NVIDIA_API_KEY -e ROUTER_POLICY=/opt/copperline-router/policies/free-1.json -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh
```

Interactive Pi with `free-2`:

```powershell
docker run -it --rm -e OPENROUTER_API_KEY -e GEMINI_API_KEY -e NVIDIA_API_KEY -e ROUTER_POLICY=/opt/copperline-router/policies/free-2.json -v "${PWD}:/opt/copperline-router" -v "${PWD}\.pi-router:/traces" copperline-router
```

Run all three profiles one after another to compare them:

```powershell
foreach ($p in "free-1","free-2","free-3") { docker run --rm -e GEMINI_API_KEY -e NVIDIA_API_KEY -e OPENROUTER_API_KEY -e OPENCODE_API_KEY -e ROUTER_POLICY=/opt/copperline-router/policies/$p.json -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh }
```

Free tiers have tight rate limits. If a call fails with `429`, wait a minute and run it again.

### Three providers, three model families: `free-3way`

| Tier | Model | Provider (key) |
|---|---|---|
| 1 cheap | `openrouter/nvidia/nemotron-3.5-lightning:free` | OpenRouter (`OPENROUTER_API_KEY`) |
| 2 mid (start) | `google/gemini-3.8-flash` | Google AI Studio (`GEMINI_API_KEY`) |
| 3 strong | `groq/openai/gpt-oss-120b` | Groq (`GROQ_API_KEY`): console.groq.com, sign in with Google, no card or phone needed |

Groq's free plan allows only about 8,000 tokens per minute, so it is the **strong** tier, which the router uses least. If you see `429` from Groq, wait a minute.

Put the three keys in `.env` in the repo folder. It is a copy of `.env.example`, and git ignores it. Then pass `--env-file .env`:

```powershell
docker run --rm --env-file .env -e ROUTER_POLICY=/opt/copperline-router/policies/free-3way.json -v "${PWD}:/opt/copperline-router" -v "${PWD}\.pi-router:/traces" --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh
```

### Recommended free option: `free-nim` (one NVIDIA key, all three tiers)

As of Dec 2026, Sonnet 5.5, GPT‑6.1 and DeepSeek V4.1 are **not** free anywhere Pi can reach them:

- **GitHub Copilot Free/Student:** picks the model itself, so the router can't choose a tier.
- **OpenCode's free models:** only work inside the OpenCode app.
- **Cloudflare:** the free allowance is about $0.11 a day.

So the best free test bed is a stand-in ladder on NVIDIA's free API catalog (build.nvidia.com: no card, about 40 requests a minute):

| Tier | Model | Stands in for |
|---|---|---|
| 1 cheap | `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` | DeepSeek V4.1 Flash |
| 2 mid | `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b` | GPT‑6.1 Terra |
| 3 strong | `nvidia/nvidia/nemotron-3-ultra-550b-a55b` | Claude Sonnet 5.5 |

Get the key: build.nvidia.com → sign in → *Get API Key*. Then:

```powershell
$env:NVIDIA_API_KEY = "nvapi-..."
```
```powershell
docker run --rm -e NVIDIA_API_KEY -e ROUTER_POLICY=/opt/copperline-router/policies/free-nim.json -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh
```

Interactive Pi on `free-nim`:

```powershell
docker run -it --rm -e NVIDIA_API_KEY -e ROUTER_POLICY=/opt/copperline-router/policies/free-nim.json -v "${PWD}:/opt/copperline-router" -v "${PWD}\.pi-router:/traces" copperline-router
```

If NVIDIA is slow or returns `429`, use `free-2` (the same Nemotron ladder through OpenRouter, but only 50 requests a day) or `free-1` (Gemini + NVIDIA).

`policies/sonnet-gpt-deepseek-direct.json` is the real target set of models (DeepSeek / GPT‑6.1 / Sonnet 5.5). It needs **paid** keys. Keep it for when you have them.

Free providers may log your prompts. Use toy repos only, never private code or real secrets.


## Step 4: put your keys in this PowerShell window

Only for the providers you use. They live only in this window and are not saved to disk:

```powershell
$env:ANTHROPIC_API_KEY = "sk-ant-..."
```
```powershell
$env:DEEPSEEK_API_KEY = "sk-..."
```
```powershell
$env:OPENAI_API_KEY = "sk-..."
```
For the free profiles, set these instead (only the ones your profile needs):
```powershell
$env:GEMINI_API_KEY = "..."; $env:NVIDIA_API_KEY = "nvapi-..."; $env:OPENROUTER_API_KEY = "sk-or-..."; $env:OPENCODE_API_KEY = "..."
```

## Step 5: run one real task automatically (2–5 minutes, a few cents)

```powershell
docker run --rm -e ANTHROPIC_API_KEY -e DEEPSEEK_API_KEY -e OPENAI_API_KEY -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/container-smoke.sh
```

`-e NAME` with no value copies the key from your PowerShell window. `-v "${PWD}:/opt/copperline-router"`
makes the container use your current files, so `policy.json` edits apply without a rebuild.

Check 4 asks Pi to create and run `hello.py`, then prints each routing decision:

```
  PASS  trace written: /tmp/task-traces/<session>.jsonl
        loaded record: true
        decisions: 3
         user         openai/gpt-6.1-terra       engine.rules | cost $0.0041
         continuation openai/gpt-6.1-terra       stay         | cost $0.0012
         ...
        receipt: {"cost":0.006,"mix":{...},"cache_hit":0.41,"pinnedA":0.011}
  PASS  agent created hello.py
```

(Your numbers will differ.)

## Step 6: use Pi interactively and watch the router

```powershell
docker run -it --rm -e ANTHROPIC_API_KEY -e DEEPSEEK_API_KEY -e OPENAI_API_KEY -v "${PWD}:/opt/copperline-router" -v "${PWD}\.pi-router:/traces" copperline-router
```

Pi opens in `/play` with `router/auto` selected. The footer shows the real model, e.g.
`auto → deepseek-flash`. Try each row:

| Type this in Pi | What should happen | Rule you should see in `/route` |
|---|---|---|
| `Create README.md and fix any typo in it` | Moves to the cheap tier | `engine.rules` ("small, mechanical request") |
| `There is an intermittent race condition in a worker pool; write one in pool.py and debug it` | Strong tier | `engine.rules` ("hard debugging/design") |
| `Create payments/ledger.py with a refund function` | Stays on tier 3 whatever the engine says | `...+floor:payments/` |
| `Write test_x.py with a test that always fails, then run pytest twice` | After 2 failures, one tier up | `step_up.failing_tests` |
| `/route` | Last 5 decisions in plain words, with stay vs switch cost | — |
| `/route receipt` | Cost, model mix, cache hit rate, estimated cost if pinned to tier 3 | — |
| `/route off` | Routing stops; Pi pinned to `pinned_model` | — |
| `/route on` | Routing again | — |

Exit with `Ctrl+D`. The decision records are now on your machine in `.pi-router\`:

```powershell
Get-Content .pi-router\*.jsonl | Select-Object -First 5
```

What a record tells you:
- `to`: the model that ran
- `rule`: why it was chosen
- `estimate.stayUsd` / `estimate.switchUsd`: the price of staying vs switching, worked out **before** the call
- `usage`: what the provider actually billed

Compare `estimate` with `usage` for switched calls: that is the switch-economics check in the rubric.

## Step 7: swap the engine without touching the policy

```powershell
docker run -it --rm -e ROUTER_ENGINE=jev -e TYPESAFE_API_KEY -e ANTHROPIC_API_KEY -e DEEPSEEK_API_KEY -e OPENAI_API_KEY copperline-router
```

Without a Jev key, every record says `engine: "jev(fallback:rules)"`. That is expected, and it is disclosed.

## Step 8: the required "next LLM call" test

Does a model change made during a run take effect at the very next call?

```powershell
docker run --rm -e ANTHROPIC_API_KEY -e DEEPSEEK_API_KEY --entrypoint bash copperline-router /opt/copperline-router/scripts/test-next-call.sh anthropic/claude-sonnet-5-5 deepseek/deepseek-flash
```

Copy the `RESULT:` line into DESIGN.md, under "Does a model change take effect at the next LLM call?".

Free, with no keys, on the fake tiers. On 9 Dec 2026 the result was "switch took effect at the next LLM call":

```powershell
docker run --rm -e EXTRA_EXT=/opt/copperline-router/test/fixtures/faux-tiers.ts -e FAUX_FAILS=2 -v "${PWD}:/opt/copperline-router" --entrypoint bash copperline-router /opt/copperline-router/scripts/test-next-call.sh faux3/strong faux1/cheap
```

---

## Troubleshooting

| You see | Do this |
|---|---|
| `ECONNRESET` / `ETIMEDOUT` during build | Run `docker build` again, or change network |
| `router: model X is not in Pi's catalog` | A model id in `policy.json` is wrong; check `--list-models` |
| `No API key` / the request errors on one tier | That tier's provider key is not passed with `-e` |
| Check 3 fails (`router/auto not listed`) | The plugin did not load. Read the error printed under it, usually a syntax error in `router/*.ts` |
| No `.pi-router` folder after step 6 | You did not mount `-v "${PWD}\.pi-router:/traces"`; traces stayed inside the container |
| Cost looks high | Lower `cost_ceiling_usd_per_task` in `policy.json`, or type `/route off` |
