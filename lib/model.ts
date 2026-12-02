import places from "../data/locations.json";
import index from "../data/providers.json";

export const insurers = {
  aetna: "Aetna", uhc: "UnitedHealthcare / Optum", cigna: "Cigna / Evernorth",
  anthem: "Empire BCBS / Anthem", oxford: "Oxford", fidelis: "Fidelis", healthfirst: "Healthfirst",
  emblem: "EmblemHealth", "1199": "1199SEIU", nyship: "NYSHIP Empire Plan",
} as const;
export type Insurer = keyof typeof insurers;
export type PlanType = "PPO" | "EPO" | "HMO";
export type Funding = "fully-insured" | "self-funded" | "unknown";
export type Plan = { insurer: Insurer | ""; type: PlanType | ""; funding: Funding; state: string };
export type Kind = "specialties" | "modalities" | "languages" | "formats" | "availability" | "ages" | "gender";
export type Needs = Record<Kind, string[]> & { location: string; continuity: boolean };
export type Provider = typeof index.providers[number];
export const providers = index.providers;
export const locations = places;
export const boroughs = [...new Set(locations.map((location) => location.borough))];
export const emptyPlan: Plan = { insurer: "", type: "", funding: "unknown", state: "NY" };
export const presets = [
  { name: "Find OCD care", description: "I’m an adult in Park Slope looking for a woman therapist who speaks Spanish and treats OCD with ERP. I need in-person sessions in the evenings. I have a fully insured Aetna PPO." },
  { name: "Find anxiety support", description: "I’m an adult looking for in-person CBT for anxiety in Astoria. A woman therapist would be a good fit. I have a fully insured Cigna PPO." },
];
