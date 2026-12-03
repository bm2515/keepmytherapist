import { useSyncExternalStore } from "react";
import { insurers, type Funding, type Insurer, type Plan, type PlanType } from "./model";
import { demoBenefits } from "./cost";
import { stateRule } from "./law";

export type Coverage = { memberId: string; insurer: Insurer; type: PlanType; funding: Funding; state: string; group: string; deductible: number; coinsurance: number; planName?:string; pcpCopay?:number };

export const samplePatient = {name:"Bilal Munawar",firstName:"Bilal"};
export const aetnaSample = {memberId:"W2840 19376",group:"DEMO41025",planName:"Open Choice PPO",pcpCopay:25,note:"Aetna Open Choice PPO"};

const key = "kmt-coverage";
const prefixes: [RegExp, Insurer, PlanType, Funding][] = [
  [/^(W|AET)/, "aetna", "PPO", "fully-insured"], [/^(UHC|OPT)/, "uhc", "PPO", "self-funded"],
  [/^(U|CIG)/, "cigna", "PPO", "fully-insured"], [/^(X|EMP|BCB)/, "anthem", "EPO", "fully-insured"],
  [/^OXF/, "oxford", "HMO", "fully-insured"], [/^(EMB|GHI)/, "emblem", "EPO", "fully-insured"],
];
export const sampleCards = [
  aetnaSample,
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
  const benefits = demoBenefits(type);
  const sample = memberId === aetnaSample.memberId.replaceAll(" ","");
  return { memberId: `•••• ${memberId.slice(-4)}`, insurer, type, funding, state: "NY", group: sample ? aetnaSample.group : `GRP-${(hash * 37) % 90000 + 10000}`, deductible: benefits.outOfNetworkCovered ? 1000 : 0, coinsurance: benefits.outOfNetworkCoinsurance*100,
    ...(sample ? {planName:aetnaSample.planName,pcpCopay:aetnaSample.pcpCopay} : {}) };
}
export const planOf = (coverage: Coverage): Plan => ({ insurer: coverage.insurer, type: coverage.type, funding: coverage.funding, state: coverage.state });

export function eligibilityOf(coverage: Coverage) {
  const benefits = demoBenefits(coverage.type);
  return {
    benefits,
    deductible:benefits.outOfNetworkCovered ? 1000 : null,
    deductibleMet:benefits.outOfNetworkCovered ? 1000-benefits.outOfNetworkDeductible : null,
    outOfPocketMax:coverage.type==="PPO" ? 4500 : coverage.type==="EPO" ? 3500 : 3000,
    priorAuthorization:coverage.type==="HMO",
    telehealth:true,
    accessDays:coverage.funding==="fully-insured" ? stateRule(coverage.state)?.initialWait ?? null : null,
  };
}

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
