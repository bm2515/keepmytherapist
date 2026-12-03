import {describe,expect,it} from "vitest";
import {addBusinessDays,attachShortlist,clocks,compose,createCase,groupCases,nextAction,requestShortlist,responseDeadline,resubmissionReminder,sendMessage,simulate} from "./portal";
import {insurerOutreachTitle,outreachContacts,outreachDocument,runOutreach} from "./outreach";
import type {Plan} from "./model";

const plan:Plan = {insurer:"aetna",type:"PPO",state:"NY",funding:"fully-insured"};
const day = "2026-12-04";
const makeCase = () => createCase("example1","Example therapist",plan,[{title:"Request letter",content:"Sample request content."},{title:"Network-gap attempt log",content:"Sample log."}],[],day);

describe("patient case portal", () => {
  it("groups every status without duplicating cases", () => {
    const item = makeCase();
    const grouped = groupCases([item,...(["sent","review","appeal","followup","denied","approved"] as const).map((status) => ({...item,id:status,status}))]);
    expect(grouped.map(({title,items}) => [title,items.map(({status}) => status)])).toEqual([
      ["Ready to review",["draft"]],["With the insurer",["sent","review","appeal"]],
      ["Needs your attention",["followup","denied"]],["Approved",["approved"]],
    ]);
  });
  it("tracks the 3 and 10 business day clocks from separate start points for eligible plans", () => {
    const item = makeCase();
    expect(addBusinessDays(day,3)).toBe("2026-12-09");
    expect(clocks(item)).toEqual({response:null,appointment:"2026-12-18"});
    const sent = sendMessage(item,compose(item,"request"),"2026-12-07");
    expect(clocks(sent)).toEqual({response:"2026-12-10",appointment:"2026-12-18"});
    expect(clocks({...sent,plan:{...plan,funding:"self-funded"}})).toBeNull();
    expect(nextAction(sent,"2026-12-10").title).toBe("Check in with your insurer");
  });
  it("records replies, due dates, follow-up, denial and appeal without sending", () => {
    let item = makeCase();
    item = sendMessage(item,compose(item,"request"),day);
    expect(item.messages[0]).toMatchObject({from:"patient",body:"Sample request content."});
    expect(item.messages[0].attachments.map((part) => part.title)).toEqual(["Request letter","Network-gap attempt log"]);
    item = simulate(item,"reply",day);
    expect(item.status).toBe("review");
    expect(item.messages.at(-1)?.from).toBe("insurer");
    item = simulate(item,"reply",item.today);
    expect(item.status).toBe("followup");
    item = {...item,calls:[{date:day,contact:"Sample office",outcome:"No openings"}]};
    const followup = compose(item,"followup");
    expect(followup.body).toContain("Sample office | No openings");
    item = sendMessage(item,followup,item.today);
    expect(item.status).toBe("review");
    expect(compose(item,"escalation").to).toContain("NY Department of Financial Services");
    item = simulate(item,"deny",item.today);
    expect(item.status).toBe("denied");
    item = sendMessage(item,compose(item,"appeal"),item.today);
    expect(item.status).toBe("appeal");
    expect(simulate(item,"approve",item.today).status).toBe("approved");
  });
  it("projects a draft date, anchors to sending, and counts weekdays until reply", () => {
    const draft = makeCase();
    expect(responseDeadline(draft,day)).toEqual({date:"2026-12-09",remaining:3,projected:true,responded:false});
    const sent = sendMessage(draft,compose(draft,"request"),day);
    expect(responseDeadline(sent,"2026-12-06")).toEqual({date:"2026-12-09",remaining:3,projected:false,responded:false});
    expect(responseDeadline(sent,"2026-12-08")?.remaining).toBe(1);
    expect(responseDeadline(sent,"2026-12-10")?.remaining).toBe(0);
    expect(responseDeadline(simulate(sent,"reply",day),"2026-12-07")?.responded).toBe(true);
    expect(responseDeadline({...sent,plan:{...plan,state:"CA"}},day)).toBeNull();
    expect(responseDeadline({...sent,plan:{...plan,funding:"self-funded"}},day)).toBeNull();
  });
  it("never sends an empty message or files an initial request twice", () => {
    const draft = makeCase();
    expect(sendMessage(draft,{...compose(draft,"request"),body:"  "},day)).toBe(draft);
    const sent = sendMessage(draft,compose(draft,"request"),day);
    expect(sendMessage(sent,compose(sent,"request"),day)).toBe(sent);
    expect(simulate(sent,"advance",day).today).toBe("2026-12-09");
  });
  it("logs in-network outreach on business days with transcripts and no actual send", () => {
    const list = outreachContacts("aetna","Park Slope");
    const run = runOutreach(list,day,true);
    expect(run.end).toBe("2026-12-18");
    expect(run.attempts[0]).toMatchObject({date:"2026-12-07",method:"Email"});
    expect(run.attempts.at(-1)).toMatchObject({date:run.end,method:"Call",outcome:"Earliest opening was beyond 10 business days"});
    expect(run.attempts.filter(({transcript}) => transcript)).toHaveLength(list.length);
    expect(outreachDocument(run)).toContain("No offices were contacted");
    expect(outreachDocument(run)).toContain("No Mandarin-speaking clinician available");
  });
  it("requires the insurer shortlist log and starts a demo follow-up without resetting the complaint clock", () => {
    const draft = {...makeCase(),location:"Park Slope",outreachProviderIds:outreachContacts("aetna","Park Slope").map(({id}) => id)};
    const sent = sendMessage(draft,compose(draft,"request"),day);
    const reply = requestShortlist(sent,day);
    expect(reply.status).toBe("followup");
    expect(reply.messages.at(-1)?.body).toContain(reply.shortlist!.run.contacts[0].name);
    expect(reply.shortlist!.run.contacts.every(({id}) => !draft.outreachProviderIds.includes(id))).toBe(true);
    expect(sendMessage(reply,compose(reply,"resubmit"),reply.today)).toBe(reply);
    const logged = attachShortlist(reply);
    expect(logged.today).toBe(logged.shortlist!.run.end);
    expect(nextAction(logged,logged.today).action).toBe("resubmit");
    const message = compose(logged,"resubmit");
    expect(sendMessage(logged,{...message,attachments:[0]},logged.today)).toBe(logged);
    const updated = sendMessage(logged,message,logged.today);
    expect(updated.status).toBe("review");
    expect(updated.messages.at(-1)?.attachments.some(({title}) => title===insurerOutreachTitle)).toBe(true);
    expect(resubmissionReminder(updated)).toBe(addBusinessDays(updated.today,3));
    expect(clocks(updated)).toEqual(clocks(sent));
    expect(resubmissionReminder(simulate(updated,"approve",updated.today))).toBeNull();
  });
});
