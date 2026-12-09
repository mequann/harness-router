# Local LLMs as cheap/mid/strong tiers for testing a Pi model-router plugin (Dec 2026)

Scope: free, unlimited-quota local or free-GPU models for testing a router plugin in Pi 1.8.0 (`@earendil-works/pi-coding-agent`). Pi config facts come from the Pi docs bundled in the npm package (read locally at `scratchpad/pi/package/docs`, cited below as "Pi docs: <file>"). Those docs have no public URL, so each citation names the file. Web facts are dated where the source gave a date.

## Q1. Which open-weight models work for agentic tool calling at three clearly different sizes, and what hardware do they need?

### Takeaway
A workable three-tier ladder for an ordinary laptop (16 GB RAM, no big GPU) is:
- **Cheap:** Gemma 4 E2B or E4B, or Qwen3.5 4B / Qwen3 4B. These run at about 8-16 tok/s on CPU.
- **Mid:** gpt-oss-20b, a MoE model needing about 12-16 GB. It is the most-recommended tool-calling model at 16 GB and runs on CPU at a usable but slow speed.
- **Strong:** Qwen3.6 27B / Qwen3.8 27B, Qwen3.6 35B-A3B, Qwen3-Coder 30B-A3B, Devstral Small 2 (24B) or GLM-4.7-Flash. These need roughly 20-24 GB of VRAM at 64K context. That is beyond a typical laptop, so for this tier use a free Colab or Kaggle T4 (16 GB), or accept very slow CPU runs.

For a router test bed, response *quality* matters less than the three tiers being clearly different in speed and capability, and all three emitting well-formed tool calls.

