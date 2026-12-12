# Claims

Every claim stays inside what the five held-out runs (12 Dec 2026) and the code show.

| # | Claim | Confidence | Evidence |
|---|---|---|---|
| 1 | Engine advice can never put work below a policy floor | High (code and tests); not exercised in the held-out runs (no floor fired) | `router/policy.ts` applies floors after all other rules; `test/core.test.ts` "floor holds", "cost ceiling cannot go below a floor" |
| 2 | Every switch is priced (stay vs switch) before it is made, and the estimate is logged next to the reported usage | High | All 5 held-out switches carry an `estimate` and a `usage` in the same record: `traces/nesquena__hermes-webui-330_interface.jsonl:7`, `olofk__fusesoc-776_interface.jsonl:8–9`, `sigma67__ytmusicapi-909_interface.jsonl:9–10` |
| 3 | The switch estimate is **not** accurate on these providers: it was off by about 2× or more on all 4 held-out switches that got an answer, in both directions | High | FAILURES.md S3: switches 3.2× and 3.0× over, 2.0× and 2.3× under; a first-call stay estimate 15.9× over (`copier…jsonl:2`). Cause: a fixed 1,500-token output guess against real outputs of 42–177 tokens |
| 4 | The engines swap with no policy change | High (code); only `rules` ran in the held-out runs | `ROUTER_ENGINE` / `policy.engine`; both implement `engines/types.ts` |
| 5 | The switch-cost model reproduces the brief's worked example | High | `test/core.test.ts` first test |
| 6 | The plugin installs and routes inside Harbor end to end | High | `"type":"loaded"` with `pi_model: router/auto` as line 1 of every `traces/*.jsonl`; `harbor_agent/routed_pi.py` |
| 7 | A model switch takes effect at the next LLM call with real providers | Medium (5 switches) | In every switch record, `usage.model` equals the switch target `to` (e.g. `nesquena…jsonl:7`, `olofk…jsonl:9`) |
| 8 | Best had a higher cache hit rate than A and B on these runs | Medium (5 tasks, short sessions) | RESULTS.md: 37.4% against 11.1% and 2.2%. Most of Best's reads came from Gemini's implicit cache on its first calls |
| 9 | Routing saves money against A at an acceptable pass rate | **Not claimed** | All three configurations passed 0/5, 11 of 15 tasks ended on Groq free-tier limits (RESULTS.md). Best's total shadow cost was 5% below A's, with no pass to compare against |
