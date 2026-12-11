// Copy router decision records out of Harbor trial folders into traces/<task>.jsonl and fill `outcome`
// from that trial's verifier reward.   node scripts/collect-traces.mjs runs/Best traces
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, sep } from "node:path";

const [src = "runs/Best", out = "traces"] = process.argv.slice(2);
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
mkdirSync(out, { recursive: true });
let n = 0;
for (const res of walk(src).filter((f) => f.endsWith("result.json"))) {
  let r; try { r = JSON.parse(readFileSync(res, "utf8")); } catch { continue; }
  if (!r.trial_name) continue;
  const reward = Object.values(r.verifier_result?.rewards ?? {})[0];
  const outcome = reward == null ? "no_verdict" : reward >= 1 ? "passed" : "failed";
  const lines = walk(dirname(res)).filter((f) => f.includes(`router-traces${sep}`) && f.endsWith(".jsonl"))
    .flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean))
    .map((l) => { const x = JSON.parse(l); return JSON.stringify({ ...x, task: r.task_name, trial: r.trial_name, ...(x.type === "decision" ? { outcome } : {}) }); });
  if (!lines.length) continue;
  // Harbor names tasks "swe-rebench/<id>": keep only the id so the file lands directly in out/.
  writeFileSync(join(out, `${r.task_name.split("/").pop()}.jsonl`), lines.join("\n") + "\n");
  n += lines.length;
}
console.log(`wrote ${n} records to ${out}/`);
