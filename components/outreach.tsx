"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronDown, Mail, Phone } from "lucide-react";
import { outreachDays, type OutreachRun } from "../lib/outreach";

export function OutreachProgress({run,complete=false,onDone}:{run:OutreachRun;complete?:boolean;onDone?:()=>void}) {
  const [day,setDay] = useState(0);
  const visibleDay = complete ? outreachDays : day;
  useEffect(() => {
    if (complete || day===outreachDays) return;
    const timeout = window.setTimeout(() => setDay((value) => value+1),300);
    return () => window.clearTimeout(timeout);
  },[day,complete]);
  return <div className="outreach-progress">
    <div className="outreach-progress-head"><strong>{visibleDay===outreachDays ? "Outreach complete" : "Checking in-network availability"}</strong>
      <span role="status">Business day {visibleDay} of {outreachDays}</span></div>
    <progress max={outreachDays} value={visibleDay} aria-label="Simulated outreach progress"/>
    <div className="outreach-log">{run.contacts.map((contact) => {
      const attempts = run.attempts.filter((attempt) => attempt.id===contact.id && attempt.day<=visibleDay);
      const latest = attempts.at(-1);
      return <details key={contact.id} className="disclosure">
        <summary><span><strong>{contact.name}, {contact.credential}</strong><small>{latest?.outcome ?? "Scheduled"} · {contact.neighborhood}</small></span><ChevronDown size={16} className="disclosure-icon"/></summary>
        <div className="disclosure-body">{attempts.length===0 && <p className="fine-print">No attempts yet.</p>}
          {attempts.map(({method,date,time,outcome,transcript}) => <div className="outreach-attempt" key={method}>
            {method==="Call" ? <Phone size={15}/> : <Mail size={15}/>}
            <div><strong>{method} · {date}, {time} ET</strong><p>{outcome}</p>
              {transcript && <details><summary>Read simulated call transcript</summary><p>{transcript}</p></details>}
            </div>
          </div>)}</div>
      </details>;
    })}</div>
    {!complete && <div className="copy-options">
      {day<outreachDays ? <button type="button" className="subtle" onClick={() => setDay(outreachDays)}>Fast-forward to day 10</button> :
        <button type="button" className="button primary" onClick={onDone}><Check size={16}/> Add log to my case <ArrowRight size={15}/></button>}
    </div>}
  </div>;
}
