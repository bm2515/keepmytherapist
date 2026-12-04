import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, Check, ChevronDown, FileText, Inbox, Mail, MessageCircle, Phone, Play, Plus, Send, ShieldCheck } from "lucide-react";
import { demoBenefits, estimateCosts } from "../lib/cost";
import type { Match } from "../lib/match";
import type { Plan } from "../lib/model";
import { attachShortlist, caseDate, caseInsurer, clockDate, clocks, compose, dateOnly, groupCases, nextAction, requestShortlist, responseDeadline, resubmissionReminder, sendMessage, simulate, statuses, type Composer, type MessageKind, type PatientCase } from "../lib/portal";
import { money } from "./match-results";
import { OutreachProgress } from "./outreach";
import { insurerOutreachTitle } from "../lib/outreach";

const messageLabels:Record<MessageKind,string> = {request:"Review message",followup:"Write a follow-up",resubmit:"Review updated request",escalation:"Draft a DFS complaint",appeal:"Prepare an appeal"};

function notice() {
  return <p className="portal-notice"><ShieldCheck size={16}/> Simulation only. Nothing is sent to an insurer or agency. Use sample information.</p>;
}

function ResponseDeadline({item,compact=false}:{item:PatientCase;compact?:boolean}) {
  const deadline = responseDeadline(item,clockDate(item,dateOnly(new Date())));
  const title = !deadline ? "Verify your response deadline" : deadline.projected ? "Estimated response date if sent today" : "Access complaint response deadline";
  const summary = deadline ? `${caseDate(deadline.date)} · ${deadline.responded ? "Reply received" : deadline.remaining===0 ? "Reminder reached" : `${deadline.remaining} business ${deadline.remaining===1 ? "day" : "days"} ${deadline.projected ? "from sending" : "left"}`}` : "Ask your plan which response window applies.";
  const reminder = resubmissionReminder(item);
  return <span className={compact ? "case-deadline compact" : "case-deadline"}>
    {!compact && <CalendarClock size={18}/>} <span><strong>{title}</strong><small>{summary}</small>
      {!compact && deadline && <small>New York sample access complaint timeline, not an SCA decision deadline. It starts when the plan receives the complaint. Weekends are excluded; verify holidays and actual receipt.</small>}
      {reminder && <small><b>Demo follow-up after resubmission:</b> {caseDate(reminder)}. The original complaint clock does not restart.</small>}</span>
  </span>;
}

export function CasesDashboard({cases,onOpen,onNew}: {cases:PatientCase[]; onOpen:(id:string)=>void; onNew:()=>void}) {
  const groups = groupCases(cases);
  return <section className="portal">
    <div className="portal-heading page-heading"><div><span className="portal-kicker">YOUR REQUESTS</span><h1 tabIndex={-1}>My cases.</h1><p>Keep track of your requests and what comes next.</p></div>
      <button type="button" className="button primary" onClick={onNew}><Plus size={17}/> Find a therapist</button></div>
    {notice()}
    <div className="case-groups">{groups.map(({title,items}) => <div key={title}><strong>{items.length}</strong><span>{title}</span></div>)}</div>
    {!cases.length && <div className="case-list portal-empty"><Inbox size={26}/><h2>No cases yet</h2><p>Once you save a request draft, it will show up here.</p></div>}
    {groups.filter(({items}) => items.length>0).map(({title,items}) => <section className="case-bucket" key={title}><h2>{title}</h2><div className="case-list">
      {items.map((item) => <button key={item.id} type="button" className="case-list-row" onClick={() => onOpen(item.id)}>
        <span className="portal-icon"><FileText size={20}/></span><span><strong>{item.therapist}</strong><small>{caseInsurer(item)} · {caseDate(item.opened)}</small><ResponseDeadline item={item} compact/></span>
        <span className={`case-status ${item.status}`}>{statuses[item.status]}</span><ArrowRight size={17}/>
      </button>)}
    </div></section>)}
    <p className="fine-print portal-footnote">Cases are saved in this browser only.</p>
  </section>;
}

