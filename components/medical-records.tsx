"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ClipboardCheck, HeartPulse } from "lucide-react";
import { sampleRecords } from "../lib/records";

export function RecordsStep({onBack,onContinue}:{onBack:()=>void;onContinue:(useRecords:boolean)=>void}) {
  const [organization,setOrganization] = useState("NYU Langone Health");
  const [step,setStep] = useState<"choose"|"signin"|"consent"|"importing"|"ready">("choose");
  useEffect(() => {
    if (step!=="importing") return;
    const timer = window.setTimeout(() => setStep("ready"),950);
    return () => window.clearTimeout(timer);
  },[step]);
  return <section className="onboarding">
    <button type="button" className="subtle" onClick={onBack}>Back to benefits</button>
    <div className="page-heading"><span className="benefit-kicker">YOUR CARE</span><h1 tabIndex={-1}>Connect MyChart (Epic)</h1>
      <p>Review the care details that could support your request. This step is optional.</p></div>
    <div className="coverage-capture mychart-card">
      {step==="choose" && <>
        <div className="capture-head"><HeartPulse size={20}/><div><strong>Choose your health system</strong><span>Simulated connection. No account or records are accessed.</span></div></div>
        <label htmlFor="mychart-org">Health system</label>
        <select id="mychart-org" className="short-input" value={organization} onChange={(event) => setOrganization(event.target.value)}>
          <option>NYU Langone Health</option><option>Mount Sinai</option>
        </select>
        <button className="button primary" type="button" onClick={() => setStep("signin")}>Continue to MyChart <ArrowRight size={16}/></button>
      </>}
      {step==="signin" && <>
        <div className="capture-head"><HeartPulse size={20}/><div><strong>MyChart sign-in · {organization}</strong><span>Use Leo’s sample profile. No credentials are needed.</span></div></div>
        <button className="button primary" type="button" onClick={() => setStep("consent")}>Sign in as Leo</button>
      </>}
      {step==="consent" && <>
        <div className="capture-head"><HeartPulse size={20}/><div><strong>Choose whether to share care details</strong><span>This is a preview of what {organization} could share with your permission.</span></div></div>
        <ul><li>Diagnoses</li><li>Medications</li><li>Visit notes</li><li>Current care team</li></ul>
        <p className="fine-print">We’ll show relevant sample facts for you to review. Nothing is sent to an insurer.</p>
        <button className="button primary" type="button" onClick={() => setStep("importing")}>Allow sample import</button>
      </>}
      {step==="importing" && <p role="status">Importing sample care details…</p>}
      {step==="ready" && <>
      <div className="capture-head" role="status"><ClipboardCheck size={20}/><div><strong>Review Leo’s sample care details</strong><span>Only the relevant sample details shown here are used in the request.</span></div></div>
      <dl className="record-facts"><dt>Diagnosis</dt><dd>{sampleRecords.diagnosis}</dd>
        <dt>Treatment</dt><dd>{sampleRecords.summary}</dd><dt>Current therapist</dt><dd>{sampleRecords.therapistName}</dd>
        <dt>Family language preference</dt><dd>{sampleRecords.familyContext}</dd></dl>
      <button className="button primary" type="button" onClick={() => onContinue(true)}>Use these details <ArrowRight size={16}/></button>
      </>}
    </div>
    <button className="subtle records-skip" type="button" onClick={() => onContinue(false)}>Continue without records</button>
  </section>;
}
