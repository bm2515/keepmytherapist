import { stateRule } from "./law";
import { insurers, type Plan } from "./model";

export const statuses = {draft:"Draft", sent:"Sent to insurer", review:"Under review", followup:"Follow-up needed", approved:"Approved", denied:"Denied", appeal:"Appeal"} as const;
export type Status = keyof typeof statuses;
export type MessageKind = "request" | "followup" | "escalation" | "appeal";
export type Composer = {kind:MessageKind; to:string; subject:string; body:string; attachments:number[]};
type Part = {title:string; content:string};
export type CaseMessage = {to:string; subject:string; body:string; attachments:Part[]; at:string; from:"patient"|"insurer"; kind?:MessageKind};
export type Call = {date:string; contact:string; outcome:string};
export type PatientCase = {
  id:string; therapist:string; plan:Plan; documents:Part[]; reviewed:number[]; status:Status;
  opened:string; today:string; sentAt?:string; careRequested:string;
  events:{status:Status; at:string}[]; messages:CaseMessage[]; calls:Call[];
};

export function groupCases(cases:PatientCase[]) {
  const groups:{title:string;statuses:Status[]}[] = [
    {title:"Ready to review",statuses:["draft"]},
    {title:"With the insurer",statuses:["sent","review","appeal"]},
    {title:"Needs your attention",statuses:["followup","denied"]},
    {title:"Approved",statuses:["approved"]},
  ];
  return groups.map(({title,statuses}) => ({title,items:cases.filter((item) => statuses.includes(item.status))}));
}

