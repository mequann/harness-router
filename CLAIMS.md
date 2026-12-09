# Claims

| # | Claim | Confidence | Evidence |
|---|---|---|---|
| 1 | Engine advice can never put work below a policy floor | High | `router/policy.ts` applies floors after all other rules; `test/core.test.ts` "floor holds", "cost ceiling cannot go below a floor" |
| 2 | Every switch is priced (stay vs switch) before it is made and the estimate is logged with the reported usage | High (code), pending (runs) | `router/index.ts` route() → `decide()` → `estimate` in the decision record; usage attached in `message_end` |
| 3 | The engines swap with no policy change | High | `ROUTER_ENGINE` / `policy.engine`; both implement `engines/types.ts` |
| 4 | The switch-cost model reproduces the brief's worked example | High | `test/core.test.ts` first test |
| 5 | Routing saves money vs A at an acceptable pass-rate cost | **Not claimed yet** | Needs held-out runs |

Claims about savings, pass rate and estimate accuracy will be added only with run files behind them.
