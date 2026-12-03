import type { Kind, Needs } from "./model";

export type MedicalRecords = {
  diagnosis:string; summary:string; therapistId:string; therapistName:string;
  documented:string[]; familyContext:string;
};

export const sampleRecords:MedicalRecords = {
  diagnosis:"ADHD",
  summary:"Ongoing outpatient therapy. The clinician recommends continuing in-person sessions to preserve the current treatment routine.",
  therapistId:"sample-66",
  therapistName:"Avery Rivera, LMFT",
  documented:["ADHD","In person"],
  familyContext:"Leo prefers a Mandarin-speaking therapist for family conversations. The note does not say Mandarin is required for treatment.",
};

export function evidenceLabel(records:MedicalRecords|null|undefined,label:string) {
  return records?.documented.includes(label) ? "Backed by your records" : "Your preference";
}

export function evidenceNeeds(needs:Needs,records:MedicalRecords|null):Needs {
  if (!records) return needs;
  const keys:Kind[] = ["specialties","modalities","languages","formats","availability","ages","gender"];
  const documented = {...needs,continuity:true};
  for (const key of keys) documented[key]=needs[key].filter((label) => records.documented.includes(label));
  documented.specialties=[...new Set([records.diagnosis,...documented.specialties])];
  if (records.documented.includes("In person")) documented.formats=["In person"];
  return documented;
}
