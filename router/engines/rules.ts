// No-LLM engine: features of the task text and the session.
import type { Engine, EngineAdvice, EngineInput, Tier } from "./types.ts";

const HARD = /\b(race condition|deadlock|concurren|refactor|architecture|security|memory leak|segfault|regression|flaky|performance|migrat|thread|async)\w*/i;
const EASY = /\b(typo|rename|docstring|comment|readme|bump|version|lint|format|spelling)\b/i;

export const rulesEngine: Engine = {
  name: "rules",
  async advise({ taskText, signals, prefixTokens }: EngineInput): Promise<EngineAdvice> {
    const text = taskText.slice(0, 20_000);
    const codeBlocks = (text.match(/```/g)?.length ?? 0) / 2;
    const hard = HARD.test(text), easy = EASY.test(text);
    const trouble = signals.failedCommandsInARow + signals.failingTestRuns;
    let tier: Tier = 2, reason = "ordinary task";
    let confidence = 0.6;
    if (easy && !hard && text.length < 1500) { tier = 1; reason = "small, mechanical request"; confidence = 0.75; }
    if (hard || text.length > 6000 || codeBlocks >= 3) { tier = 3; reason = hard ? "keywords point to hard debugging/design" : "long, detailed issue"; confidence = 0.7; }
    if (trouble >= 3) { tier = 3; reason = "repeated failures in this session"; confidence = 0.85; }
    if (prefixTokens > 120_000 && tier < 3) { reason += "; long context"; confidence -= 0.1; }
    return { engine: "rules", tier, effort: tier === 3 ? "high" : "medium", confidence, reason };
  },
};
