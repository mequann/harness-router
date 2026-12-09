// Copperline router: a Pi extension. Registers the virtual model `router/auto`, the /route command,
// a `delegate` tool for sub-tasks, decision traces and an end-of-task receipt.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Type } from "typebox";
import { canSwitchTo } from "./compat.ts";
import { estimateSwitch, messageUsd, usageUsd, type PricedModel } from "./cost.ts";
import { jevEngine } from "./engines/jev.ts";
import { rulesEngine } from "./engines/rules.ts";
import type { Engine, EngineAdvice, Tier } from "./engines/types.ts";
import { decide, floorFor, loadPolicy, type Policy } from "./policy.ts";
import { readSignals } from "./signals.ts";
import { traceDir, writeRecord, type DecisionRecord } from "./trace.ts";

const ENGINES: Record<string, Engine> = { rules: rulesEngine, jev: jevEngine };
const HERE = dirname(fileURLToPath(import.meta.url));
const POLICY_PATH = process.env.ROUTER_POLICY || join(HERE, "..", "policy.json");

interface RouteState { tier: Tier; switches: number; turnsSinceSwitch: number; advice?: EngineAdvice }

function lastUserText(messages: readonly any[]): string {
  const c = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
  return typeof c === "string" ? c : c.flatMap((b: any) => (b.type === "text" ? [b.text] : [])).join("\n");
}

