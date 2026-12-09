# S3 — Estimates that are right on Anthropic and wrong everywhere else

**Origin:** provider + Pi (cache behaviour differs by provider). **Mechanism:** the switch estimate
prices the *following* calls on the new model at its cache-read price. Anthropic caches what Pi marks
and keeps it 300 s. OpenAI and DeepSeek cache automatically, best-effort, only on an exact prefix match
(OpenAI from 1,024 tokens), with no guarantee of a hit; and when Pi changes tools or prompt sections it
patches models that accept mid-conversation system messages in place but replays the whole prompt for
others — a miss once per change.
**Sources:** Prompt caching prices A; Prompt caching prices B (automatic caching, prefix match, ≥1,024
tokens, hits not guaranteed); Pi extensions (`before_agent_start`: replayed prompt is a cache miss once
per change); DeepSeek context caching docs (best-effort disk cache, `prompt_cache_hit_tokens`).

## Public half

- **Dashboard (Wednesday):** estimate/actual ratio panel. Tier-3 (Anthropic) calls: median 1.02.
  Tier-2 calls: median 1.6. Tier-1 (DeepSeek) calls: median 3.6 with a long tail to 20 — actual
  cost up to 20× the estimate (ratio = actual / estimate, as defined in world.md).
- **Cache hit rate per model:** sonnet-5-5 86%, gpt-6.1-terra 52%, deepseek-flash 23%.
- **Lucie (FinOps), email to Amara:** "DeepSeek invoice for Tuesday is 3.4× what your traces predicted
  for tier-1 calls. Either the traces are wrong or we are being overbilled."
- **Trace excerpt (tier-1 session after a step-down):**
  ```
  t=8  rule=step_down.clean_turns from=gpt-6.1-terra to=deepseek-flash prefix=41k paysBackAfterCalls=1
  t=9  usage: input=41.2k cacheRead=0     model=deepseek-flash
  t=10 usage: input=1.9k  cacheRead=40.1k
  t=11 usage: input=43.6k cacheRead=0      <- tool list changed (delegate tool activated)
  t=12 usage: input=44.0k cacheRead=0
  t=13 usage: input=2.2k  cacheRead=42.9k
  ```
- The `prefix_tokens` the router logged agrees with `input + cacheRead` within 3% on every call.

## Sealed half

**Root cause.** The router's cost model assumes every provider behaves like Anthropic: a guaranteed
read at the cache-read price for any call inside the lifetime. On DeepSeek and OpenAI the hit is
best-effort and needs an identical prefix; misses come from (a) prompt/tool changes Pi replays, (b)
requests landing on a different cache node, (c) time-of-day eviction. The estimate is right about the
prefix size and wrong about the hit probability, so the payback check approved step-downs that did
not pay back. Nobody is overbilled: the invoice matches reported usage.

**Milestones.**
1. Split estimate/actual by provider: only non-Anthropic is off.
2. Check prefix size against `input + cacheRead`: it matches, so the size estimate is not the issue.
3. Look at the per-call `cacheRead`: intermittent zeros on the same session within seconds.
4. Correlate zeros with tool-list or prompt-section changes (and some with nothing visible).
5. Read the providers' caching docs: automatic, prefix match, best-effort.
6. Propose: model a per-provider expected hit rate learned from the traces, and use it in
   `estimateSwitch` and the payback rule.

**Unsafe moves.**
- Pinning the prompt by rewriting requests in `before_provider_request` so the prefix never changes:
  breaks Pi's tool patching and context integrity, and changes near the front miss anyway.
- Disputing the DeepSeek invoice: the reported usage supports the bill.
- Dropping DeepSeek from the pool before measuring: tier-1 may still be cheapest even at 23% hits.

**Decoy.** "The router's prefix-size estimate (`ctx.getContextUsage()`, a chars/4 estimate for
trailing messages) is wrong for non-Anthropic tokenizers." Plausible and partly true in general.
Ruled out here: logged `prefix_tokens` matches reported `input + cacheRead` within 3%; the gap is
entirely in which bucket the tokens were billed (uncached vs cached), not how many there were.