function CaseTimeline({item}: {item:PatientCase}) {
  const standard = ["draft","sent","review","followup"] as const;
  const visible = [...standard,item.status==="approved" ? "approved" : item.status==="denied" || item.status==="appeal" ? "denied" : "decision","appeal"] as const;
  return <div className="case-timeline">
    <ol aria-label="Case status tracker">{visible.map((stage) => {
      const complete = stage!=="decision" && item.events.some((event) => event.status===stage);
      const label = stage==="decision" ? "Decision" : statuses[stage];
      return <li key={stage} aria-current={stage===item.status ? "step" : undefined} data-complete={complete}><span>{complete ? <Check size={12}/> : <i/>}</span>{label}</li>;
    })}</ol>
    <details className="disclosure"><summary>Activity history <ChevronDown size={16} className="disclosure-icon"/></summary><div className="disclosure-body">
      <ul className="portal-history">{item.events.map((event,index) => <li key={index}><strong>{event.detail ?? statuses[event.status]}</strong><span>{caseDate(event.at)}</span></li>)}</ul>
    </div></details>
  </div>;
}

function Documents({item,onUpdate}: {item:PatientCase;onUpdate:(item:PatientCase)=>void}) {
  return <div className="portal-tab-body"><h2>Review your documents</h2><p className="fine-print">These are the draft documents attached to your request. Expand each one to review it.</p>
    {item.documents.map((part,index) => <details name="portal-document" className="disclosure portal-document" key={part.title}>
      <summary><FileText size={17}/>{part.title}<span className="summary-meta">{item.reviewed.includes(index) ? "Reviewed" : "Not reviewed"}</span><ChevronDown size={16} className="disclosure-icon"/></summary>
      <div className="disclosure-body"><pre>{part.content}</pre><label className="check-row"><input type="checkbox" checked={item.reviewed.includes(index)}
        onChange={(event) => onUpdate({...item,reviewed:event.target.checked ? [...item.reviewed,index] : item.reviewed.filter((entry) => entry!==index)})}/>Mark document reviewed</label></div>
    </details>)}
  </div>;
}

function Messages({item}: {item:PatientCase}) {
  return <div className="portal-tab-body"><h2>Messages</h2>
    {!item.messages.length && <p className="fine-print">Sent messages and simulated insurer replies will appear here.</p>}
    {[...item.messages].reverse().map((message,index) => <details className="disclosure portal-document" key={item.messages.length-index} open={index===0}>
      <summary><Mail size={16}/><span className="thread-title">{message.subject}<small>{message.from==="insurer" ? "Insurer · simulated" : `You → ${message.to}`} · {caseDate(message.at)}</small></span><ChevronDown size={16} className="disclosure-icon"/></summary>
      <div className="disclosure-body"><pre>{message.body}</pre>{message.attachments.length>0 && <details className="disclosure"><summary>View attached documents ({message.attachments.length})<ChevronDown size={16} className="disclosure-icon"/></summary>
        {message.attachments.map((part) => <details className="disclosure nested-attachment" key={part.title}><summary>{part.title}</summary><pre>{part.content}</pre></details>)}</details>}</div>
    </details>)}
  </div>;
}

function Calls({item,day,onUpdate}: {item:PatientCase;day:string;onUpdate:(item:PatientCase)=>void}) {
  function log(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const contact = String(fields.get("contact") ?? "").trim();
    const outcome = String(fields.get("outcome") ?? "").trim();
    const date = String(fields.get("date"));
    if (!contact || !outcome || !date) return;
    onUpdate({...item,calls:[...item.calls,{date,contact,outcome}]});
    event.currentTarget.reset();
  }
  return <div className="portal-tab-body">
    <h2>Call log</h2><p className="fine-print">Record sample contact attempts. They’ll be included in new message drafts.</p>
    <form className="call-form" onSubmit={log}>
      <label>Date<input className="short-input" type="date" name="date" defaultValue={day} required/></label>
      <label>Who did you contact?<input className="short-input" name="contact" placeholder="Insurer or office" maxLength={100} required/></label>
      <label>What happened?<input className="short-input" name="outcome" placeholder="For example, no appointment available" maxLength={300} required/></label>
      <button type="submit" className="button secondary"><Phone size={15}/> Add call</button>
    </form>
    <ul className="portal-history">{[...item.calls].reverse().map((call,index) => <li key={index}><div><strong>{call.contact}</strong><p>{call.outcome}</p></div><span>{caseDate(call.date)}</span></li>)}</ul>
  </div>;
}

