# Free LLM API quota for exercising a 3-tier model router (Pi 1.8.0) — aggregators and fast-inference providers, as of 2026-12-09

Workload assumed: 20–60 calls per agent task, 20k–80k-token prompts, so one task is about 0.4M–4.8M input tokens. TPM/TPD caps matter more than request counts. All fetches below were made on 2026-12-09 unless a date is given.

## 1. Exact free-tier limits per provider (RPM/TPM/RPD/TPD), and whether a top-up raises them

### Takeaway
Only two free sources fit 20k–80k-token prompts with no daily token cap: NVIDIA build.nvidia.com (about 40 RPM, no published token cap) and OpenRouter `:free` (20 RPM, 50 requests/day, or 1,000/day after a one-time $10 purchase). Cerebras's $5 Free Trial gives very high TPM on Qwen 3.8 27B. Groq's free 8K TPM is too small for one 20k-token prompt. Mistral Free mode and Hugging Face give a free account no API usage.

### Cited Findings
**OpenRouter**
- `:free` models: 20 RPM for all accounts. Fewer than 10 credits purchased all time: 50 requests/day. At least 10 credits: 1,000 requests/day. The higher ceiling starts at 9 credits to absorb fees. The tier depends on all-time purchases, so it is a one-time top-up. — [OpenRouter limits docs](https://openrouter.ai/docs/api/reference/limits)
- `GET /api/v1/key` reports `free_model_daily_requests` (used/limit/remaining). Over-limit errors carry `X-RateLimit-*` headers. A negative balance can return 402 even on free models. Cloudflare DDoS protection blocks traffic that "dramatically exceed[s] reasonable usage". The docs give no per-token limit for free models. — [OpenRouter limits docs](https://openrouter.ai/docs/api/reference/limits)
- The docs do not say whether failed free-model requests count toward the daily cap. — [OpenRouter limits docs](https://openrouter.ai/docs/api/reference/limits)

**NVIDIA build.nvidia.com (NIM API catalog)**
- Many forum threads (May–Oct 2026) report a default of 40 RPM for free developer accounts, described as "unlimited but RPM". Users repeatedly ask for 200 RPM. — [NVIDIA forum "Is NIM free?" (May 2026)](https://forums.developer.nvidia.com/t/is-nim-free/369368); [40→200 RPM request thread](https://forums.developer.nvidia.com/t/request-for-nvidia-build-api-rate-limit-increase-40-rpm-200-rpm/376903)
- Forum staff (May 2026): limits depend on model, use case and current overall traffic, and increases are not granted through forum requests. — [NVIDIA forum](https://forums.developer.nvidia.com/t/api-rate-limit-increase-is-not-granted-by-requesting-it-here/368420)
- NVIDIA's API quickstart does not document credits or RPM. Signing up enrolls you in the NVIDIA Developer Program. — [NVIDIA API quickstart](https://docs.api.nvidia.com/nim/docs/api-quickstart)
- I found no official NVIDIA documentation of TPM/TPD caps. The 40 RPM figure comes only from community reports.

**Groq**
- Rate-limit table (no page date). The page says it shows "base limits for the Developer plan", so it may not be free-tier numbers. The values match Groq's historical free-tier numbers:
  - `openai/gpt-oss-120b`: 30 RPM, 1K RPD, 8K TPM, 200K TPD
  - `openai/gpt-oss-20b`: same as gpt-oss-120b
  - `qwen/qwen3.8-27b`: 30 RPM, 1K RPD, 8K TPM, 200K TPD
  - "Cached tokens do not count towards your rate limits."
  - [Groq rate limits](https://console.groq.com/docs/rate-limits)

**Cerebras**
- The Free Trial is "the $5 credit tier", so it is a trial credit, not a permanent free tier:
  - `gpt-oss-120b`: 5 RPM, 30K uncached TPM, 90K total TPM, 1M TPH, 1M TPD
  - `qwen-3.8-27b`: 300 RPM, 150K uncached TPM, 750K total TPM (temporarily raised from 450K), no hourly or daily token caps
  - Cached tokens do not count toward the uncached TPM limit.
  - Every Shared Inference catalog model is available on the trial. The page gives per-model limits for only these two.
  - [Cerebras rate limits](https://inference-docs.cerebras.ai/support/rate-limits)

**Mistral (La Plateforme)**
- Official docs now describe "Free mode", not "Experiment". Free-mode API keys can be created, but model requests fail until you enable pay-as-you-go with prepaid credits or move to a plan with API usage. — [Mistral tier docs](https://docs.mistral.ai/deployment/ai-studio/tier)
- Third-party trackers say the Free plan's $10/month API credit was removed from the pricing page around Oct 7–12, 2026, and that Pro lost its bundled API credits in Nov 2026. These are not official sources. — [pricingsaas 2026W42](https://pricingsaas.com/companies/mistral/diffs/2026W42); [usagepricing Nov 24 2026](https://www.usagepricing.com/blueprint/activity/mistral-ai-2026-11-24-vibe-pro-api-credits-removed); [aifreeapi](https://www.aifreeapi.com/en/posts/mistral-api-free-tier)
- The OpenRouter blog (updated 9/24/2026) still lists Mistral at "~1B tokens/month". This is stale and conflicts with the current Mistral docs. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)

**Hugging Face Inference Providers**
- Free users get no monthly credits ("None"). They must buy credits to use Inference Providers. PRO users get $2.00/month. — [HF pricing docs](https://huggingface.co/docs/inference-providers/pricing)

**OpenCode Zen (opencode.ai Console)**
- 13 free models (see section 2). Most are "free on OpenCode for a limited time". Muse Ember 1.1 Free and SubQ Savant 1.4 Free have their own daily request limits. The page gives no numeric limits. — [OpenCode Zen docs](https://opencode.ai/docs/zen/)
- "Free-tier chat models require OpenCode" and "use paid models or Go from other clients." — [OpenCode Zen docs](https://opencode.ai/docs/zen/)

**Google AI Studio (Gemini)**
- The current rate-limits page (moved to aistudio.google.com) lists free-tier limits for only 3 models:
  - `gemini-4-live`: 65,000 TPM
  - `gemini-4-live-translate`: 20,000 TPM
  - Gemini Decision 1: 200 RPM, 50,000 TPM, 10,000 RPD
  - Free tier needs an active project or free trial, and some projects need verification.
  - [AI Studio rate limits](https://aistudio.google.com/docs/rate-limits)
- The OpenRouter blog (Sep 2026) lists Google AI Studio at 5–15 RPM and 20–1,500 RPD. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)

**Others**
- SambaNova, per aggregators: gpt-oss-120b and Gemma 4 31B at 20 RPM, 20 RPD, 200K TPD per model, with no payment method linked. The OpenRouter blog instead lists a "$5 trial credit", card required. These sources conflict. — [benchleader (Nov 2026)](https://www.benchleader.com/free-llm-api); [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)
- DeepSeek: the OpenRouter blog lists a "10M tokens" trial. An Oct 2026 pricing check says no free amount is stated on DeepSeek's pricing page. These sources conflict. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/); [plugsky (Nov 2026)](https://plugsky.com/free-llm-api)
- Chutes: one listing says community/no card. An Oct 2026 pricing check says "no free tier at this time". These sources conflict. — [freellm.today (Nov 2026)](https://freellm.today/); [plugsky](https://plugsky.com/free-llm-api)
- Trial credits per the OpenRouter blog (Sep 2026): Fireworks $1 (no card), Nebius $1, Baseten $30 (card after use), AI21 $10. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)

### Inferences
- Groq free at 8K TPM rejects any single 20k-token prompt (the request exceeds the per-minute token budget). Treat Groq free as unusable for this harness unless prompts stay under 8K.
- OpenRouter without top-up: 50 requests/day ≈ 1–2 agent tasks per day. With a one-time $10: 1,000/day ≈ 16–50 tasks per day, at 20 RPM. That $10 stays as credit, but it is a payment, so it is not strictly "free".
- NVIDIA NIM is the most generous no-payment option for large prompts: at 40 RPM, a 60-call task fits within minutes. Shared capacity means 429s and latency spikes under load (community reports).
- Cerebras `qwen-3.8-27b` (150K uncached TPM, no daily cap) suits the cheap tier while the $5 trial credit lasts. Cerebras `gpt-oss-120b` at 5 RPM / 1M TPD allows only about 12–50 large calls per day.

### Gaps
- No official NVIDIA TPM/TPD figures. The 40 RPM figure is community-reported only.
- Groq docs are ambiguous on whether the table is free tier or Developer plan. Confirm at console.groq.com/settings/limits.
- I could not determine how far $5 of Cerebras credit stretches. Per-token prices were not fetched.
- The cheahjs/free-llm-api-resources GitHub README returned 404 (repo or branch moved), so I could not cross-check against it.
- The Gemini page shows only 3 models. Free limits for Gemini Flash-class text models were not visible and may need a logged-in view.

## 2. Which strong coding models are free right now, and their context windows

### Takeaway
The strongest free models today are NVIDIA-hosted:
- Nemotron 3 Ultra 550B-A55B: free on OpenRouter and NIM
- Kimi K3.1 Pro: NIM only
- Mistral Large 4 (1T-A52B): NIM only
- GLM 5.3 Flash: NIM only
- MiniMax M3.1 Flash: NIM only

Mid options are Nemotron 3.5 Super VL 120B-A12B and gpt-oss-120b. Cheap options are Nemotron 3.5 Lightning 30B-A3B, Gemma 4 26B-A4B and Qwen 3.8 27B. OpenRouter no longer lists free DeepSeek/Qwen-coder/GLM/Kimi variants.

### Cited Findings
- OpenRouter `:free` models with `tools` in `supported_parameters` (live `/api/v1/models` query, 2026-12-09), with context / max output:
  - `nvidia/nemotron-3-ultra-550b-a55b:free`: 1M / 65,536
  - `nvidia/nemotron-3.5-super-vl:free`: 1M / 131,072
  - `nvidia/nemotron-3.5-lightning:free`: 1M / 65,536
  - `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`: 256K
  - `google/gemma-4-31b-it:free`: 262,144 / 32,768
  - `google/gemma-4-26b-a4b-it:free`: 262,144 / 32,768
  - `meta/muse-ember-1.1:free`: 1,048,576
  - `recursive/flint-v1.1:free`: 262,144
  - `particle-ai/particle-1:free`: 1,048,576
  - `liquid/lfm-3-1.7b:free`: 262,144 / 8,192
  - `scaledown/toolcall:free`: tool-call-only model
  - `openrouter/free`: auto-router, 200K
  - [OpenRouter models API](https://openrouter.ai/api/v1/models); [OpenRouter free models page](https://openrouter.ai/models?max_price=0&order=newest)
- NVIDIA `integrate.api.nvidia.com/v1/models` (33 models total, 2026-12-09) includes:
  - `moonshotai/kimi-k3.1-pro`
  - `mistralai/mistral-large-4-1t-a52b`
  - `z-ai/glm-5.3-flash`
  - `minimaxai/minimax-m3.1-flash`
  - `nvidia/nemotron-3-ultra-550b-a55b`
  - `nvidia/nemotron-3.5-super-vl-120b-a12b`
  - `nvidia/nemotron-3.5-lightning-30b-a3b`
  - `nvidia/nemotron-3.5-bolt-e4b`
  - `bigcode/starcoder2-15b`
  - No DeepSeek or Qwen IDs matched my filter.
  - Context windows are not in this endpoint.
  - [NVIDIA models endpoint](https://integrate.api.nvidia.com/v1/models)
- OpenCode Zen free list: Big Pickle, Muse Ember 1.1 Free, Tidepool Alpha Free, Seaglass Alpha Free, Iceman Free, DeepSeek V4.1 Flash Free, Flint 40B Free, Hy4 flash Free, MiMo-V2.6-Flash Free, Nemotron 3.5 Lightning Free, Nemotron 3.5 Super VL Free, SubQ Savant 1.4 Free, Jev 1.13 Free. — [OpenCode Zen docs](https://opencode.ai/docs/zen/)
- Groq free: gpt-oss-120b, gpt-oss-20b, qwen3.8-27b. Cerebras trial: gpt-oss-120b, qwen-3.8-27b, and others in the catalog. — [Groq](https://console.groq.com/docs/rate-limits); [Cerebras](https://inference-docs.cerebras.ai/support/rate-limits)

### Inferences
- A clean three-tier ladder of clearly different sizes, using one API key (NVIDIA NIM) or OpenRouter:
  - Cheap: Nemotron 3.5 Lightning (30B total / 3B active)
  - Mid: Nemotron 3.5 Super VL (120B / 12B active)
  - Strong: Nemotron 3 Ultra (550B / 55B active)
  - All three are free on both OpenRouter and NIM, with 1M context on OpenRouter.
- A more diverse strong tier: Kimi K3.1 Pro or Mistral Large 4 on NIM.
- An alternative cheap tier: Cerebras qwen-3.8-27b, for speed.
- DeepSeek V4.1 Flash is free only via OpenCode Zen, which is restricted to the OpenCode client (see section 6), so Pi cannot use it.

### Gaps
- Context windows for NIM-hosted Kimi K3.1 Pro, Mistral Large 4 and GLM 5.3 Flash were not retrieved.
- No coding benchmark comparison was gathered for these specific models.

## 3. Tool/function-calling support on free endpoints and its reliability

### Takeaway
The OpenRouter metadata confirms `tools` support for all candidate free LLMs listed in section 2. NIM tool support is per model and was not verified. I found no reliability data from late 2026.

### Cited Findings
- `tools` is in `supported_parameters` for every OpenRouter free chat model listed in section 2, including all three Nemotron tiers and both Gemma 4 models. — [OpenRouter models API](https://openrouter.ai/api/v1/models)
- On the OpenRouter models page, Flint 1.1 is described as supporting multi-turn tool use, and LFM3-1.7B as trained for tool calling. Nemotron 3.5 Lightning is described for agentic workloads. — [OpenRouter free models page](https://openrouter.ai/models?max_price=0&order=newest)
- `scaledown/toolcall:free` "returns tool calls only". It is unsuitable as a general agent model. — [OpenRouter free models page](https://openrouter.ai/models?max_price=0&order=newest)

### Inferences
- A free model may be served by a single provider, so `tools` support can depend on that provider. Set `provider.require_parameters: true` on OpenRouter so requests do not go to an endpoint that ignores tools.
- Avoid `openrouter/free` for router testing: it auto-picks the model, which defeats deterministic tier assignment.

### Gaps
- No primary source for tool-call reliability on NIM or OpenRouter free endpoints in late 2026. Test this empirically with a small smoke test per tier.

## 4. Prompt caching support and how it is priced/reported

### Takeaway
On free tiers the cache price is effectively $0, so a router's stay-vs-switch math has no real prices to use. Cerebras and Groq do give caching a rate-limit benefit. OpenCode lists cached reads as "Free" on its free models.

### Cited Findings
- Groq: "Cached tokens do not count towards your rate limits." — [Groq rate limits](https://console.groq.com/docs/rate-limits)
- Cerebras: cached tokens don't count toward the uncached TPM limit. Example: at a 70% hit rate, a 1M uncached TPM limit serves up to 3M total TPM. — [Cerebras rate limits](https://inference-docs.cerebras.ai/support/rate-limits)
- OpenCode Zen: cached read is "Free" for the free models, with cached write "-". Paid examples include DeepSeek V4 Pro at $0.145/M cached read and Qwen3.6 Plus at $0.05 read / $0.625 write. — [OpenCode Zen docs](https://opencode.ai/docs/zen/)
- OpenRouter `/api/v1/models` returned no `input_cache_read` price for any free model. — [OpenRouter models API](https://openrouter.ai/api/v1/models)
- Hugging Face usage reporting includes cached input token counts for chat completions. — [HF pricing docs](https://huggingface.co/docs/inference-providers/pricing)

### Inferences
- To exercise the router's cache math on free tiers, use the paid list prices of the equivalent model as synthetic prices, and read cache hits from `usage.prompt_tokens_details.cached_tokens` where the provider reports it.
- Cerebras is the only free(-trial) option where caching visibly raises effective throughput, which makes the stay-vs-switch effect measurable there.

### Gaps
- Not verified: whether NVIDIA NIM or OpenRouter free endpoints report `cached_tokens` at all.

## 5. Signup requirements (card, phone, country — user in Ethiopia)

### Takeaway
None of the usable options need a card for the base free tier. No source mentions Ethiopia-specific blocks. Phone verification rules were not documented in the sources I fetched.

### Cited Findings
- No card is required for OpenRouter, Google AI Studio, Groq, Cerebras or NVIDIA NIM. SambaNova is the main exception asking for payment details upfront. This source is dated Sep 2026. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)
- NVIDIA: signing up enrolls you in the Developer Program. Phone verification is not mentioned. — [NVIDIA quickstart](https://docs.api.nvidia.com/nim/docs/api-quickstart); [NVIDIA forum](https://forums.developer.nvidia.com/t/is-nim-free/369368)
- Google: free tier needs an active project or free trial, and some projects need verification. — [AI Studio rate limits](https://aistudio.google.com/docs/rate-limits)
- OpenCode: to get an API key you "add your billing details and credits" in the console. — [OpenCode Zen docs](https://opencode.ai/docs/zen/)
- OpenCode Muse Ember 1.1 Free is "only available in certain regions". — [OpenCode Zen docs](https://opencode.ai/docs/zen/)

### Inferences
- OpenRouter's $10 top-up needs a card or crypto. Whether a card issued in Ethiopia is accepted is unknown.

### Gaps
- Country availability for Ethiopia (Gemini API supported-regions list, Groq, Cerebras, NVIDIA export rules) was not checked. Verify at signup.
- Phone verification requirements (historically NVIDIA and Groq at times) were not confirmed by any source fetched.

## 6. Terms restrictions (logging/training, prototyping-only, benchmarking)

### Takeaway
NVIDIA free endpoints are trial/prototyping-only ("do not submit personal or confidential data"). Several OpenCode free models and Mistral Free retain data or may train on it. OpenCode free models cannot be used from Pi at all. Google trains on free-tier data outside the EU/UK/EEA.

### Cited Findings
- OpenCode: "Free-tier chat models require OpenCode". — [OpenCode Zen docs](https://opencode.ai/docs/zen/)
- OpenCode free-model data terms:
  - Big Pickle, Tidepool, Seaglass, Iceman and Flint 40B: collected data may be retained and used to improve the model.
  - DeepSeek V4.1 Flash Free and Hy4 flash Free: zero retention.
  - Nemotron 3.5 Lightning and Super VL (NVIDIA endpoints): "Trial use only — do not submit personal or confidential data."
  - [OpenCode Zen docs](https://opencode.ai/docs/zen/)
- NVIDIA build: one forum reply says it is meant for study or building a product, not production, citing the ToS. This is a community claim. — [NVIDIA forum](https://forums.developer.nvidia.com/t/is-nim-free/369368)
- Google AI Studio free tier: data used for training outside the EU/UK/EEA. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)
- Mistral Free plan: API and Studio inputs/outputs may be used for training. A training opt-out was reportedly extended to Free in Nov 2026. These are third-party sources. — [aifreeapi](https://www.aifreeapi.com/en/posts/mistral-api-free-tier); [usagepricing](https://www.usagepricing.com/blueprint/activity/mistral-ai-2026-11-24-vibe-pro-api-credits-removed)
- OpenRouter: the blog lists "No" for data training on OpenRouter free. Individual free-model providers may log; per-model data policies were not fetched. — [OpenRouter blog](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)

### Inferences
- A student's router testing on a toy repo is fine under trial/prototyping terms. Do not send private code or keys.
- Publishing router benchmark numbers produced on NVIDIA trial endpoints may conflict with "trial use" terms. Check the API Trial ToS before publishing.

### Gaps
- No "no benchmarking" clause was found or verified for any provider. The NVIDIA API Trial Terms text itself was not fetched.

## Recommended picks (synthesis; all sources above)
- Primary (no payment): NVIDIA NIM, one key, OpenAI-compatible at `integrate.api.nvidia.com/v1`, about 40 RPM:
  - Cheap: `nvidia/nemotron-3.5-lightning-30b-a3b`
  - Mid: `nvidia/nemotron-3.5-super-vl-120b-a12b`
  - Strong: `nvidia/nemotron-3-ultra-550b-a55b`, or `moonshotai/kimi-k3.1-pro` for a different model family
- Backup or second key: OpenRouter `:free` with the same three Nemotron tiers plus Gemma 4. Tool support is confirmed in metadata. Use a one-time $10 top-up for 1,000 requests/day.
- Speed for the cheap tier: Cerebras `qwen-3.8-27b` on the $5 trial (150K uncached TPM, no daily cap).
- Avoid for this workload:
  - Groq free: 8K TPM is below a single prompt.
  - Mistral Free: no API usage.
  - HF free: no credits.
  - OpenCode Zen free: restricted to the OpenCode client.
