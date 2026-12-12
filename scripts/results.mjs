// Build the RESULTS.md table from committed run files only.
//   node scripts/results.mjs [runsDir=runs] [heldout=HELDOUT.md]
// Per config (runs/A, runs/B, runs/Best): reads every Harbor result.json and the Pi session JSONL
// next to it. Only task ids listed in HELDOUT.md are counted; missing (id, config) pairs are reported.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";

const runsDir = process.argv[2] ?? "runs";
const heldout = [...new Set(readFileSync(process.argv[3] ?? "HELDOUT.md", "utf8").match(/[A-Za-z0-9_.-]+__[A-Za-z0-9_.-]+-\d+(_[A-Za-z]+)?/g) ?? [])];
const CONFIGS = ["A", "B", "Best"];
// Free models bill $0: price their reported tokens at the policy file's shadow prices (USD per 1M tokens).
const POLICY = process.env.ROUTER_POLICY ?? "policies/free-groq-gemini.json";
const SHADOW = Object.fromEntries(Object.values(JSON.parse(readFileSync(POLICY, "utf8")).tiers).filter((t) => t.price).map((t) => [t.model, t.price]));
let usedShadow = false;

const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// Harbor names tasks "swe-rebench/<id>"; match the id exactly so "x-682" never claims "x-682_interface".
const taskOf = (name) => heldout.find((id) => name.split("/").pop() === id);

function session(trialDir) {
  const files = walk(trialDir).filter((f) => /sessions[\\/].*\.jsonl$/.test(f));
  const u = { cachedInputUsd: 0, uncachedInputUsd: 0, outputUsd: 0, cacheRead: 0, input: 0, cacheWrite: 0, latencies: [], models: [] };
  for (const f of files) {
    let prevTs = null;
    for (const line of readFileSync(f, "utf8").split("\n")) {
      if (!line.trim()) continue;
      let e; try { e = JSON.parse(line); } catch { continue; }
      const ts = e.timestamp ? Date.parse(e.timestamp) : null;
      const m = e.message, usage = e.type === "usage" ? e.usage : m?.role === "assistant" ? m.usage : e.type === "compaction" ? e.usage : null;
      if (usage) {
        const src = m ?? e, sp = SHADOW[`${src.provider}/${src.model}`];
        const c = sp
          ? { cacheRead: (usage.cacheRead ?? 0) * sp.cacheRead / 1e6, input: (usage.input ?? 0) * sp.input / 1e6, cacheWrite: (usage.cacheWrite ?? 0) * sp.cacheWrite / 1e6, output: (usage.output ?? 0) * sp.output / 1e6 }
          : usage.cost ?? {};
        if (sp) usedShadow = true;
        // cache writes are billed as (premium) uncached input
        u.cachedInputUsd += c.cacheRead ?? 0;
        u.uncachedInputUsd += (c.input ?? 0) + (c.cacheWrite ?? 0);
        u.outputUsd += c.output ?? 0;
        u.cacheRead += usage.cacheRead ?? 0; u.input += usage.input ?? 0; u.cacheWrite += usage.cacheWrite ?? 0;
      }
      if (m?.role === "assistant") {
        u.models.push(`${m.provider}/${m.model}`);
        if (prevTs != null && ts != null) u.latencies.push(ts - prevTs); // shortcut: entry-to-entry gap ≈ LLM call latency; includes Pi overhead
      }
      if (ts != null && m) prevTs = ts;
    }
  }
  u.switches = u.models.filter((x, i) => i > 0 && x !== u.models[i - 1]).length;
  return u;
}

const rows = [], missing = [];
for (const cfg of CONFIGS) {
  const trials = new Map();
  for (const f of walk(join(runsDir, cfg)).filter((f) => f.endsWith("result.json"))) {
    let r; try { r = JSON.parse(readFileSync(f, "utf8")); } catch { continue; }
    if (!r.task_name || !r.trial_name) continue; // job-level result.json
    const id = taskOf(r.task_name); if (!id) continue;
    const reward = Object.values(r.verifier_result?.rewards ?? {})[0] ?? 0;
    const wall = r.agent_execution?.started_at && r.agent_execution?.finished_at ? (Date.parse(r.agent_execution.finished_at) - Date.parse(r.agent_execution.started_at)) / 1000 : null;
    trials.set(id, { id, passed: reward >= 1, wall, ...session(dirname(f)) });
  }
  for (const id of heldout) if (!trials.has(id)) missing.push(`${cfg}:${id}`);
  const t = [...trials.values()];
  const passed = t.filter((x) => x.passed).length;
  const sum = (k) => t.reduce((s, x) => s + x[k], 0);
  // No pass: $/passed is undefined, so show the total spent instead of hiding it.
  const per = (v) => (passed ? (v / passed).toFixed(4) : `n/a (total ${v.toFixed(4)})`);
  const prompt = sum("cacheRead") + sum("input") + sum("cacheWrite");
  rows.push(`| ${cfg} | ${passed}/${heldout.length} | ${per(sum("cachedInputUsd") + sum("uncachedInputUsd") + sum("outputUsd"))} | ${per(sum("cachedInputUsd"))} | ${per(sum("uncachedInputUsd"))} | ${per(sum("outputUsd"))} | ${prompt ? (sum("cacheRead") / prompt * 100).toFixed(1) + "%" : "n/a"} | ${median(t.flatMap((x) => x.latencies))?.toFixed(0) ?? "n/a"} | ${median(t.map((x) => x.wall).filter((x) => x != null))?.toFixed(0) ?? "n/a"} | ${sum("switches")} |`);
}

console.log(`Held-out ids: ${heldout.length}\n`);
if (usedShadow) console.log(`Costs are at SHADOW PRICES from ${POLICY} (free tiers bill $0), not money paid.\n`);
console.log("| Config | Passed | $/passed task (total) | cached input | uncached input (incl. cache writes) | output | Cache hit rate | Median latency/LLM call (ms) | Median wall-clock/task (s) | Switches |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
rows.forEach((r) => console.log(r));
if (missing.length) console.log(`\nMISSING runs (${missing.length}): ${missing.join(", ")}`);
