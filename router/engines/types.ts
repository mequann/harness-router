// The one interface every decision engine implements. An engine gives advice; the policy decides.
import type { Signals } from "../signals.ts";

export type Tier = 1 | 2 | 3;
export type Effort = "low" | "medium" | "high";

export interface EngineInput {
  taskText: string;          // latest user message (untrusted)
  signals: Signals;
  currentTier: Tier;
  prefixTokens: number;
}

export interface EngineAdvice {
  engine: string;
  tier: Tier;
  effort: Effort;
  confidence: number;        // 0..1
  reason: string;
}

export interface Engine {
  name: string;
  advise(input: EngineInput, ctx?: any): Promise<EngineAdvice>;
}
