# Known gaps

Updated as of 8 December 2026 (before any held-out run).

1. **No held-out runs yet.** RESULTS.md, runs/, traces/ are empty until the program team shares the
   list (Friday) and we run A, B and Best. No number is reported before then.
2. **Next-call test run on fake tiers only.** On Pi's scripted fake provider, `setModel()` took effect at
   the next call. Not yet repeated with two real providers.
3. **Harbor integration untested end to end.** `harbor_agent/routed_pi.py` follows Harbor 0.28.0's
   source; whether `-m router/auto` passes Harbor's credential/provider mapping without
   `--skip-credential-checks` is unverified.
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
14. **Free-model profiles** (`policies/free-*.json`) use shadow prices because free models report $0.
    They are for testing the plugin's behaviour; they do not meet the brief's real ≥3× price gap at prices paid.
    The cost ceiling counts shadow prices too (fixed 9 Dec 2026; before that it never fired on free models).
15. **Fake-tier test uses an undocumented Pi API.** `test/fixtures/faux-tiers.ts` imports Pi 1.8.0's
    `fauxProvider`. It may change in later Pi versions. The `delegate` child cannot see fake tiers
    (it runs with `--no-extensions`).
16. **No free route to Sonnet 5.5 / GPT‑6.1 / DeepSeek V4.1 from Pi** (Dec 2026). Copilot Free/Student
    only auto-selects models, OpenCode's free models only work in OpenCode, and Cloudflare's free
    allowance is too small. Real-model runs use NVIDIA's free catalog as a stand-in ladder.
