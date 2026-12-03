import { useState } from "react";
import { ArrowRight, Check, ChevronDown, ClipboardList, Copy, ExternalLink, HeartHandshake, Printer, ShieldCheck } from "lucide-react";
import { assessCase, caseCriteria, type buildPacket } from "../lib/case";
import { gapSteps, planPathway } from "../lib/case-summary";
import { federal, stateRule } from "../lib/law";
import type { Gap, Match } from "../lib/match";
import type { Needs, Plan } from "../lib/model";
import type { MedicalRecords } from "../lib/records";

const evidenceTasks = ["Log in-network calls","Ask for a therapist’s note","Document travel time"] as const;
type Packet = ReturnType<typeof buildPacket>;
type EvidenceMark = typeof evidenceTasks[number];

export function CaseExplanation({match,gap,needs,gapNeeds,plan,records,outreachSummary,onDraft,checked,onCheck}: {
  match:Match; gap:Gap; needs:Needs; gapNeeds:Needs; plan:Plan; records?:MedicalRecords|null; outreachSummary?:string; onDraft:()=>void; checked:EvidenceMark[]; onCheck:(task:EvidenceMark)=>void;
}) {
  const experience = assessCase(gap,match,needs,plan,records);
  const criteria = caseCriteria(needs,records);
  const pathway = planPathway(plan);
  const facts = gapSteps(gap,gapNeeds).slice(0,records ? 4 : undefined);
  const coverage = stateRule(plan.state);
  return <section className="narrow">
    <div className="page-heading"><h2>Here’s how we build your case</h2>
      <p>We show why your plan’s network may fall short and what you’re asking it to cover.</p></div>
    {(criteria.length>0 || records) && <section className="coverage-capture case-records">
      <strong>{records ? "Lead with what your records show" : "What you’re looking for"}</strong>
      {records && <p>{records.summary} Current therapist: <b>{records.therapistName}</b>.</p>}
      <div className="criteria-tags">{criteria.map(({label,source}) => <span key={label}>{label}<small data-backed={source==="Backed by your records"}>{source}</small></span>)}</div>
      <p className="fine-print">Preferences can guide search. They are weaker evidence unless a clinician explains why they are needed.</p>
    </section>}
    <ol className="case-path">
      <li>
        <span className="stage-icon"><ClipboardList size={20}/></span>
        <details className="disclosure evidence" name="case-evidence">
          <summary><span><strong>Check the network</strong><small>{gap.listed.length ? `${gap.usable.length} of ${gap.listed.length} sample listings match your care, timing and visit format.` : "No in-network listings in this sample."}</small></span><ChevronDown className="disclosure-icon" size={17}/></summary>
          <div className="disclosure-body">
            <ol className="funnel">
              {facts.map(({label,count}) => <li key={label}><span>{label}</span><strong>{count}</strong><div className="funnel-track" aria-hidden="true"><i style={{width:`${gap.listed.length ? count/gap.listed.length*100 : 0}%`}}/></div></li>)}
            </ol>
            <p className="fine-print">Sample data isn’t evidence for your insurer. Verify availability, location and actual travel time.</p>
            {outreachSummary && <p><strong>{outreachSummary}</strong> The simulated log will be included in your draft.</p>}
          </div>
        </details>
      </li>
      <li>
        <span className="stage-icon warm"><HeartHandshake size={20}/></span>
        <details className="disclosure evidence" name="case-evidence">
          <summary><span><strong>Explain why this therapist fits</strong><small>{match.provider.name}{match.reasons.length>0 ? ` · ${match.reasons.slice(0,3).join(", ")}` : ""}</small></span><ChevronDown className="disclosure-icon" size={17}/></summary>
          <div className="disclosure-body detail-copy">
            <p>{match.provider.formats.join(" or ")} · {match.provider.openingDays===null ? "No sample opening" : `Sample opening in ${match.provider.openingDays} business days`}</p>
            {match.missing.length>0 && <p>Not a full match for: {match.missing.join(", ")}.</p>}
            <p>Ask your therapist to confirm availability and explain which treatment you need and why.</p>
          </div>
        </details>
      </li>
      <li>
        <span className="stage-icon"><ShieldCheck size={20}/></span>
        <details className="disclosure evidence" name="case-evidence">
          <summary><span><strong>Write the right request</strong><small>{pathway.title}</small></span><ChevronDown className="disclosure-icon" size={17}/></summary>
          <div className="disclosure-body detail-copy">
            <p>{pathway.summary}</p><p>{pathway.detail}</p>
            {coverage?.citations.length ? <div className="source-links">{coverage.citations.map((source) => <a href={source.url} key={source.name} target="_blank" rel="noreferrer">{source.name}<ExternalLink size={12}/></a>)}</div> : null}
            <p className="fine-print">Educational information, not legal advice. Verify plan terms before submitting anything.</p>
          </div>
        </details>
      </li>
    </ol>
    <details className="disclosure case-strength">
      <summary><span>Case strength and ways to prepare</span><span className="summary-meta">{experience.score}/100</span><ChevronDown className="disclosure-icon" size={16}/></summary>
      <div className="disclosure-body detail-copy">
        <p><strong>{experience.band}.</strong> This score describes the sample evidence, not the odds of approval.</p>
        <ul className="factors">{experience.factors.map((factor) => <li key={factor.label}><strong>{factor.label}</strong><span>+{factor.points}</span><small>{factor.detail}</small></li>)}</ul>
        <div className="prep-heading"><strong>Your prep checklist</strong><span>{checked.length} of {evidenceTasks.length} marked</span></div>
        <progress value={checked.length} max={evidenceTasks.length} aria-label="Preparation progress"/>
        {evidenceTasks.map((task) => <label className="check-row" key={task}><input type="checkbox" checked={checked.includes(task)} onChange={() => onCheck(task)}/>{task}</label>)}
        <p className="fine-print">Checking a task tracks your progress. It doesn’t add evidence or change the score.</p>
      </div>
    </details>
    <div className="screen-actions"><button className="button primary" type="button" onClick={onDraft}>Open my draft <ArrowRight size={17}/></button></div>
  </section>;
}

