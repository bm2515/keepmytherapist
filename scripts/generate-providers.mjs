import { readFile, writeFile } from "node:fs/promises";

const locations = JSON.parse(await readFile(new URL("../data/locations.json", import.meta.url), "utf8"));
const insurers = ["aetna", "uhc", "cigna", "anthem", "oxford", "fidelis", "healthfirst", "emblem", "1199", "nyship"];
const specialties = ["Anxiety", "Depression", "Trauma", "OCD", "ADHD", "Grief", "Eating disorders", "Relationships", "LGBTQ+ care", "Postpartum", "Autism"];
const modalities = ["CBT", "ERP", "EMDR", "DBT", "ACT", "Psychodynamic", "Play therapy", "IFS"];
const first = ["Alex", "Amara", "Avery", "Camila", "Elena", "Eva", "Jordan", "Kai", "Lena", "Maya", "Micah", "Nadia", "Noor", "Rafa", "Sam", "Sofia", "Theo", "Zara"];
const last = ["Adler", "Chen", "Costa", "Das", "Flores", "Grant", "Leung", "Luna", "Miller", "Mora", "Nair", "Reed", "Rivera", "Roy", "Shah", "Soto", "Stone", "Wells", "Wu"];
const credentials = { "1041C0700X": "LCSW", "101YM0800X": "LMHC", "103TC0700X": "PsyD", "106H00000X": "LMFT" };
const codes = Object.keys(credentials);
const registry = "https://npiregistry.cms.hhs.gov/api/";

async function load(location) {
  const url = new URL(registry);
  url.search = new URLSearchParams({version:"2.1", postal_code:location.zip, state:"NY", enumeration_type:"NPI-1", taxonomy_description:"Social Worker", limit:"50"}).toString();
  try {
    const response = await fetch(url, {signal:AbortSignal.timeout(10000)});
    if (!response.ok) return [];
    const result = await response.json();
    return (result.results ?? []).flatMap((entry) => {
      const practice = entry.addresses.find((address) => address.address_purpose === "LOCATION" && address.postal_code.startsWith(location.zip));
      const taxonomy = entry.taxonomies.find((value) => codes.includes(value.code));
      return practice && taxonomy ? [{npi:entry.number, zip:location.zip, credential:credentials[taxonomy.code]}] : [];
    }).sort((a,b) => a.npi.localeCompare(b.npi)).slice(0,12);
  } catch {
    return [];
  }
}

let seed = 4102026;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = (options) => options[Math.floor(random() * options.length)];
const sample = (options, count) => {
  const pool = [...options];
  return Array.from({length:count}, () => pool.splice(Math.floor(random() * pool.length),1)[0]);
};
const output = [];
const seenNames = new Set();
const sources = process.argv.includes("--synthetic") ? locations.map(() => []) : await Promise.all(locations.map(load));
for (const [index, location] of locations.entries()) {
  const records = sources[index];
  for (let i = 0; i < 12; i++) {
    let name;
    do { name = `${pick(first)} ${pick(last)}`; } while (seenNames.has(name));
    seenNames.add(name);
    const area = (random() - .5) * .007;
    output.push({
      id: `sample-${output.length + 1}`, name, neighborhood:location.name, borough:location.borough, zip:location.zip,
      lat: +(location.lat + area).toFixed(5), lng: +(location.lng + (random() - .5) * .009).toFixed(5),
      credential: i % 3 === 0 && records[i] ? records[i].credential : pick(Object.values(credentials)),
      specialties: sample(specialties, 2), modalities: sample(modalities, 2),
      gender: pick(["Woman","Woman","Man","Nonbinary"]), languages: ["English", ...sample(["Spanish","Mandarin","Arabic","Korean","Hindi","Russian","French","Portuguese","ASL"], random() < .30 ? 1 : 0)],
      formats: pick([["In person","Telehealth"],["In person"],["Telehealth"],["Telehealth"]]),
      ages: pick([["Adults"],["Adults","Teens"],["Children","Teens"],["Adults","Older adults"]]),
      insurers: sample(insurers, Math.floor(random() * 4)), fee: 120 + Math.floor(random() * 18) * 10, openingDays: random() < .42 ? 2 + Math.floor(random() * 17) : null,
      availability: pick([["Weekdays"],["Weekdays","Evenings"],["Weekends"],["Evenings","Weekends"]]),
    });
  }
}
const addDemo = (id, props) => Object.assign(output.find((provider) => provider.id === id), props);
addDemo("sample-61", {name:"Lucía Marín", credential:"LCSW", specialties:["OCD","Anxiety"], modalities:["ERP","CBT"], gender:"Woman", languages:["Spanish","English"], formats:["In person","Telehealth"], ages:["Adults"], insurers:[], fee:220, openingDays:4, availability:["Evenings","Weekdays"]});
for (const provider of output) {
  if (provider.insurers.includes("aetna") && provider.specialties.includes("OCD") && provider.modalities.includes("ERP") && provider.languages.includes("Spanish") && provider.formats.includes("In person") && provider.availability.includes("Evenings") && provider.ages.includes("Adults")) {
    provider.openingDays = null;
  }
}
addDemo("sample-62", {specialties:["OCD"], modalities:["ERP"], gender:"Woman", languages:["Spanish","English"], formats:["In person"], ages:["Adults"], insurers:["aetna"], openingDays:null, availability:["Evenings"]});
addDemo("sample-63", {specialties:["OCD"], modalities:["ERP"], gender:"Woman", languages:["Spanish","English"], formats:["Telehealth"], ages:["Adults"], insurers:["aetna"], openingDays:4, availability:["Evenings"]});
addDemo("sample-121", {name:"Maya Ibarra", credential:"LMHC", specialties:["Anxiety","Depression"], modalities:["CBT"], gender:"Woman", languages:["English"], formats:["In person","Telehealth"], ages:["Adults"], insurers:["cigna"], fee:160, openingDays:3, availability:["Weekdays","Evenings"]});
const rows = output.map((provider) => `    ${JSON.stringify(provider)}`).join(",\n");
await writeFile(new URL("../data/providers.json", import.meta.url), `{\n  "registry": ${JSON.stringify({url:registry, recordsUsedForSeeding:sources.flat().length, identitiesPublished:false})},\n  "providers": [\n${rows}\n  ]\n}\n`);
console.log(`Generated ${output.length} fictional profiles across five boroughs with ${sources.flat().length} public registry rows as background seed.`);