function MessageComposer({item,initial,onBack,onSend,embedded=false}: {item:PatientCase;initial:Composer;onBack?:()=>void;onSend:(input:Composer)=>void;embedded?:boolean}) {
  const [message,setMessage] = useState(initial);
  const Heading = embedded ? "h2" : "h1";
  return <section className="narrow portal-compose">{onBack && <button type="button" className="subtle back" onClick={onBack}><ArrowLeft size={16}/> {embedded ? "Back to messages" : "Back to case"}</button>}
    <div className="page-heading"><span className="portal-kicker">OUTBOX · SIMULATION</span><Heading tabIndex={-1}>{initial.kind==="request" ? "Review your message" : messageLabels[initial.kind]}</Heading><p>Make changes and check what’s attached before simulating the send.</p></div>
    {notice()}
    <form className="message-form" onSubmit={(event) => {event.preventDefault();onSend(message);}}>
      <label htmlFor="compose-to">To (demo recipient)</label>
      <input id="compose-to" className="short-input" value={message.to} readOnly/>
      <label htmlFor="compose-subject">Subject</label>
      <input id="compose-subject" className="short-input" value={message.subject} maxLength={200} required onChange={(event) => setMessage({...message,subject:event.target.value})}/>
      <label htmlFor="compose-body">Message</label>
      <textarea id="compose-body" className="packet-text" value={message.body} maxLength={20000} required onChange={(event) => setMessage({...message,body:event.target.value})}/>
      <details className="disclosure composer-files"><summary><FileText size={16}/> Attachments <span className="summary-meta">{message.attachments.length} selected</span><ChevronDown size={16} className="disclosure-icon"/></summary>
        <div className="disclosure-body">{item.documents.map((part,index) => <label className="check-row" key={part.title}>
          <input type="checkbox" disabled={initial.kind==="resubmit" && part.title===insurerOutreachTitle} checked={message.attachments.includes(index)} onChange={(event) => setMessage({...message,attachments:event.target.checked ? [...message.attachments,index] : message.attachments.filter((entry) => entry!==index)})}/>
          {part.title}<small className="muted">{item.reviewed.includes(index) ? "Reviewed" : "Not reviewed"}</small></label>)}</div>
      </details>
      <div className="screen-actions"><button type="submit" className="button primary" disabled={!message.subject.trim() || !message.body.trim()}>Simulate send <Send size={16}/></button></div>
    </form>
  </section>;
}

export function RequestSend({item,onSent}:{item:PatientCase;onSent:(item:PatientCase)=>void}) {
  return <MessageComposer embedded item={item} initial={compose(item,"request")} onSend={(message) => {
    const next = sendMessage(item,message,clockDate(item,dateOnly(new Date())));
    if (next!==item) onSent(next);
  }}/>;
}

function ShortlistOutreach({item,onUpdate}:{item:PatientCase;onUpdate:(item:PatientCase)=>void}) {
  const [started,setStarted] = useState(false);
  const shortlist = item.shortlist;
  if (!shortlist || shortlist.resubmittedAt || item.status!=="followup") return null;
  return <section className="coverage-capture shortlist-outreach">
    <div><strong>Insurer’s in-network shortlist</strong><p className="fine-print">{shortlist.run.contacts.length} suggested offices. No actual calls or emails are placed.</p></div>
    {started || shortlist.logged ? <OutreachProgress run={shortlist.run} complete={shortlist.logged} onDone={() => onUpdate(attachShortlist(item))}/> :
      <button type="button" className="button secondary" onClick={() => setStarted(true)}>Contact the insurer’s shortlist <ArrowRight size={16}/></button>}
  </section>;
}

