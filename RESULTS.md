# Results

The table is exactly what `node scripts/results.mjs runs HELDOUT.md` prints from the committed `runs/`
(A, B and Best on the 5 ids in HELDOUT.md, run 12 Dec 2026, `policies/free-groq-gemini.json`, engine `rules`).

Held-out ids: 5

Costs are at SHADOW PRICES from policies/free-groq-gemini.json (free tiers bill $0), not money paid.

| Config | Passed | $/passed task (total) | cached input | uncached input (incl. cache writes) | output | Cache hit rate | Median latency/LLM call (ms) | Median wall-clock/task (s) | Switches |
|---|---|---|---|---|---|---|---|---|---|
| A | 0/5 | n/a (total 0.0653) | n/a (total 0.0006) | n/a (total 0.0492) | n/a (total 0.0155) | 11.1% | 1121 | 6 | 0 |
| B | 0/5 | n/a (total 0.0030) | n/a (total 0.0000) | n/a (total 0.0023) | n/a (total 0.0007) | 2.2% | 889 | 5 | 0 |
| Best | 0/5 | n/a (total 0.0623) | n/a (total 0.0021) | n/a (total 0.0538) | n/a (total 0.0064) | 37.4% | 2787 | 148 | 5 |

No configuration passed a task, so cost per passed task is undefined; the total spent is shown instead.

## What ended each task

Read from the last error in each `runs/<config>/*/<task>/agent/pi.txt` and Harbor's `exception.txt`.

| Task | A | B | Best |
|---|---|---|---|
| copier-org__copier-2646 | Groq 429 | Harbor agent timeout | Harbor agent timeout |
| nesquena__hermes-webui-330_interface | Groq 413 (request too large) | Groq 413 | Groq 413 |
| olofk__fusesoc-776_interface | Groq 429 | Groq 429 | Groq 429 |
| pyinfra-dev__pyinfra-1679_interface | Groq rejected a malformed `read` tool call | model stopped; tests failed | Groq 429 |
| sigma67__ytmusicapi-909_interface | Groq 429 | Groq 429 | Groq 413 |

11 of 15 tasks ended on a Groq free-tier per-minute token limit (429) or on a request bigger than that
limit (413). Pi does not retry these, so the task ends. **The pass rates therefore measure the free-tier
quota, not the models or the router**, and these runs cannot say whether routing keeps quality.

## Where Best did worse than A

- **Latency:** median 2,787 ms per LLM call against A's 1,121 ms. Best starts most tasks on Gemini 3.8 Flash
  (free tier), which is slower than Groq.
- **Uncached input cost:** 0.0538 against A's 0.0492 (shadow). Best's total (0.0623) is only 5% below A's
  (0.0653), and it passed no more tasks.
- **Wall-clock:** median 148 s per task against A's 6 s. Best ran longer because its first calls went to
  Gemini, which has its own quota, before it reached Groq's limit; this is not a gain, as nothing passed.
- **Pass rate:** equal (0/5). Best was not better than A on any task.

Against B, Best cost about 20× more (0.0623 against 0.0030) for the same 0/5.
