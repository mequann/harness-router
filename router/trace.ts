// Decision records: one JSONL line per decision, written once its call's usage is known.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export interface DecisionRecord {
  type: "decision";
  id: string;
  ts: string;
  session: string;
  level: "call" | "subtask";
  reason: string;                 // Pi route reason: user | continuation | retry | direct | subtask
  policy_version: string;
  engine_input: unknown;
  engine_output: unknown;
  rule: string;
  from: string | null;
  to: string;
  effort: string;
  switched: boolean;
  estimate: unknown;              // stay/switch estimate, null when no switch was considered
  cache: { prefix_tokens: number; seconds_since_last_call: number | null; cold_reason: string | null };
  usage?: { input: number; output: number; cacheRead: number; cacheWrite: number; cost_usd: number; latency_ms: number; model: string };
  outcome: string | null;         // filled by scripts/attach-outcome.mjs from the Harbor verifier
}

export function traceDir(cwd: string): string {
  const dir = process.env.ROUTER_TRACE_DIR || join(cwd, ".pi-router");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function writeRecord(dir: string, session: string, rec: object): void {
  appendFileSync(join(dir, `${session}.jsonl`), JSON.stringify(rec) + "\n");
}