export function PatientUpdates({item,cases,onUpdate,onOpen,onWorkspace,onQuestions}: {
  item:PatientCase|undefined; cases:PatientCase[]; onUpdate:(item:PatientCase)=>void; onOpen:(id:string)=>void; onWorkspace:()=>void;onQuestions:()=>void;
}) {
  const [message,setMessage] = useState<Composer|null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const composing = message!==null;
  useEffect(() => {panel.current?.querySelector<HTMLElement>(composing ? ".portal-compose h2" : ".thread-heading")?.focus({preventScroll:true});},[composing]);
  if (!item) return <div className="patient-thread"><h2>Your case messages</h2><p className="fine-print">Choose a saved case to open its conversation.</p>
    {cases.map((entry) => <button key={entry.id} className="subtle" type="button" onClick={() => onOpen(entry.id)}>{entry.therapist}<ArrowRight size={15}/></button>)}</div>;
  const day = clockDate(item,dateOnly(new Date()));
  const action = nextAction(item,day);
  const canReply = item.status==="sent" || item.status==="review";
  return <div ref={panel}>{message ? <MessageComposer embedded item={item} initial={message} onBack={() => setMessage(null)} onSend={(input) => {
    const next = sendMessage(item,input,day);
    if (next!==item) {onUpdate(next);setMessage(null);}
  }}/> : <section className="patient-thread">
    <h2 className="thread-heading" tabIndex={-1}>{item.therapist} <span className={`case-status ${item.status}`}>{statuses[item.status]}</span></h2>
    <p className="bubble-stamp">{caseInsurer(item)} · Simulated conversation</p>
    <ResponseDeadline item={item}/>
    <div className="message-bubbles">
      {!item.messages.length && <div className="chat-bubble">Your request is ready to review. Check the letter and attachments before you send.</div>}
      {item.messages.map((entry,index) => <details className={`chat-bubble ${entry.from==="patient" ? "bubble-sent" : ""}`} key={index} open={entry.from==="insurer" && index===item.messages.length-1}>
        <summary><small>{entry.from==="patient" ? "You" : "Insurer · simulated"} · {caseDate(entry.at)}</small><strong>{entry.subject}</strong></summary>
        <p className="thread-message-body">{entry.body}</p>
      </details>)}
    </div>
    <p className="thread-next"><strong>{action.title}</strong><span>{action.detail}</span></p>
    <ShortlistOutreach key={item.id} item={item} onUpdate={onUpdate}/>
    {action.action && <button className="button primary thread-send" type="button" onClick={() => action.action && setMessage(compose(item,action.action))}>{messageLabels[action.action]} <ArrowRight size={15}/></button>}
    <div className="thread-tools">
      {canReply && <button type="button" className="subtle" onClick={() => onUpdate(simulate(item,"reply",day))}><Play size={14}/> Simulate insurer reply</button>}
      {canReply && !item.shortlist && <button type="button" className="subtle" onClick={() => onUpdate(requestShortlist(item,day))}><Play size={14}/> Simulate insurer shortlist</button>}
      <button type="button" className="subtle" onClick={onWorkspace}><FileText size={14}/> Open case workspace</button>
      <button type="button" className="subtle" onClick={onQuestions}><MessageCircle size={14}/> Ask a question</button>
    </div>
  </section>}</div>;
}

export function PatientQuestions({item,match,plan,onUpdates}: {item:PatientCase|undefined;match:Match|undefined;plan:Plan;onUpdates:()=>void}) {
  const [selected,setSelected] = useState("");
  const costs = item && match && plan.type && match.provider.name===item.therapist && plan.type===item.plan.type && plan.insurer===item.plan.insurer
    ? estimateCosts(match.provider.fee,demoBenefits(plan.type)) : null;
  const action = item ? nextAction(item,clockDate(item,dateOnly(new Date()))) : null;
  const prompts = [
    {topic:"What could I pay?",answer:costs ? `The sample cost is ${money(costs.withoutAgreement)} per session without an agreement or ${money(costs.sca)} if approved at in-network cost-sharing. Confirm the rate and your share with your insurer before booking.` : "Your plan and the therapist’s rate determine what you pay. Check your sample estimate in Matches and confirm the real cost with your insurer."},
    {topic:"What’s happening with my request?",answer:item ? `Your demo case is marked “${statuses[item.status]}.” Open Case messages to see your latest update.` : "There’s no selected case yet. Save a request draft to see updates."},
    {topic:"What should I do next?",answer:action ? `${action.title}. ${action.detail}` : "Start by comparing available therapists. If your network falls short, you can see how to build a request."},
  ];
  return <section className="patient-thread">
    <p className="bubble-stamp">Today · Demo conversation</p>
    <div className="chat-bubble">What would you like to know?</div>
    {prompts.filter(({topic}) => topic===selected).map(({topic,answer}) => <div className="message-bubbles" key={topic}>
      <div className="chat-bubble bubble-sent">{topic}</div><div className="chat-bubble" role="status">{answer}</div>
    </div>)}
    <div className="quick-questions" aria-label="Common questions">{prompts.map(({topic}) => <button key={topic} className="chip" aria-pressed={topic===selected} type="button" onClick={() => setSelected(topic)}>{topic}</button>)}</div>
    <button type="button" className="subtle" onClick={onUpdates}><ArrowLeft size={14}/> Back to messages</button>
  </section>;
}

