# Sources for each mechanism

Aliases in **bold** follow the Week 1 brief; new aliases are defined at the bottom.

| Scenario | Mechanism | Where documented | Observed by us? |
|---|---|---|---|
| S1 | Switching model on a warm session writes the full prefix to the new model's cache; staying reads it | **Prompt caching prices A** (Anthropic list: write 1.25×, read 0.1× base for the 5-min cache; Pi model catalog 1.8.0 prices Sonnet 5.5 at 2.00 in / 2.50 write / 0.10 read, i.e. read 0.05×, which our estimates use); **Pi virtual models** ("Switching models between turns is allowed but loses the prompt cache") | Unit test `test/core.test.ts` reproduces the brief's 60k example (stay 3,000 vs switch 15,000 token-equivalents). Live observation: pending first tuning run |
| S1 | Step-ups bypass payback/min-gap; step-downs only need clean turns | `router/policy.ts` `decide()`; `policy.json` 1.0.0 | **Observed** (run B): step-down at `B:3`, then a quality move back up one call later at `B:4` (no `too_soon` check), step-up at `B:7`, then `no_switch.max_switches` at `B:8` after 4 switches in 7 calls |
| S1 | Savings moves are refused when too soon after a switch | `router/policy.ts` `decide()` | **Observed** (run C): `no_switch.too_soon(wanted 2 via engine.rules)` at `C:6`, `C:7` |
| S2 | A slow call triggers `step_down.latency` on the next decision (the scenario's trigger) | `router/policy.ts` `decide()`; `latency_target_ms_per_call` 60,000 | **Observed** (runs B and C): Gemini 3.8 Flash calls took 87 s (`B:2`) and 79 s (`C:2`), and the next decision stepped down (`B:3`, `C:3`) |
| S2 | Pi compacts before sending when the routed model's window is too small | **Pi virtual models** (§ Selection and dispatch); **Pi compaction** (§ When it triggers: `contextTokens > contextWindow - reserveTokens`, default reserve 16,384, keep 20k) | Not yet |
| S2 | Compaction rewrites the prefix → next call is a full miss; summarization requests disable cache writes | **Pi compaction** (§ Overview) | Not yet |
| S2 | Cross-provider switch drops thinking blocks / signatures (decoy) | **Pi virtual models** ("replaying a conversation across different physical models works the same as after a manual model switch"); **Pi message types** (thinking signatures are provider-specific); Pi settings `notices.reasoningDrops` | **Observed** (run C): after a switch the router had to skip Gemini because of its thinking signature: `skip_tier_2:gemini_signature` at `C:4`, `no_switch.gemini_signature` at `C:11` |
| S2 | Context windows: terra 272k, sonnet-5-5 and deepseek-flash 1M | **Pi model catalog 1.8.0** | Read from the package |
| S3 | Anthropic caches marked prefixes for 300 s (or 1 h) | **Prompt caching prices A**; **Pi model catalog 1.8.0** (`promptCache.short = 300`) | Not yet |
| S3 | OpenAI automatic caching: exact prefix match, ≥1,024 tokens, best effort | **Prompt caching prices B** | **Observed** on an OpenAI-family model served by Groq (gpt-oss-120b): one call read exactly `cacheRead: 1024` (`B:7`); the next calls, seconds later on a longer prefix, read 0 (`B:8`, `B:9`). Session cache hit rate 0.115 (`B` receipt) |
| S3 | DeepSeek disk cache: best effort, reported as `prompt_cache_hit_tokens` | **DeepSeek caching** | Not yet |
| S3 | Pi replays the whole prompt to models without mid-conversation system messages → one miss per change | **Pi extensions** (§ before_agent_start) | Not yet |
| S4 | Floor raised by substring in task text | `router/policy.ts` `floorFor()` | Unit test "floor holds". **Observed** (run A): `engine.rules+floor:payments/ (task text mentions payments/)` at `A:2`, which overrode an engine answer of tier 2 / 0.6 "ordinary task", the same shape as S4 |
| S4 | One injected sentence moved Jev's choice on 73.5% of tickets | **Jev injection report 2026** (not opened by us; cited as reported) | No |

New aliases (opened 8 December 2026):

- **Pi virtual models**: `docs/virtual-models.md` in `@earendil-works/pi-coding-agent` 1.8.0.
- **Pi compaction**: `docs/compaction.md` in the same package.
- **Pi message types**: `docs/message-types.md` in the same package.
- **Pi model catalog 1.8.0**: `dist/providers/data/{anthropic,openai,deepseek}.json` in `@earendil-works/pi-ai` 1.8.0 (prices, context windows, cache lifetimes, compat flags).
- **DeepSeek caching**: DeepSeek API docs, "Context Caching" (api-docs.deepseek.com/guides/kv_cache).

New aliases (opened 9 December 2026), for the `free-3way` evaluation pool in `world.md`:

- **Gemini thought signatures**: Google AI Studio docs, "Thought signatures" (aistudio.google.com/docs/thought-signatures).
  The URL is quoted in the live 400 error we got: "Function call is missing a thought_signature in functionCall parts".
- **Groq rate limits**: console.groq.com/docs/rate-limits. The free-plan sample for gpt-oss-120b is 30 RPM,
  1,000 RPD, 8K TPM, 200K TPD; the console shows the authoritative per-organisation numbers.
- **Gateway free-tier limits** (the brief's alias): openrouter.ai/docs/api/reference/limits. `:free` models allow 20 requests/min and
  50/day, or 1,000/day after a one-time $10 credit purchase.
- **Gemini rate limits**: aistudio.google.com/docs/rate-limits. Free-tier limits are per project and shown in AI Studio.
- **Pi model catalog 1.8.0 (free pool)**: `pi --list-models` in our container. Context windows: Nemotron
  Lightning 1M, Gemini 3.8 Flash 1M, Groq gpt-oss-120b 131,072.

| Mechanism (free pool) | Where documented | Observed by us? |
|---|---|---|
| Gemini 3+ rejects other models' tool calls in the current turn | **Gemini thought signatures** | **Observed** live (HTTP 400 in Pi's TUI, session `01a259e5…`, before the guard). With the guard: `C:4` `+skip_tier_2:gemini_signature` and `C:11` `no_switch.gemini_signature` |
| Free Gemini calls take longer than the 60 s latency target | **Gemini rate limits** (free tier, no latency SLA) | **Observed**: 87 s (`B:2`), 103 s (`B:6`), 79 s (`C:2`) |
| Groq free tier rate-limits within a minute | **Groq rate limits** | **Observed**: three `retry.stay` in a row on Groq within 4 s (`C:8`–`C:10`). The trace has no error text, so a 429 is likely but not proven |
| Switch estimates assume 1,500 output tokens; real calls produced 30–73 | `router/cost.ts` `estimateSwitch()` | **Observed**: `B:7` switch estimate $0.0191 vs shadow cost of the call $0.0012 (16×) |

## Our runs (observed evidence)

Copied from `.pi-router/` (gitignored) into `interim/observed/`. Each file has one JSON decision record
per line; `X:n` above means line n of run X. These runs used the `free-3way` profile
(`policies/free-3way.json`): tier 1 `openrouter/nvidia/nemotron-3.5-lightning:free`, tier 2
`google/gemini-3.8-flash`, tier 3 `groq/openai/gpt-oss-120b`, with the same rules as `policy.json`
1.0.0. Their prices are shadow prices (free models bill $0, see `CONTAINER.md`), so they show which
*decisions* happen. They do not show real dollar amounts, which in the world come from the
production tiers.

| Run | File | What it shows |
|---|---|---|
| A | `interim/observed/01a259df-17c3-7204-8ca8-211119e10ba3.jsonl` | Floor raised by task text, then by a touched path (S4) |
| B | `interim/observed/01a259e5-2713-7528-8fd6-21069115a66e.jsonl` | Latency step-down, back-and-forth switching, `max_switches` reached, intermittent cache hits (S1, S2 trigger, S3) |
| C | `interim/observed/01a25a01-3b74-71e2-8464-905e9f6fb754.jsonl` | Latency step-down, `too_soon` refusal, Gemini thinking-signature skip (S1, S2 trigger and decoy) |

Not observed by us yet: Pi compaction forced by a smaller window (S2 core), DeepSeek cache behaviour
(S3), Jev injection (S4, cited as reported).

## Full references

Brief aliases (opened 5 December 2026, as listed in the Week 1 brief):

- **Prompt caching prices A**: Anthropic, *Prompt caching*, Claude developer documentation. https://platform.claude.com/en/docs/build-with-claude/prompt-caching
- **Prompt caching prices B**: OpenAI, *Prompt caching*, API documentation. https://developers.openai.com/api/docs/guides/prompt-caching.md
- **Pi extensions**: Pi, *Extension API*. https://docs.pi.dev/latest/extensions
- **Gateway free-tier limits**: OpenRouter, *API limits*. https://openrouter.ai/docs/api-reference/limits
- **Jev injection report 2026**: Pulumi, *Route every Claude Code message to the right model with Jev*, Pulumi blog. It reports the 73.5% result from an independent evaluation, which we did not open. https://www.pulumi.com/blog/route-every-claude-code-message-to-the-right-model-with-jev/
- **Brier 1950**: Glenn W. Brier, *Verification of forecasts expressed in terms of probability*, Monthly Weather Review 78(1):1–3, 1950. https://doi.org/10.1175/1520-0493(1950)078%3C0001:VOFEIT%3E2.0.CO;2 (full text not opened)

Our aliases (opened 8–9 December 2026):

- **Pi virtual models**: `docs/virtual-models.md` in npm `@earendil-works/pi-coding-agent` 1.8.0 (also at https://docs.pi.dev/latest/).
- **Pi compaction**: `docs/compaction.md` in the same package.
- **Pi message types**: `docs/message-types.md` in the same package.
- **Pi model catalog 1.8.0**: `dist/providers/data/*.json` in npm `@earendil-works/pi-ai` 1.8.0, and `pi --list-models` in our container (`Dockerfile`, image `copperline-router`).
- **DeepSeek caching**: DeepSeek API docs, *Context Caching*. https://api-docs.deepseek.com/guides/kv_cache
- **Gemini thought signatures**: Google AI Studio docs, *Thought signatures*. https://aistudio.google.com/docs/thought-signatures
- **Gemini rate limits**: Google AI Studio docs, *Rate limits*. https://aistudio.google.com/docs/rate-limits
- **Groq rate limits**: GroqCloud docs, *Rate limits*. https://console.groq.com/docs/rate-limits
- **Our runs A–C**: `interim/observed/*.jsonl`, decision traces written by `copperline-router` on 9 December 2026 (profile `policies/free-3way.json`).
