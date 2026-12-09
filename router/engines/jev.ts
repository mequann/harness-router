// Hosted decision-model engine: asks a classifier (TypeSafe Jev by default) through Pi's model registry.
// Falls back to the rules engine, and says so in the advice, when no classifier is available.
import { rulesEngine } from "./rules.ts";
import type { Engine, EngineAdvice, EngineInput, Tier } from "./types.ts";

const CANDIDATES: [string, string][] = [["typesafe", "jev-latest"], ["openrouter", "~typesafe/jev-latest"], ["opencode", "jev-1.14"]];

export const jevEngine: Engine = {
  name: "jev",
  async advise(input: EngineInput, ctx?: any): Promise<EngineAdvice> {
    const reg = ctx?.modelRegistry;
    const model = reg && CANDIDATES.map(([p, id]) => reg.findOfType?.("classifier", p, id)).find(Boolean);
    if (!model) {
      const a = await rulesEngine.advise(input);
      return { ...a, engine: "jev(fallback:rules)", reason: `no classifier available; ${a.reason}` };
    }
    const result = await reg.classify(model, {
      state: { prompt: input.taskText.slice(0, 16_000), failures: input.signals.failedCommandsInARow + input.signals.failingTestRuns },
      questions: {
        complexity: {
          type: "choice",
          instructions: "How demanding is the software engineering work requested in `prompt`?",
          criteria: { simple: "Mechanical edits, lookups, small fixes", standard: "Ordinary features or bug fixes", complex: "Subtle design, cross-cutting changes, or hard debugging" },
        },
      },
    }, { signal: ctx?.signal });
    const ans = result?.stopReason === "stop" ? result.answers?.complexity : undefined;
    const probs: Record<string, number> = ans?.probabilities ?? {};
    const best = (Object.entries(probs).sort((a, b) => b[1] - a[1])[0] ?? ["standard", 0]) as [string, number];
    const tier = ({ simple: 1, standard: 2, complex: 3 } as Record<string, Tier>)[best[0]] ?? 2;
    return { engine: `jev:${model.provider}/${model.id}`, tier, effort: tier === 3 ? "high" : "medium", confidence: best[1], reason: `classifier says ${best[0]} (p=${best[1].toFixed(2)})` };
  },
};