export default function (pi: any) {
  let policy: Policy = loadPolicy(POLICY_PATH);
  const engine = () => ENGINES[process.env.ROUTER_ENGINE || policy.engine] ?? rulesEngine;

  // Per-process session state (Harbor runs one task per process).
  let session = "unknown", dir = "", cwd = process.cwd();
  let lastCallEnd: number | null = null, callStart = 0;
  let coldReason: string | null = "session_start";
  let lastLatency: number | null = null;
  let pending: DecisionRecord | null = null;
  const recent: DecisionRecord[] = [];
  let lastRouted: any = null;

  const find = (ctx: any, key: string) => {
    const i = key.indexOf("/");
    const m = ctx.modelRegistry.find(key.slice(0, i), key.slice(i + 1));
    if (!m) throw new Error(`router: model ${key} is not in Pi's catalog`);
    return m;
  };
  // A tier's optional "price" (shadow price) replaces the catalog price in estimates; used for free models, which report $0.
  const shadow = (key: string) => Object.values(policy.tiers).find((t) => t.model === key && t.price)?.price;
  const priced = (m: any): PricedModel => {
    const key = `${m.provider}/${m.id}`;
    return { key, cost: shadow(key) ?? m.cost, cacheLifetimeS: m.promptCache?.short ?? 300 };
  };
  const tierModel = (ctx: any, t: Tier) => find(ctx, policy.tiers[String(t)].model);
  const costSoFar = (ctx: any) => branchAssistants(ctx).reduce((s, m) => s + messageUsd(m, shadow(`${m.provider}/${m.model}`)), 0);
  const branchAssistants = (ctx: any): any[] =>
    (ctx.sessionManager.getBranch?.() ?? []).flatMap((e: any) => (e.type === "message" && e.message?.role === "assistant" ? [e.message] : []));

  pi.on("session_start", (_e: any, ctx: any) => {
    session = ctx.sessionManager.getSessionId?.() ?? randomUUID();
    cwd = ctx.cwd; dir = traceDir(cwd);
    writeRecord(dir, session, { type: "loaded", ts: new Date().toISOString(), plugin: "copperline-router", policy_version: policy.version, engine: engine().name, pi_model: ctx.model ? `${ctx.model.provider}/${ctx.model.id}` : null });
  });
  // Compaction rewrites the prefix: whatever was cached is gone.
  pi.on("session_compact", () => { coldReason = "compaction"; });

  pi.registerVirtualModel({
    provider: "router",
    id: "auto",
    name: "Copperline router",
    thinkingLevels: ["medium"],
    async route(req: any, ctx: any) {
      if (req.reason === "direct") {
        // Compaction summaries and helper calls: stay on whatever answered last.
        const m = lastRouted ?? tierModel(ctx, policy.start_tier);
        return { model: m, thinkingLevel: "medium" };
      }
      if (!policy.enabled) return { model: find(ctx, policy.pinned_model), thinkingLevel: "medium" };
      const saved: RouteState = req.state ?? { tier: policy.start_tier, switches: 0, turnsSinceSwitch: 99 };
      // Each user prompt is a new task: max_switches_per_task counts per prompt, not per session.
      const state: RouteState = req.reason === "user" ? { ...saved, switches: 0 } : saved;
      const prevModel = req.previous?.model ?? null;
      const curTier = state.tier;
      const signals = readSignals(req.messages);
      const taskText = lastUserText(req.messages);
      const prefixTokens = ctx.getContextUsage?.()?.tokens ?? 0;
      const since = lastCallEnd == null ? null : (Date.now() - lastCallEnd) / 1000;
      const cacheState = { prefixTokens, secondsSinceLastCall: since ?? Infinity, coldReason: coldReason ?? undefined };

      let advice = state.advice;
      const engineInput = { taskText: taskText.slice(0, 2000), signals, currentTier: curTier, prefixTokens };
      if (req.reason === "user" || !advice) {
        try { advice = await engine().advise({ ...engineInput, taskText }, { ...ctx, signal: req.signal }); }
        catch (err) { advice = { engine: `${engine().name}(error)`, tier: curTier, effort: "medium", confidence: 0, reason: String(err) }; }
      }

      let d;
      if (req.reason === "retry") {
        d = { tier: curTier, effort: policy.tiers[String(curTier)].effort, rule: "retry.stay", floor: floorFor(policy, taskText, signals.touchedPaths).floor, estimate: null };
      } else {
        const cur = prevModel ? priced(prevModel) : priced(tierModel(ctx, curTier));
        d = decide({
          policy, advice: advice!, currentTier: curTier, taskText, signals,
          costSoFarUsd: costSoFar(ctx), switchesSoFar: state.switches, turnsSinceSwitch: state.turnsSinceSwitch,
          lastLatencyMs: lastLatency,
          estimateTo: (t) => estimateSwitch(cur, priced(tierModel(ctx, t)), cacheState),
        });
      }
      // A switch onto Gemini 3+ mid-turn fails if another model made tool calls this turn:
      // go one tier higher for a quality move if that model can take the call, otherwise stay.
      if (req.reason !== "user" && d.tier !== curTier && !canSwitchTo(tierModel(ctx, d.tier), req.messages)) {
        const up = (d.tier + 1) as Tier;
        d = d.tier > curTier && up <= 3 && canSwitchTo(tierModel(ctx, up), req.messages)
          ? { ...d, tier: up, effort: policy.tiers[String(up)].effort, rule: `${d.rule}+skip_tier_${d.tier}:gemini_signature` }
          : { ...d, tier: curTier, effort: policy.tiers[String(curTier)].effort, rule: `no_switch.gemini_signature(wanted ${d.tier} via ${d.rule})` };
      }
      const model = tierModel(ctx, d.tier);
      const switched = !!prevModel && `${prevModel.provider}/${prevModel.id}` !== `${model.provider}/${model.id}`;
      lastRouted = model;
      pending = {
        type: "decision", id: randomUUID(), ts: new Date().toISOString(), session, level: "call", reason: req.reason,
        policy_version: policy.version, engine_input: { ...engineInput, signals }, engine_output: advice, rule: d.rule,
        from: prevModel ? `${prevModel.provider}/${prevModel.id}` : null, to: `${model.provider}/${model.id}`, effort: d.effort,
        switched, estimate: d.estimate,
        cache: { prefix_tokens: prefixTokens, seconds_since_last_call: since, cold_reason: coldReason }, outcome: null,
      };
      callStart = Date.now();
      coldReason = null; // this call writes the cache on whichever model it goes to
      const next: RouteState = switched || d.tier !== curTier
        ? { tier: d.tier, switches: state.switches + (switched ? 1 : 0), turnsSinceSwitch: 0, advice }
        : { ...state, turnsSinceSwitch: state.turnsSinceSwitch + 1, advice };
      return { model, thinkingLevel: d.effort, state: next };
    },
  });

  // Attach the provider-reported usage to the decision that routed the call, then write it.
  pi.on("message_end", (e: any) => {
    const m = e.message;
    if (m?.role !== "assistant" || !pending) return;
    lastCallEnd = Date.now(); lastLatency = lastCallEnd - callStart;
    const u = m.usage ?? {};
    const key = `${m.provider}/${m.model}`;
    pending.usage = { input: u.input ?? 0, output: u.output ?? 0, cacheRead: u.cacheRead ?? 0, cacheWrite: u.cacheWrite ?? 0, cost_usd: u.cost?.total ?? 0, latency_ms: lastLatency, model: key };
    const sp = shadow(key);
    if (sp) (pending.usage as any).shadow_cost_usd = usageUsd({ input: u.input ?? 0, output: u.output ?? 0, cacheRead: u.cacheRead ?? 0, cacheWrite: u.cacheWrite ?? 0 }, sp);
    writeRecord(dir, session, pending);
    recent.push(pending); if (recent.length > 50) recent.shift();
    pending = null;
  });

  function receipt(ctx: any) {
    const msgs = branchAssistants(ctx);
    const mix: Record<string, number> = {};
    const tot = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
    let shadowTotal = 0, anyShadow = false;
    for (const m of msgs) {
      const k = `${m.provider}/${m.model}`; mix[k] = (mix[k] ?? 0) + 1;
      const u = m.usage ?? {};
      tot.input += u.input ?? 0; tot.output += u.output ?? 0; tot.cacheRead += u.cacheRead ?? 0; tot.cacheWrite += u.cacheWrite ?? 0; tot.cost += u.cost?.total ?? 0;
      const sp = shadow(k);
      if (sp) { anyShadow = true; shadowTotal += usageUsd({ input: u.input ?? 0, output: u.output ?? 0, cacheRead: u.cacheRead ?? 0, cacheWrite: u.cacheWrite ?? 0 }, sp); }
    }
    const prompt = tot.input + tot.cacheRead + tot.cacheWrite;
    let pinnedA: number | null = null;
    try { pinnedA = usageUsd(tot, priced(find(ctx, policy.tiers["3"].model)).cost); } catch {}
    return {
      type: "receipt", ts: new Date().toISOString(), session, calls: msgs.length, model_mix: mix,
      cost_usd: +tot.cost.toFixed(4), tokens: tot,
      ...(anyShadow ? { shadow_cost_usd: +shadowTotal.toFixed(4), shadow_note: "SHADOW PRICES from policy.json, not billed: free models report $0." } : {}),
      cache_hit_rate: prompt ? +(tot.cacheRead / prompt).toFixed(3) : 0,
      switches: recent.filter((r) => r.switched).length,
      estimated_cost_if_pinned_to_A_usd: pinnedA == null ? null : +pinnedA.toFixed(4),
      estimate_note: "ESTIMATE: same token counts priced at configuration A's model; real A runs would cache differently.",
    };
  }

  pi.on("agent_settled", (_e: any, ctx: any) => {
    if (!dir) return;
    const r = receipt(ctx);
    writeRecord(dir, session, r);
    writeFileSync(join(dir, `${session}.receipt.json`), JSON.stringify(r, null, 2));
    ctx.ui?.notify?.(`router receipt: $${r.cost_usd} over ${r.calls} calls, cache hit ${(r.cache_hit_rate * 100).toFixed(0)}%, mix ${JSON.stringify(r.model_mix)}; pinned-to-A estimate $${r.estimated_cost_if_pinned_to_A_usd}`, "info");
  });

  const explain = (r: DecisionRecord) => {
    const est: any = r.estimate;
    const money = est ? ` Staying would cost ~$${est.stayUsd.toFixed(4)} next call, switching ~$${est.switchUsd.toFixed(4)} (cache ${est.warm ? "warm" : "cold"}).` : "";
    const moved = r.switched ? `switched ${r.from} → ${r.to}` : `kept ${r.to}`;
    return `${r.ts.slice(11, 19)} ${moved} at ${r.effort} effort, because rule "${r.rule}" fired (engine ${(r.engine_output as any)?.engine}: ${(r.engine_output as any)?.reason}).${money}`;
  };

  pi.registerCommand("route", {
    description: "Explain recent routing decisions; /route off | on | receipt | policy",
    handler: async (args: string, ctx: any) => {
      const a = (args || "").trim();
      if (a === "off") {
        policy = { ...policy, enabled: false };
        const ok = await pi.setModel(find(ctx, policy.pinned_model));
        writeRecord(dir, session, { type: "routing_off", ts: new Date().toISOString(), pinned: policy.pinned_model, ok });
        return ctx.ui.notify(ok ? `Routing off. Pi is pinned to ${policy.pinned_model}.` : `Could not pin ${policy.pinned_model}: no credentials.`, ok ? "info" : "error");
      }
      if (a === "on") {
        policy = loadPolicy(POLICY_PATH);
        const ok = await pi.setModel(ctx.modelRegistry.find("router", "auto"));
        return ctx.ui.notify(ok ? "Routing on (router/auto)." : "Could not select router/auto.", "info");
      }
      if (a === "receipt") return ctx.ui.notify(JSON.stringify(receipt(ctx), null, 2), "info");
      if (a === "policy") return ctx.ui.notify(`policy ${policy.version} from ${POLICY_PATH}, engine ${engine().name}`, "info");
      const last = recent.slice(-5);
      ctx.ui.notify(last.length ? last.map(explain).join("\n") : "No routing decisions yet in this session.", "info");
    },
  });

  // Level 2: a sub-task in a fresh context. The child gets only the written spec, never the history.
  pi.registerTool({
    name: "delegate",
    label: "Delegate sub-task",
    description: "Hand a self-contained sub-task to a fresh agent with a written spec (goal, relevant files, constraints, how to verify). It does not see this conversation.",
    parameters: Type.Object({ spec: Type.String({ description: "Complete spec: goal, files and what you know about them, constraints, how to check the result" }) }),
    async execute(_id: string, params: { spec: string }, signal: AbortSignal, _onUpdate: unknown, ctx: any) {
      const spec = params.spec.slice(0, policy.subtask.max_spec_chars);
      const { floor, why } = floorFor(policy, spec, []);
      const tier = Math.max(policy.subtask.default_tier, floor) as Tier;
      const model = tierModel(ctx, tier);
      const key = `${model.provider}/${model.id}`;
      const t0 = Date.now();
      const out = await runChild(key, policy.tiers[String(tier)].effort, spec, ctx.cwd, signal);
      const u = out.usage;
      pi.appendUsage?.({ kind: "subagent", provider: model.provider, model: model.id, note: "router delegate",
        usage: { input: u.input, output: u.output, cacheRead: u.cacheRead, cacheWrite: u.cacheWrite, totalTokens: u.input + u.output + u.cacheRead + u.cacheWrite,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: u.cost } } });
      const rec: DecisionRecord = {
        type: "decision", id: randomUUID(), ts: new Date().toISOString(), session, level: "subtask", reason: "subtask",
        policy_version: policy.version, engine_input: { spec_chars: spec.length }, engine_output: { engine: "policy.subtask" , reason: "sub-task default tier" },
        rule: floor > policy.subtask.default_tier ? `subtask.default+floor:${why}` : "subtask.default",
        from: null, to: key, effort: policy.tiers[String(tier)].effort, switched: false,
        estimate: { warm: false, note: "fresh context: no cache to lose", specTokensApprox: Math.ceil(spec.length / 4), firstCallUsd: (Math.ceil(spec.length / 4) * model.cost.input) / 1e6 },
        cache: { prefix_tokens: Math.ceil(spec.length / 4), seconds_since_last_call: null, cold_reason: "subtask" },
        usage: { input: u.input, output: u.output, cacheRead: u.cacheRead, cacheWrite: u.cacheWrite, cost_usd: u.cost, latency_ms: Date.now() - t0, model: key },
        outcome: null,
      };
      writeRecord(dir, session, rec); recent.push(rec);
      return { content: [{ type: "text", text: out.text || `(sub-task produced no text; exit ${out.code})` }], details: { model: key, cost: u.cost } };
    },
  });
}

