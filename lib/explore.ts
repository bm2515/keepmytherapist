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

const pick = (group: string, key: "languages" | "specialties" | "modalities", values: string[]) => values.map((value) => ({ group, label: value, test: has(key, value) }));
export type Tile = { id: string; emoji: string; name: string; tone: string; traits: Trait[] };
export const traitGroups: Tile[] = [
  { id: "language", emoji: "🗣️", name: "Language", tone: "sky", traits: pick("language", "languages", ["Mandarin","Spanish","Korean","Russian","Hindi","Arabic","French","Portuguese","ASL"]) },
  { id: "gender", emoji: "🧑", name: "Gender", tone: "rose", traits: ["Man","Woman","Nonbinary"].map((value) => ({ group: "gender", label: value, test: (provider: Provider) => provider.gender === value })) },
  { id: "parent", emoji: "👨‍👧", name: "Parent", tone: "rose", traits: [{ group: "parent", label: "Parent", test: isParent }] },
  { id: "immigrant", emoji: "🌍", name: "Immigrant", tone: "rose", traits: [{ group: "immigrant", label: "Immigrant", test: isImmigrant }] },
  { id: "focus", emoji: "🧠", name: "Helps with", tone: "violet", traits: pick("focus", "specialties", ["ADHD","Anxiety","Depression","Trauma","OCD","Grief","Postpartum","LGBTQ+ care","Eating disorders"]) },
  { id: "approach", emoji: "🛠️", name: "Approach", tone: "mint", traits: pick("approach", "modalities", ["CBT","EMDR","ERP","DBT","IFS","Psychodynamic"]) },
  { id: "inperson", emoji: "🏢", name: "In person", tone: "amber", traits: [{ group: "inperson", label: "In person", test: has("formats", "In person") }] },
  { id: "evenings", emoji: "🌙", name: "Evenings", tone: "amber", traits: [{ group: "evenings", label: "Evenings", test: has("availability", "Evenings") }] },
  { id: "weekends", emoji: "📅", name: "Weekends", tone: "amber", traits: [{ group: "weekends", label: "Weekends", test: has("availability", "Weekends") }] },
  { id: "age", emoji: "🧒", name: "Age group", tone: "amber", traits: [{ group: "age", label: "Sees teens", test: has("ages", "Teens") }, { group: "age", label: "Sees kids", test: has("ages", "Children") }] },
];
export const allTraits = traitGroups.flatMap((group) => group.traits);
export const findTrait = (label: string) => allTraits.find((trait) => trait.label === label);
export const tileOf = (label: string) => traitGroups.find((tile) => tile.traits.some((trait) => trait.label === label));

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
  const network = remaining.filter(inNetwork).length;
  return { place, nearby, remaining, steps, pins, network, outOfNetwork: remaining.length-network };
}
