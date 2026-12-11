# Bugs found and fixed

Bugs found while building and running the router, newest first. Each entry gives what we saw, the
cause, the fix and where the evidence is. Gaps that are still open are in [KNOWN_GAPS.md](KNOWN_GAPS.md).

## 11 Dec 2026: first Harbor run (tuning task `AbsaOSS__generate-release-notes-207`)

Evidence for this run: `tuning-runs/2026-12-11-free-3way/` (Harbor output and decision records).

### 1. Groq gpt-oss-120b calls a tool Pi never offered (provider)
- **Seen:** Pi stopped after 7 LLM calls (about 2 minutes) and the task failed (reward 0). The last call
  ended with `stopReason: error`, `Tool call validation failed: attempted to call tool
  'repo_browser.search' which was not in request.tools`.
- **Cause:** gpt-oss-120b, served by Groq, invented a tool named `repo_browser.search`. Groq rejects any
  call to a tool that is not in the request, and Pi does not retry that error, so the task ends.
  Our router cannot recover a turn that has already failed.
- **Fix:** gpt-oss-120b removed from the held-out pool. New policy file `policies/free-groq-gemini.json`
  (v1.1.0): tier 1 Groq gpt-oss-20b, tier 2 Gemini 3.8 Flash, tier 3 Groq Qwen 3.8 27B. Rules unchanged.
- **Still open:** tier 1 is gpt-oss-20b, from the same family; it may do the same (KNOWN_GAPS #18).

### 2. Free OpenRouter key: 50 free-model requests a day (provider limit)
- **Seen:** `GET /api/v1/key` returns `free_model_daily_requests: { limit: 50 }` and `is_free_tier: true`.
- **Cause:** OpenRouter caps free-model requests at 50 a day for keys without credit. B was pinned to
  Nemotron on OpenRouter; one SWE-rebench task can take more than 50 calls.
- **Fix:** OpenRouter models removed from the held-out pool (same new policy file as bug 1). KNOWN_GAPS #19.

### 3. Harbor runs would have used the paid models
- **Seen:** `scripts/run.sh` and `harbor_agent/routed_pi.py` read `policy.json`, which lists the paid
  production models (Sonnet 5.5, GPT-6.1 terra, DeepSeek Flash), with no keys for them.
- **Cause:** the free pool was only wired into the manual `.\r` commands, not into the Harbor path.
- **Fix:** `run.sh` sets `ROUTER_POLICY` (default `policies/free-groq-gemini.json`) and takes A's and B's
  models from it; `RoutedPi` ships that file into the container as `policy.json`; `run.sh` passes the
  Groq and Gemini keys. Another pool is one setting: `ROUTER_POLICY=policies/<file>.json`.

### 4. Every cost in RESULTS would have been $0
- **Seen:** `scripts/results.mjs` summed the cost the provider reported; free tiers report $0.
- **Fix:** for models with a shadow price in the policy file, `results.mjs` prices the reported token
  counts at that price, and prints a line saying the costs are shadow prices, not money paid.
  Checked on a made-up run (1,000 input, 2,000 cached, 100 output tokens on tier 3 → $0.0034).

### 5. Wrong dataset name
- **Seen:** `run.sh` used `-d swe-rebench`; Harbor's registry has no dataset by that name.
- **Fix:** default is now `swe-rebench/swe-rebench-leaderboard` (860 Python tasks, found with
  `harbor dataset list`).

### 6. Harbor found no task
- **Seen:** `ValueError: No tasks matched the filter(s) ['AbsaOSS__generate-release-notes-207']`.
- **Cause:** Harbor names the tasks `swe-rebench/<id>`; `run.sh` passed the bare id.
- **Fix:** `run.sh` adds the `swe-rebench/` prefix to every id, so HELDOUT.md works with or without it.

### 7. Task ids with a suffix would have been cut short
- **Seen:** 34 of the 860 tasks end in `_interface`, e.g. `a2aproject__a2a-python-682_interface`, a
  different task from `a2aproject__a2a-python-682`. The id pattern in `run.sh` and `results.mjs` stopped
  at the number, so it would have run or counted the wrong task.
- **Fix:** both patterns accept an optional `_<word>` suffix; `results.mjs` matches a run to an id
  exactly (`swe-rebench/<id>` → `<id>`) instead of by prefix.

### 8. Trace collection crashed after the run
- **Seen:** `ENOENT: no such file or directory, open 'traces/swe-rebench/AbsaOSS__generate-release-notes-207.jsonl'`.
- **Cause:** `scripts/collect-traces.mjs` used the full task name, whose `/` made it write into a folder
  that does not exist.
- **Fix:** it names the file after the id only (`traces/<id>.jsonl`). Re-run on the same output: 9 records
  written (`loaded`, 7 decisions with `outcome: "failed"`, receipt).

### 9. FAILURES.md disagreed with the committed predictions
- **Seen:** FAILURES.md listed S1 = 0.45 and S3 = 0.70; PREDICTIONS.md as committed at the interim says
  0.15 and 0.95.
- **Fix:** FAILURES.md now copies the committed values (S1 0.15, S2 0.05, S3 0.95, S4 0.25).

### Also seen in this run (not a bug fix; predicted behaviour)
The router stepped down to tier 1 (`step_down.clean_turns`) and, 4 seconds later, back up to tier 3
(`engine.rules+skip_tier_2:gemini_signature`): the ping-pong of scenario S1 (KNOWN_GAPS #6). Two switches,
so it does not meet S1's "≥ 3 alternating switches" criterion in PREDICTIONS.md.

## 9 Dec 2026: first real-model runs (A–C, `interim/observed/`)

| Bug | Fix |
|---|---|
| `Function call is missing a thought_signature`: switching onto Gemini 3+ mid-turn, after another model made tool calls, fails | The router no longer makes that switch (`no_switch.gemini_signature`), or skips one tier higher for a quality move (`router/compat.ts`) |
| `python: command not found` in the container | Python added to the Docker image |
| The cost ceiling never fired on free models (they report $0) | The ceiling counts shadow prices |

## Setting up Harbor on Windows (environment, not code)

| Problem | Fix |
|---|---|
| `run.sh` is a bash script | Run Harbor from WSL Ubuntu, with Docker Desktop's WSL integration on |
| WSL could not resolve names (`Could not resolve host: astral.sh`) after a network change | `wsl --shutdown` and reopen; WSL had kept the previous network's DNS. Restart WSL after changing networks |
| `uv tool install harbor` timed out once on PyPI | Retry with `UV_HTTP_TIMEOUT=120`; the network was settling |
| `node: command not found` in WSL (Ubuntu's package is Node 18) | Node 22 with `nvm` |