function runChild(model: string, effort: string, spec: string, cwd: string, signal?: AbortSignal) {
  return new Promise<{ text: string; code: number; usage: { input: number; output: number; cacheRead: number; cacheWrite: number; cost: number } }>((resolve) => {
    // The child loads no extensions, so it cannot recurse into the router.
    const child = spawn("pi", ["--mode", "json", "-p", "--no-session", "--no-extensions", "--model", model, "--thinking", effort, spec], { cwd, signal, shell: process.platform === "win32" });
    const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
    let text = "", buf = "";
    child.stdout.on("data", (d) => {
      buf += d; const lines = buf.split("\n"); buf = lines.pop() ?? "";
      for (const line of lines) {
        let ev: any; try { ev = JSON.parse(line); } catch { continue; }
        if (ev.type !== "message_end" || ev.message?.role !== "assistant") continue;
        const u = ev.message.usage ?? {};
        usage.input += u.input ?? 0; usage.output += u.output ?? 0; usage.cacheRead += u.cacheRead ?? 0; usage.cacheWrite += u.cacheWrite ?? 0; usage.cost += u.cost?.total ?? 0;
        text = (ev.message.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n") || text;
      }
    });
    child.on("close", (code) => resolve({ text, code: code ?? -1, usage }));
    child.on("error", () => resolve({ text: "", code: -1, usage }));
  });
}
