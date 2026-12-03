import { distanceMiles } from "./match";
import { locations, providers, type Insurer, type Provider } from "./model";

export type Trait = { group: string; label: string; test: (provider: Provider) => boolean };

function seed(id: string) {
  let value = 7;
  for (const char of id) value = (value * 31 + char.charCodeAt(0)) % 9973;
  return value;
}
export const isParent = (provider: Provider) => seed(provider.id) % 3 === 0;
export const isImmigrant = (provider: Provider) => seed(provider.id) % 5 === 0 || (provider.languages.length > 1 && seed(provider.id) % 2 === 0);

const has = (key: "languages" | "specialties" | "modalities" | "formats" | "availability" | "ages", value: string) =>
  (provider: Provider) => provider[key].includes(value);

export const traitGroups: { id: string; name: string; tone: string; traits: Trait[] }[] = [
  { id: "language", name: "Speaks", tone: "sky", traits: ["Mandarin","Spanish","Korean","Russian","Hindi","Arabic"].map((value) => ({ group: "language", label: value, test: has("languages", value) })) },
  { id: "person", name: "Who they are", tone: "rose", traits: [
    { group: "person", label: "Man", test: (provider) => provider.gender === "Man" },
    { group: "person", label: "Woman", test: (provider) => provider.gender === "Woman" },
    { group: "person", label: "Nonbinary", test: (provider) => provider.gender === "Nonbinary" },
    { group: "person", label: "Parent", test: isParent },
    { group: "person", label: "Immigrant", test: isImmigrant },
  ] },
  { id: "focus", name: "Helps with", tone: "violet", traits: ["ADHD","Anxiety","Trauma","OCD","Postpartum","LGBTQ+ care","Eating disorders"].map((value) => ({ group: "focus", label: value, test: has("specialties", value) })) },
  { id: "approach", name: "Approach", tone: "mint", traits: ["CBT","EMDR","ERP","DBT","IFS"].map((value) => ({ group: "approach", label: value, test: has("modalities", value) })) },
  { id: "logistics", name: "When and how", tone: "amber", traits: [
    { group: "logistics", label: "In person", test: has("formats", "In person") },
    { group: "logistics", label: "Evenings", test: has("availability", "Evenings") },
    { group: "logistics", label: "Weekends", test: has("availability", "Weekends") },
    { group: "logistics", label: "Sees teens", test: has("ages", "Teens") },
    { group: "logistics", label: "Sees kids", test: has("ages", "Children") },
  ] },
];
export const allTraits = traitGroups.flatMap((group) => group.traits);
export const findTrait = (label: string) => allTraits.find((trait) => trait.label === label);

export function explore(center: string, radius: number, insurer: Insurer | "", picked: string[]) {
  const place = locations.find((item) => item.name === center) ?? locations[0];
  const nearby = providers.filter((provider) => distanceMiles(place, provider) <= radius);
  const inNetwork = (provider: Provider) => insurer !== "" && provider.insurers.includes(insurer);
  let remaining = nearby;
  const steps = [{ label: `Within ${radius} mi`, total: nearby.length, network: nearby.filter(inNetwork).length }];
  for (const label of picked) {
    const trait = findTrait(label);
    if (!trait) continue;
    remaining = remaining.filter(trait.test);
    steps.push({ label, total: remaining.length, network: remaining.filter(inNetwork).length });
  }
  const ids = new Set(remaining.map((provider) => provider.id));
  const pins = nearby.map((provider) => ({ provider, state: !ids.has(provider.id) ? "off" as const : inNetwork(provider) ? "network" as const : "out" as const }));
  return { place, nearby, remaining, steps, pins, network: remaining.filter(inNetwork).length };
}
