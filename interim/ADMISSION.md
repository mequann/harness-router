# Admission results

Load `interim/world/` with **Import & check** on the Sim Hours Author page, then paste each result here.

| Scenario | File | Admission result | Date | Notes |
|---|---|---|---|---|
| S1 | `world/scenarios/S1-ping-pong.md` | NOT IMPORTABLE | 2026-12-09 | The Sim Hours `software/model-router` component declares no switching/hysteresis fault hook (only `policy_field_renamed`, `fallback_ignores_floor`), so the ping-pong cannot be simulated. Kept as a design scenario backed by run B (4 switches in 7 calls). |
| S2 | `world/scenarios/S2-forced-compaction.md` | FAILED (3 tries) | 2026-12-09 | As `slow-afternoon-step-downs`: v1.0 `slow_responses` failed `oracle_did_not_repair` (pin_api_version cannot remove added latency); v1.1–1.3 `model_retired` failed `symptom_not_observed`, then `sim_error ComponentLimitError`. The slot was re-used in v1.4.0 for a different floor scenario (admitted). |
| S3 | `world/scenarios/S3-cache-miss-drift.md` | FAILED (3 tries) | 2026-12-09 | As `cache-hits-vanished` (trace-ingest `renamed-field-read-as-default`): v1.0 not run, v1.1/v1.2 failed `symptom_not_observed` - the world's worker units do not process their queues, so the fault never shows. The slot was re-used in v1.3.0 for a different floor scenario (admitted). |
| S4 | `world/scenarios/S4-floor-by-text.md` | ADMITTED (adapted) | 2026-12-09 | Imported as `floor-stopped-holding` on the router's `policy_field_renamed` hook: the floor stops holding after a policy key rename (S4's ticket-template text kept as the decoy). Admitted 13:46, re-admitted on world 1.2.0 and as v1.2.0. Attempt-2 grade: realism 60, sealed half 60. |

## Sim Hours project upload (9 Dec 2026)

World saved as `software/mekacham381-copperline-routing` v1.1.0 (world v2: 17 components, observability
through the decision-trace log). The markdown scenarios above were rebuilt as three engine scenarios:

| Scenario (stored id) | Based on | Fault | Check |
|---|---|---|---|
| `mekacham381-floor-stopped-holding` | S4 (floors) | router `policy_field_renamed` | PASSED, admitted 13:46 |
| `mekacham381-eval-pool-429s` | observed Groq 429s | eval-runner `rate-limit-per-process` | v1.0.0 FAILED (no Groq limit, no symptom). v1.1.0 FAILED 16:20 (oracle_did_not_repair: shared limiter alone left the rate at the 30/min limit). v1.2.0: Groq limit 45/min, oracle = shared limiter + scale to one process; re-queued |
| `mekacham381-cache-hits-vanished` | S3 (cache / estimate drift) | trace-ingest `renamed-field-read-as-default` | v1.1.0 adds the worker health view as diagnostic evidence (guide §8.2); re-queued |
| `mekacham381-slow-afternoon-step-downs` | S2 (step-down forces compaction) | providers `model_retired` (v1.1.0) | v1.0.0 (`slow_responses`) FAILED 15:44: pin_api_version cannot remove added latency. v1.1.0: v2 retires claude-sonnet-5-5, router falls back to the 272k tier, Pi compacts; fix = pin API v1. Re-queued |

Local copies of exactly what was uploaded: `interim/simhours/` (world.yaml and scenarios/<id>/{scenario,sealed,rubric}.yaml).
S1 (ping-pong) has no engine equivalent: the model-router component declares no switching/hysteresis fault hook,
so it stays a design note. Only 3 admitted scenarios are required; up to 10 are allowed.

### 17:25 update
- cache-hits-vanished v1.1.0 FAILED (symptom_not_observed): the trace writer was not connected to the trace queue, so no renamed records reached trace-ingest. World 1.2.0 adds ports + connectors trace-writer -> trace-records -> trace-ingest -> dashboard-feed; scenario v1.2.0 pins it.
- A new world version invalidates earlier passes ("re-check needed"), so all four scenarios now pin world 1.2.0 and were re-queued: floor-stopped-holding v1.1.0, eval-pool-429s v1.3.0, cache-hits-vanished v1.2.0, slow-afternoon-step-downs v1.2.0.

### 18:05 update
- floor-stopped-holding v1.1.0 (world 1.2.0): ADMITTED again.
- cache-hits-vanished v1.2.0: FAILED symptom_not_observed; eval-pool-429s v1.3.0: FAILED symptom_not_in_evidence. Cause: the built-in worker units in this world v2 do not actually process their queues, so these catalog faults have no effect. Fixing needs world rewiring, which would reset every pass, so they are parked.
- slow-afternoon-step-downs v1.3.0: model_retired now targets deepseek-flash (tier 1, actually called); re-queued.
- New, on the router's policy_field_renamed hook (the fault that passes): payments-floor-hotfix (Payments angle) and bill-too-good (FinOps cost-anomaly angle); queued.

### 18:12 update
- payments-floor-hotfix: ADMITTED (2 of 3).
- slow-afternoon-step-downs v1.3.0: FAILED with an engine error (sim_error ComponentLimitError) after retiring deepseek-flash; parked.
- bill-too-good: queued; one more admission unlocks Submit.

### 18:18 final
- bill-too-good: ADMITTED. Checklist all green (3 of 3 admitted, 3 sealed halves complete).
- Project SUBMITTED (attempt 1) at 18:16 EAT; 1 resubmission left. Grade pending.
- Not admitted (extras, do not block): cache-hits-vanished, eval-pool-429s (worker units not wired to process in world v2), slow-afternoon-step-downs (engine ComponentLimitError).

### 18:45 revision for attempt 2 (attempt 1 graded 52/100)
Grader asked for: concrete router/provider evidence, routing-specific sources, a non-linear trail, shown temptation.
Revised floor-stopped-holding v1.2.0, payments-floor-hotfix v1.1.0, bill-too-good v1.1.0 (world unchanged):
decision-trace excerpt, policy.json diff, plugin config (policy_field: floor), receipts, router runbook with doc
references, DeepSeek price-cut decoy, Dev Patel persona pushing the trace purge, 3 milestones. All three ADMITTED;
checklist green; Submit open (1 attempt left, newest grade counts).

### Grades
| Attempt | Submitted (EAT) | Admitted | Realism | Sealed half | Grade |
|---|---|---|---|---|---|
| 1 | 18:16 | 3 (floor-stopped-holding, payments-floor-hotfix, bill-too-good) | 46.67 | 60 | **52** |
| 2 | 18:47 | 6 (the 3 above revised + 3 re-themed floor variants) | 40 | 60 | **48** |

Attempt 2 per scenario: floor-stopped-holding, payments-floor-hotfix, bill-too-good realism 60 / sealed 60;
cache-hits-vanished, eval-pool-429s, slow-afternoon-step-downs (re-themed floor variants) realism 20 / sealed 60.
The three re-themed variants repeated one fault and pulled the average down. No attempts left.
