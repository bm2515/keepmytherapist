import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, Check, ChevronDown, FileText, Inbox, Mail, Phone, Play, Plus, Send, ShieldCheck } from "lucide-react";
import { caseDate, caseInsurer, clockDate, clocks, compose, dateOnly, nextAction, sendMessage, simulate, statuses, type Composer, type MessageKind, type PatientCase } from "../lib/portal";

const messageLabels:Record<MessageKind,string> = {request:"Review message",followup:"Write a follow-up",escalation:"Draft a DFS complaint",appeal:"Prepare an appeal"};

function notice() {
  return <p className="portal-notice"><ShieldCheck size={16}/> Simulation only. Nothing is sent to an insurer or agency. Use sample information.</p>;
}

export function CasesDashboard({cases,onOpen,onNew}: {cases:PatientCase[]; onOpen:(id:string)=>void; onNew:()=>void}) {
  return <section className="portal">
    <div className="portal-heading page-heading"><div><span className="portal-kicker">YOUR REQUESTS</span><h1 tabIndex={-1}>My cases.</h1><p>Keep track of your requests and what comes next.</p></div>
      <button type="button" className="button primary" onClick={onNew}><Plus size={17}/> Find a therapist</button></div>
    {notice()}
    <div className="case-list">
      {!cases.length && <div className="portal-empty"><Inbox size={26}/><h2>No cases yet</h2><p>Once you save a request draft, it will show up here.</p></div>}
      {cases.map((item) => <button key={item.id} type="button" className="case-list-row" onClick={() => onOpen(item.id)}>
        <span className="portal-icon"><FileText size={20}/></span><span><strong>{item.therapist}</strong><small>{caseInsurer(item)} · {caseDate(item.opened)}</small></span>
        <span className={`case-status ${item.status}`}>{statuses[item.status]}</span><ArrowRight size={17}/>
      </button>)}
    </div>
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
      <ul className="portal-history">{item.events.map((event,index) => <li key={index}><strong>{statuses[event.status]}</strong><span>{caseDate(event.at)}</span></li>)}</ul>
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

function MessageComposer({item,initial,onBack,onSend}: {item:PatientCase;initial:Composer;onBack:()=>void;onSend:(input:Composer)=>void}) {
  const [message,setMessage] = useState(initial);
  return <section className="narrow portal-compose"><button type="button" className="subtle back" onClick={onBack}><ArrowLeft size={16}/> Back to case</button>
    <div className="page-heading"><span className="portal-kicker">OUTBOX · SIMULATION</span><h1 tabIndex={-1}>{initial.kind==="request" ? "Review your message." : `${messageLabels[initial.kind]}.`}</h1><p>Make changes and check what’s attached before simulating the send.</p></div>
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
          <input type="checkbox" checked={message.attachments.includes(index)} onChange={(event) => setMessage({...message,attachments:event.target.checked ? [...message.attachments,index] : message.attachments.filter((entry) => entry!==index)})}/>
          {part.title}<small className="muted">{item.reviewed.includes(index) ? "Reviewed" : "Not reviewed"}</small></label>)}</div>
      </details>
      <div className="screen-actions"><button type="submit" className="button primary" disabled={!message.subject.trim() || !message.body.trim()}>Simulate send <Send size={16}/></button></div>
    </form>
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
    <div className="case-next">
      <span className="portal-icon"><CalendarClock size={20}/></span>
      <div><span className="portal-kicker">NEXT STEP</span><h2>{action.title}</h2><p>{action.detail}</p></div>
      {action.action && <button className="button primary" type="button" onClick={() => write(action.action!)}>{messageLabels[action.action]}<ArrowRight size={16}/></button>}
    </div>
    <CaseTimeline item={item}/>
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
          <button type="button" className="button secondary" onClick={() => {onUpdate(simulate(item,"approve",day));setTab("messages");}}>Simulate approval</button>
          <button type="button" className="button secondary" onClick={() => {onUpdate(simulate(item,"deny",day));setTab("messages");}}>Simulate denial</button>
        </div>
      </div></details>}
  </section>}</div>;
}
