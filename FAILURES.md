# Failures seen in our runs

Every failure of the plugin found in the Best decision records. `traces/<task>.jsonl:<line>` points at the record
(line 1 is the `loaded` record). Runs: the five held-out Best runs (12 Dec 2026) and the two Harbor tuning runs
of 11 Dec 2026 (`tuning-runs/`), all after PREDICTIONS.md was committed.

## Scored scenarios (PREDICTIONS.md as committed at the interim)

| Scenario | p | Happened | Evidence |
|---|---|---|---|
| S1 ping-pong (≥ 3 alternating switches) | 0.15 | 0 | Most switches in one task: 2 (down to tier 1, then up to tier 3; no third): `olofk__fusesoc-776_interface.jsonl:8–9`, `sigma67__ytmusicapi-909_interface.jsonl:9–10`. The Gemini-signature guard did what the prediction said: `+skip_tier_2:gemini_signature`. |
| S2 forced compaction after a switch | 0.05 | 0 | No `compaction` entry in any Best session under `runs/Best`; the largest prefix was 23,893 tokens (`nesquena…jsonl:7`), far below every window. |
| S3 estimate drift > 2× on non-Anthropic | 0.95 | 1 | `copier-org__copier-2646.jsonl:2`: stay estimate $0.0030 vs reported shadow cost $0.00019 (15.9×). Also `olofk…:8` 3.2×, `sigma67…:9` 3.0× (over); `olofk…:9` and `sigma67…:10` under by 2.0× and 2.3×. Cause as predicted: the estimate assumes 1,500 output tokens; real calls produced 42–177. |
| S4 floor raised by task text | 0.25 | 0 | No decision rule contains `task text mentions` in any held-out or 11 Dec tuning trace. None of the five issues names `payments/`, `auth/` or `migrations/`. |

**Brier score** = mean of (p − happened)² = (0.0225 + 0.0025 + 0.0025 + 0.0625) / 4 = **0.0225**.

If the 9 Dec tuning runs (`interim/observed/`, made before the predictions were written) are counted too, S1
counts as happened (run B: 4 alternating switches in 7 calls, before the Gemini-signature guard existed) and the
score is (0.7225 + 0.0025 + 0.0025 + 0.0625) / 4 = **0.1975**. We score from the runs made after the
predictions, because the prediction itself was made knowing run B and with the guard added.

**Misses explained.** S4 (0.25) did not happen because none of the five repositories has a sensitive path in its
issue text; it depends on the task, and five tasks is a small sample. S1 did not happen because the
Gemini-signature guard stops the third switch, as the prediction reasoned. S2 did not happen because tasks ended
on rate limits long before any context reached 100k tokens.

## Failures we did not predict

| # | What happened | Evidence | Why it is the plugin's |
|---|---|---|---|
| U1 | **Routed to a model whose per-minute token cap is smaller than the request.** The router stepped down to gpt-oss-20b with a 23,893-token prefix; Groq's free cap is 8,000 tokens/min, so Groq answered 413 and the task ended. | `nesquena__hermes-webui-330_interface.jsonl:7` (`step_down.clean_turns`); 413 at the end of `runs/Best/*/nesquena*/agent/pi.txt` | The policy checks price and cache but not the provider's per-request size limit. Same class as S2 (target cannot take the context), but for rate limits, not windows. |
| U2 | **Stayed on Qwen 3.8 27B after the prefix outgrew its 7,000 input-tokens/min cap.** `step_up.no_progress+effort` kept tier 3 at a 13,906-token prefix; Groq answered 413. | `sigma67__ytmusicapi-909_interface.jsonl:11`; 413 in its `pi.txt` | Same cause as U1. |
| U3 | **A rate-limited provider ends the task.** After a Groq 429, Pi does not retry and the router never sees another call, so it cannot move the task to the other provider. | `olofk__fusesoc-776_interface.jsonl:10`, `pyinfra-dev__pyinfra-1679_interface.jsonl:3`; 429 in their `pi.txt` | The router only acts before a call; it has no hook to re-route a failed one (KNOWN_GAPS 17, 18). |

Not a plugin failure: Best on `copier-org__copier-2646` hit Harbor's agent timeout while the model ran
`grep -R … ..` over the whole file system (`runs/Best/*/copier*/agent/pi.txt`); B timed out on the same task.
