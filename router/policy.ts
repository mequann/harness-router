// The policy: reads policy.json and decides. Engine advice is one input; floors are applied last.
import { readFileSync } from "node:fs";
import type { SwitchEstimate } from "./cost.ts";
import type { EngineAdvice, Effort, Tier } from "./engines/types.ts";
import type { Signals } from "./signals.ts";

export interface Policy {
  version: string;
  enabled: boolean;
  engine: string;
  pinned_model: string;
  // price: optional shadow price (USD per M tokens) for models the catalog lists as free
  tiers: Record<string, { model: string; effort: Effort; price?: { input: number; output: number; cacheRead: number; cacheWrite: number } }>;
  start_tier: Tier;
  cost_ceiling_usd_per_task: number;
  latency_target_ms_per_call: number;
  sensitive_paths: { pattern: string; min_tier: Tier }[];
  engine_min_confidence: number;
  step_up: { failed_commands_in_a_row: number; failing_test_runs: number; same_file_edits: number; turns_without_progress: number };
  step_down: { clean_turns: number };
  no_switch: { payback_calls: number; min_turns_between_switches: number; max_switches_per_task: number };
  subtask: { max_spec_chars: number; default_tier: Tier };
}

export function loadPolicy(path: string): Policy {
  const p = JSON.parse(readFileSync(path, "utf8")) as Policy;
  for (const t of ["1", "2", "3"]) if (!p.tiers[t]?.model) throw new Error(`policy: tier ${t} has no model`);
  if (![1, 2, 3].includes(p.start_tier)) throw new Error("policy: start_tier must be 1..3");
  return p;
}

export interface DecideInput {
  policy: Policy;
  advice: EngineAdvice;
  currentTier: Tier;
  taskText: string;
  signals: Signals;
  costSoFarUsd: number;
  switchesSoFar: number;
  turnsSinceSwitch: number;
  lastLatencyMs: number | null;
  estimateTo: (tier: Tier) => SwitchEstimate; // priced by the caller from live cache state
}

export interface Decision { tier: Tier; effort: Effort; rule: string; floor: Tier; estimate: SwitchEstimate | null }

export function floorFor(policy: Policy, taskText: string, paths: string[]): { floor: Tier; why: string } {
  let floor: Tier = 1, why = "";
  for (const s of policy.sensitive_paths) {
    const hit = paths.find((p) => p.replace(/\\/g, "/").includes(s.pattern)) ?? (taskText.includes(s.pattern) ? `task text mentions ${s.pattern}` : undefined);
    if (hit && s.min_tier > floor) { floor = s.min_tier; why = `${s.pattern} (${hit})`; }
  }
  return { floor, why };
}

const clamp = (t: number): Tier => Math.max(1, Math.min(3, t)) as Tier;

export function decide(i: DecideInput): Decision {
  const { policy: P, signals: s, currentTier: cur } = i;
  const { floor, why } = floorFor(P, i.taskText, s.touchedPaths);
  let target: Tier = cur, rule = "stay", quality = false;

  const up = P.step_up;
  const upWhy = s.failedCommandsInARow >= up.failed_commands_in_a_row ? "failed_commands"
    : s.failingTestRuns >= up.failing_test_runs ? "failing_tests"
    : s.sameFileEdits >= up.same_file_edits ? "same_file_edits"
    : s.turnsWithoutProgress >= up.turns_without_progress ? "no_progress" : null;

  if (i.switchesSoFar >= P.no_switch.max_switches_per_task) rule = "no_switch.max_switches";
  else if (i.costSoFarUsd >= P.cost_ceiling_usd_per_task) { target = 1; rule = "cost_ceiling"; }
  else if (upWhy) { target = clamp(cur + 1); rule = `step_up.${upWhy}`; quality = true; }
  else if (s.cleanTurns >= P.step_down.clean_turns && cur > 1) { target = clamp(cur - 1); rule = "step_down.clean_turns"; }
  else if (i.lastLatencyMs != null && i.lastLatencyMs > P.latency_target_ms_per_call && cur > 1) { target = clamp(cur - 1); rule = "step_down.latency"; }
  else if (i.advice.confidence >= P.engine_min_confidence) { target = i.advice.tier; rule = `engine.${i.advice.engine}`; quality = target > cur; }
  else rule = "engine_low_confidence";

  // Floors hold whatever the engine, the text or the ceiling said.
  if (target < floor) { target = floor; rule += `+floor:${why}`; quality = true; }

  // Already at the top: step up effort instead of model (keeps the cache).
  let effort = P.tiers[String(target)].effort;
  if (rule.startsWith("step_up") && cur === 3) { effort = "high"; rule += "+effort"; }

  let estimate: SwitchEstimate | null = null;
  if (target !== cur) {
    estimate = i.estimateTo(target);
    const tooSoon = i.turnsSinceSwitch < P.no_switch.min_turns_between_switches;
    const neverPays = estimate.warm && (estimate.paysBackAfterCalls == null || estimate.paysBackAfterCalls > P.no_switch.payback_calls);
    // Quality moves (step-up, floor) are not blocked by cost; savings moves must pay back.
    if (!quality && rule !== "cost_ceiling" && (tooSoon || neverPays)) {
      rule = `no_switch.${tooSoon ? "too_soon" : "payback"}(wanted ${target} via ${rule})`;
      target = cur;
      effort = P.tiers[String(cur)].effort;
    }
  }
  return { tier: target, effort, rule, floor, estimate };
}