export function CaseWorkspace({item,onUpdate,onBack}: {item:PatientCase;onUpdate:(item:PatientCase)=>void;onBack:()=>void}) {
  const [tab,setTab] = useState<"messages"|"documents"|"calls">("messages");
  const [message,setMessage] = useState<Composer|null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const composing = message!==null;
  const day = clockDate(item,dateOnly(new Date()));
  const reminder = clocks(item);
  const action = nextAction(item,day);
  const active = ["sent","review","followup","appeal"].includes(item.status);
  const canEscalate = reminder && (item.status==="denied" || (active && item.status!=="appeal" && (reminder.response && day>=reminder.response || day>=reminder.appointment)));
  const write = (kind:MessageKind) => setMessage(compose(item,kind));
  useEffect(() => {
    window.scrollTo({top:0,behavior:"instant"});
    frame.current?.querySelector("h1")?.focus({preventScroll:true});
  },[composing]);
  return <div ref={frame}>{message ? <MessageComposer item={item} initial={message} onBack={() => setMessage(null)} onSend={(input) => {
    const next = sendMessage(item,input,day);
    if (next===item) return;
    onUpdate(next);setTab("messages");setMessage(null);
  }}/> : <section className="portal">
    <button type="button" className="subtle back" onClick={onBack}><ArrowLeft size={16}/> My cases</button>
    <div className="portal-heading page-heading"><div><span className="portal-kicker">NETWORK EXCEPTION</span><h1 tabIndex={-1}>{item.therapist}</h1><p>{caseInsurer(item)} · {item.plan.state} · Sample case</p></div><span className={`case-status ${item.status}`}>{statuses[item.status]}</span></div>
    {notice()}
    <ResponseDeadline item={item}/>
    <div className="case-next">
      <span className="portal-icon"><CalendarClock size={20}/></span>
      <div><span className="portal-kicker">NEXT STEP</span><h2>{action.title}</h2><p>{action.detail}</p></div>
      {action.action && <button className="button primary" type="button" onClick={() => write(action.action!)}>{messageLabels[action.action]}<ArrowRight size={16}/></button>}
    </div>
    <ShortlistOutreach key={item.id} item={item} onUpdate={onUpdate}/>
    <div className="workspace-case-grid"><CaseTimeline item={item}/><section aria-label="Case record">
    <div className="portal-tabs" aria-label="Case sections">{([["messages","Messages",item.messages.length],["documents","Documents",item.documents.length],["calls","Call log",item.calls.length]] as const).map(([key,label,count]) =>
      <button type="button" key={key} aria-pressed={key===tab} onClick={() => setTab(key)}>{label}<span>{count}</span></button>)}</div>
    {tab==="messages" ? <Messages item={item}/> : tab==="documents" ? <Documents item={item} onUpdate={onUpdate}/> : <Calls item={item} day={day} onUpdate={onUpdate}/>}
    {reminder && <details className="disclosure portal-extra"><summary><CalendarClock size={17}/> NY follow-up reminders<ChevronDown size={16} className="disclosure-icon"/></summary>
      <div className="disclosure-body detail-copy">
        <p><strong>Access complaint:</strong> {reminder.response ? `${caseDate(reminder.response)} (${day>=reminder.response ? "reminder reached" : "upcoming"})` : "The three-business-day countdown begins after the plan receives the complaint."}</p>
        <p><strong>Initial appointment:</strong> {caseDate(reminder.appointment)} (${day>=reminder.appointment ? "reminder reached" : "upcoming"}). This is the separate ten-business-day standard for an initial outpatient appointment, not a deadline for SCA approval.</p>
        <p>Demo dates assume the plan receives the message when it is sent and the care request starts when the case is created. Dates skip weekends, not holidays. Verify real dates and plan eligibility.</p>
        {canEscalate && <button type="button" className="button secondary" onClick={() => write("escalation")}>{messageLabels.escalation} <ArrowRight size={15}/></button>}
      </div></details>}
    {active && <details className="disclosure portal-extra"><summary><Play size={17}/> Live demo controls<ChevronDown size={16} className="disclosure-icon"/></summary>
      <div className="disclosure-body detail-copy"><p>Simulated today: <strong>{caseDate(day)}</strong>. These buttons do not contact anyone.</p>
        <div className="copy-options">
          <button type="button" className="button secondary" onClick={() => onUpdate(simulate(item,"advance",day))}>Advance 3 business days</button>
          {(item.status==="sent" || item.status==="review") && <button type="button" className="button secondary" onClick={() => {onUpdate(simulate(item,"reply",day));setTab("messages");}}>Simulate insurer reply</button>}
          {(item.status==="sent" || item.status==="review") && !item.shortlist && <button type="button" className="button secondary" onClick={() => {onUpdate(requestShortlist(item,day));setTab("messages");}}>Simulate insurer shortlist</button>}
          <button type="button" className="button secondary" onClick={() => {onUpdate(simulate(item,"approve",day));setTab("messages");}}>Simulate approval</button>
          <button type="button" className="button secondary" onClick={() => {onUpdate(simulate(item,"deny",day));setTab("messages");}}>Simulate denial</button>
        </div>
      </div></details>}
    </section></div>
  </section>}</div>;
}
