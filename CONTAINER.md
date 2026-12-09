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
  PASS  ℹ pass 11
3. Plugin loads into Pi and registers router/auto
  PASS  router/auto is listed
4. A real routed task (needs keys for the models in policy.json)
  SKIP  no API key in the environment
```

Check 3 is the proof that **the plugin is loaded inside Pi**.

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
