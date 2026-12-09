# Admission results

Load `interim/world/` with **Import & check** on the Sim Hours Author page, then paste each result here.

| Scenario | File | Admission result | Date | Notes |
|---|---|---|---|---|
| S1 | `world/scenarios/S1-ping-pong.md` | PENDING | | |
| S2 | `world/scenarios/S2-forced-compaction.md` | PENDING | | |
| S3 | `world/scenarios/S3-cache-miss-drift.md` | PENDING | | |
| S4 | `world/scenarios/S4-floor-by-text.md` | PENDING | | |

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
