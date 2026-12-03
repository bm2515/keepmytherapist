"use client";

import { useRef, useState } from "react";
import { Camera, CheckCircle2, CreditCard, Loader2, Pencil } from "lucide-react";
import { lookupMember, sampleCards, saveCoverage, useCoverage, type Coverage } from "../lib/coverage";
import { insurers } from "../lib/model";

export function InsuranceCard({ coverage }: { coverage: Coverage }) {
  return <div className={`insurance-card card-${coverage.insurer}`}>
    <div className="card-top"><strong>{insurers[coverage.insurer]}</strong><span>{coverage.type}</span></div>
    <div className="card-id"><small>Member ID</small>{coverage.memberId}</div>
    <div className="card-bottom"><span><small>Group</small>{coverage.group}</span><span><small>Plan</small>{coverage.funding === "self-funded" ? "Self-funded" : "Fully insured"} · {coverage.state}</span></div>
  </div>;
}

export function CoverageSummary({ onChange, compact }: { onChange: () => void; compact?: boolean }) {
  const coverage = useCoverage();
  if (!coverage) return null;
  if (compact) return <button type="button" className="coverage-chip" onClick={onChange}><CreditCard size={14}/> {insurers[coverage.insurer]} {coverage.type} <Pencil size={12}/></button>;
  return <div className="coverage-summary">
    <InsuranceCard coverage={coverage}/>
    <ul className="benefit-list">
      <li><CheckCircle2 size={15}/> Out-of-network benefits: {coverage.type === "PPO" ? "Yes" : "Only by exception"}</li>
      <li><CheckCircle2 size={15}/> Out-of-network deductible: ${coverage.deductible.toLocaleString()}</li>
      <li><CheckCircle2 size={15}/> Coinsurance after deductible: {coverage.coinsurance}%</li>
    </ul>
    <button type="button" className="text-button" onClick={onChange}><Pencil size={13}/> Use a different card</button>
  </div>;
}

export function CoverageCapture({ onDone }: { onDone?: () => void }) {
  const [memberId, setMemberId] = useState("");
  const [status, setStatus] = useState<"idle" | "reading" | "error">("idle");
  const file = useRef<HTMLInputElement>(null);
  function find(id: string) {
    const found = lookupMember(id);
    if (!found) { setStatus("error"); return; }
    setStatus("reading");
    window.setTimeout(() => { saveCoverage(found); setStatus("idle"); onDone?.(); }, 900);
  }
  return <div className="coverage-capture">
    <div className="capture-head"><CreditCard size={18}/><div><strong>Add your insurance once</strong><span>We read your plan and keep it on this device.</span></div></div>
    <button type="button" className="scan-card" onClick={() => file.current?.click()} disabled={status === "reading"}>
      {status === "reading" ? <Loader2 className="spin" size={20}/> : <Camera size={20}/>}
      <span>{status === "reading" ? "Reading your plan…" : "Scan or upload your card"}</span>
    </button>
    <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(event) => { if (event.target.files?.length) find(sampleCards[0].memberId); event.target.value = ""; }}/>
    <form className="member-form" onSubmit={(event) => { event.preventDefault(); find(memberId); }}>
      <input value={memberId} onChange={(event) => { setMemberId(event.target.value); setStatus("idle"); }} placeholder="Or type your member ID" aria-label="Member ID"/>
      <button type="submit" className="button primary" disabled={status === "reading"}>Look up</button>
    </form>
    {status === "error" && <p className="error" role="alert">That member ID looks too short. Check your card and try again.</p>}
    <div className="sample-cards"><span>Try a sample:</span>{sampleCards.map((card) => <button key={card.memberId} type="button" onClick={() => find(card.memberId)}>{card.note}</button>)}</div>
    <small className="capture-note">Demo only. Card reading and benefit lookups are simulated. Nothing is sent to an insurer.</small>
  </div>;
}

export function CoverageStep() {
  const coverage = useCoverage();
  const [editing, setEditing] = useState(false);
  return coverage && !editing ? <CoverageSummary onChange={() => setEditing(true)}/> : <CoverageCapture onDone={() => setEditing(false)}/>;
}
