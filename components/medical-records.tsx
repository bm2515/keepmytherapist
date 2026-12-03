"use client";

import { useRef, useState } from "react";
import { ArrowRight, ClipboardCheck, FileText, Upload } from "lucide-react";
import { sampleRecords } from "../lib/records";

export function RecordsStep({onBack,onContinue}:{onBack:()=>void;onContinue:(useRecords:boolean)=>void}) {
  const input = useRef<HTMLInputElement>(null);
  const [ready,setReady] = useState(false);
  return <section className="onboarding">
    <button type="button" className="subtle" onClick={onBack}>Back to benefits</button>
    <div className="page-heading"><span className="benefit-kicker">YOUR CARE</span><h1 tabIndex={-1}>Add your care summary</h1>
      <p>A diagnosis or treatment summary can help explain what you need and why keeping your therapist matters.</p></div>
    {!ready ? <div className="coverage-capture">
      <div className="capture-head"><FileText size={20}/><div><strong>Diagnosis or treatment summary</strong><span>For this demo, both options load the same sample. No file is read, saved, or sent.</span></div></div>
      <button type="button" className="scan-card" onClick={() => input.current?.click()}><Upload size={18}/> Choose a sample file</button>
      <input ref={input} type="file" accept=".pdf,.txt,image/*" hidden onChange={(event) => {if (event.target.files?.length) setReady(true);event.target.value="";}}/>
      <button className="button primary" type="button" onClick={() => setReady(true)}>Use sample records</button>
    </div> : <div className="coverage-capture" aria-live="polite">
      <div className="capture-head"><ClipboardCheck size={20}/><div><strong>What we found in Leo’s sample records</strong><span>Simulated extraction. Review these facts before continuing.</span></div></div>
      <dl className="record-facts"><dt>Diagnosis</dt><dd>{sampleRecords.diagnosis}</dd>
        <dt>Treatment</dt><dd>{sampleRecords.summary}</dd><dt>Current therapist</dt><dd>{sampleRecords.therapistName}</dd>
        <dt>Family language preference</dt><dd>{sampleRecords.familyContext}</dd></dl>
      <button className="button primary" type="button" onClick={() => onContinue(true)}>Continue to therapist search <ArrowRight size={16}/></button>
    </div>}
    <button className="subtle records-skip" type="button" onClick={() => onContinue(false)}>Continue without records</button>
  </section>;
}
