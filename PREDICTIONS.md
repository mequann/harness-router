# Predictions (committed at the interim; scored against FAILURES.md with a Brier score)

"Happens" means: at least one Best run on the held-out tasks this week shows the scenario's mechanism
in its traces, as defined in the last column.

| Scenario | P(happens) | Reason, from our plugin and pool | Counts as happened when |
|---|---|---|---|
| S1 ping-pong (plugin) | **0.45** | SWE-rebench tasks often run tests repeatedly; `step_up.failing_tests` needs only 2 failing runs and `step_down.clean_turns` only 4 clean turns, with no memory between them. Step-ups skip the min-gap rule. Brake: `max_switches_per_task = 4`. Flaky or slow-to-fix tests make the alternation likely on some task, but most tasks end in < 20 turns. | A task with ≥ 3 switches alternating down/up, and receipt cost > its pinned-to-A estimate |
| S2 forced compaction (Pi) | **0.05** | Needs a prefix above 255.6k tokens when stepping to tier 2 (272k window); tiers 1 and 3 have 1M windows. SWE-rebench sessions in Pi rarely exceed ~150k tokens (Pi's starting context is small, HarnessTax 2026). Only a very long debugging loop could get there. | A `session_compact` with reason `threshold` directly after a switch |
| S3 estimate drift on non-Anthropic (provider) | **0.70** | Tiers 1 and 2 are automatic, best-effort caches; our estimator assumes a guaranteed read inside 300 s. Any session that steps down will log follow-up calls; some will miss. Highest because it needs no unusual task, only a step-down. | ≥ 1 non-Anthropic call whose estimated stay/switch cost differs from reported cost by > 2× |
| S4 floor raised by text (plugin) | **0.25** | Floors match `payments/`, `auth/`, `migrations/` anywhere in the task text. SWE-rebench issues come from open-source Python repos; Django-style `contrib/auth/` and `migrations/` paths appear in some issue texts and stack traces. Lower than S1 because it needs a specific repo/issue. | A decision whose rule contains `task text mentions` while no touched path matches |

Spread: 0.05 to 0.70. The ordering follows how many conditions each scenario needs on a normal task.
