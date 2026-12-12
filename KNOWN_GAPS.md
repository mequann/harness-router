# Known gaps

Updated 12 December 2026, after the held-out runs.

1. **The held-out runs cannot judge quality or savings.** A, B and Best all passed 0/5; 11 of 15 tasks
   ended on Groq free-tier per-minute limits (429) or requests larger than them (413) (RESULTS.md). One
   run per configuration and task; no repeats, so no variance estimate.
2. **Next-call test with real providers is indirect.** On Pi's fake provider, `setModel()` took effect at
   the next call. In the held-out runs, each switch record's reported `usage.model` equals the target
   model (5 switches); there is no dedicated two-provider test.
3. **Routing ignores provider rate limits** (found in the held-out runs, FAILURES.md U1–U2). The policy
   checks price, cache and floors, not whether the target accepts a request that size per minute; it
   routed a 23,893-token prefix to an 8,000 tokens/min model.
3b. **No receipt for Best on `copier-org__copier-2646`.** Harbor's agent timeout killed Pi before the
   task ended, so the receipt (written at task end) was never written; its 3 decision records are in
   `traces/copier-org__copier-2646.jsonl`.
3a. **No re-routing after a failed call** (FAILURES.md U3). A 429 or 413 ends the task in Pi before the
   router is asked again, so the router cannot move the task to the other provider.
4. **Smaller-window switch (scenario S2).** The policy does not check the target model's context
   window; a step-down to tier 2 (272k) on a > 255k prefix forces Pi to compact.
5. **Best-effort caches (scenario S3).** The estimate assumes a guaranteed cache read inside the
   lifetime; OpenAI/DeepSeek hits are best-effort, so estimates for tiers 1–2 will under-predict cost.
6. **No hysteresis (scenario S1).** Step-ups skip the min-gap rule; step-down has no memory of a
   recent step-up, so tiers can alternate up to `max_switches_per_task`.
7. **Floors from task text (scenario S4).** A sensitive path appearing anywhere in the task text raises
   the floor; this can over-route (cost), never under-route.
8. **Long-context price tiers ignored** in `cost.ts` (`cost.tiers` above 100k/272k input).
9. **Prefix size** comes from `ctx.getContextUsage()`, which estimates trailing messages (chars/4).
10. **Latency figure** in RESULTS is the gap between session entries before each assistant message,
    which includes Pi overhead, not pure provider latency.
11. **Receipt "pinned to A" figure is an estimate**: same token counts priced at A's prices; A's real
    cache pattern would differ.
12. **Jev engine** needs `TYPESAFE_API_KEY` (or OpenRouter/OpenCode); without it, it falls back to
    `rules` and says so in every record.
13. **`delegate` child** runs `pi` from PATH with `--no-extensions`; its own calls are not routed
    per call, and on Windows hosts it spawns through a shell.
14. **The held-out runs use free tiers** (`policies/free-groq-gemini.json`, chosen 11 Dec 2026). Providers bill
    $0, so every cost figure is at **shadow prices** set in the policy file (tier 3 is 20× tier 1 there),
    not at prices paid; the brief's ≥3× price gap holds only on those shadow prices. Results show how the
    router behaves, not what Copperline would pay. The cost ceiling counts shadow prices too (fixed
    9 Dec 2026). Switching to a paid pool is `ROUTER_POLICY=policies/<file>.json`; rules stay the same.
15. **Fake-tier test uses an undocumented Pi API.** `test/fixtures/faux-tiers.ts` imports Pi 1.8.0's
    `fauxProvider`. It may change in later Pi versions. The `delegate` child cannot see fake tiers
    (it runs with `--no-extensions`).
16. **No free route to Sonnet 5.5 / GPT‑6.1 / DeepSeek V4.1 from Pi** (Dec 2026). Copilot Free/Student
    only auto-selects models, OpenCode's free models only work in OpenCode, and Cloudflare's free
    allowance is too small. Held-out runs use the free-groq-gemini ladder (Groq gpt-oss-20b, Gemini 3.8 Flash,
    Groq Qwen 3.8 27B) as a stand-in; tuning runs A–C (9 Dec) used free-3way.
17. **Free-tier limits shape the results.** Both Groq tiers (and configurations A and B) share one Groq
    key's per-minute token limits and a 131k window; Gemini's free calls took 79–103 s in our tuning runs.
    Rate-limit retries and waits inflate wall-clock and latency figures, and a configuration may fail tasks
    for quota reasons, not model skill. Qwen 3.8 27B as "strongest" is a free-tier choice, not a measured ranking.
18. **gpt-oss on Groq can call tools Pi never offered** (found 11 Dec 2026, Harbor tuning run on
    `AbsaOSS__generate-release-notes-207`, `tuning-runs/2026-12-11-free-3way/Best/2026-12-11__01-01-01`). gpt-oss-120b called
    `repo_browser.search`; Groq rejected the call (`Tool call validation failed`), Pi recorded
    `stopReason: error` and ended the task after 7 calls. Pi does not retry this error, and the router
    cannot recover a turn that has already failed. gpt-oss-120b was dropped from the pool for this; tier 1
    is still gpt-oss-20b, which may do the same, so B and Best's tier-1 calls carry this risk.
19. **A free OpenRouter key allows 50 free-model requests a day** (`/api/v1/key`:
    `free_model_daily_requests.limit = 50`, checked 11 Dec 2026). One SWE-rebench task can take more, so
    OpenRouter models were dropped from the held-out pool.
