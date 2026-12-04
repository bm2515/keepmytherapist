import { distanceMiles } from "./match";
import { deterministicInterpreter, interpretTherapistBackground, kinds } from "./interpret";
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
export const filterSections: {title:string;traits:Trait[]}[] = [
  {title:"Language",traits:pick("language","languages",["Mandarin","Spanish","Korean","Russian","Hindi","Arabic","French","Portuguese","ASL","English"])},
  {title:"Who they are",traits:[
    ...["Man","Woman","Nonbinary"].map((label) => ({group:"gender",label,test:(provider:Provider) => provider.gender===label})),
    {group:"parent",label:"Parent",test:isParent},{group:"immigrant",label:"Immigrant",test:isImmigrant},
  ]},
  {title:"Helps with",traits:pick("focus","specialties",["ADHD","Anxiety","Depression","Trauma","OCD","Grief","Postpartum","LGBTQ+ care","Eating disorders"])},
  {title:"Approach",traits:pick("approach","modalities",["CBT","EMDR","ERP","DBT","IFS","Psychodynamic"])},
  {title:"When and how",traits:[
    {group:"format",label:"In person",test:has("formats","In person")},{group:"format",label:"Telehealth",test:has("formats","Telehealth")},
    {group:"availability",label:"Evenings",test:has("availability","Evenings")},{group:"availability",label:"Weekends",test:has("availability","Weekends")},
  ]},
  {title:"Age group",traits:[{group:"age",label:"Sees teens",test:has("ages","Teens")},{group:"age",label:"Sees kids",test:has("ages","Children")}]},
];
export const findTrait = (label:string) => filterSections.flatMap(({traits}) => traits).find((trait) => trait.label===label);
export const defaultPrice = {min:Math.min(...providers.map(({fee}) => fee)),max:Math.max(...providers.map(({fee}) => fee))};
export type Bounds = {south:number;west:number;north:number;east:number};
export type Price = {min:number;max:number};
export const leo = ["ADHD","In person","Man","Mandarin"];

export function parseExplorerSearch(text:string) {
  const {needs} = deterministicInterpreter.interpret(text);
  const labels = kinds.flatMap((kind) => needs[kind]).map((label) => label==="Teens" ? "Sees teens" : label==="Children" ? "Sees kids" : label);
  return {traits:[...labels,...interpretTherapistBackground(text)].filter((label) => findTrait(label)),
    location:locations.find(({name}) => name===needs.location)?.name ?? ""};
}
const sampleReviews = [
  "I felt listened to and never rushed.",
  "We talked through what I wanted out of therapy.",
  "It was easy to ask questions in the first session.",
  "I appreciated knowing what to expect before the first visit.",
];

export function profileDetails(provider:Provider) {
  const value = seed(provider.id);
  const approvals = value%8;
  const year = 2023+Math.floor(value/29)%3;
  const month = Math.floor(value/13)%12;
  return {
    rating:(45+value%6)/10,reviews:4+Math.floor(value/7)%74,approvals,
    review:sampleReviews[Math.floor(value/11)%sampleReviews.length],
    lastApproved:approvals ? new Intl.DateTimeFormat("en-US",{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(year,month))) : null,
    art:value%6,
  };
}

export function explore(center:string,radius:number,insurer:Insurer|"",picked:string[],price=defaultPrice,bounds?:Bounds|null) {
  const place = locations.find((item) => item.name === center) ?? locations[0];
  const nearby = providers.filter((provider) => bounds
    ? provider.lat>=bounds.south && provider.lat<=bounds.north && (bounds.west<=bounds.east ? provider.lng>=bounds.west && provider.lng<=bounds.east : provider.lng>=bounds.west || provider.lng<=bounds.east)
    : distanceMiles(place,provider)<=radius);
  const inNetwork = (provider: Provider) => insurer !== "" && provider.insurers.includes(insurer);
  let remaining = nearby;
  const steps = [{ label: bounds ? "Visible map area" : `Within ${radius} mi`, total: nearby.length, network: nearby.filter(inNetwork).length }];
  for (const label of picked) {
    const trait = findTrait(label);
    if (!trait) continue;
    remaining = remaining.filter(trait.test);
    steps.push({ label, total: remaining.length, network: remaining.filter(inNetwork).length });
  }
  const withinPrice = remaining.filter(({fee}) => fee>=price.min && fee<=price.max);
  if (price.min!==defaultPrice.min || price.max!==defaultPrice.max) steps.push({label:"Price range",total:withinPrice.length,network:withinPrice.filter(inNetwork).length});
  remaining = withinPrice;
  const ids = new Set(remaining.map((provider) => provider.id));
  const pins = nearby.map((provider) => ({ provider, state: !ids.has(provider.id) ? "off" as const : inNetwork(provider) ? "network" as const : "out" as const }));
  const network = remaining.filter(inNetwork).length;
  return { place, nearby, remaining, steps, pins, network, outOfNetwork: remaining.length-network };
}
