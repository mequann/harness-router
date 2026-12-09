# Free LLM API quota for router testing: Copilot, GitHub Models, Gemini, Cloudflare, cloud trials (as of 2026-12-09)

Research date: 2026-12-09. Most official pages fetched showed no "last updated" date; where none is given, the date is the fetch date (2026-12-09). Context: a student in Ethiopia exercising a cheap/mid/strong model router in Pi (pi 1.8.0); an agent task is about 20–60 calls with 20k–80k-token prompts, so roughly 0.4M–4.8M input tokens per task.

## 1. GitHub Copilot Free / Copilot Student

### Takeaway
Since 2026-06-01, all Copilot plans use usage-based "GitHub AI Credits". Free and Student get only an unspecified credit allowance, and models come through **auto model selection only**, so you cannot pin Sonnet or GPT tiers. That defeats a cheap/mid/strong router. The Copilot Student plan also says "Excludes third-party agents". Copilot Free and Student are poor targets for testing a Pi router.

### Cited Findings
- All Copilot plans moved to usage-based billing (GitHub AI Credits) on June 1, 2026; FAQ posted May 27, 2026 and updated through June 16, 2026 — [GitHub Community FAQ #197089](https://github.com/orgs/community/discussions/197089); [GitHub changelog 2026-04-27](https://github.blog/changelog/2026/04/27/github-copilot-is-moving-to-usage-based-billing/)
- 1 AI credit = $0.01. Cost depends on model and tokens (input, output, cached). Credits reset at 00:00 UTC on the 1st of the month and don't roll over — [Usage-based billing for individuals (fetched 2026-12-09)](https://docs.github.com/en/copilot/concepts/billing/usage-based-billing-for-individuals)
- Free and Student: "access to models through auto model selection only". Free has 2,000 code completions/month; Student has unlimited completions. **Exact credit allowance for Free and Student isn't published on the page.** Paid plans for comparison: Pro 1,500 credits/month ($10, 1,000 base + 500 flex), Pro+ 7,000, Max 20,000 — [Usage-based billing for individuals](https://docs.github.com/en/copilot/concepts/billing/usage-based-billing-for-individuals); [Copilot plans](https://docs.github.com/en/copilot/get-started/plans)
- Plans page: Copilot Free has "Limited" agents, no cloud agent, and no Copilot Chat skills in IDEs. **Copilot Student: Agents included but "Excludes third-party agents"**. Both: "Auto model selection only" — [Copilot plans (fetched 2026-12-09)](https://docs.github.com/en/copilot/get-started/plans)
- The usage-billing page says "third-party coding agents consume AI credits". The FAQ markets one subscription usable in "VS Code, Copilot CLI, Copilot SDK, Copilot Code Review, and tools like OpenCode" — [Usage-based billing](https://docs.github.com/en/copilot/concepts/billing/usage-based-billing-for-individuals); [FAQ #197089](https://github.com/orgs/community/discussions/197089)
- Old premium-request model (Pro 300/month, Pro+ 1,500/month, $0.04 overage) is now labelled "legacy" / for annual plans on request-based billing. Copilot code review costs 13 premium requests from June 1, 2026 — [Copilot requests doc](https://docs.github.com/en/copilot/concepts/billing/copilot-requests)
- Student sign-ups were paused for abuse safeguards, then reopened gradually from June 16, 2026. Docs and FAQ conflict on whether new Student activations are paused. A third-party summary says Student lost premium models (GPT-5.3-Codex, GPT-5.4, Claude Opus/Sonnet) — [FAQ #197089](https://github.com/orgs/community/discussions/197089); [heise: GitHub removes free models from Copilot plans](https://heise.de/-11275252) (secondary; not opened)
- User reports from June 2026 (anecdotal): 2–4 VS Code prompts used 210.5 credits; GPT-5.4 averaged about 33 credits/prompt (range 10–60); one prompt cost $4.51 — [FAQ #197089 comments](https://github.com/orgs/community/discussions/197089)
- Per-token example from a June 3, 2026 reply: GPT-5 mini at $0.25/1M input and $2.00/1M output (author's role unclear) — [FAQ #197089](https://github.com/orgs/community/discussions/197089)

### Inferences
- With auto-selection only, Pi's `github-copilot` provider can't target specific model tiers on Free or Student. The router's model switch would be ignored or rejected, so you couldn't exercise the router meaningfully.
- "Excludes third-party agents" on Student suggests a Student token used from Pi may be refused or may breach plan terms. Treat it as not permitted unless GitHub says otherwise.
- At the reported rate of ~10–60 credits per agent prompt on strong models, even Pro's 1,500 credits would cover only a handful of 20–60-call tasks.

### Gaps
- Exact AI-credit allowance for Free and Student (not on the docs pages fetched).
- Whether Pi's `github-copilot` provider (COPILOT_GITHUB_TOKEN or /login) works on Free/Student under usage-based billing. No source found.
- Per-model AI-credit rate table (the "models and pricing" page wasn't fetched). The Claude Sonnet 5.5 and GPT-6.1 Terra/Sol names weren't seen on any Copilot page fetched.
- Ethiopia availability of Copilot Free and Student wasn't checked.

## 2. GitHub Models

### Takeaway
**GitHub Models is retired.** The playground, catalog, inference API and BYOK shut down on July 30, 2026. It's no longer an option.

### Cited Findings
- The page says GitHub Models "has been fully retired" as of July 30, 2026. Playground, model catalog, inference API and BYOK are unavailable. It recommends Azure AI Foundry instead — [docs.github.com prototyping page (fetched 2026-12-09)](https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models)

### Inferences
- Any blog or Reddit post quoting GitHub Models rate limits (for example, low/high tier RPD) is obsolete.

### Gaps
- None material.

## 3. Google AI Studio / Gemini API free tier

### Takeaway
This is the most usable truly-free option. **Ethiopia is a supported country.** No card is needed for the free tier. Several Flash-class models are free (Gemini 4 Hydrogen, Gemini 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite, 3.1 Flash-Lite, 3 Flash Preview, 2.5 Flash-Lite). Pro and top models (Gemini 4 Carbon, Gemini 4 Neon, Gemini 3.1 Pro Preview) are **not** free. Per-model free RPM/TPM/RPD numbers aren't published in the docs; they appear only in your project's AI Studio rate-limit view. Free-tier data is used to improve Google products.

### Cited Findings
- Free tier ("Free of charge") per model, from the pricing page. Paid price per 1M input/output tokens and cached input in brackets:
  - Gemini 4 Hydrogen: free [$1.50 / $7.50; cache $0.075]
  - Gemini 3.8 Flash: free [$0.75 / $3.75 through 2026-12-31; $1.50 / $7.50 from 2027-01-01; cache $0.075 → $0.15]
  - Gemini 3.6 Flash: same as 3.8 Flash
  - Gemini 3.5 Flash-Lite: free [$0.30 / $2.50; cache $0.03]
  - Gemini 3.1 Flash-Lite: free [$0.25 / $1.50]
  - Gemini 3 Flash Preview: free [$0.50 / $3.00]
  - Gemini 2.5 Flash-Lite: free [$0.10 / $0.40]
  - **Not available on free tier:** Gemini 4 Carbon ($4 / $20), Gemini 4 Neon ($3 / $15), Gemini 4 Argon (deprecated), Gemini 3.1 Pro Preview ($2 / $12 for ≤200k tokens)
  - [Gemini API pricing (aistudio.google.com/docs/pricing, fetched 2026-12-09; no page date)](https://aistudio.google.com/docs/pricing)
- Data use: free tier is "Content used to improve our products"; paid tier is not — [Gemini API pricing](https://aistudio.google.com/docs/pricing)
- The rate-limits page now redirects to aistudio.google.com/docs/rate-limits. Its free-tier table lists only special models (for example, Gemini 4 Live at 65k TPM; Gemini Decision 1 at 200 RPM / 50k TPM / 10k RPD), not the Flash text models. Limits apply per project, not per API key. RPD resets at midnight Pacific. The free tier needs an active project, and some projects need verification. Tier 1 needs billing plus ≥$5 prepay — [Gemini rate limits (fetched 2026-12-09)](https://aistudio.google.com/docs/rate-limits)
- A third-party summary (Oct 15, 2026) says Google publishes no fixed free table. Community figures are ~5–15 RPM and ~100–1,500 RPD depending on model. Gemini 2.5 models reportedly shut down on Oct 16, 2026. It reports ~5,000 free search-grounded prompts/month shared across Gemini 3 models. Free-tier data may be human-reviewed. Most reports say no card is needed — [neuraplus-ai blog, Oct 2026 (secondary, unverified)](https://neuraplus-ai.github.io/blog/gemini-api-free-tier.html)
- Ethiopia is listed among countries where the Gemini API and Google AI Studio are available (no page date) — [Available regions](https://aistudio.google.com/docs/available-regions)
- Conflict: the official pricing page lists Gemini 2.5 Flash-Lite as free, while the Oct 2026 blog says 2.5 models shut down on Oct 16, 2026 — [pricing](https://aistudio.google.com/docs/pricing) vs [neuraplus](https://neuraplus-ai.github.io/blog/gemini-api-free-tier.html)

### Inferences
- For the router: cheap = Gemini 3.5 Flash-Lite or 3.1 Flash-Lite, mid = Gemini 3.8 Flash, strong = Gemini 4 Hydrogen (the strongest free model). Gemini 4 Neon and Carbon would need a paid tier.
- The binding limit for 20k–80k-token prompts will probably be TPM (historically about 250k TPM on free Flash models; unverified for 2026). That could mean only about 3–12 calls/minute. Check the project's AI Studio limits page before relying on it.
- Context caching pricing applies to the paid tier. Whether the free tier gets implicit caching benefits on quota wasn't established.
- Don't send proprietary code: free-tier prompts may be used for training and human review.

### Gaps
- Exact free-tier RPM/TPM/RPD per text model for Dec 2026 (not in the public docs; visible only in the AI Studio console).
- Function/tool calling on the free tier wasn't explicitly confirmed on the pages fetched (historically supported on all Gemini text models).
- Whether Gemini 4 Hydrogen ranks as a "strong" coding model compared with Claude Sonnet 5.5 or GPT-6.1. No benchmark source was checked.

## 4. Cloudflare Workers AI

### Takeaway
You get 10,000 free Neurons per day, but $0.011 per 1,000 Neurons makes that only about **$0.11/day** of compute. The strongest coding models (DeepSeek V4/V4.1, Kimi K2.x, GLM 5.x) **require Workers Paid or prepaid AI Gateway credits**, so they aren't free. Only older or open models (GPT-OSS 120B, Llama 3.3 70B, Qwen2.5 Coder 32B, Qwen3 30B, and so on) fit the free allocation.

### Cited Findings
- 10,000 Neurons/day free, resetting at 00:00 UTC; $0.011 per 1,000 Neurons above that on Workers Paid; page `dateModified` 2026-11-18 — [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- "Some models require Workers Paid or prepaid AI Gateway credits", including the Kimi, GLM and newer DeepSeek models — [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- Per-1M-token prices (input / cached input / output):
  - DeepSeek V4.1 Flash (`deepseek-v4.1-flash-1017`): $0.30 / $0.006 / $1.20
  - DeepSeek V4 Pro: $1.32 / $0.044 / $3.96
  - DeepSeek V4 Flash: $0.44 / $0.014 / $1.32
  - Kimi K2.7 Code: $0.95 / $0.19 / $4.00
  - GLM 5.3: $1.40 / $0.26 / $4.40
  - GLM 5.3 Flash: $0.15 / $0.03 / $0.50
  - GPT-OSS 120B: $0.35 / — / $0.75
  - Llama 3.3 70B FP8 Fast: $0.293 / — / $2.253
  - Qwen2.5 Coder 32B: $0.66 / — / $1.00
  - Qwen3.8 27B: $0.45 / — / $3.20
  - [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- Cached-input prices are listed for DeepSeek V4.x, Kimi and GLM 5.x, about 80–98% below standard input (calculated from the table). The page doesn't describe the caching mechanism — [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)

### Inferences
- $0.11/day on GPT-OSS 120B (input $0.35/M) is about 300k input tokens/day. That's roughly 4–15 calls of 20k–80k tokens, or **less than one agent task per day**. Not viable as the main test bed. It could serve as a sanity check of the cheap tier.
- DeepSeek V4.1 Flash on Cloudflare, with $0.006/M cached input, is the cheapest paid way to run the "DeepSeek V4.1 Flash" tier if the student can add a small prepaid credit.

### Gaps
- Tool/function-calling support per model on Workers AI wasn't verified in this session.
- Whether the Workers AI free plan needs a credit card, and whether Cloudflare accepts signups or payments from Ethiopia, wasn't checked.

## 5. Cloud trial credits (AWS, Azure, Google Cloud)

### Takeaway
**Google Cloud's $300 trial can no longer pay for Vertex/Gemini (for signups on or after 2026-11-16) or partner models such as Claude**, so it's useless here. AWS gives up to $200 over 6 months and lists Bedrock as available, but whether credits cover Marketplace-billed Claude models isn't confirmed. Azure for Students gives $100 with no card; whether it covers Foundry OpenAI or Claude models wasn't confirmed.

### Cited Findings
- **AWS:** $100 credit at signup plus up to $100 more for exploring services, so up to $200. The Free plan closes after 6 months or when credits run out. "Amazon Bedrock: Available on both plans." The page doesn't say whether credits cover Bedrock third-party models or whether a card is required — [aws.amazon.com/free (fetched 2026-12-09)](https://aws.amazon.com/free/)
- **AWS Claude caveat:** Claude on Bedrock is billed via AWS Marketplace. Older re:Post answers say promotional credits generally don't apply to Marketplace. A May 2026 AWS post says **Activate** (startup) credits are now accepted for third-party Bedrock models; this is Activate, not the Free plan — [AWS Activate credits for third-party models on Bedrock](https://aws.amazon.com/aws-startups/learn/aws-activate-credits-now-accepted-for-third-party-models-on-amazon-bedrock/); [re:Post: AWS credits for Bedrock](https://www.repost.aws/de/questions/QULMmXNMRwRvGSYm6OGt6e3Q/aws-credits-for-bedrock)
- A Towards AI article claims "$200 in free credits to every new user, all of it works on Claude". I couldn't open it (HTTP 403), so it's unverified — [Towards AI](https://pub.towardsai.net/aws-gives-200-in-free-credits-to-every-new-user-all-of-it-works-on-claude-8438293aebdd)
- **Azure:** the free account offers 12 months of free monthly amounts of some services plus 65+ always-free services; you must move to pay-as-you-go within 30 days to keep the 12 months. The page doesn't state a credit amount. **Azure for Students: $100 credit, "No credit card required", academic email needed.** The page says nothing about Azure OpenAI, Foundry or Claude eligibility — [Azure free services (fetched 2026-12-09)](https://azure.microsoft.com/en-us/pricing/free-services)
- **Google Cloud:** $300 Welcome credit valid for 90 days. A card or other payment method is required (temporary $0–$1 hold; bank verification in some countries). The credit **can't pay for Gemini platform (formerly Vertex AI) services if you sign up on or after November 16, 2026**. It can't be used for generative AI partner models offered as a managed API, Marketplace is unavailable on trial billing accounts, and GPUs are excluded — [Google Cloud free features (fetched 2026-12-09)](https://docs.cloud.google.com/free/docs/free-cloud-features)

### Inferences
- Ranked for this use case, these are all weak. AWS ($200, possibly usable on Claude) is the best if Marketplace credit use and Bedrock quota for new accounts work out. Azure for Students ($100, no card) is next if Foundry models are covered. A new GCP trial is effectively unusable for LLMs.
- At Sonnet-class prices (about $3/M input), $200 covers roughly 65M input tokens, or about 15–150 agent tasks before caching. Prompt caching on Bedrock would stretch this significantly.

### Gaps
- Whether AWS Free-plan credits apply to Claude on Bedrock in Dec 2026, and the default Bedrock TPM quotas for new or free accounts.
- Whether a card is required for AWS Free plan signup, and whether AWS, Azure or GCP signups work from Ethiopia.
- Whether Azure for Students credits can be spent on Azure OpenAI (GPT-6.x) or Anthropic models in Foundry, plus default TPM quotas.
- Which Claude/GPT model versions (Sonnet 5.5, GPT-6.1 Terra/Sol) are listed on Bedrock and Foundry. Not checked.
- Copilot Terms of Service text on third-party harness use and benchmarking wasn't fetched directly; only the plan-table line "Excludes third-party agents" (Student) was seen.