export function dateOnly(date:Date) {
  return date.toISOString().slice(0,10);
}
export function addBusinessDays(start:string,days:number) {
  const date = new Date(`${start}T12:00:00Z`);
  for (let remaining=days;remaining>0;) {
    date.setUTCDate(date.getUTCDate()+1);
    if (date.getUTCDay()!==0 && date.getUTCDay()!==6) remaining--;
  }
  return dateOnly(date);
}
export function caseDate(day:string) {
  return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(`${day}T12:00:00Z`));
}
export function caseInsurer(item:PatientCase) {
  return item.plan.insurer ? insurers[item.plan.insurer] : "Your health plan";
}
export function createCase(id:string,therapist:string,plan:Plan,documents:Part[],reviewed:number[],day:string):PatientCase {
  return {id,therapist,plan,documents,reviewed,opened:day,today:day,careRequested:day,status:"draft",events:[{status:"draft",at:day}],messages:[],calls:[]};
}
export function clocks(item:PatientCase) {
  const rule = stateRule(item.plan.state);
  if (rule?.code!=="NY" || item.plan.funding!=="fully-insured" || !rule.initialWait || !rule.complaintWait) return null;
  return {
    response:item.sentAt ? addBusinessDays(item.sentAt,rule.complaintWait) : null,
    appointment:addBusinessDays(item.careRequested,rule.initialWait),
  };
}
export function clockDate(item:PatientCase,now:string) {
  return item.today > now ? item.today : now;
}
export function responseDeadline(item:PatientCase,day:string) {
  const rule = stateRule(item.plan.state);
  if (item.plan.funding!=="fully-insured" || !rule?.complaintWait) return null;
  const date = clocks(item)?.response ?? addBusinessDays(day,rule.complaintWait);
  let remaining = 0;
  for (let next=day;next<date;) {
    next = addBusinessDays(next,1);
    if (next<=date) remaining++;
  }
  const responded = item.messages.some((message) => message.from==="insurer");
  return {date,projected:!item.sentAt,remaining,responded};
}
export function compose(item:PatientCase,kind:MessageKind):Composer {
  const insurer = caseInsurer(item);
  const reference = `SCA-${item.id.slice(0,8).toUpperCase()}`;
  const to = kind==="escalation" && clocks(item) ? "NY Department of Financial Services (demo)" : `${insurer} Member Services (demo)`;
  const attachmentIndices = item.documents.flatMap((part,index) => part.title==="Federal protections to check" ? [] : [index]);
  const request = item.documents.find((part) => part.title==="Request letter");
  const calls = item.calls.length ? "\n\nContact attempts:\n"+item.calls.map((call) => `${call.date} | ${call.contact} | ${call.outcome}`).join("\n") : "";
  const copy = {
    request:[`Network access request | ${reference}`,request?.content ?? "Please review my request for an individual network exception."],
    followup:[`Follow-up on my network access request | ${reference}`,`Hello, I’m following up on my request${item.sentAt ? ` sent on ${caseDate(item.sentAt)}` : ""}. Please share the status, any outstanding information, and whether you found a participating provider who can meet my care needs.`],
    escalation:[`Help with a network access complaint | ${reference}`,`Hello, I’m requesting help understanding the next step for an unresolved network access request with ${insurer}. Please confirm the correct complaint process and documentation needed. I can provide the correspondence and my contact attempts.`],
    appeal:[`Request to review a denial | ${reference}`,"Hello, I’m asking you to reconsider the denial of my network exception request. Please confirm the filing deadline and required documents. [Add the stated reason for denial, verified contact attempts, and a clinician’s explanation.]"],
  }[kind];
  return {kind,to,subject:copy[0],body:`${copy[1]}${calls}`,attachments:kind==="followup" ? [] : attachmentIndices};
}
function transition(item:PatientCase,status:Status,day:string):PatientCase {
  return {...item,status,today:day,events:[...item.events,{status,at:day}]};
}
export function sendMessage(item:PatientCase,message:Composer,day:string):PatientCase {
  if (!message.subject.trim() || !message.body.trim() || !message.to.trim()) return item;
  const allowed = message.kind==="request" ? item.status==="draft" : message.kind==="appeal" ? item.status==="denied" :
    ["sent","review","followup"].includes(item.status) || (message.kind==="escalation" && item.status==="denied");
  if (!allowed) return item;
  if (message.kind==="escalation" && !clocks(item)) return item;
  const next = message.kind==="request" ? {...transition(item,"sent",day),sentAt:day}
    : message.kind==="appeal" ? transition(item,"appeal",day)
    : message.kind==="followup" && item.status==="followup" ? transition(item,"review",day)
    : {...item,today:day};
  const {attachments,...content} = message;
  return {...next,messages:[...next.messages,{...content,at:day,from:"patient",attachments:[...new Set(attachments)].flatMap((index) => item.documents[index] ? [item.documents[index]] : [])}]};
}
export type Simulation = "reply" | "advance" | "approve" | "deny";
export function simulate(item:PatientCase,action:Simulation,day:string):PatientCase {
  if (!["sent","review","followup","appeal"].includes(item.status)) return item;
  if (action==="advance") return {...item,today:addBusinessDays(day,3)};
  if (action==="reply" && !["sent","review"].includes(item.status)) return item;
  const at = addBusinessDays(day,1);
  const [status,subject,body]:[Status,string,string] = action==="approve"
    ? ["approved","Request approved","For this simulation, we approved the network exception. In a real case, ask for the rate, visits, dates and cost-sharing in writing before booking."]
    : action==="deny" ? ["denied","Request denied","In this simulation, we’re denying the request because we believe an in-network option is available. You may ask us to review the decision and provide a clinician’s note or documented contact attempts."]
    : item.status==="sent" ? ["review","We received your request","We’re reviewing your request. Please keep your record of participating providers you contacted."]
    : ["followup","We need more information","Can you send dates and outcomes for the in-network offices you contacted and a short note from your therapist?"];
  return {...transition(item,status,at),messages:[...item.messages,{from:"insurer",to:"You",subject,body,at,attachments:[]}]};
}
export function nextAction(item:PatientCase,day:string):{title:string; detail:string; action?:MessageKind} {
  const reminders = clocks(item);
  if (item.status==="draft") return {title:"Review and send your request",detail:"You can check your documents and edit the message before sending.",action:"request"};
  if (item.status==="denied") return {title:"Decide whether to appeal",detail:"Read the decision and check appeal instructions before sharing supporting evidence.",action:"appeal"};
  if (item.status==="approved") return {title:"Confirm the approval details",detail:"Check the authorized dates, session count and cost-sharing before booking."};
  if (item.status==="appeal") return {title:"Watch for an appeal decision",detail:"Keep a copy of your appeal and confirm the response window with your plan."};
  if (item.status==="followup") return {title:"Send the missing details",detail:"Add your call notes or ask the therapist for a clinical note.",action:"followup"};
  if (reminders?.response && day>=reminders.response) return {title:"Check in with your insurer",detail:"The sample three-business-day access complaint window has reached its reminder date.",action:"followup"};
  return {title:"Watch for an update",detail:"You can follow up with the insurer while you wait.",action:"followup"};
}
