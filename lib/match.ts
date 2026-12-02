import { kinds, labels } from "./interpret";
import { locations, type Kind, type Needs, type Plan, type Provider } from "./model";
import { stateRule } from "./law";

const weights: Record<Kind,number> = {specialties:22,modalities:20,languages:18,formats:15,availability:10,ages:10,gender:5};
export function distanceMiles(a:{lat:number;lng:number}, b:{lat:number;lng:number}) {
  const rad = Math.PI/180;
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  return 3959*2*Math.asin(Math.sqrt(Math.min(h,1)));
}
export function rankProviders(index: Provider[], needs: Needs, plan: Plan) {
  const center = locations.find((place) => place.name === needs.location);
  return index.map((provider) => {
    const reasons: string[] = [];
    const missing: string[] = [];
    let total = 0, earned = 0;
    for (const kind of kinds) {
      if (!needs[kind].length) continue;
      const available = kind === "gender" ? [provider.gender] : provider[kind];
      const hits = needs[kind].filter((value) => available.includes(value));
      const alternatives = kind === "formats" || kind === "availability" || kind === "gender" || kind === "ages";
      total += weights[kind];
      earned += weights[kind] * (alternatives ? Number(hits.length > 0) : hits.length / needs[kind].length);
      if (hits.length) reasons.push(hits.join(" / "));
      if (alternatives ? !hits.length : hits.length !== needs[kind].length) missing.push(labels[kind]);
    }
    if (needs.location) {
      const local = [provider.neighborhood, provider.borough, provider.zip].includes(needs.location);
      total += 12;
      if (local) { earned += 12; reasons.push("In your area"); }
    }
    const distance = center ? distanceMiles(center,provider) : null;
    const inNetwork = plan.insurer !== "" && provider.insurers.includes(plan.insurer);
    return { provider, fit: total ? Math.round(earned/total*100) : null, reasons, missing, distance, inNetwork };
  }).sort((a,b) => (b.fit ?? 0)-(a.fit ?? 0) || Number(b.provider.openingDays !== null)-Number(a.provider.openingDays !== null) ||
    Number(b.inNetwork)-Number(a.inNetwork) || (a.distance ?? Infinity)-(b.distance ?? Infinity) || (a.provider.openingDays ?? Infinity)-(b.provider.openingDays ?? Infinity));
}
export type Match = ReturnType<typeof rankProviders>[number];

export function networkGap(ranked: Match[], needs: Needs, plan: Plan) {
  const wait = plan.funding === "fully-insured" ? stateRule(plan.state)?.initialWait : null;
  const listed = ranked.filter((item) => item.inNetwork);
  const clinical = listed.filter(({provider}) => needs.specialties.every((value) => provider.specialties.includes(value)) &&
    needs.modalities.every((value) => provider.modalities.includes(value)) &&
    (!needs.ages.length || needs.ages.some((value) => provider.ages.includes(value))) &&
    needs.languages.every((value) => provider.languages.includes(value)));
  const timely = clinical.filter(({provider}) => provider.openingDays !== null && (!wait || provider.openingDays <= wait));
  const usable = timely.filter(({provider}) => !needs.formats.length || needs.formats.some((value) => provider.formats.includes(value)));
  const remaining = usable.filter(({provider}) => !needs.availability.length || needs.availability.some((value) => provider.availability.includes(value)));
  const preferences = remaining.filter(({provider}) => !needs.gender.length || needs.gender.includes(provider.gender));
  return {listed, clinical, timely, usable, remaining, preferences, wait};
}
export type Gap = ReturnType<typeof networkGap>;
