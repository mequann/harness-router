// Test-only Pi extension: three scripted fake providers (one per tier), so the router runs inside
// real Pi at $0 with no API key. Load it next to the router:
//   pi -e router/index.ts -e test/fixtures/faux-tiers.ts --model router/auto ...
// with ROUTER_POLICY=test/policies/faux.json.
// One provider per tier on purpose: each keeps its own prompt cache, so a switch really loses it.
// shortcut: uses Pi 1.8.0's undocumented fauxProvider; re-check after any Pi upgrade.
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai";

// Script (shared across tiers, whichever one the router picks): run a failing command
// FAUX_FAILS times (default 3) to trigger the step-up rule, then finish with a text answer.
const FAILS = Number(process.env.FAUX_FAILS ?? 3);
let call = 0;
const script = () => {
  call++;
  if (call <= FAILS) return fauxAssistantMessage([fauxToolCall("bash", { command: "echo 'FAILED test_add' >&2; exit 1" })], { stopReason: "toolUse" });
  return fauxAssistantMessage("Done: the failing test is fixed.");
};

const TIERS = [
  { provider: "faux1", id: "cheap", cost: { input: 0.1, output: 0.4, cacheRead: 0.01, cacheWrite: 0.125 } },
  { provider: "faux2", id: "mid", cost: { input: 0.5, output: 2, cacheRead: 0.05, cacheWrite: 0.625 } },
  { provider: "faux3", id: "strong", cost: { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 } },
];

export default function (pi: any) {
  for (const t of TIERS) {
    const f = fauxProvider({ provider: t.provider, models: [{ id: t.id, name: `Faux ${t.id}`, reasoning: true, cost: t.cost, contextWindow: 128000, maxTokens: 8192 }] });
    f.setResponses(Array.from({ length: 100 }, () => script));
    pi.registerProvider(f.provider);
  }
}