### Cited Findings
- **Per-tier recommendations from 2026 guides:**
  - At 16 GB, several guides name gpt-oss-20b as the default. It runs in about 16 GB in native MXFP4, has adjustable reasoning effort and handles tool calls well. Devstral Small is the other common pick at that tier. — [MorphLLM, Nov 2026](https://www.morphllm.com/best-ollama-models); [aitoolradar](https://aitoolradar.io/guides/best-local-llm-for-coding)
  - At 24 GB the guides split between GLM-4.7-Flash and Qwen3.6 27B. At 32 GB, Qwen3.8-27B (dense, Apache 2.0, 18 GB download, 256K context) leads. — [promptquorum](https://www.promptquorum.com/local-llms/best-local-llms-for-coding); [vdf.ai](https://vdf.ai/blog/best-local-llm-for-coding/)
- **One independent measurement:** on 507 coding tasks, Qwen3.8 27B and gpt-oss 20B tied at 84.8% and GLM-4.7-Flash scored 82.6%. This is a single source. — [leanlm.ai](https://leanlm.ai/blog/best-local-llm-for-coding)
- **Aliteq table** (published Dec 6, 2026; facts read Oct 3, 2026). Q4_K_M weights, VRAM at 64K context with the default / q8_0 KV cache. These are estimates, not measurements. — [Aliteq](https://aliteq.com/best-local-coding-model-for-opencode)

  | Model | Weights | VRAM at 64K (default / q8_0 cache) | Tool-calling note |
  |---|---|---|---|
  | gpt-oss 20B | 11.8 GB | 15.5 / 14.1 GB | Native function calling; "should only be used with the harmony format" |
  | Qwen3.6 27B (dense) | 15.7 GB | 20.4 / 18.4 GB | |
  | Qwen3.8 27B | 15.7 GB | 20.4 / 18.4 GB | Thinking on by default |
  | GLM-4.7-Flash (30B-A3B) | 17.6 GB | 21.6 / 20.0 GB | |
  | Qwen3.6 35B-A3B | 20.3 GB | 22.3 / 21.7 GB | |
  | Qwen3-Coder 30B-A3B | 17.2 GB | 23.9 / 20.9 GB | Custom function-call format; no thinking |
  | Devstral Small 2 (24B) | 13.6 GB | 24.1 / 19.2 GB | |
  | Qwen3-Coder-Next (80B-A3B) | 45 GB | about 47 GB | |

- **Vendor-reported SWE-bench Verified** (different harnesses, so not a ranking): Qwen3.6 27B 77.2, Qwen3.6 35B-A3B 73.4, Devstral Small 2 68.0, GLM-4.7-Flash 59.2. — [Aliteq](https://aliteq.com/best-local-coding-model-for-opencode)
- **Ollama tags:** `qwen3.6:27b` is the dense 27B; bare `qwen3.6` pulls the 35B-A3B, a download of about 23-24 GB. — [Aliteq](https://aliteq.com/best-local-coding-model-for-opencode)
- **Ollama models tagged for tool use** and pitched at coding agents include gpt-oss 20B, Qwen3.6 27B, Qwen3.8 27B, GLM-4.7-Flash, Qwen3.6 35B-A3B, Qwen3-Coder 30B-A3B and Devstral Small 2. — [aliteq / search summary](https://aliteq.com/best-local-coding-model-for-opencode)
- **CPU-only speeds** (all approximate):
  - Gemma 4 E2B/E4B on an i5-1135G7 with 16 GB RAM via Ollama: about 8-16 tok/s; E4B with thinking off ran at 8.1 tok/s. — [gptnest](https://www.gptnest.com/guide-to-deploying-the-gemma-4-model-locally/)
  - E4B reached about 11 tok/s on a 2019 laptop with 8 GB RAM. — [readmultiplex, Nov 2026](https://readmultiplex.com/2026/11/18/how-to-run-local-ai-on-a-computer-from-2017/)
  - Qwen3.5 4B: 15.7 tok/s on a laptop without the GPU. — [vandeblaak, Oct 2026](https://www.vandeblaak.com/blog/lokaal-ai-model-laptop/?lang=en)
  - Qwen3-4B Q4_K_M: 11.8 tok/s CPU-only, hardware unnamed. — [llamaperf](https://llamaperf.com/model/qwen3)
  - gpt-oss-20b: about 15 tok/s on dual-channel DDR5-5600 (a bandwidth calculation). — [openclawdc](https://openclawdc.com/blog/run-llm-without-gpu/). Another source estimates 26-30 tok/s with about 13 GB of RAM; that is derived, not measured. — [vdf.ai laptop guide](https://vdf.ai/blog/best-local-llm-for-laptop/)
- **Gemma 4 tool calling:** described as built in at all sizes. — [vdf.ai laptop guide](https://vdf.ai/blog/best-local-llm-for-laptop/)
- **Pi docs examples:** they use `qwen2.5-coder:7b` on Ollama, and the llama.cpp examples show `gemma-4-E2B-it-qat-q4_0-gguf`. — Pi docs: models.md, llama-cpp.md

### Inferences
- Suggested laptop ladder: cheap = Gemma 4 E2B or Qwen3.5/Qwen3 4B; mid = Gemma 4 E4B or a 7-9B model; strong = gpt-oss-20b.
  - gpt-oss-20b only works as "strong" if the laptop has 16 GB+ RAM. At 8 GB, drop to E2B / E4B / a small 8B model.
- Since everything is free, give each tier a synthetic `cost` in models.json (see Q4) so the router's math has distinct prices. A natural choice is to mirror real cloud prices for comparable models.
- CPU prompt processing (prefill) is far slower than generation. With Pi's large system prompt plus tool definitions, the first-turn latency on CPU can be tens of seconds or more. Pi's large prefix is a major reason prompt caching matters (Q3).
- Pick models with a stable built-in tool-call template (gpt-oss, Qwen3.x instruct, Gemma 4 on a fixed build). Qwen3-Coder's XML format has had the most parser trouble (Q2).

### Gaps
- I found no measured, comparable tool-calling accuracy benchmark for the 2-4B models.
- No source gave measured gpt-oss-20b CPU tok/s on a typical Windows laptop; the figures above are calculations.
- I could not verify Qwen3.8 or GLM-5.x-Flash existence and specs from model cards; sources mentioning them were secondary blogs.
- DeepSeek distills were not covered by 2026 sources found.

## Q2. Is tool calling reliable through Ollama's and llama.cpp's OpenAI-compatible endpoints, and what are the gotchas?

### Takeaway
Both servers support `tools` on `/v1/chat/completions`, but the most common failure is a context window that is too small, not the tool format.
- **Ollama:** context defaults to 4K on machines with less than 24 GiB of VRAM, and the OpenAI endpoint cannot change it. Set `OLLAMA_CONTEXT_LENGTH` to 64000 or higher, or build a Modelfile with a larger `num_ctx`.
- **llama.cpp:** `--jinja` is now on by default.
- **Parser correctness** depends on the model family and build version. Qwen3-Coder's XML format and Gemma 4 on Ollama v0.20.0 had known breakages.

### Cited Findings
- **Ollama context default and recommendation:** defaults by VRAM are "< 24 GiB VRAM: 4k context", 24-48 GiB: 32k, and >= 48 GiB: 256k. Docs: "Tasks which require large context like web search, agents, and coding tools should be set to at least 64000 tokens." Set it with `OLLAMA_CONTEXT_LENGTH=64000 ollama serve` or the app slider, and verify with `ollama ps`. — [Ollama docs: context length](https://docs.ollama.com/context-length)
- **Ollama's OpenAI endpoint cannot set context:** "The OpenAI API does not have a way of setting the context size for a model." Workaround: a Modelfile with `FROM <model>` and `PARAMETER num_ctx <n>`, then `ollama create mymodel`. — [Ollama OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)
  - A Hermes Agent issue reports a model silently running at a 4096-token context because the OpenAI-compat route ignored `options.num_ctx`. — [NousResearch/hermes-agent#43900](https://github.com/NousResearch/hermes-agent/issues/43900); also [particula.tech](https://particula.tech/blog/ollama-num-ctx-silent-prompt-truncation)
- **Ollama `/v1/chat/completions` field support:**
  - Supported: `tools`, `stream_options.include_usage`, `reasoning_effort` / `reasoning.effort`.
  - Not supported: `tool_choice`, `logit_bias`, `user`, `n`.
  - Image URLs are not supported. For gpt-oss, "none" maps to "low" because it cannot disable thinking. — [Ollama OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)
- **Gemma 4 on Ollama:** tool calling was broken in Ollama v0.20.0 (ollama/ollama#15241). The parser failed and streaming dropped tool calls (Apr 2026 guide). — [insiderllm](https://insiderllm.com/guides/function-calling-local-llms/)
- **llama.cpp server flags:**
  - `--jinja, --no-jinja`: "whether to use jinja template engine for chat (default: enabled)". The server lists "Function calling / tool use for ~any model".
  - `-c/--ctx-size` default 0 = "loaded from model".
  - `--parallel` default -1 (auto).
  - [llama.cpp server README](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)
- **Qwen3-Coder XML format:** it uses a custom XML tool format, and llama.cpp maintainers noted "significant challenges with XML-based tool calling formats". — [llama.cpp discussion #15703](https://github.com/ggml-org/llama.cpp/discussions/15703)
  - One thread reports a newer Qwen template's XML tool calls were not parseable by llama.cpp's OpenAI server; switching to a Hermes JSON template was the workaround. — [HF froggeric discussion](https://huggingface.co/froggeric/Qwen-Fixed-Chat-Templates/discussions/52)
  - A tool-call regression has been reported since llama.cpp build 8255. — [llama.cpp#20837](https://github.com/ggml-org/llama.cpp/issues/20837)
  - vLLM's `qwen3_coder` parser broke after a template change. — [HF discussion](https://huggingface.co/froggeric/Qwen-Fixed-Chat-Templates/discussions/45)
- **gpt-oss:** must use the harmony format. — [Aliteq](https://aliteq.com/best-local-coding-model-for-opencode)
- **Context is the most common failure:** OpenCode needs at least 64K or tool calls can fail. A PROCESSOR column below 100% GPU in `ollama ps` means the model spilled to CPU. `OLLAMA_KV_CACHE_TYPE=q8_0` shrinks the KV cache; it is global and needs Flash Attention. — [Aliteq](https://aliteq.com/best-local-coding-model-for-opencode)
- **Pi compat knobs for OpenAI-compatible servers:**
  - `compat.supportsUsageInStreaming` (default true)
  - `supportsFinishReason`
  - `requiresNonNullAssistantContent`
  - `maxTokensField`
  - `thinkingFormat`, e.g. `"qwen-chat-template"` uses `chat_template_kwargs.enable_thinking`
  - `thinkingTokenBudgetField`: `"thinking_budget_tokens"` is llama.cpp's, `"thinking_token_budget"` is vLLM's
  - `vllmPriority`

  — Pi docs: models-configuration.md

### Inferences
- **Ollama:** set `OLLAMA_CONTEXT_LENGTH=65536` (or at least 32768 on small RAM) before `ollama serve`. Pi's system prompt plus tool schemas will otherwise be truncated silently at 4K, and the model will appear to "not know the tools".
- Also set Pi's `contextWindow` in models.json to the real server context. Pi defaults to 128000, so it will not compact in time against a smaller server window.
- **llama.cpp:** pin a known-good build and test one tool call per model with curl before wiring into Pi.

### Gaps
- No authoritative 2026 head-to-head of tool-call reliability, Ollama vs llama.cpp vs LM Studio.
- LM Studio and vLLM specifics were not researched in depth. LM Studio's default port (1234) and endpoint path should be verified from its docs.

## Q3. Do llama.cpp / Ollama cache the prompt (KV) across requests, and how is it reported?

### Takeaway
- **llama.cpp:** prefix KV caching across requests is on by default (`cache_prompt`), with slot reuse, a RAM cache and checkpoints. Its native `/completion` response reports `tokens_cached`. I could **not confirm** that its OpenAI-style `usage.prompt_tokens_details.cached_tokens` is populated.
- **Ollama:** it also reuses a loaded model's KV prefix. Its native API reports `prompt_eval_cached_count`, but I found no evidence its `/v1` endpoint reports cached tokens.

For the router, assume cache read/write prices must be simulated or estimated, unless you verify the usage fields empirically with curl.

### Cited Findings
- **llama.cpp prompt cache:**
  - "whether to enable prompt caching (default: enabled)"; per-request `cache_prompt` defaults to true.
  - Warning: it "can cause nondeterministic results".
  - `--cache-reuse` (KV shifting) defaults to 0.
  - `-cram/--cache-ram` defaults to 8192 MiB; `--cache-idle-slots` is enabled by default.
  - `--ctx-checkpoints` defaults to 32 per slot; `--slot-save-path` is disabled by default.
  - `/completion` returns `tokens_cached`, the "Number of tokens from the prompt which could be re-used from previous completion".

  — [llama.cpp server README](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)
- **llama.cpp source:** the `result_timings` struct has `cache_n` (count of prompt tokens reused from cache) alongside `prompt_n`. — [Debian llama.cpp server-task.h](https://sources.debian.org/src/llama.cpp/8064%2Bdfsg-2/tools/server/server-task.h) (via search snippet; not read in full)
- **Why llama.cpp reprocesses the whole prompt after tool calls** (Nov 10, 2026):
  - Reuse stops at the first changed token, from edited system prompt, tool declarations or template rendering.
  - It is also lost when a request lands on a different slot.
  - Hybrid/recurrent models can force full reprocessing (PR #25592 was open as of that date).
  - A user reported cross-conversation content with the idle-slot RAM cache under concurrency (issue #27148).

  — [Vincent Schmalbach](https://www.vincentschmalbach.com/why-llamacpp-reprocesses-the-whole-prompt-after-every-tool-call-and-how-to-keep-the-kv-cache-warm/)
- **Pi docs on hybrid models:** "Hybrid models such as Qwen3.5 cannot rewind a partially cached prompt without context checkpoints." Fix: start the router with `--ctx-checkpoints 32 --checkpoint-min-step 0`. — Pi docs: llama-cpp.md
- **Ollama native API:** the OpenAPI spec defines `prompt_eval_cached_count` ("Number of prompt tokens read from the cache"). An older Ollama OpenAI doc noted `usage.prompt_tokens` will be 0 when prompt evaluation is cached. — [Ollama openapi.yaml](https://docs.ollama.com/openapi.yaml); [older openai.md mirror](https://huggingface.co/spaces/oldg9516X/ollama/blame/main/docs/openai.md)
- **Ollama `/v1` usage:** the OpenAI-compat page lists only `stream_options.include_usage` and does not mention cached tokens. — [Ollama OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)
- **Pi cache knobs:** Pi models have `promptCache: { short, long }` lifetimes in seconds, and `cacheWarming` only applies to models with a lifetime for the active tier. The `compat.promptCacheKeyMode` field controls `prompt_cache_key`. — Pi docs: models.md, models-configuration.md

### Inferences
- **Verify empirically before trusting usage fields.** Send the same long prompt twice to `/v1/chat/completions` with `stream_options.include_usage`. Check whether `usage.prompt_tokens_details.cached_tokens` appears (llama.cpp) or whether `prompt_tokens` drops (Ollama).
- **Switching models destroys locality.** Prompt caching is per-server/per-slot. On a single local box running one model at a time (Ollama default, llama.cpp router with `--models-max 1`), switching tiers evicts or reloads the model, so the KV cache is lost. That mirrors the real-world cost the stay-vs-switch math models, and adds model-load latency, which is a good realism property for a test bed.
- **Pi's own usage accounting:** if the server does not return cached tokens, Pi's cost footer will charge all input at `cost.input`. The router may need to estimate cache hits itself, e.g. as a prefix-match length.

### Gaps
- Unconfirmed whether current llama.cpp populates `usage.prompt_tokens_details.cached_tokens` on `/v1/chat/completions`. The README excerpt fetched was truncated before that section, and no PR was found.
- Unconfirmed whether Ollama `/v1` returns any cached-token field in Dec 2026.
- Unknown which usage field Pi's openai-completions adapter reads for cacheRead tokens; not documented in the local docs that I read.

## Q4. How is Pi configured for local/custom providers, including `cost`?

### Takeaway
Put local endpoints in `<agent-dir>/models.json` (default `~/.pi/agent/models.json`) under `providers.<id>` with `baseUrl`, `api: "openai-completions"`, a dummy `apiKey`, and a `models` array. Each model may carry a `cost` object in USD per million tokens. If present, `input`, `output`, `cacheRead` and `cacheWrite` are all required. llama.cpp has a separate built-in provider: `/login llama.cpp`, default `http://127.0.0.1:9931`, with a `/llama` command.

### Cited Findings
- **File location:** `<agent-dir>/models.json` holds "Compatible endpoints, models, and model overrides". The agent dir defaults to `~/.pi/agent` and is overridable with `PI_CODING_AGENT_DIR`. — Pi docs: configuration.md
- **Which servers use models.json:** "For Ollama, LM Studio, vLLM, SGLang, and other compatible servers, configure a compatible endpoint in `models.json`." Exact example from the docs:
  ```json
  {
    "$schema": "https://pi.dev/schemas/models.schema.json",
    "providers": {
      "ollama": {
        "baseUrl": "http://localhost:11434/v1",
        "api": "openai-completions",
        "apiKey": "ollama",
        "models": [
          { "id": "qwen2.5-coder:7b" }
        ]
      }
    }
  }
  ```
  "The dummy key makes the model available to Pi; Ollama ignores it." `apiKey` and headers accept `$NAME`, `${NAME}`, a literal value, or `!command`. "Opening `/model` reloads the file." — Pi docs: models.md
- **Provider fields:** `name`, `baseUrl`, `apiKey`, `api` ("openai-completions", "openai-responses", "anthropic-messages", "google-generative-ai"), `headers`, `compat`, `authHeader` (default false), `models`, `modelOverrides`. "Any other ID adds a provider, which needs `baseUrl` and an `api`." — Pi docs: models-configuration.md
- **Model fields:**
  - `id` (required), `name`, `api`, `baseUrl`, `reasoning` (default false), `thinkingLevelMap`, `input` (default `["text"]`), `inputLimits`, `promptCache`, `headers`, `compat`
  - `contextWindow` (default **128000**), `maxTokens` (default **16384**)
  - `samplingParams`, `samplingParamsByThinkingLevel`
  - `cost`:
    - `cost.input`: "Required. Input cost in USD per million tokens."
    - `cost.output`, `cost.cacheRead`, `cost.cacheWrite`: same, each "Required".
    - Optional `cost.imageOutput`, and `cost.tiers[]` with `inputTokensAbove`, `input`, `output`, `cacheRead`, `cacheWrite`.

  — Pi docs: models-configuration.md
- **modelOverrides:** each key is a built-in or extension model ID. Object fields such as `cost` merge field by field, and the cost fields there are optional. — Pi docs: models-configuration.md
- **llama.cpp built-in provider:**
  - "Pi integrates directly with the llama.cpp router."
  - Start the router with `llama serve`, with no `-m`/`--model`/`-hf`, so it runs in router mode. Useful flags: `-c 32768`, `--models-dir`, `--models-max`, `--no-models-autoload`.
  - In Pi run `/login llama.cpp`; the default URL is `http://127.0.0.1:9931`. Or set env vars `LLAMA_BASE_URL` and `LLAMA_API_KEY`.
  - `/llama` loads, unloads and downloads models from Hugging Face.
  - Health checks: `curl http://127.0.0.1:9931/health` and `/models`.

  — Pi docs: llama-cpp.md
- **Cost reporting in Pi:** the footer shows "accumulated usage and cost", and `/session` shows token usage and cost. — Pi docs: usage.md

### Inferences
- Below is a proposed models.json for a three-tier test bed (my construction, not from the docs).
  - Model IDs are illustrative Ollama tags; check them with `ollama list`.
  - Prices are synthetic, chosen so tiers differ about 10x and cache reads are about 10% of input, like cloud pricing.
  - `contextWindow` must match the server's real context (`OLLAMA_CONTEXT_LENGTH`).
  - The file has to be plain JSON, so I keep these notes outside it.
  ```json
  {
    "$schema": "https://pi.dev/schemas/models.schema.json",
    "providers": {
      "ollama": {
        "baseUrl": "http://localhost:11434/v1",
        "api": "openai-completions",
        "apiKey": "ollama",
        "models": [
          { "id": "gemma4:e2b",  "name": "cheap",  "contextWindow": 65536, "maxTokens": 8192,
            "cost": { "input": 0.10, "output": 0.40, "cacheRead": 0.01, "cacheWrite": 0.125 } },
          { "id": "qwen3.5:4b", "name": "mid",    "contextWindow": 65536, "maxTokens": 8192,
            "cost": { "input": 1.00, "output": 4.00, "cacheRead": 0.10, "cacheWrite": 1.25 } },
          { "id": "gpt-oss:20b", "name": "strong", "contextWindow": 65536, "maxTokens": 16384, "reasoning": true,
            "cost": { "input": 5.00, "output": 20.00, "cacheRead": 0.50, "cacheWrite": 6.25 } }
        ]
      }
    }
  }
  ```
- Defining the tiers as three models under one custom provider lets the router address them as `ollama/<id>`.
- **llama.cpp option:** the built-in llama.cpp provider probably has no prices, since local models are free. To give its models prices, use `modelOverrides` under the `llama.cpp` provider ID, or a separate custom provider in models.json pointing at `http://127.0.0.1:9931/v1` with `api: "openai-completions"`. I have not verified whether `modelOverrides` work for router-discovered dynamic model IDs.

### Gaps
- The exact provider ID string for the built-in llama.cpp provider in `modelOverrides` (likely `llama.cpp`) and whether overrides apply to dynamically discovered router models were not confirmed.
- I did not find documentation of `--models-max` default.

## Q5. How does Pi in a Docker container reach a host Ollama on Windows?

### Takeaway
On Docker Desktop for Windows, `host.docker.internal` resolves automatically. Point Pi's `baseUrl` at `http://host.docker.internal:11434/v1`. Ollama must listen beyond loopback, so set `OLLAMA_HOST=0.0.0.0:11434` as a Windows environment variable and restart Ollama. You may need a firewall rule for TCP 11434.

### Cited Findings
- **Docker Desktop:** `host.docker.internal` works automatically on Mac and Windows, so `--add-host` is unnecessary. Set `OLLAMA_HOST` to `0.0.0.0:11434` as a system variable, restart Ollama from the tray, and verify with netstat. Add an inbound firewall rule for TCP 11434 if connections fail. — [markaicode, 2026](https://markaicode.com/errors/open-webui-ollama-connection-failed-fix/); [mljourney](https://mljourney.com/?p=7219); [dev.to 2026](https://dev.to/jovan_chan_9500711396d4e6/open-webui-cant-connect-to-ollama-every-fix-for-the-server-connection-error-2026-3nkh)
- **Native Docker Engine inside WSL2** (not Docker Desktop): `host.docker.internal` may not resolve; use the WSL vEthernet gateway IP. — [Medium, romanklis](https://medium.com/@romanklis/bridging-the-gap-running-windows-ollama-on-gpu-accessed-flawlessly-from-wsl-bd9d27462e33)
- **Pi containerization:** "Do not mount the host's `~/.pi/agent` unless the container should have access to your host Pi configuration and credentials." Provide a container-specific models.json instead. — Pi docs: containerization.md
- **Ollama FAQ:** it covers `OLLAMA_HOST` binding. — [Ollama FAQ](https://docs.ollama.com/faq) (not fetched in full)

### Inferences
- Binding Ollama to 0.0.0.0 exposes it on the LAN. Prefer a firewall rule restricting 11434 to the local or Docker subnet.
- For llama.cpp, start it with `--host 0.0.0.0` and use `http://host.docker.internal:9931`. Pi docs recommend `--host 127.0.0.1` for local-only use, so this is a deliberate trade-off.

### Gaps
- No official Ollama or Docker page was fetched for this exact Windows setup; sources are third-party tutorials.

## Q6. Can free GPUs (Colab, Kaggle) serve an OpenAI-compatible endpoint for Pi, and what are the limits and terms?

### Takeaway
Technically yes: run Ollama, llama.cpp or vLLM on a T4 and tunnel it out. But Colab's free-tier terms explicitly prohibit web-UI-style use that bypasses the notebook and "connecting to remote proxies". A sustained tunnelled API endpoint is at best a gray area and can be terminated without warning. Kaggle reportedly bars SSH or web UIs without a paid balance (unconfirmed from the primary source). Treat these as occasional, short benchmarking sessions for the strong tier, not a dependable endpoint.

### Cited Findings
- **Colab free tier, disallowed:** "remote control such as SSH shells, remote desktops", "bypassing the notebook UI to interact primarily via a web UI", and "running distributed computing workers". These "may be terminated at any time without warning".
- **All Colab managed runtimes, disallowed:** "file hosting, media serving, or other web service offerings not related to interactive compute with Colab", "connecting to remote proxies", "using multiple accounts to work around access or resource usage restrictions".
- **Colab limits:** free sessions run "at most 12 hours", and idle runtimes time out. "Colab resources are not guaranteed and not unlimited"; GPU types vary.

  — [Colab FAQ](https://research.google.com/colaboratory/faq.html)
- **Kaggle:**
  - The weekly GPU quota is commonly cited at about 30 h/week, floating with demand; one estimate says 15-30 h. Sessions are capped at 12 h. Options are a P100 or 2x T4. — [gpuperhour](https://gpuperhour.com/blog/free-cloud-gpus-and-credits); [aicreditmart](https://aicreditmart.com/ai-credits-providers/kaggle-free-gpu-tpu-30-hours-week-access-guide-2026/)
  - One source says the P100 was retired Sep 15, 2026 (unconfirmed). — [gpuperhour](https://gpuperhour.com/blog/free-cloud-gpus-and-credits)
  - One guide states SSH, remote desktops and web UIs are not allowed without a paid balance (this may conflate Colab's policy). — [search result summary; primary Kaggle policy not found]

### Inferences
- A T4 (16 GB) fits gpt-oss-20b (about 14-16 GB at 64K with a q8 cache per the Aliteq estimates) or a Q4 24B/27B with a reduced context (about 32K). That makes it a plausible "strong" tier for short, attended runs.
- Safer alternative: run Pi *inside* the notebook (Node.js plus the npm package), talking to the server on localhost in the same runtime. That avoids exposing a public endpoint or tunnel, so it stays closer to "interactive compute".

### Gaps
- Kaggle's primary policy text on tunnels or web services was not found.
- Current Colab free-tier GPU hours per week are not published.
- vLLM on T4 (compute capability 7.5, no bf16) compatibility for 2026 versions was not verified.
