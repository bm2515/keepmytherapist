import { addBusinessDays } from "./business-days";
import { distanceMiles } from "./match";
import { locations, providers, type Plan, type Provider } from "./model";

export type Contact = Pick<Provider,"id"|"name"|"credential"|"neighborhood">;
type Attempt = {id:string;day:number;date:string;time:string;method:"Email"|"Call";outcome:string;transcript?:string};
export type OutreachRun = {contacts:Contact[];start:string;end:string;attempts:Attempt[]};
export const outreachDays = 10;

export function outreachContacts(insurer:Plan["insurer"],location:string,preferred:Provider[]=[],exclude:string[]=[],traits:string[]=[]):Contact[] {
  if (!insurer) return [];
  const center = locations.find(({name}) => name===location) ?? locations[0];
  const priority = new Set(preferred.map(({id}) => id));
  return providers.filter((provider) => provider.insurers.includes(insurer) && !exclude.includes(provider.id))
    .sort((a,b) => Number(priority.has(b.id))-Number(priority.has(a.id)) ||
      traits.filter((value) => b.specialties.includes(value) || b.formats.includes(value)).length-traits.filter((value) => a.specialties.includes(value) || a.formats.includes(value)).length ||
      distanceMiles(center,a)-distanceMiles(center,b)).slice(0,5)
    .map(({id,name,credential,neighborhood}) => ({id,name,credential,neighborhood}));
}

export function runOutreach(contacts:Contact[],start:string,mandarin=false):OutreachRun {
  const attempts = contacts.flatMap(({id},index):Attempt[] => {
    const day = index+1;
    const outcome = [
      "No reply after follow-up","Waitlist only","Not accepting new patients",
      mandarin ? "No Mandarin-speaking clinician available" : "No suitable visit format available",
      "Earliest opening was beyond 10 business days",
    ][index%5];
    return [
      {id,day,date:addBusinessDays(start,day),time:"09:00",method:"Email",outcome:"Asked about availability and care criteria"},
      {id,day:day+5,date:addBusinessDays(start,day+5),time:"13:30",method:"Call",outcome,
        transcript:index%5===0 ? "Agent: I’m calling to follow up on an appointment inquiry. Please call back with your earliest suitable opening. [Left voicemail.]" :
          `Agent: Is there an appointment that meets the patient’s care and timing needs?\nOffice: ${outcome}.`},
    ];
  }).sort((a,b) => a.day-b.day);
  return {contacts,start,end:addBusinessDays(start,outreachDays),attempts};
}

export function outreachDocument(run:OutreachRun) {
  return [
    "SIMULATED OUTREACH. No offices were contacted. Replace the sample entries with verified contact attempts before submitting a real request.",
    `Ten business days of sample outreach: ${run.start} to ${run.end}. No suitable opening was confirmed in this simulation.`,
    ...run.attempts.map((attempt) => {
      const contact = run.contacts.find(({id}) => id===attempt.id);
      return `${attempt.date} ${attempt.time} ET | ${contact?.name} | ${attempt.method} | ${attempt.outcome}${attempt.transcript ? `\n${attempt.transcript}` : ""}`;
    }),
  ].join("\n\n");
}

export const insurerOutreachTitle = "Insurer shortlist outreach log";
