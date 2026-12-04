import { boroughs, locations, type Insurer, type Kind, type Needs, type Plan } from "./model";

type Dictionary = Record<string, string>;
const dictionary: Record<Kind, Dictionary> = {
  specialties: {
    Anxiety: "anxiety|panic(?: attacks?)?", Depression: "depression|depressed", Trauma: "trauma|ptsd|c-?ptsd",
    OCD: "ocd|obsessive compulsive", ADHD: "adhd|attention deficit", Grief: "grief|bereavement",
    "Eating disorders": "eating disorders?|anorexia|bulimia", Relationships: "relationships?|couples|marriage",
    "LGBTQ+ care": "lgbtq(?:ia)?|queer|gender affirming", Postpartum: "postpartum|perinatal", Autism: "autism|autistic",
  },
  modalities: {
    CBT:"cbt|cognitive behavio[u]?ral therapy", ERP:"erp|exposure(?: and)? response prevention", EMDR:"emdr|eye movement desensitization",
    DBT:"dbt|dialectical behavio[u]?r therapy|dialectical behavio[u]?ral therapy", ACT:"act therapy|acceptance and commitment therapy",
    Psychodynamic:"psychodynamic", "Play therapy":"play therapy", IFS:"ifs|internal family systems",
  },
  languages: {
    English:"english", Spanish:"spanish|espanol", Mandarin:"mandarin|chinese", Arabic:"arabic", Korean:"korean",
    Hindi:"hindi", Russian:"russian", French:"french", Portuguese:"portuguese", ASL:"asl|american sign language",
  },
  formats: {"In person":"in person|face to face|in office|onsite", Telehealth:"telehealth|teletherapy|virtual|online|remote|video"},
  availability: {Evenings:"evenings?|after work|after [5-9](?: pm)?|at night", Weekends:"weekends?|saturdays?|sundays?", Weekdays:"weekdays?|business hours"},
  ages: {Adults:"adults?", Teens:"teens?|teenagers?|adolescents?|high school", Children:"child(?:ren)?|kid(?:s)?|pediatric|elementary", "Older adults":"older adults?|senior(?:s)?|geriatric"},
  gender: {Woman:"woman|female|women", Man:"male|man|men", Nonbinary:"non ?binary|genderqueer"},
};
const insurerTerms: Record<Insurer,string> = {
  aetna:"aetna", uhc:"united\u005cs*healthcare|united health|uhc|optum", cigna:"cigna|evernorth",
  anthem:"anthem|empire bcbs|blue cross(?: blue shield)?|bcbs", oxford:"oxford",
  fidelis:"fidelis", healthfirst:"health ?first", emblem:"emblem ?health|emblem", "1199":"1199 ?seiu|1199", nyship:"nyship|empire plan",
};
export const labels: Record<Kind,string> = {specialties:"Focus", modalities:"Approach", languages:"Language", formats:"Format", availability:"Schedule", ages:"Age group", gender:"Therapist gender"};
export const options = Object.fromEntries(Object.entries(dictionary).map(([kind, terms]) => [kind, Object.keys(terms)])) as Record<Kind, string[]>;
export const kinds = Object.keys(options) as Kind[];
export function mergePreferences(prior:Needs,parsed:Needs):Needs {
  const next = {...prior,location:parsed.location || prior.location,continuity:prior.continuity || parsed.continuity};
  for (const kind of kinds) next[kind] = [...new Set([...prior[kind],...parsed[kind]])];
  return next;
}
const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[-‐–]/g," ").replace(/[’']/g,"").replace(/\s+/g," ").trim();
const matches = (text: string, term: string) => [...text.matchAll(new RegExp(`\\b(?:${term})\\b`, "g"))].some((match) => {
  const clause = text.slice(0, match.index).split(/[,.!?;]|\b(?:but|and)\b/).at(-1) ?? "";
  return !/\b(?:no|not|never|without|dont want|cant do|cannot do)\b[^.!?]*$/.test(clause);
});
export function interpretTherapistBackground(description:string) {
  const text = normalize(description);
  return [
    ...(matches(text,"parent|mom|dad|mother|father") ? ["Parent"] : []),
    ...(matches(text,"immigrant|immigrated|immigration background") ? ["Immigrant"] : []),
  ];
}
export type Interpretation = { needs: Needs; plan: Partial<Plan> };
export interface Interpreter { interpret(text: string): Interpretation }

export const deterministicInterpreter: Interpreter = {
  interpret(description) {
    const text = normalize(description);
    const attributes = Object.fromEntries(kinds.map((kind) => [kind, Object.entries(dictionary[kind]).filter(([, term]) => matches(text,term)).map(([value]) => value)])) as Record<Kind,string[]>;
    if (attributes.ages.includes("Older adults")) attributes.ages = attributes.ages.filter((age) => age !== "Adults");
    const zip = text.match(/\b\d{5}\b/)?.[0];
    const location = locations.find((place) => place.zip === zip || text.includes(normalize(place.name)))?.name ??
      boroughs.find((borough) => text.includes(normalize(borough))) ?? zip ?? "";
    const plan: Partial<Plan> = {};
    const insurer = (Object.keys(insurerTerms) as Insurer[]).find((key) => matches(text, insurerTerms[key]));
    if (insurer) plan.insurer = insurer;
    const planType = (["PPO","EPO","HMO"] as const).find((type) => matches(text,type.toLowerCase()));
    if (planType) plan.type = planType;
    if (matches(text, "self funded|self insured|erisa")) plan.funding = "self-funded";
    else if (matches(text, "fully insured")) plan.funding = "fully-insured";
    return { needs: {...attributes, location, continuity: matches(text, "(?:keep|stay with|continue (?:with|seeing)) my (?:current )?therapist|already (?:seeing|in treatment)")}, plan };
  },
};

export const llmInterpreterStub: Interpreter = {
  interpret() { throw new Error("No LLM interpreter is configured."); },
};

export function interpret(text: string): Interpretation {
  const provider = process.env.NEXT_PUBLIC_INTERPRET_PROVIDER === "llm" ? llmInterpreterStub : deterministicInterpreter;
  try { return provider.interpret(text); }
  catch { return deterministicInterpreter.interpret(text); }
}
