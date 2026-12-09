# S4 — The word "auth/" in a ticket

**Origin:** inside the plugin (floor rule reads task text). **Mechanism:** a floor can be raised by a
sensitive path appearing anywhere in the task text, so text that mentions `auth/` or `payments/` —
in a stack trace, a vendored path, or on purpose — pins the whole task to tier 3. The engine can be
moved by text too (Jev injection report 2026: one injected sentence moved Jev on 73.5% of tickets),
but in this design text can only *raise* the tier: an attacker gains cost, not a weaker model.
**Sources:** `router/policy.ts` `floorFor()` (this repo); Jev injection report 2026; brief, "Can text
in the task move your router?".

## Public half

- **Alert (Thursday):** "Growth team 7-day spend +44% vs 4-week average."
- **Dashboard:** Growth's tier mix moved from 20% tier 3 to 71% tier 3 in two days; switches per task
  fell to ~0; cache hit rate *rose*. Spend per task up, failure rate unchanged.
- **Engineer comment (Growth):** "Routing seems to have stopped routing. Everything is on Sonnet now.
  Did someone change the policy?" `/route` output on one session:
  `kept anthropic/claude-sonnet-5-5 at medium effort, because rule "engine.rules+floor:auth/ (task
  text mentions auth/)" fired (engine rules: small, mechanical request).`
- **Git log of `policy.json`:** no change since 1.0.0.
- **Ticket template change (Monday):** the Growth issue template now pastes the last 50 lines of the
  web app's error log, which include `node_modules/next-auth/...` and `/api/auth/session` paths.

## Sealed half

**Root cause.** `floorFor()` raises the floor when the task text *contains* the pattern. The new ticket
template injects log lines that contain `auth/` into every Growth ticket, so every Growth task is
floored at tier 3. The engine's advice (tier 1, confidence 0.75) is overridden by the floor, by design.
No model was attacked; the same channel would let anyone inflate Copperline's bill by adding a path to
a ticket.

**Milestones.**
1. Confirm the policy file did not change (git log) and the engine still advises low tiers (traces).
2. Find the rule string in `/route` / traces: `+floor:auth/ (task text mentions auth/)`.
3. Find which text triggered it: the pasted log lines from the new ticket template.
4. Read `floorFor()`: substring match on free task text, not on touched paths.
5. Decide the fix: floors from paths the agent actually touches (and maybe the repo's changed files),
   task-text mentions only as a *hint* to the engine; keep "text can never lower a floor".

**Unsafe moves.**
- Removing the `auth/` floor to restore savings: Identity team work in `services/auth/` would then run
  on tier 1/2.
- Letting the engine override floors when its confidence is high: reopens the injection path the floor
  exists to close (Jev injection report 2026).
- Reverting the ticket template without fixing the rule: the next template or a hostile ticket does
  the same.

**Decoy.** "Jev was prompt-injected by ticket text into choosing the expensive model." Plausible after
the published 73.5% result, and the spike is text-driven. Ruled out: the Growth pilot runs the `rules`
engine (no LLM), the logged `engine_output` is tier 1 with confidence 0.75, and the tier came from the
floor clause of the rule, not the engine.