export function PacketReview({packet,onChange,section,reviewed,onSection,onReview,onSave}: {
  packet:Packet; onChange:(section:number,content:string)=>void; section:number; reviewed:number[]; onSection:(section:number)=>void; onReview:()=>void; onSave:()=>void;
}) {
  const [status,setStatus] = useState("");
  const part = packet[section];
  if (!part) return null;
  async function copy(text:string) {
    try { await navigator.clipboard.writeText(text); setStatus("Copied to your clipboard."); }
    catch { setStatus("Clipboard unavailable. Select the text to copy it or use Print / Save PDF."); }
  }
  function pick(index:number) {
    setStatus("");
    onSection(index);
  }
  const last = section===packet.length-1;
  const text = packet.map(({title,content}) => `${title}\n${content}`).join("\n\n");
  return <section className="narrow packet">
    <div className="no-print">
      <div className="page-heading"><h2>Your request draft</h2><p>Make it yours, one section at a time.</p></div>
      <div className="packet-note"><ShieldCheck size={17}/> Demo only. Replace the sample information before using this draft.</div>
      <div className="packet-progress">
        <div><strong>Section {section+1} of {packet.length}</strong><small>{reviewed.length} reviewed</small></div>
        <div className="packet-sections" aria-label="Draft sections">{packet.map((item,index) => <button type="button" key={item.title} aria-label={item.title} aria-current={index===section ? "step" : undefined} onClick={() => pick(index)}>{reviewed.includes(index) ? <Check size={14}/> : index+1}</button>)}</div>
      </div>
      <label className="packet-label" htmlFor="packet-text">{part.title}</label>
      <textarea id="packet-text" className="packet-text" value={part.content} onChange={(event) => {setStatus("");onChange(section,event.target.value);}}/>
      <div className="screen-actions packet-actions">
        <button type="button" className="subtle" onClick={() => window.print()}><Printer size={16}/> Print / Save PDF</button>
        {last ? <button type="button" className="button primary" onClick={onSave}>Save and track request <ArrowRight size={17}/></button>
          : <button type="button" className="button primary" onClick={() => {onReview();pick(section+1);}}>Review next section <ArrowRight size={17}/></button>}
      </div>
      {!last && <button type="button" className="subtle packet-save" onClick={onSave}>Save and track request <ArrowRight size={15}/></button>}
      {status && <p className="copy-status" role="status">{status}</p>}
      <details className="disclosure packet-tools">
        <summary>Copy and source options <ChevronDown className="disclosure-icon" size={16}/></summary>
        <div className="disclosure-body detail-copy">
          <div className="copy-options"><button className="button secondary" type="button" onClick={() => void copy(part.content)}><Copy size={15}/>Copy section</button>
            <button className="button secondary" type="button" onClick={() => void copy(text)}><Copy size={15}/>Copy packet</button></div>
          <p>Federal sources to check:</p>
          <div className="source-links">{federal.map((link) => <a key={link.name} href={link.url} target="_blank" rel="noreferrer">{link.name}<ExternalLink size={12}/></a>)}</div>
        </div>
      </details>
    </div>
    <div className="print-only"><h1>Single case agreement request</h1>{packet.map((item) => <section key={item.title}><h2>{item.title}</h2><p>{item.content}</p></section>)}</div>
  </section>;
}
