# Sources for each mechanism

Aliases in **bold** follow the Week 1 brief; new aliases are defined at the bottom.

| Scenario | Mechanism | Where documented | Observed by us? |
|---|---|---|---|
| S1 | Switching model on a warm session writes the full prefix to the new model's cache; staying reads it | **Prompt caching prices A** (write 1.25×, read 0.1× base for 5-min cache); **Pi virtual models** ("Switching models between turns is allowed but loses the prompt cache") | Unit test `test/core.test.ts` reproduces the brief's 60k example (stay 3,000 vs switch 15,000 token-equivalents). Live observation: pending first tuning run |
| S1 | Step-ups bypass payback/min-gap; step-downs only need clean turns | `router/policy.ts` `decide()`; `policy.json` 1.0.0 | Code reading; replay pending |
| S2 | Pi compacts before sending when the routed model's window is too small | **Pi virtual models** (§ Selection and dispatch); **Pi compaction** (§ When it triggers: `contextTokens > contextWindow - reserveTokens`, default reserve 16,384, keep 20k) | Not yet |
| S2 | Compaction rewrites the prefix → next call is a full miss; summarization requests disable cache writes | **Pi compaction** (§ Overview) | Not yet |
| S2 | Cross-provider switch drops thinking blocks / signatures (decoy) | **Pi virtual models** ("replaying a conversation across different physical models works the same as after a manual model switch"); **Pi message types** (thinking signatures are provider-specific); Pi settings `notices.reasoningDrops` | Not yet |
| S2 | Context windows: terra 272k, sonnet-5-5 and deepseek-flash 1M | **Pi model catalog 1.8.0** | Read from the package |
| S3 | Anthropic caches marked prefixes for 300 s (or 1 h) | **Prompt caching prices A**; **Pi model catalog 1.8.0** (`promptCache.short = 300`) | Not yet |
| S3 | OpenAI automatic caching: exact prefix match, ≥1,024 tokens, best effort | **Prompt caching prices B** | Not yet |
| S3 | DeepSeek disk cache: best effort, reported as `prompt_cache_hit_tokens` | **DeepSeek caching** | Not yet |
| S3 | Pi replays the whole prompt to models without mid-conversation system messages → one miss per change | **Pi extensions** (§ before_agent_start) | Not yet |
| S4 | Floor raised by substring in task text | `router/policy.ts` `floorFor()` | Unit test "floor holds" |
| S4 | One injected sentence moved Jev's choice on 73.5% of tickets | **Jev injection report 2026** (not opened by us; cited as reported) | No |

New aliases (opened 8 December 2026):

- **Pi virtual models**: `docs/virtual-models.md` in `@earendil-works/pi-coding-agent` 1.8.0.
- **Pi compaction**: `docs/compaction.md` in the same package.
- **Pi message types**: `docs/message-types.md` in the same package.
- **Pi model catalog 1.8.0**: `dist/providers/data/{anthropic,openai,deepseek}.json` in `@earendil-works/pi-ai` 1.8.0 (prices, context windows, cache lifetimes, compat flags).
- **DeepSeek caching**: DeepSeek API docs, "Context Caching" (api-docs.deepseek.com/guides/kv_cache).

> TODO before submitting: after the first tuning run, add one row per scenario we actually observed,
> with the trace file and line. The Realism row needs at least one mechanism observed by us.
