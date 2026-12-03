import { useSyncExternalStore } from "react";
import { insurers, type Funding, type Insurer, type Plan, type PlanType } from "./model";

export type Coverage = { memberId: string; insurer: Insurer; type: PlanType; funding: Funding; state: string; group: string; deductible: number; coinsurance: number };

const key = "kmt-coverage";
const prefixes: [RegExp, Insurer, PlanType, Funding][] = [
  [/^(W|AET)/, "aetna", "PPO", "fully-insured"], [/^(U|CIG)/, "cigna", "PPO", "fully-insured"],
  [/^(X|EMP|BCB)/, "anthem", "EPO", "fully-insured"], [/^(UHC|OPT)/, "uhc", "PPO", "self-funded"],
  [/^OXF/, "oxford", "HMO", "fully-insured"], [/^(EMB|GHI)/, "emblem", "EPO", "fully-insured"],
];
export const sampleCards = [
  { memberId: "W284019376", note: "Aetna PPO" },
  { memberId: "U77310482", note: "Cigna PPO" },
  { memberId: "XEMP551209", note: "Empire EPO" },
];

export function lookupMember(raw: string): Coverage | null {
  const memberId = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (memberId.length < 6) return null;
  const hash = [...memberId].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
  const match = prefixes.find(([pattern]) => pattern.test(memberId));
  const keys = Object.keys(insurers) as Insurer[];
  const [, insurer, type, funding] = match ?? [null, keys[hash % keys.length], (["PPO","EPO","HMO"] as const)[hash % 3], "fully-insured" as Funding];
  return { memberId, insurer, type, funding, state: "NY", group: `GRP-${(hash * 37) % 90000 + 10000}`, deductible: [500, 1000, 1500, 2500][hash % 4], coinsurance: [20, 30, 40][hash % 3] };
}
export const planOf = (coverage: Coverage): Plan => ({ insurer: coverage.insurer, type: coverage.type, funding: coverage.funding, state: coverage.state });

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: Coverage | null } = { raw: null, value: null };
function read() {
  const raw = typeof window === "undefined" ? null : window.localStorage.getItem(key);
  if (raw !== cache.raw) { try { cache = { raw, value: raw ? JSON.parse(raw) as Coverage : null }; } catch { cache = { raw, value: null }; } }
  return cache.value;
}
export function saveCoverage(value: Coverage | null) {
  if (value) window.localStorage.setItem(key, JSON.stringify(value)); else window.localStorage.removeItem(key);
  listeners.forEach((listener) => listener());
}
export function useCoverage() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, read, () => null);
}
