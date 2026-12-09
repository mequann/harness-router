// Switch-cost model. Prices are USD per million tokens, as in Pi's model catalog (model.cost).
// shortcut: ignores long-context price tiers (cost.tiers, >272k/100k input); fine for SWE-rebench prefixes, upgrade if prefixes grow past them.

export interface Price { input: number; output: number; cacheRead: number; cacheWrite: number }
export interface PricedModel { key: string; cost: Price; cacheLifetimeS: number }

export interface CacheState {
  prefixTokens: number;      // tokens in the prefix the next call resends
  secondsSinceLastCall: number;
  coldReason?: string;       // "compaction" | "session_start" | "subtask" | undefined
}

export interface SwitchEstimate {
  warm: boolean;
  stayUsd: number;           // next call if we stay
  switchUsd: number;         // next call if we switch (rebuilds cache on the new model)
  premiumUsd: number;        // switchUsd - stayUsd
  savingPerLaterCallUsd: number; // stay-warm minus switched-warm, per following call
  paysBackAfterCalls: number | null; // null = never (switching is not cheaper per call)
}

const M = 1_000_000;

// Providers with automatic caching report cacheWrite 0: writing costs the normal input price.
export const writePrice = (p: Price) => (p.cacheWrite > 0 ? p.cacheWrite : p.input);

export function isWarm(cur: PricedModel, s: CacheState): boolean {
  return !s.coldReason && s.secondsSinceLastCall < cur.cacheLifetimeS;
}

export function estimateSwitch(cur: PricedModel, next: PricedModel, s: CacheState, expectedOutputTokens = 1500): SwitchEstimate {
  const warm = isWarm(cur, s);
  const out = (p: Price) => (expectedOutputTokens * p.output) / M;
  const stayUsd = (s.prefixTokens * (warm ? cur.cost.cacheRead : writePrice(cur.cost))) / M + out(cur.cost);
  const switchUsd = (s.prefixTokens * writePrice(next.cost)) / M + out(next.cost);
  const stayLater = (s.prefixTokens * cur.cost.cacheRead) / M + out(cur.cost);
  const switchLater = (s.prefixTokens * next.cost.cacheRead) / M + out(next.cost);
  const saving = stayLater - switchLater;
  const premium = switchUsd - stayUsd;
  const paysBackAfterCalls = premium <= 0 ? 0 : saving > 0 ? Math.ceil(premium / saving) : null;
  return { warm, stayUsd, switchUsd, premiumUsd: premium, savingPerLaterCallUsd: saving, paysBackAfterCalls };
}

// Cost of reported usage at a model's prices (used for receipts and the "pinned to A" counterfactual).
export function usageUsd(u: { input: number; output: number; cacheRead: number; cacheWrite: number }, p: Price): number {
  return (u.input * p.input + u.output * p.output + u.cacheRead * p.cacheRead + u.cacheWrite * writePrice(p)) / M;
}

// Spend of one assistant message for the cost ceiling: shadow price when the policy gives one
// (free models bill $0, which would make the ceiling unreachable), else the provider-billed cost.
export function messageUsd(m: { usage?: any }, shadow?: Price): number {
  const u = m.usage ?? {};
  if (!shadow) return u.cost?.total ?? 0;
  return usageUsd({ input: u.input ?? 0, output: u.output ?? 0, cacheRead: u.cacheRead ?? 0, cacheWrite: u.cacheWrite ?? 0 }, shadow);
}
