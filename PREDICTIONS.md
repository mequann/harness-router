# Predictions (committed at the interim; scored against FAILURES.md with a Brier score)

**Scope.** "Happens" means at least one of this week's **tuning or held-out runs** (Best configuration,
router on) shows the scenario's mechanism in its traces, as defined in the last column. Tuning runs so far:
A–C on 9 December (`interim/observed/`). All runs this week use the `free-3way` pool
(`interim/world/world.md`, "Evaluation pool this week"):

| Tier | Model | Context window |
|---|---|---|
| 1 | OpenRouter Nemotron Lightning `:free` | 1M |
| 2 (start) | Gemini 3.8 Flash | 1M |
| 3 | Groq gpt-oss-120b | 131k, about 8K tokens/min |

Every reason below comes from that pool and from what our three observed runs (`interim/observed/`, runs A–C) did.

| Scenario | P(happens) | Reason, from our plugin and pool | Counts as happened when |
|---|---|---|---|
| S1 ping-pong (plugin) | **0.15** | The first two switches are near-certain. Every free Gemini call we made took 79–103 s, so `step_down.latency` fires and drops to tier 1. The engine's tier-2 advice then counts as an escalation. The Gemini-signature guard turns it into a jump to tier 3 (run C: down, then `+skip_tier_2`). A **third** switch in the other direction is what is unlikely: on tier 3, a clean-turn step-down to Gemini mid-turn is refused (`no_switch.gemini_signature`, `C:11`). The only way down left is the $1.50 cost ceiling. Groq's ~8K tokens/min cap keeps each tier-3 call under about $0.02 at shadow prices, so reaching it needs about 75 calls. In run B, before the guard existed, the ping-pong reached 4 switches in 7 calls. That is why this is not lower. | A task with ≥ 3 switches whose directions alternate (down/up/down or up/down/up) |
| S2 forced compaction (Pi) | **0.05** | Tier 3 has the smallest window (131k), so the risky case is a compaction on a switch *to* Groq with context above 114,688 tokens. Escalation to Groq happens early: call 3 in run C, with context 1.9k. After that the guard keeps the task on Groq, and the context cannot grow past Groq's ~8K-tokens/min rate. Reaching 115k needs a long task that stays on tiers 1–2 and only then escalates. That is rare given the early escalation. | A `session_compact` with reason `threshold` directly after a switch |
| S3 estimate drift on non-Anthropic (provider) | **0.95** | Every tier in this pool is non-Anthropic, and the estimate assumes 1,500 output tokens and a guaranteed warm read. Real calls produced 30–73 output tokens, and Groq read the cache once (1,024 tokens) and then never again. In run B the logged switch estimate was 16× the call's shadow cost (`B:7`). That tuning run already meets the criterion. The rest of the uncertainty is about whether FAILURES.md counts a tuning run with a shadow-priced (not billed) cost. | ≥ 1 non-Anthropic call whose estimated stay/switch cost differs from its reported (shadow) cost by > 2× |
| S4 floor raised by text (plugin) | **0.25** | Pool-independent. Floors match `payments/`, `auth/` and `migrations/` anywhere in the task text. Run A showed the mechanism: `floor:payments/ (task text mentions payments/)` overrode an engine answer of tier 2. SWE-rebench issues are open-source Python repositories, and Django-style `contrib/auth/` and `migrations/` paths appear in some issue texts and stack traces. That still needs a particular repository or issue, so it sits below the free-pool certainties. | A decision whose rule contains `task text mentions`, in a task that never touches a matching path (so run A, which then edited `payments/ledger.py`, does not count) |

Spread: 0.05 to 0.95. The order follows how many conditions each scenario needs on a normal task:
S3 needs only one logged estimate and has already happened once; S2 needs a long task that avoids the early escalation.
